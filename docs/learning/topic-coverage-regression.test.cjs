'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../dist/learn/free-library-data.js'),'utf8'),ctx);
const rows=JSON.parse(JSON.stringify(ctx.window.NursepaperFreeData.rows));
const report=require('./topic-coverage-pass.json');
test('topic coverage and new sources appear on the exact syllabus unit',()=>{
 const targets=new Set();
 for(const u of report.units){
  const key=[u.program,u.stage,u.subject,u.unit].join('|');
  assert.ok(!targets.has(key));targets.add(key);
  const matches=rows.filter(r=>[r.program,r.stage,r.subject,r.unit].join('|')===key);
  assert.equal(matches.length,1,key);
  const [row]=matches;
  assert.deepEqual(row.updatedCoverage,u.coverage,key);
  assert.ok(row.syllabusUrl&&u.coverage.every(x=>['direct','partial','reading','gap'].includes(x.status)&&x.detail));
  for(const a of [...u.lectures,...u.notes]){
   const group=a.kind==='video'?row.lectures:row.notes;
   assert.deepEqual(group.filter(v=>v.url===a.url),[a],key);
   assert.equal(new URL(a.url).protocol,'https:');
   if(a.kind==='video') assert.equal(a.embeddable,false);
  }
 }
});
test('selected gaps include both statistics tests and disclose unverified topics',()=>{
 const b=report.units.find(u=>u.subject==='Community Medicine'&&u.unit==='7');
 assert.ok(b.lectures.some(x=>x.title.includes('t-test')));
 assert.ok(b.lectures.some(x=>x.title.includes('Chi-square')));
 assert.ok(report.units.some(u=>u.coverage.some(x=>x.status==='gap')));
 assert.ok(report.units.some(u=>u.coverage.some(x=>x.status==='reading')));
});
