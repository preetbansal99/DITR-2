'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../dist/learn/free-library-data.js'),'utf8'),context);
const rows=JSON.parse(JSON.stringify(context.window.NursepaperFreeData.rows));
const report=require('./lecture-gap-mappings.json');
const grp={
 bmlt:r=>r.program==='mlt'&&r.stage.startsWith('BMLT · Semester ')&&!!r.unit,
 law:r=>r.program==='dpharm'&&r.subject==='Pharmacy Law & Ethics'&&!!r.unit
};
const anyVideo=group=>group.some(x=>x.lectures.some(l=>l.kind==='video'));
function units(pred) {
 const map=new Map();
 for (const row of rows.filter(pred)){
  const key=[row.stage,row.subject,row.unit].join('|');
  map.set(key,[...map.get(key)??[],row]);
 }
 return [...map.values()];
}
for(const [name,count] of [['bmlt',177],['law',21]]){
 test(name+' preserves the numbered syllabus and gives every unit an individual video',()=>{
  const group=units(grp[name]);
  assert.equal(group.length,count);
  assert.ok(group.every(anyVideo));
  assert.equal(report.after[name],count);
  assert.deepEqual(report.missing[name],[]);
 });
}
test('every mapped lecture appears once in the intended unit and retains a scope note',()=>{
 const canonical=value=>{const u=new URL(value);return u.searchParams.get('v')||u.origin+u.pathname;};
 const seen=new Set();
 for(const l of report.added){
  const key=[l.group,l.stage,l.subject,l.unit,canonical(l.url)].join('|');
  assert.ok(!seen.has(key),key);seen.add(key);
  const relevant=rows.filter(r=>grp[l.group](r)&&r.stage===(l.group==='bmlt'?'BMLT · Semester '+l.stage:'Year 2')&&r.subject===l.subject&&r.unit===l.unit);
  const found=relevant.flatMap(r=>r.lectures).filter(v=>v.url===l.url);
  assert.equal(found.length,1,l.url);
  assert.equal(found[0].accessNote,l.details);
  assert.equal(found[0].embeddable,false);
  assert.ok(relevant.some(r=>r.topicAudit?.kind==='partial'&&r.topicAudit?.matched.includes(l.title)));
 }
});
