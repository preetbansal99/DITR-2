// Isolated state/interaction tests. No YouTube access, credentials or third-party packages.
'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assets=path.resolve(__dirname,'../source/learning');
class Node {
  constructor(tag='element'){this.tag=tag;this.attrs={};this.children=[];this.handlers=new Map;this.selectors=new Map;this.hidden=false;this.disabled=false;this.style={setProperty:(k,v)=>this.style[k]=v};this.classList={add:()=>{}};}
  set innerHTML(html){this.html=html;if(!html.includes('data-cinema-stage'))return;
    for(const name of ['stage','play','seek','time','fullscreen','speed','native','source']){
      if(!html.includes('data-cinema-'+name))continue;const n=new Node;this.selectors.set('[data-cinema-'+name+']',n);
      n.hidden=['play','fullscreen'].includes(name);n.disabled=['seek','speed'].includes(name);
    }this.selectors.set('.cinema-controls',Object.assign(new Node,{hidden:true}));this.selectors.set('.cinema-status',new Node);}
  querySelector(s){return this.selectors.get(s)}
  addEventListener(k,f){if(!this.handlers.has(k))this.handlers.set(k,new Set);this.handlers.get(k).add(f)}
  removeEventListener(k,f){this.handlers.get(k)?.delete(f)}
  emit(k){for(const f of this.handlers.get(k)||[])f({target:this})}
  contains(){return false}focus(){} remove(){this.removed=true}
  setAttribute(k,v){this.attrs[k]=v} appendChild(n){this.children.push(n);return n}
  replaceChildren(...nodes){this.children=nodes}
}
function setup({privateBuild=false,query=''}={}){
  const document=new Node;document.documentElement={hasAttribute:k=>privateBuild&&k==='data-private-crop-preview'};document.createElement=tag=>new Node(tag);document.head=new Node;
  const host=new Node; host.requestFullscreen=()=>{document.fullscreenElement=host;document.emit('fullscreenchange');return Promise.resolve()};
  document.exitFullscreen=()=>{document.fullscreenElement=null;document.emit('fullscreenchange');return Promise.resolve()};
  const timers=new Map;let nonce=0;
  const set=(cb,ms,repeat)=>{timers.set(++nonce,{cb,ms,repeat});return nonce};
  const window={location:{origin:'https://example.org',href:'https://example.org/learn/'+query}}; const ctx={window,document,URL,console,Date,Promise, setInterval:(cb,n)=>set(cb,n,true),setTimeout:(cb,n)=>set(cb,n,false),clearInterval:n=>timers.delete(n),clearTimeout:n=>timers.delete(n)};
  for(const f of ['youtube.js','cinema-player.js'])vm.runInNewContext(fs.readFileSync(path.join(assets,f),'utf8'),ctx,{filename:f});
  let callbacks;let count=0, state=-1,pos=5,speed=1, duration=600, played=0,paused=0,destroyed=0;
  const player={getPlayerState:()=>state,getDuration:()=>duration,getCurrentTime:()=>pos,getAvailablePlaybackRates:()=>[.5,1,2],getPlaybackRate:()=>speed,setPlaybackRate:v=>{speed=v},playVideo:()=>{played++},pauseVideo:()=>{paused++},seekTo:v=>{pos=v},destroy:()=>{destroyed++}};
  const YT={Player:class{constructor(frame,{events}){count++;callbacks=events;return player}}};
  const open=(loader=()=>Promise.resolve(YT))=>window.DITRCinema.mount(host,{id:'A4aV_NKUnRU',start:5,title:'Example lecture',source:'Example creator'},loader);
  const get=k=>host.querySelector('[data-cinema-'+k+']');
  const fire=(code)=>{state=code;callbacks.onStateChange({data:code,target:player})};
  const stats=()=>({played,paused,pos,speed,destroyed,count});return {document,host,window,open,get,player,YT,fire,stats,timers,ready:()=>callbacks.onReady({target:player}),err:n=>callbacks.onError({data:n}),status:()=>host.querySelector('.cinema-status').textContent};
}
const flush=()=>new Promise(setImmediate);
test('no provider request on page load, opt-in exact provider and origin; no autoplay or extra centered starter',async()=>{
 const d=setup();assert.equal(d.document.head.children.length,0);
 const close=d.open();await flush();const frame=d.get('stage').children[0],u=new URL(frame.src);
 assert.equal(u.origin,'https://www.youtube-nocookie.com');assert.equal(u.searchParams.get('controls'),'0');assert.equal(u.searchParams.get('enablejsapi'),'1');assert.equal(u.searchParams.get('origin'),'https://example.org');assert.equal(u.searchParams.get('start'),'5');assert.ok(!u.searchParams.has('autoplay'));assert.ok(frame.allow.includes('autoplay'),'delegate API control without requesting autoplay');assert.equal(frame.referrerPolicy,'strict-origin-when-cross-origin');
 assert.equal(d.get('play').hidden,true);d.ready();assert.equal(d.get('play').hidden,false);assert.equal(d.get('seek').disabled,true);assert.equal(d.stats().played,0);close();assert.equal(d.timers.size,0);assert.equal(d.document.handlers.get('fullscreenchange').size,0);
});
test('state follows provider; pause/resume, seek, time, speed, fullscreen and native handoff',async()=>{
 const d=setup();const close=d.open();await flush();d.ready();d.fire(1);
 assert.equal(d.get('play').hidden,false);assert.equal(d.get('play').attrs['aria-label'],'Pause');d.get('play').emit('click');assert.equal(d.stats().paused,1);d.fire(2);d.get('play').emit('click');assert.equal(d.stats().played,1);
 const range=d.get('seek');assert.equal(range.disabled,false);range.value='300';range.emit('input');assert.equal(range.style['--cinema-progress'],'50%');assert.equal(d.get('time').textContent,'5:00 / 10:00');range.emit('change');assert.equal(d.stats().pos,300);
 d.get('speed').value='2';d.get('speed').emit('change');assert.equal(d.stats().speed,2);d.get('fullscreen').emit('click');assert.equal(d.get('fullscreen').attrs['aria-label'],'Exit full screen');d.get('fullscreen').emit('click');assert.equal(d.get('fullscreen').attrs['aria-label'],'Enter full screen');
 d.get('native').emit('click');const url=new URL(d.get('stage').children[0].src);assert.ok(!url.searchParams.has('controls'));assert.ok(!url.searchParams.has('autoplay'));assert.equal(url.searchParams.get('start'),'300');assert.equal(d.host.querySelector('.cinema-controls').hidden,true);assert.equal(d.stats().destroyed,1);assert.equal(d.timers.size,0);close();
});
test('blocked API falls back once to a keyboard-accessible native frame',async()=>{
 const d=setup();const close=d.open(()=>Promise.reject(Error('blocked')));await flush();
 assert.ok(!new URL(d.get('stage').children[0].src).searchParams.has('enablejsapi'));assert.equal(d.get('stage').children[0].title,'Example lecture');
 assert.equal(d.host.querySelector('.cinema-controls').hidden,true);assert.equal(d.get('native').hidden,true);assert.match(d.status(),/standard player/);assert.equal(d.timers.size,0);close();
});
test('no handshake gracefully downgrades; a delayed ready callback cannot revive old controls',async()=>{
 const d=setup();const close=d.open();await flush();const deadline=[...d.timers.values()].find(t=>!t.repeat);deadline.cb();d.ready();
 assert.equal(d.host.querySelector('.cinema-controls').hidden,true);assert.ok(!new URL(d.get('stage').children[0].src).searchParams.has('controls'));assert.equal(d.timers.size,0);close();
});
test('provider prohibits embedding: keeps a visible explanation without an error/reload loop',async()=>{
 const d=setup();const close=d.open();await flush();d.ready();d.err(101);d.err(101);assert.equal(d.stats().destroyed,1);assert.match(d.status(),/another lecture/);assert.equal(d.get('stage').children.length,1);close();
});
test('if lecture is closed while loading, late completion cannot remount or change playback',async()=>{
 const d=setup();let finish;const deferred=new Promise(r=>{finish=r});const close=d.open(()=>deferred);close();finish(d.YT);await flush();
 assert.equal(d.stats().count,0);assert.equal(d.get('stage').children.length,0);assert.equal(d.timers.size,0);assert.equal(d.get('native').handlers.get('click').size,0);
});
test('unsupported custom API methods use standard mode instead of showing dead controls',async()=>{
 const d=setup();const close=d.open();await flush();delete d.player.seekTo;d.ready();assert.equal(d.get('native').hidden,true);assert.match(d.status(),/standard player/);close();
});

