const {test}=require('node:test');
const assert=require('node:assert/strict');
const {connect}=require('../../dist/learn/youtube-controls.js');
const {embedUrl}=require('../../dist/learn/youtube.js');
class Field extends EventTarget{
 setAttribute(name,value){this[name]=value}
 getAttribute(name){return this[name]??null}
 replaceChildren(...children){this.options=children}
 emit(name){this.dispatchEvent(new Event(name))}
}
test('timeline and speed use official IFrame methods and dispose on close',async()=>{
 const records=[];
 let t=46, rate=1, state=1;
 class Player{
  constructor(frame,{events}){this.events=events;setImmediate(()=>events.onReady({target:this}))}
  getDuration(){return 125}
  getCurrentTime(){return t}
  getAvailablePlaybackRates(){return [0.75,1,1.25,1.5,2]}
  getPlaybackRate(){return rate}
  getPlayerState(){return state}
  pauseVideo(){state=2;records.push(['pause']);this.events.onStateChange({data:state})}
  playVideo(){state=1;records.push(['play']);this.events.onStateChange({data:state})}
  seekTo(s,allow){t=s;records.push(['seek',s,allow])}
  setPlaybackRate(r){rate=r;records.push(['speed',r]);this.events.onPlaybackRateChange()}
  destroy(){records.push(['destroy'])}
 }
 const prior=global.Option;global.Option=class{constructor(text,value){this.text=text;this.value=value}};
 const fields=Object.fromEntries(['range','speed','time','status','play','skip'].map(x=>[x,new Field()]));
 const cleanup=connect({isConnected:true},fields,async()=>({Player}));
 try{
  await new Promise(resolve=>setImmediate(()=>setImmediate(resolve)));
  assert.equal(fields.range.disabled,false);
  assert.equal(fields.range.max,'125');
  assert.equal(fields.time.textContent,'0:46 / 2:05');
  fields.range.value='67';fields.range.emit('input');fields.range.emit('change');
  fields.speed.value='1.5';fields.speed.emit('change');
  assert.equal(fields.speed.options.length,5);
  assert.equal(fields.play.textContent,'Pause');
  fields.play.emit('click');
  assert.equal(fields.play.textContent,'Play');
  fields.play.emit('click');
  fields.skip.emit('click');fields.skip.emit('click');
  fields.range.value='122';fields.range.emit('change');fields.skip.emit('click');
  assert.deepEqual(records,[['seek',67,true],['speed',1.5],['pause'],['play'],['seek',77,true],['seek',87,true],['seek',122,true],['seek',125,true]]);
 }finally{cleanup();global.Option=prior}
 assert.equal(records.at(-1)[0],'destroy');
});
test('closing before the script resolves prevents attaching a stale player',async()=>{
 let release,calls=0;
 const fields=Object.fromEntries(['range','speed','time','status'].map(x=>[x,new Field()]));
 const dispose=connect({isConnected:true},fields,()=>new Promise(r=>release=r));
 dispose();release({Player:class{constructor(){calls++}}});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,0);
});
test('minimal embed uses an exact API origin and disables native controls',()=>{
 const u=new URL(embedUrl('xVEHxsMiPHw',{controls:false,apiOrigin:'https://example.test',start:14}));
 assert.equal(u.searchParams.get('controls'),'0');
 assert.equal(u.searchParams.get('enablejsapi'),'1');
 assert.equal(u.searchParams.get('origin'),'https://example.test');
 assert.equal(u.searchParams.get('start'),'14');
 assert(!new URL(embedUrl('xVEHxsMiPHw',{apiOrigin:'https://example.test/?spoof=1'})).searchParams.has('origin'));
});
test('autoplay block retries muted once while visible and lets students unmute',async()=>{
 const records=[];let events,playState=-1,muted=false;
 const fields=Object.fromEntries(['range','speed','time','status','sound'].map(x=>[x,new Field()]));
 fields.autoRequested=true;
 fields.canAutoplay=()=>true;
 fields.revealNative=()=>records.push('fallback');
 class Player{
  constructor(frame,opts){events=opts.events;setImmediate(()=>events.onReady({target:this}));Player.active=this}
  getDuration(){return 100}
  getAvailablePlaybackRates(){return [1]}
  getPlaybackRate(){return 1}
  getCurrentTime(){return 0}
  getPlayerState(){return -1}
  isMuted(){return muted}
  mute(){records.push('mute');muted=true}
  unMute(){records.push('unmute');muted=false}
  playVideo(){records.push('play')}
  destroy(){}
 }
 const cleanup=connect({isConnected:true},fields,async()=>({Player}));
 try{
  const prior=global.Option;global.Option=class{};
  try{await new Promise(resolve=>setImmediate(()=>setImmediate(resolve)));}finally{global.Option=prior}
  events.onAutoplayBlocked({target:Player.active});
  assert.deepEqual(records,['mute','play']);
  assert.equal(fields.sound.hidden,true);
  events.onAutoplayBlocked({target:Player.active});
  assert.deepEqual(records,['mute','play','fallback']);
  fields.sound.emit('click');assert.equal(fields.sound.hidden,true);
 }finally{cleanup();}
});
test('initial autoplay mutes before requesting play, without waiting for a block',async()=>{
 const calls=[];
 const fields=Object.fromEntries(['range','speed','time','status','sound'].map(x=>[x,new Field()]));
 Object.assign(fields,{autoRequested:true,startMuted:true,canAutoplay:()=>true});
 class Player{
  constructor(frame,{events}){setImmediate(()=>events.onReady({target:this}))}
  getDuration(){return 0}
  getAvailablePlaybackRates(){return []}
  getPlaybackRate(){return 1}
  getPlayerState(){return -1}
  isMuted(){return calls.includes('mute')}
  mute(){calls.push('mute')}
  playVideo(){calls.push('play')}
  destroy(){}
 }
 const dispose=connect({isConnected:true},fields,async()=>({Player}));
 try{
  await new Promise(resolve=>setImmediate(()=>setImmediate(resolve)));
  assert.deepEqual(calls,['mute','play']);
  assert.equal(fields.sound.hidden,true);
 }finally{dispose();}
});
test('crop waits for the media clock instead of trusting a playing event',async()=>{
 const eventsSeen=[];let events,state=1,current=0;
 const fields=Object.fromEntries(['range','speed','time','status'].map(x=>[x,new Field()]));
 fields.setNativeTap=value=>eventsSeen.push(value);
 class Player{
  constructor(frame,opt){events=opt.events;setImmediate(()=>events.onReady({target:this}))}
  getDuration(){return 120}
  getAvailablePlaybackRates(){return []}
  getPlaybackRate(){return 1}
  getPlayerState(){return state}
  getCurrentTime(){return current}
  destroy(){}
 }
 const cleanup=connect({isConnected:true},fields,async()=>({Player}));
 try{
  await new Promise(r=>setImmediate(()=>setImmediate(r)));
  events.onStateChange({data:1});
  assert.deepEqual(eventsSeen,[]);
  current=.35;events.onPlaybackRateChange();
  assert.deepEqual(eventsSeen,[false]);
  state=3;events.onStateChange({data:3});
  assert.deepEqual(eventsSeen,[false,true]);
  assert.equal(fields.range.disabled,false);
 }finally{cleanup();}
});
