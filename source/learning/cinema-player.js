/* DITR Learning. Only load YouTube after a student opens an individual lecture.
   Transport stays outside the provider. Full frame is always the normal mode. */
(() => {
  'use strict';
  const SCRIPT_URL = 'https://www.youtube.com/iframe_api';
  const ICONS = {
    play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
    collapse: '<path d="M4 8h4V4m8 0v4h4M8 20v-4H4m16 0h-4v4"/>'
  };
  const svg = name => '<svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICONS[name]+'</svg>';
  const clock = seconds => {
    const n = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const mins = Math.floor(n/60), sec = String(n%60).padStart(2,'0');
    return mins >= 60 ? Math.floor(mins/60)+':'+String(mins%60).padStart(2,'0')+':'+sec : mins+':'+sec;
  };
  // One provider script per page, including rapid lecture switching. Reject
  // callers after a bounded wait; the next selection may retry on a new connection.
  let apiPromise;
  function loadAPI() {
    if (typeof window.YT?.Player === 'function') return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve,reject)=>{
      const prior=window.onYouTubeIframeAPIReady, script=document.createElement('script');
      let done=false;
      const finish = why => {
        if(done) return; done=true; clearTimeout(timer);
        script.removeEventListener('error',failed);
        if(window.onYouTubeIframeAPIReady===ready) {
          if(prior===undefined) delete window.onYouTubeIframeAPIReady;
          else window.onYouTubeIframeAPIReady=prior;
        }
        if(why) {script.remove();reject(new Error(why));}
        else resolve(window.YT);
      };
      const failed=()=>finish('API unavailable');
      const ready=()=>{finish(typeof window.YT?.Player==='function' ? '' : 'Invalid API');if(typeof prior==='function')prior();};
      const timer=setTimeout(failed,6000);
      window.onYouTubeIframeAPIReady=ready;
      script.async=true;script.src=SCRIPT_URL;script.addEventListener('error',failed,{once:true});
      document.head.appendChild(script);
    }).catch(error=>{apiPromise=undefined;throw error;});
    return apiPromise;
  }
  const makeFrame = (url,title) => {
    const frame=document.createElement('iframe');
    frame.title=title;frame.referrerPolicy='strict-origin-when-cross-origin';
    // Cross-origin API play commands need the autoplay *permission*, even
    // though nothing here requests playback before a real Play click.
    frame.allow=(new URL(url).searchParams.get('enablejsapi')==='1'?'autoplay; ':'')+'encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
    frame.src=url;
    return frame;
  };
  function mount(host,{id,start,title,source=''},load=loadAPI) {
    // Private builds render their design preview; URLs and storage cannot enable
    // the experiment on unmarked production pages. Never replace the preview
    // iframe or un-crop it on a player error; the user can retry the lecture.
    const compare=Boolean(document.documentElement?.hasAttribute('data-private-crop-preview'));
    const url=window.NursepaperYouTube?.embedUrl(id,{start});
    if(!url)throw new TypeError('Invalid lecture identifier');
    host.classList.add('cinema-player');
    host.innerHTML='<div class="cinema-stage" data-cinema-stage></div>'+
      '<div class="cinema-controls" role="group" aria-label="Lecture controls" hidden>'+
      '<button type="button" class="cinema-play" data-cinema-play aria-label="Play" title="Play" hidden>'+svg('play')+'</button>'+
      '<input type="range" class="cinema-seek" data-cinema-seek aria-label="Seek lecture" min="0" max="0" value="0" step="1" disabled>'+
      '<span class="cinema-time" data-cinema-time>0:00 / –:––</span>'+
      '<select class="cinema-speed" data-cinema-speed aria-label="Playback speed" title="Playback speed" disabled><option value="1">1×</option></select>'+
      '<button type="button" class="cinema-fullscreen" data-cinema-fullscreen aria-label="Enter full screen" title="Enter full screen" hidden>'+svg('expand')+'</button></div>'+
      '<div class="cinema-note"><span class="cinema-status" role="status" aria-live="polite"></span>'+
      (compare?'':
        '<button class="cinema-native" data-cinema-native type="button">Use standard player</button>')+'</div>';
    const find=s=>host.querySelector(s);
    const stage=find('[data-cinema-stage]'),controls=find('.cinema-controls'),play=find('[data-cinema-play]'),
      seek=find('[data-cinema-seek]'),caption=find('[data-cinema-time]'),speed=find('[data-cinema-speed]'),
      full=find('[data-cinema-fullscreen]'),status=find('.cinema-status'),standard=find('[data-cinema-native]');
    const listeners=[];
    const listen=(el,event,fn)=>{el.addEventListener(event,fn);listeners.push(()=>el.removeEventListener(event,fn));};
    let player,disposed=false,native=false,ready=false,started=false,scrubbing=false,shownRateList='',
        wait,interval,retryTimer,attemptStart=null,seekHold=0,lastPlay=null,lastFull=null,providerFrame=null;
    if(compare){
      host.setAttribute('data-crop-preview','true');
    }
    const playable=()=>!disposed&&!native&&ready&&player;
    const clearAttempt=()=>{clearTimeout(retryTimer);retryTimer=undefined;attemptStart=null;};
    const clear=()=>{clearTimeout(wait);clearInterval(interval);clearAttempt();wait=interval=undefined;};
    // Never spoof "playing", duration, speeds or restrictions. Provider events
    // and get* methods are the authority for on-screen feedback.
    const paint=(current,duration)=>{
      const known=Number.isFinite(duration)&&duration>0;
      const position=known?Math.max(0,Math.min(duration,Number(current)||0)):0;
      seek.max=String(known?duration:0);seek.value=String(position);
      seek.style.setProperty('--cinema-progress',(known?100*position/duration:0)+'%');
      caption.textContent=clock(position)+' / '+(known?clock(duration):'–:––');
      seek.setAttribute('aria-valuetext',known?clock(position)+' of '+clock(duration):'Duration unavailable');
    };
    function nativeMode(message='Standard player controls are on.',previewMessage='Lecture controls could not connect. Try tapping the video, or reopen this lecture to retry.') {
      if(disposed||native)return;
      native=true; ready=false; clear();
      const hadControlFocus=host.contains(document.activeElement)&&document.activeElement!==providerFrame;
      if(compare){
        controls.hidden=true;status.textContent=previewMessage;
        if(hadControlFocus)providerFrame?.focus({preventScroll:true});
        return;
      }
      // Remember elapsed time when switching modes. Always remain paused after
      // replacement, even if the previous frame had been playing.
      let pos=Number(start)||0;
      try {if(started){const observed=Number(player?.getCurrentTime?.());if(Number.isFinite(observed)&&observed>=0)pos=Math.floor(observed);}}catch{}
      try{player?.destroy?.();}catch{} player=null;
      const src=window.NursepaperYouTube.embedUrl(id,{start:pos});
      providerFrame=makeFrame(src,title);
      stage.replaceChildren(providerFrame);controls.hidden=true;standard.hidden=true;
      status.textContent=message;
      if(hadControlFocus)providerFrame.focus({preventScroll:true});
    }
    function refresh() {
      if(!playable())return;
      try {
        const state=player.getPlayerState(), duration=Number(player.getDuration()),current=Number(player.getCurrentTime());
        if(state===1) started=true;
        const active=state===1||state===3;
        play.hidden=false; // One transport below the unobscured provider frame, never a centered overlay.
        if(attemptStart!==null&&state===1&&current>attemptStart+.2){clearAttempt();status.textContent='';}
        if(lastPlay!==active){
          const label=active?'Pause':'Play';play.title=label;play.setAttribute('aria-label',label);
          play.innerHTML=svg(active?'pause':'play');lastPlay=active;
        }
        const canSeek=started&&Number.isFinite(duration)&&duration>0;
        seek.disabled=!canSeek;
        if(!scrubbing&&Date.now()>=seekHold)paint(current,duration);
        const available=player.getAvailablePlaybackRates?.()||[];
        const rates=available.filter(n=>Number.isFinite(n)&&n>0);
        const list=rates.length?rates:[1],key=list.join(',');
        if(key!==shownRateList){
          shownRateList=key;
          speed.replaceChildren(...list.map(rate=>{
            const opt=document.createElement('option');opt.value=String(rate);opt.textContent=rate+'×';return opt;
          }));
        }
        speed.disabled=rates.length<2||typeof player.setPlaybackRate!=='function';
        const rate=Number(player.getPlaybackRate?.()||1);
        if(list.includes(rate))speed.value=String(rate);
      }catch{nativeMode('Custom controls are unavailable. Use the standard player.');}
    }
    function updateFull() {
      const enabled=typeof host.requestFullscreen==='function'&&document.fullscreenEnabled!==false;
      full.hidden=!enabled;
      const active=document.fullscreenElement===host;
      if(enabled&&active!==lastFull) {
        const label=active?'Exit full screen':'Enter full screen';
        full.title=label;full.setAttribute('aria-label',label);full.innerHTML=svg(active?'collapse':'expand');lastFull=active;
      }
    }
    listen(full,'click',async()=>{
      try{if(document.fullscreenElement===host)await document.exitFullscreen();else await host.requestFullscreen();}
      catch{if(!disposed&&!native)status.textContent=compare?'Full screen is unavailable here.':'Full screen is unavailable here. The standard player may offer it.';}
    });
    listen(document,'fullscreenchange',updateFull);
    if(!compare)listen(standard,'click',()=>nativeMode());
    listen(play,'click',()=>{
      if(!playable())return;
      try{
        if([1,3].includes(player.getPlayerState())){
          clearAttempt();status.textContent='';player.pauseVideo();
        }else{
          clearAttempt();status.textContent='';
          attemptStart=Number(player.getCurrentTime())||0;
          player.playVideo(); // Synchronous, inside the explicit button activation.
          retryTimer=setTimeout(()=>{
            if(!playable()||attemptStart===null)return;
            try{
              const advanced=player.getPlayerState()===1&&Number(player.getCurrentTime())>attemptStart+.2;
              if(advanced||player.getPlayerState()===0){clearAttempt();return;}
              status.textContent=compare?'Playback hasn’t started. Try tapping the video or reopening the lecture.':'Playback hasn’t started. Try Play in the video, or switch to the standard player.';
            }catch{nativeMode('Playback is unavailable. Try the standard player.');}
          },4500);
        }
      }
      catch{nativeMode('Use the standard player to control playback.');}
    });
    listen(seek,'input',()=>{
      if(!playable()||seek.disabled)return;
      scrubbing=true;paint(Number(seek.value),Number(seek.max));
    });
    listen(seek,'change',()=>{
      if(!playable()||seek.disabled)return;
      scrubbing=false;seekHold=Date.now()+600;
      try{player.seekTo(Number(seek.value),true);}catch{nativeMode('Use the standard player to seek.');}
    });
    for(const event of ['blur','pointercancel'])listen(seek,event,()=>{scrubbing=false;});
    listen(speed,'change',()=>{
      if(!playable()||speed.disabled)return;
      try{const rate=Number(speed.value);if(player.getAvailablePlaybackRates().includes(rate))player.setPlaybackRate(rate);}
      catch{nativeMode('Use the standard player to change speed.');}
    });
    status.textContent='Loading lecture…';updateFull();
    const frameUrl=window.NursepaperYouTube.embedUrl(id,{start,apiOrigin:window.location.origin,controls:false});
    const frame=makeFrame(frameUrl,title);
    providerFrame=frame;stage.appendChild(frame);
    function onReady({target}) {
      if(disposed||native)return;
      if(!['getPlayerState','getCurrentTime','getDuration','playVideo','pauseVideo','seekTo'].every(key=>typeof target[key]==='function')) {
        nativeMode('Custom controls are unavailable. Use the standard player.');return;
      }
      player=target;ready=true;clearTimeout(wait);controls.hidden=false;status.textContent='';
      refresh();if(playable())interval=setInterval(refresh,350);
    }
    load().then(YT=>{
      if(disposed||native)return;
      wait=setTimeout(()=>nativeMode('Custom controls are unavailable. Use the standard player.'),6000);
      // Bind the existing privacy-enhanced iframe; no video data is downloaded or rehosted.
      player=new YT.Player(frame,{events:{
        onReady,
        onStateChange:({data})=>{if(disposed||native)return;if(data===1){started=true;if(attemptStart===null)status.textContent='';}refresh();},
        onPlaybackRateChange:refresh,
        onAutoplayBlocked:()=>{if(!disposed&&!native)status.textContent='Tap the video to resume playback.';},
        onError:({data})=>{
          if(disposed||native)return;
          const unavailable=[2,100,101,150,153].includes(Number(data));
          const explanation=unavailable?'YouTube could not play this lecture here. You can select another lecture.':'The enhanced player is unavailable.';
          nativeMode(explanation,explanation);
        }
      }});
    }).catch(()=>nativeMode('Custom controls are unavailable. Use the standard player.'));
    return ()=>{
      if(disposed)return;disposed=true;clear();
      listeners.forEach(off=>off());
      try{player?.destroy?.();}catch{}player=null;
      stage.replaceChildren();
    };
  }
  window.DITRCinema=Object.freeze({mount});
})();
