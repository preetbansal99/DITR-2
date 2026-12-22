'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const [orig,candidate]=process.argv.slice(2);
const read=(d,f)=>fs.readFileSync(path.join(d,f),'utf8');
function load(dir){
 const s={window:{},URL};
 for (const f of ['free-library-data.js','course-playlist-manifest.js','course-playlists.js','free-library.js','youtube.js']) vm.runInNewContext(read(dir,f),s,{filename:f,timeout:2000});
 return s.window;
}
function find(w,key){const hit=Object.keys(w).find(k=>k.endsWith(key));assert(hit,'export '+key);return w[hit];}
const a=load(orig),b=load(candidate),data=find(b,'FreeData'),router=find(b,'FreeLibrary'),player=find(b,'YouTube'),origRouter=find(a,'FreeLibrary');
const plain=x=>JSON.parse(JSON.stringify(x));
assert.deepEqual(plain(data),plain(find(a,'FreeData')),'curriculum, URLs, provenance and resource coverage, order, licenses or aliases changed');
let cases=new Set(['/books',...Object.keys(data.standards).map(p=>'/library?programme='+p)]),allUnits=new Set(),numbered=new Set();
function add(p,s,sub,u){
 const params=new URLSearchParams();
 for(const [k,v] of [['stage',s],['subject',sub],['unit',u]])if(v)params.set(k,v);
 for(const end of ['','/books'])cases.add('/courses/'+p+end+(params.size?'?'+params.toString():''));
}
for(const [p,standard] of Object.entries(data.standards)){add(p);cases.add('/books?programme='+p);for (const s of standard.stages)add(p,s);}
for(const row of data.rows){
 const [p,s,sub]=[row.program,row.stage,row.subject],unit=row.unit||'topic:'+row.title;
 add(p,s,sub);add(p,s,sub,unit);
 allUnits.add(JSON.stringify([p,s,sub,unit]));
 if(row.unit)numbered.add(JSON.stringify([p,s,sub,unit]));
}
for(const r of data.legacyUnitAliases)add(r.program,r.stage,r.subject,r.oldUnit);
for(const route of cases){
 const origState=origRouter.routeAt(route),mergedState=router.routeAt(route);
 assert.ok(origState, 'bad reference route: '+route);
 assert.equal(JSON.stringify(mergedState),JSON.stringify(origState),'changed route: '+route);
}
for(const route of ['/courses/gnm?unit=2','/courses/gnm?stage=Semester+1','/courses/foo','/courses/gnm?stage=Year+1&stage=Year+2']) assert.equal(router.routeAt(route),undefined,'invalid route: '+route);
const ids=new Set(),placements=data.rows.flatMap(r=>r.lectures||[]).filter(r=>r.kind==='video');
for (const r of placements){
 const href=new URL(r.url);if(!['www.youtube.com','m.youtube.com','youtube.com','youtu.be'].includes(href.hostname))continue;const id=href.searchParams.get('v')||href.pathname.split('/').at(-1);
 assert(/^[a-zA-Z0-9_-]{11}$/.test(id),r.url);ids.add(id);
 assert.equal(player.embedUrl(id),find(a,'YouTube').embedUrl(id),'embed preference changed: '+id);
 assert.ok(!new URL(player.embedUrl(id)).searchParams.has('autoplay'));
}
for(const f of fs.readdirSync(path.join(orig,'media')).filter(x=>x.endsWith('.pdf'))) assert.ok(fs.readFileSync(path.join(orig,'media',f)).equals(fs.readFileSync(path.join(candidate,'media',f))), 'Bundled PDF lost: '+f);
console.log(JSON.stringify({programmes:Object.keys(data.standards),rows:data.rows.length,allUnitAndOverviewRoutes:allUnits.size,distinctNumberedUnitRoutes:numbered.size,bookEntries:data.books.length,videoPlacements:placements.length,distinctVideoIDs:ids.size,comparedLegacyRoutes:cases.size,pdfsCompared:fs.readdirSync(path.join(orig,'media')).filter(x=>x.endsWith('.pdf')).length},null,2));
