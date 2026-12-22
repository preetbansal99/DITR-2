'use strict';
// Standards-based URL/hash model, real app.js and free-library.js in Node VM.
// This is not a browser, network, CSS, media or browser-cache test.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const site=process.argv[2]||'dist/learn';
const compile=f=>new vm.Script(fs.readFileSync(path.join(site,f),'utf8'),{filename:f});
const app=compile('app.js'),lib=compile('free-library.js');
const shared={window:{},URL};
for(const f of ['free-library-data.js','course-playlist-manifest.js','course-playlists.js','youtube.js'])compile(f).runInNewContext(shared);
const fixed=Object.assign({},shared.window),data=fixed.NursepaperFreeData;
const decode=str=>str.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
function events(obj){const h={};obj.addEventListener=(event,f)=>{(h[event]??=[]).push(f)};obj.removeEventListener=(event,f)=>h[event]=h[event]?.filter(x=>x!==f)||[];obj.emit=(event,e={})=>{(h[event]||[]).forEach(f=>f(e))};return obj}
class View{
 constructor(){this.attrs={};this.nodes=new Map;this.textContent='';this.value='';events(this);}
 set innerHTML(s){this.markup=s;this.nodes.clear()} get innerHTML(){return this.markup||''}
 querySelector(s){
  if(this.nodes.has(s))return this.nodes.get(s);
  let present=false,raw=null;
  if(s==='h1'){raw=/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/.exec(this.innerHTML);present=!!raw}
  else if(s[0]==='[')present=this.innerHTML.includes(s.slice(1,-1));
  else if(s[0]==='.')present=this.innerHTML.includes(s.slice(1));
  else if(s[0]==='#')present=this.innerHTML.includes('id="'+s.slice(1)+'"');
  if(!present)return null; const n=new View;if(raw)n.textContent=decode(raw[1].replace(/<[^>]+>/g,''));this.nodes.set(s,n); return n
 }
 querySelectorAll(sel){if(sel!=='[data-resource-play]')return [];
  const src=this.nodes.get('[data-library-results]')?.innerHTML||'';
  return [...src.matchAll(/<button ([^>]*)data-resource-play="([^"]+)"([^>]*)>([\s\S]*?)<\/button>/g)].map(m=>{const attrs=m[1]+m[3], b=new View;
   const get=k=>decode((new RegExp(k+'="([^"]*)"').exec(attrs)||[])[1]||'');b.dataset={resourcePlay:m[2],resourceStart:get('data-resource-start'),lectureSource:get('data-lecture-source')};
   const t=decode((/<strong>([\s\S]*?)<\/strong>/.exec(m[4])||[])[1]||'');b.closest=()=>({querySelector:()=>({textContent:t})});b.innerHTML=m[4];return b})}
 replaceChildren(...children){this.children=children} removeAttribute(k){delete this.attrs[k]} insertBefore(){}
 focus(){} scrollIntoView(){} setAttribute(k,v){this.attrs[k]=v} getAttribute(k){return this.attrs[k]} hasAttribute(k){return k in this.attrs}
}
const C0=vm.createContext({window:{...fixed},URL,URLSearchParams});lib.runInContext(C0);const parse=p=>C0.window.NursepaperFreeLibrary.routeAt(p);
let deepCount=0;const playable=new Set;const generated=new Set;const aliases=new Set;
function session(init,doDeep=false){let chosen=null;let u=new URL('https://audit.invalid/learn/#'+init),stack=[u.href],states=[null],i=0,appRoot,doc,last,win,ctx;
 function setURL(v){u=new URL(v,u.href)}
 const loc={get hash(){return u.hash},set hash(v){const next=new URL(u);next.hash=v;if(next.href!==u.href){stack.splice(++i);states.splice(i);stack.push(next.href);states.push(null);setURL(next.href);win.emit('hashchange')}},get href(){return u.href},get origin(){return u.origin},get pathname(){return u.pathname},get search(){return u.search}};
 const history={get state(){return states[i]},get length(){return stack.length},replaceState(state,_,v){states[i]=state;if(v){setURL(v);stack[i]=u.href}},pushState(state,_,v){setURL(v);stack.splice(++i);states.splice(i);stack.push(u.href);states.push(state)},back(){if(i){setURL(stack[--i]);win.emit('popstate',{state:states[i]});win.emit('hashchange')}},forward(){if(i<stack.length-1){setURL(stack[++i]);win.emit('popstate',{state:states[i]});win.emit('hashchange')}}};
 function boot(){appRoot=new View;const skip=new View;const html=new View;
   doc=events({title:'',documentElement:html,querySelector:s=>s==='.skip'?skip:appRoot.querySelector(s),getElementById:s=>s==='app'?appRoot:appRoot.querySelector('#'+s),createElement:t=>new View});
   win=events({...fixed,DITRCinema:{mount(_,m){chosen=m.id+(m.start?'@'+m.start:'');return ()=>{chosen=null}}},location:loc,history,scrollY:0,scrollTo(opts,y){this.scrollY=typeof opts==='number'?y:opts.top}});ctx=vm.createContext({window:win,document:doc,location:loc,history,URL,URLSearchParams,console,setTimeout,clearTimeout,requestAnimationFrame:fn=>fn(),sessionStorage:{getItem:()=>null,setItem(){}},Event,Map});
   lib.runInContext(ctx);const real=win.NursepaperFreeLibrary;last=null;
   win.NursepaperFreeLibrary={...real,mount(root,r,p){last=JSON.parse(JSON.stringify(r));if(!doDeep)return;chosen=null;real.mount(root,r,p);if(r.lecture)assert.equal(chosen,r.lecture,'expected local selection to reach player boundary');const heading=root.querySelector('h1')?.textContent;assert.ok(heading,r);const results=root.querySelector('[data-library-results]');assert.ok(results?.innerHTML,JSON.stringify(r));if(r.isCourse&&!r.isBooks&&r.unit&&!r.lecture)for(const b of root.querySelectorAll('[data-resource-play]')){const k=b.dataset.resourcePlay+(b.dataset.resourceStart?'@'+b.dataset.resourceStart:'');playable.add(u.hash.slice(1)+'&lecture='+encodeURIComponent(k))}
    const links=root.innerHTML+results.innerHTML;for(const a of links.matchAll(/href="(#[^"]+)"/g))generated.add(decode(a[1]).slice(1));deepCount++;}};
   app.runInContext(ctx);
 }
 function snapshot(){const hash=u.hash.slice(1)||'/';const rep=win.NursepaperFreeLibrary.routeAt(hash);const view=rep?'study':/Page not found/.test(appRoot.innerHTML)?'missing':/study-hub/.test(appRoot.innerHTML)?'hub':'unknown';
 if(rep)assert.deepEqual(JSON.parse(JSON.stringify(rep)),last);return JSON.stringify({hash,view,route:rep||null})}
 boot();return {visit:p=>{loc.hash=p},back:()=>history.back(),forward:()=>history.forward(),reload:boot,snapshot,hash:()=>u.hash.slice(1),size:()=>stack.length,setScroll(y){win.scrollY=y;win.emit('pagehide')},getScroll:()=>win.scrollY}
}
const study=new Set(['/books',...Object.keys(data.standards).map(p=>'/library?programme='+p)]);
function add(p,s,h,n){const q=new URLSearchParams;for(const [k,v] of [['stage',s],['subject',h],['unit',n]])if(v)q.set(k,v);for(const end of ['','/books'])study.add('/courses/'+p+end+(q.size?'?'+q:''))}
for(const [p,x] of Object.entries(data.standards)){add(p);study.add('/books?programme='+p);for(const s of x.stages)add(p,s)}
for(const r of data.rows){add(r.program,r.stage,r.subject);add(r.program,r.stage,r.subject,r.unit||'topic:'+r.title)}
for(const a of data.legacyUnitAliases){add(a.program,a.stage,a.subject,a.oldUnit);aliases.add([a.program,a.stage,a.subject,a.oldUnit].join('|'));
 const q=new URLSearchParams({stage:a.stage,subject:a.subject,unit:a.oldUnit});assert.equal(parse('/courses/'+a.program+'?'+q).unit,a.unit)}
const count={book:0,course:0,stage:0,subject:0,unit:0,aliasLibrary:0};
const s=session('/courses'),real=session('/courses',true);
for(const route of study){
 const rr=parse(route);assert.ok(rr,route);if(!rr.isCourse&&!rr.isBooks)count.aliasLibrary++;else if(rr.isBooks)count.book++;else if(rr.unit)count.unit++;else if(rr.subject)count.subject++;else if(rr.stage)count.stage++;else count.course++;
 const expected=rr.isCourse||rr.isBooks?route:'/courses/'+rr.programme;
 assert.equal(s.hash(),'/courses');s.visit(route);
 assert.equal(s.hash(),expected);const before=s.snapshot();assert.notEqual(JSON.parse(before).view,'missing',route);
 s.back();assert.equal(s.hash(),'/courses','Back from '+route);s.forward();assert.equal(s.snapshot(),before,'Forward '+route);
 s.reload();assert.equal(s.snapshot(),before,'reload '+route);s.back();
 real.visit(route);const render=real.snapshot();assert.equal(render,before,'actual study render '+route);real.back();
}
for(const route of generated)assert.ok(parse(route)||['/courses','/'].includes(route),'broken rendered internal '+route);
const demoIds=['nursing-foundations','community-health','anatomy-physiology','medical-surgical'];const demos=['/login','/dashboard',...demoIds.map(d=>'/course/'+d),...demoIds.flatMap(d=>[1,2,3].map(n=>'/lesson/'+d+'/'+n))];for(const u of demos){const s=session(u);assert.equal(s.hash(),'/courses');assert.equal(s.size(),1)}
let restored=0;
for(const r of playable){
 const base=r.split('&lecture=')[0];const key=decodeURIComponent(r.split('&lecture=')[1]);assert.equal(parse(r)?.lecture,key,'URL rejects a rendered lecture '+r);
 const nav=session(base);nav.visit(r);const state=nav.snapshot();nav.back();assert.equal(nav.hash(),base);nav.forward();assert.equal(nav.snapshot(),state);nav.reload();assert.equal(nav.snapshot(),state);
 real.visit(r);real.back();restored++;
}
const bodyOfCourse=[...playable][0].split('&lecture=')[0];let trials=[['/books?q=anatomy','search','anatomy'],['/courses/bsc?year=Year+1','years',['Year 1']],[bodyOfCourse+'&lecture=not_allowed','lecture',undefined]];
for(const [r,key,val] of trials){const o=parse(r);assert.ok(o,r);assert.deepEqual(JSON.stringify(o[key]),JSON.stringify(val),r);const n=session(r);const x=n.snapshot();n.reload();assert.equal(n.snapshot(),x)}
const sc=session('/courses');sc.setScroll(113);sc.visit('/books');sc.setScroll(356);sc.back();assert.equal(sc.getScroll(),113);sc.forward();assert.equal(sc.getScroll(),356);sc.reload();assert.equal(sc.getScroll(),356);
const invalid=['/course/not-a-real-course','/lesson/bad/3','/courses/bsc?year=Year+99','/courses/bsc?year=Year+1&year=Year+1','/courses/bsc?lecture=bogus','/books?q=one&q=two','/courses/not-real','/courses/gnm?unit=2','/courses/gnm?stage=Year+1&stage=Year+2','/courses/gnm?stage=%E0%A4%A','/courses/gnm?stage=','/courses/gnm?stage=Year+1&subject=not-a-real-subject','/courses/gnm?stage=Year+1&subject=Anatomy+%26+Physiology&unit=9999','/books?programme=nonexistent','/books?programme=gnm&programme=bsc'];
for(const u of invalid){assert.equal(parse(u),undefined,u);const b=session(u);if(![u,'/courses'].includes(b.hash()))throw Error('Unexpected navigation for '+u);if(b.hash()===u)assert.equal(JSON.parse(b.snapshot()).view,'missing',u)}
console.log(JSON.stringify({enumeratedLegacyHashes:study.size,routeBreakdown:count,distinctUnitAliasMappings:aliases.size,actualAppMounts:deepCount,uniqueGeneratedStudyFragmentLinks:generated.size,backChecks:study.size,forwardChecks:study.size,freshVmRefreshChecks:study.size,selectableLectureRouteRestorations:restored,selectionQueryChecks:trials.length,oldDemoReplaceRedirects:demos.length,badRoutes:invalid.length,scope:'hashchange/popstate/refresh simulation and real route parsing/rendering; not a graphical browser or HTTP host test'},null,2));