test('explicit bottom Play works before first playback and provides a bounded stalled-media message',async()=>{
 const d=setup();const close=d.open();await flush();d.ready();
 assert.equal(d.stats().played,0);d.get('play').emit('click');assert.equal(d.stats().played,1);assert.equal(d.status(),'');
 const watchdog=[...d.timers.values()].find(t=>!t.repeat&&t.ms===4500);assert.ok(watchdog);watchdog.cb();assert.match(d.status(),/hasn’t started/);
 d.fire(1);d.player.getCurrentTime=()=>6;[...d.timers.values()].find(t=>t.repeat).cb();assert.equal(d.status(),'');
 close();assert.equal(d.timers.size,0);
});

test('private deployment defaults to crop with attribution and no framing or native-player switch',async()=>{
 const d=setup({privateBuild:true}),close=d.open();await flush();d.ready();
 assert.equal(d.host.attrs['data-crop-preview'],'true');assert.ok(!d.get('source'));
 const library=fs.readFileSync(path.join(assets,'free-library.js'),'utf8');assert.match(library,/lecture-source-credit/);assert.match(library,/\['YouTube',button\.dataset\.lectureSource\]/);
 assert.ok(!d.get('native'));assert.doesNotMatch(d.host.html,/Full frame|Use standard player|data-cinema-crop/);
 d.get('play').emit('click');d.fire(1);d.get('seek').value='30';d.get('seek').emit('change');assert.equal(d.stats().pos,30);
 const frame=d.get('stage').children[0];d.err(101);assert.equal(d.get('stage').children[0],frame);assert.equal(d.stats().destroyed,0);
 assert.equal(d.host.attrs['data-crop-preview'],'true');assert.match(d.status(),/could not play/);assert.doesNotMatch(d.status(),/standard player/);close();
});
test('a private API error retains the original paused, interactive cropped iframe',async()=>{
 const d=setup({privateBuild:true});const close=d.open(()=>Promise.reject(Error('blocked')));
 const frame=d.get('stage').children[0];await flush();
 assert.equal(d.get('stage').children[0],frame);assert.equal(d.host.attrs['data-crop-preview'],'true');
 assert.match(d.status(),/could not connect/);assert.equal(d.timers.size,0);assert.equal(d.stats().played,0);close();
});
test('a bookmarked comparison URL cannot enable crop in the public edition',async()=>{
 const d=setup({query:'?player-preview=repo-crop'});const close=d.open();await flush();d.ready();
 assert.equal(d.host.attrs['data-crop-preview'],undefined);assert.ok(d.get('native'));close();
});
