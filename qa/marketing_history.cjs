'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');
const js=f=>fs.readFileSync(path.resolve(__dirname,'../source',f),'utf8');
const origin='https://example.test';
test('legacy aliases replace precisely one entry, retain query/fragment, and ignore query-supplied destinations',()=>{
 for(const target of ['/programs/','/programs/distance-courses/master-of-business-administration/','/legal/privacy-policy/']){
   const before=origin+'/contact/#directions',start=new URL('/mba/?q=arts%20and%20science&next=https://evil.invalid#section-1',origin);
   const stack=[before,start.href],link={href:origin+target};let replacements=0;
   const location={origin:start.origin,pathname:start.pathname,search:start.search,hash:start.hash,replace(u){replacements++;stack[stack.length-1]=u}};
   vm.runInNewContext(js('site-alias.js'),{location,URL,document:{querySelector:()=>link}});
   assert.equal(replacements,1);assert.equal(stack.length,2);assert.equal(stack.at(-1),origin+target+start.search+start.hash);stack.pop();assert.equal(stack[0],before);
 }
});
test('foreign, looping and missing legacy targets never redirect',()=>{
 for(const href of ['https://other.test/foo','https://example.test/mba/',null]){
 const location={origin,pathname:'/mba/',replace(){throw Error('must not navigate')}};
 vm.runInNewContext(js('site-alias.js'),{location,URL,document:{querySelector:()=>href?{href}:null}});}
});
class N{constructor(extra={}){Object.assign(this,{value:'',dataset:{},attrs:{},listeners:{},hidden:false,style:{setProperty(){}}},extra)}
 addEventListener(t,f){(this.listeners[t]??=[]).push(f)}fire(t){for(const f of this.listeners[t]||[])f({target:this})}
 setAttribute(k,v){this.attrs[k]=v}}
function mount(href,isJournal,grouped=false){
 const loc=new URL(href,origin),input=new N,sel=isJournal?null:new N({options:[{value:''},{value:'nursing'},{value:'pharmacy'}]}),count=new N,reset=new N({hidden:true});
 input.focus=()=>{input.focused=true};
 let calls=0;
 const topics=isJournal?['All','Technology','Health sciences'].map(topic=>new N({dataset:{topic}})):[];
 const rows=(isJournal?[['Computer systems','Technology'],['Nursing basics','Health sciences']]:[['Nursing GNM','nursing'],['Drug course','pharmacy']]).map(([search,kind])=>new N({dataset:{search,filter:kind,articleTopic:kind}}));
 const groups=grouped?rows.map((row,i)=>{
 const label=new N,group=new N({open:i===0,querySelector:s=>s==='[data-group-count]'?label:null,querySelectorAll:s=>s==='[data-search]:not([hidden])'&&!row.hidden?[row]:[]});
 group.label=label;return group;
 }):[];
 const wrap={querySelector:s=>s==='[data-field]'?sel:s==='[data-match]'?count:s==='[data-reset-filters]'?reset:null,querySelectorAll:s=>s==='[data-search]'?rows:s==='.topic-filters [data-topic]'?topics:s==='[data-directory-group]'?groups:[]};input.closest=()=>wrap;
 const menu=new N({hidden:true,querySelectorAll:()=>[]}),toggle=new N;
 const document=new N({querySelector:s=>s==='#menu'?menu:s==='.menu-button'?toggle:null,querySelectorAll:s=>s==='[data-search-input]'?[input]:[]});
 const window=new N,history={state:{other:'keep'},replaceState(state,t,url){assert.equal(state,history.state);calls++;loc.href=url}};
 const context={URL,URLSearchParams,location:loc,history,document,window,matchMedia:()=>({matches:true}),addEventListener:(t,f)=>window.addEventListener(t,f)};
 vm.runInNewContext(js('site.js'),context);
 return{loc,input,sel,topics,rows,count,reset,groups,window,calls:()=>calls};
}
test('programme search and field survive reload, Back restoration and preserve unrelated query/anchor without adding entries',()=>{
 const page=mount('/programs/?source=campaign#section-1',false);assert.equal(page.calls(),0);
 page.input.value='GNM';page.input.fire('input');page.sel.value='nursing';page.sel.fire('change');
 assert.equal(page.count.textContent,'1 result');assert.equal(page.loc.searchParams.get('q'),'GNM');assert.equal(page.loc.searchParams.get('field'),'nursing');assert.equal(page.loc.hash,'#section-1');assert.equal(page.loc.searchParams.get('source'),'campaign');
 const fresh=mount(page.loc.href,false);assert.equal(fresh.input.value,'GNM');assert.equal(fresh.sel.value,'nursing');assert.deepEqual(fresh.rows.map(r=>r.hidden),[false,true]);
 fresh.loc.search='?field=pharmacy';fresh.window.fire('popstate');assert.equal(fresh.input.value,'');assert.deepEqual(fresh.rows.map(r=>r.hidden),[true,false]);
 fresh.input.value='stale';fresh.window.fire('pageshow');assert.equal(fresh.input.value,'');assert.equal(fresh.calls(),0);
});
test('journal topic and search reconstruct precisely on refresh, with invalid topic harmless',()=>{
 const d=mount('/journal/?q=computer&topic=bogus#section-1',true);assert.equal(d.topics[0].attrs['aria-pressed'],'true');
 d.input.value='';d.input.fire('input');d.topics[1].fire('click');assert.equal(d.loc.searchParams.get('topic'),'Technology');
 const r=mount(d.loc.href,true);assert.equal(r.topics[1].attrs['aria-pressed'],'true');assert.equal(r.count.textContent,'1 article');assert.deepEqual(r.rows.map(x=>x.hidden),[false,true]);
 r.topics[0].fire('click');assert.equal(r.loc.searchParams.has('topic'),false);assert.equal(r.loc.hash,'#section-1');
});

test('clear programme filters restores all rows and removes only search parameters',()=>{
 const d=mount('/programs/?q=GNM&field=nursing&source=guide#section-1',false);
 assert.equal(d.reset.hidden,false);assert.equal(d.reset.disabled,false);
 d.reset.fire('click');assert.equal(d.input.value,'');assert.equal(d.sel.value,'');
 assert.equal(d.reset.disabled,true);assert.equal(d.input.focused,true);
 assert.deepEqual(d.rows.map(x=>x.hidden),[false,false]);assert.equal(d.count.textContent,'2 results');
 assert.equal(d.loc.searchParams.has('q'),false);assert.equal(d.loc.searchParams.has('field'),false);
 assert.equal(d.loc.searchParams.get('source'),'guide');assert.equal(d.loc.hash,'#section-1');
});

test('grouped listing opens matched fields, hides empty groups and restores manual expansion on clear',()=>{
 const d=mount('/programs/',false,true);
 assert.deepEqual(d.groups.map(g=>g.open),[true,false]);
 d.input.value='Drug';d.input.fire('input');
 assert.deepEqual(d.groups.map(g=>g.hidden),[true,false]);assert.equal(d.groups[1].open,true);
 assert.equal(d.groups[1].label.textContent,'1 entry');
 d.input.value='no such result';d.input.fire('input');assert.deepEqual(d.groups.map(g=>g.hidden),[true,true]);
 d.reset.fire('click');assert.deepEqual(d.groups.map(g=>g.hidden),[false,false]);assert.deepEqual(d.groups.map(g=>g.open),[true,false]);
 const fresh=mount('/programs/?q=Drug',false,true);
 assert.deepEqual(fresh.groups.map(g=>g.hidden),[true,false]);assert.equal(fresh.groups[1].open,true);
});
