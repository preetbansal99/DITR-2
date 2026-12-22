'use strict';
// No network: test real library event listeners and route decoding with a small
// DOM/history adapter. Actual Browser QA and provider testing are independent.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../source/learning');
class Node{
 constructor(){this.nodes={};this.events={};this.attrs={};this.dataset={};this.html='';this.textContent='';this.openYears=[];this.buttons=[];this.listMarker=null}
 set innerHTML(x){this.html=x}get innerHTML(){return this.html}
 querySelector(s){
  if(this.nodes[s])return this.nodes[s];
  if(s==='.unit-track-mark')return null;
  if(s==='strong,a'||s==='strong'){const n=new Node;n.textContent='Selected lecture';return n}
  if(s==='[data-library-stage]'||s==='[data-syllabus]'||s==='[data-resource-more]')return null;
  return this.nodes[s]=new Node
 }
 querySelectorAll(s){if(s.startsWith('details'))return this.openYears.map(y=>({dataset:{studyYear:y}}));if(s==='[data-resource-play]')return this.buttons;return []}
 closest(s){return this.listMarker===s||s==='.resource-line'?this:null}
 addEventListener(t,f){(this.events[t]??=[]).push(f)}
 fire(t,target){(this.events[t]||[]).forEach(f=>f({target,preventDefault(){}}))}
 hasAttribute(k){return Object.hasOwn(this.attrs,k)} setAttribute(k,v){this.attrs[k]=v} removeAttribute(k){delete this.attrs[k]}
 focus(){} scrollIntoView(){}replaceChildren(){} appendChild(){} append(){} insertBefore(){}
}
function runner(hash){
 const hist=[{hash:'#'+hash,state:null}];let i=0,root,lib,lastMounts=[];
 const history={get state(){return hist[i].state},get length(){return hist.length},pushState(state,_,h){hist.splice(++i);hist.push({hash:h,state})},replaceState(state,_,h){hist[i]={hash:h||hist[i].hash,state}},back(){if(i>0)i--},forward(){if(i<hist.length-1)i++}};
 const location={get hash(){return hist[i].hash}};
 const window={scrollY:24,NursepaperYouTube:{embedUrl:id=>'https://www.youtube-nocookie.com/embed/'+id},DITRCinema:{mount(_box,opts){lastMounts.push(opts);return ()=>{}}}};
 const document={documentElement:{hasAttribute:()=>false},createElement:()=>new Node};
 const ctx=vm.createContext({URL,URLSearchParams,window,history,location,document});
 for(const f of ['free-library-data.js','course-playlist-manifest.js','course-playlists.js','free-library.js'])vm.runInContext(fs.readFileSync(path.join(base,f),'utf8'),ctx,{filename:f});
 lib=window.NursepaperFreeLibrary;
 function boot(){
   if(root)lib.unmount(root);root=new Node;
   const parsed=lib.routeAt(location.hash.slice(1));
   assert.ok(parsed,location.hash);if(parsed.lecture){const [id,start]=parsed.lecture.split('@');root.buttons=[button(id,start)];}
   lib.mount(root,parsed);return parsed;
 }
 function button(id,start){let b=new Node;b.dataset={resourcePlay:id,...(start?{resourceStart:start}:{})};b.listMarker='[data-resource-play]';return b}
 return {root:()=>root,lib,history,location,boot,button,window,mounts:()=>lastMounts}
}
test('global Books selection pushes, typing coalesces, and each entry rehydrates independently',()=>{
 const r=runner('/books');r.boot();let input=new Node;input.attrs['data-library-program']='';input.value='bsc';r.root().fire('change',input);assert.equal(r.location.hash,'#/books?programme=bsc');
 input=new Node;input.attrs['data-library-search']='';input.value='hea';r.root().fire('input',input);input.value='health care';r.root().fire('input',input);assert.equal(r.history.length,3);assert.equal(r.boot().search,'health care');assert.ok(r.root().innerHTML.includes('value="health care"'));
 r.history.back();assert.equal(r.boot().programme,'bsc');r.history.back();assert.equal(r.boot().programme,undefined);r.history.forward();r.history.forward();assert.equal(r.boot().search,'health care');
});
test('expanded study years belong to their history entry; rule rejects another programme’s year',()=>{
 const r=runner('/courses/bsc');r.boot();const details=new Node;details.attrs['data-study-year']='Year 1';r.root().openYears=['Year 1'];r.root().fire('toggle',details);
 assert.equal(r.location.hash,'#/courses/bsc?year=Year%201');assert.deepEqual([...r.boot().years],['Year 1']);assert.match(r.root().querySelector('[data-library-results]').innerHTML,/data-study-year="Year 1" open/);
 r.history.back();assert.equal(r.boot().years,undefined);r.history.forward();assert.deepEqual([...r.boot().years],['Year 1']);assert.equal(r.lib.routeAt('/courses/gnm?year=Year+1'),undefined);
});
test('selected clip reloads; closing returns to exact original URL, including alternate equivalent encoding',()=>{
 const r=runner('/courses/gnm?stage=Year+1&subject=Anatomy+%26+Physiology&unit=1');const u=r.boot();assert.equal(u.unit,'1');
 const html=r.root().querySelector('[data-library-results]').innerHTML,m=html.match(/data-resource-play="([A-Za-z0-9_-]{11})"(?: data-resource-start="(\d+)")?/);assert.ok(m);
 const b=r.button(m[1],m[2]);r.root().fire('click',b);const h=r.location.hash,clip=m[1]+(m[2]?'@'+m[2]:'');assert.equal(r.lib.routeAt(h.slice(1)).lecture,clip);
 assert.equal(r.history.length,2);assert.equal(r.boot().lecture,clip);assert.equal(r.mounts().at(-1).id,m[1]);assert.equal(r.mounts().at(-1).autoplay,undefined);
 const close=new Node;close.listMarker='[data-player-close]';r.root().fire('click',close);assert.equal(r.location.hash,'#/courses/gnm?stage=Year+1&subject=Anatomy+%26+Physiology&unit=1');assert.equal(r.boot().lecture,undefined);
 r.history.forward();assert.equal(r.boot().lecture,clip);
 const foreign=r.lib.routeAt(h.replace(/lecture=[^&]+/,'lecture=abcdefghijk').slice(1));assert.equal(foreign.unit,'1');assert.equal(foreign.lecture,undefined);
});
test('foreign selection, duplicate parameters, unsupported states and long search terms cannot mount',()=>{
 const r=runner('/books');
 for(const p of ['/books?lecture=abcdefghijk','/books?programme=bsc&q=A&q=B','/courses/bsc?year=Made+up','/courses/bsc?year=Year+1&year=Year+1','/books?q='+('a'.repeat(241))])assert.equal(r.lib.routeAt(p),undefined,p);
 assert.equal(r.lib.routeAt('/books?programme=dpharm&q=%3Ctitle%3E').search,'<title>');
});
