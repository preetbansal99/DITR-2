(() => {
  'use strict';
  let apiPromise;
  function loadApi(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(apiPromise)return apiPromise;
    apiPromise=new Promise((resolve,reject)=>{
      const previous=window.onYouTubeIframeAPIReady;
      const script=document.createElement('script');
      const finish=(err)=>{
        clearTimeout(timer);
        if(window.onYouTubeIframeAPIReady===ready)window.onYouTubeIframeAPIReady=previous;
        if(err){script.remove();reject(err);}
        else resolve(window.YT);
      };
      const ready=()=>{finish();if(typeof previous==='function')previous();};
      const timer=setTimeout(()=>finish(new Error('Player API did not load')),8000);
      window.onYouTubeIframeAPIReady=ready;
      script.src='https://www.youtube.com/iframe_api';
      script.async=true;
      script.addEventListener('error',()=>finish(new Error('Player API unavailable')),{once:true});
      document.head.appendChild(script);
    }).catch(err=>{apiPromise=undefined;throw err;});
    return apiPromise;
  }
  const clock=seconds=>{
    const n=Math.max(0,Math.floor(seconds)||0);
    const min=Math.floor(n/60), sec=String(n%60).padStart(2,'0');
    return min<60?min+':'+sec:Math.floor(min/60)+':'+String(min%60).padStart(2,'0')+':'+sec;
  };
  function connect(frame,{range,speed,time,status,play,skip,sound,autoRequested=false,startMuted=false,canAutoplay=()=>false,revealNative,setNativeTap},api=loadApi){
    let player, timer, delay, resumeWait, disposed=false, ratesKey='', seekingUntil=0, scrubbing=false;
    let pendingAuto=autoRequested, retriedMuted=false, started=false, advancing=false, lastTime=null, progressWatch;
    function paint(value,total){
      time.textContent=clock(value)+' / '+clock(total);
      range.setAttribute('aria-valuetext',clock(value)+' of '+clock(total));
    }
    function refresh(){
      if(disposed||!player)return;
      const duration=Number(player.getDuration());
      const hasDuration=Number.isFinite(duration)&&duration>0;
      range.disabled=!hasDuration;
      if(play){
        const isPlaying=player.getPlayerState()===1||player.getPlayerState()===3;
        const label=isPlaying?'Pause':'Play';
        play.disabled=false;
        if(play.getAttribute('aria-label')!==label){
          play.textContent=label;
          play.setAttribute('aria-label',label);
        }
      }
      if(skip)skip.disabled=!hasDuration;
      if(sound)sound.hidden=!started||!player.isMuted();
      if(hasDuration){
        const mediaTime=player.getCurrentTime()||0;
        if(player.getPlayerState?.()===1&&setNativeTap&&Date.now()>=seekingUntil){
          if(lastTime===null)lastTime=mediaTime;
          if(!advancing&&mediaTime>lastTime+.15){
            advancing=true;clearTimeout(progressWatch);status.textContent='';setNativeTap(false);
          }
        }
        range.max=String(duration);
        if(!scrubbing&&Date.now()>=seekingUntil){
          range.value=String(Math.max(0,Math.min(duration,player.getCurrentTime()||0)));
          paint(Number(range.value),duration);
        }
      }
      const rates=(player.getAvailablePlaybackRates()||[]).filter(r=>Number.isFinite(r)&&r>0);
      const key=rates.join(',');
      if(ratesKey!==key){
        ratesKey=key;
        speed.replaceChildren(...(rates.length?rates:[1]).map(rate=>new Option(rate+'×',String(rate))));
      }
      speed.disabled=rates.length<2;
      speed.title=speed.disabled?'This video does not offer multiple speeds.':'';
      const current=String(player.getPlaybackRate()||1);
      if(rates.map(String).includes(current))speed.value=current;
    }
    const preview=()=>{scrubbing=true;paint(Number(range.value),Number(range.max));};
    const seek=()=>{
      if(!player||range.disabled)return;
      scrubbing=false;
      seekingUntil=Date.now()+800;
      player.seekTo(Number(range.value),true);
      paint(Number(range.value),Number(range.max));
    };
    const cancel=()=>{scrubbing=false;};
    const togglePlay=()=>{
      if(!player||play.disabled)return;
      const state=player.getPlayerState();
      pendingAuto=false;
      clearTimeout(resumeWait);
      if(state===1||state===3){player.pauseVideo();return;}
      player.playVideo();
      resumeWait=setTimeout(()=>{
        if(!disposed&&![1,3].includes(player.getPlayerState())&&!status.textContent)
          {status.textContent='If playback doesn’t start, tap the video or open it on YouTube.';setNativeTap?.(true);}
      },3500);
    };
    const skipForward=()=>{
      if(!player||skip.disabled)return;
      const current=Date.now()<seekingUntil?Number(range.value):player.getCurrentTime();
      range.value=String(Math.min(Number(range.max),Math.max(0,current||0)+10));
      seek();
    };
    const enableSound=()=>{
      if(!player)return;
      player.unMute();
      refresh();
    };
    const requireTap=()=>{
      status.textContent='Video hasn’t started. Tap Play in the video or open it on YouTube.';
      revealNative?.();
      setNativeTap?.(true);
    };
    const tryMuted=target=>{
      if(disposed||started)return false;
      if(!retriedMuted&&pendingAuto&&canAutoplay()){
        retriedMuted=true;
        target.mute();
        target.playVideo();
        return true;
      }
      pendingAuto=false;
      requireTap();
      return false;
    };
    const changeRate=()=>{
      if(!player||speed.disabled)return;
      const rate=Number(speed.value);
      if(player.getAvailablePlaybackRates().includes(rate))player.setPlaybackRate(rate);
    };
    const fail=message=>{
      if(disposed)return;
      clearTimeout(delay);
      clearTimeout(resumeWait);
      clearTimeout(progressWatch);
      clearInterval(timer);
      status.textContent=message;
      revealNative?.();
      setNativeTap?.(true);
      if(play)play.disabled=true;
      if(skip)skip.disabled=true;
      if(sound)sound.hidden=true;
      range.disabled=true;
      speed.disabled=true;
    };
    sound?.addEventListener('click',enableSound);
    play?.addEventListener('click',togglePlay);
    skip?.addEventListener('click',skipForward);
    range.addEventListener('input',preview);
    range.addEventListener('change',seek);
    range.addEventListener('pointercancel',cancel);
    range.addEventListener('blur',cancel);
    speed.addEventListener('change',changeRate);
    api().then(YT=>{
      if(disposed||!frame.isConnected)return;
      delay=setTimeout(()=>fail('Controls unavailable. Use the original YouTube link if needed.'),8000);
      player=new YT.Player(frame,{events:{
        onReady:({target})=>{
          if(disposed)return;
          clearTimeout(delay);
          player=target;status.textContent='';
          refresh();
          timer=setInterval(refresh,350);
          // iOS can reject an unmuted request before the iframe handshake completes.
          // Request mute first, then play, while the newly opened player is visible.
          if(pendingAuto&&startMuted&&!retriedMuted&&canAutoplay()&&target.getPlayerState()!==1){
            if(tryMuted(target))resumeWait=setTimeout(()=>{if(!started){pendingAuto=false;requireTap();}},4500);
          }else if(pendingAuto&&!retriedMuted&&target.getPlayerState()!==1){
            resumeWait=setTimeout(()=>{
              if(!started&&pendingAuto&&tryMuted(target)){
                resumeWait=setTimeout(()=>{if(!started){pendingAuto=false;requireTap();}},3000);
              }
            },2200);
          }
        },
        onStateChange:({data})=>{
          if(disposed)return;
          if(data===1){
            started=true;pendingAuto=false;clearTimeout(resumeWait);status.textContent='';
            if(setNativeTap){
              clearTimeout(progressWatch);
              progressWatch=setTimeout(()=>{if(!disposed&&!advancing)requireTap();},4500);
            }
          }else if(data===0||data===2||data===3||data===5){
            advancing=false;lastTime=null;clearTimeout(progressWatch);setNativeTap?.(true);
          }
          refresh();
        },
        onAutoplayBlocked:({target})=>{
          if(disposed)return;
          clearTimeout(resumeWait);
          if(started){requireTap();return;}
          if(tryMuted(target)){
            resumeWait=setTimeout(()=>{if(!started){pendingAuto=false;requireTap();}},3000);
          }
        },
        onPlaybackRateChange:refresh,
        onError:()=>fail('This video couldn’t play here. Open it on YouTube.')
      }});
    }).catch(()=>fail('Controls unavailable. Use the original YouTube link if needed.'));
    return ()=>{
      disposed=true;clearInterval(timer);clearTimeout(delay);clearTimeout(resumeWait);clearTimeout(progressWatch);
      sound?.removeEventListener('click',enableSound);
      play?.removeEventListener('click',togglePlay);
      skip?.removeEventListener('click',skipForward);
      range.removeEventListener('input',preview);
      range.removeEventListener('change',seek);
      range.removeEventListener('pointercancel',cancel);
      range.removeEventListener('blur',cancel);
      speed.removeEventListener('change',changeRate);
      player?.destroy();
    };
  }
  const ui=Object.freeze({connect});
  if(typeof window!=='undefined')window.NursepaperYouTubeControls=ui;
  if(typeof module!=='undefined'&&module.exports)module.exports=ui;
})();
