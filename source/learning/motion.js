// Original, dependency-free adaptation of the Aiora/Practice/Zentivo patterns.
(() => {
  'use strict';
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const mouse = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  const settled = new WeakSet();
  let stop = () => {}, jump = () => {}, currentRoot = null;
  function connect(root) {
    disconnect();
    currentRoot = root;
    const hero = root.querySelector('.hero');
    if (!hero) return;
    const art = hero.querySelector('.hero-art');
    const workbook = art.querySelector('img');
    const header = root.querySelector('.landing-top');
    const section = root.querySelector('.programmes');
    const entries = Array.from(hero.querySelector('.hero-copy').children).filter(el=>!el.classList.contains('hero-actions')).concat(workbook);
    const headingGroup = section.querySelector('.section-top');
    let frame = 0, trailFrame = 0, lastPoint = null;
    let skipReveal = settled.has(section), range = null, lastReveal = null;
    jump = () => { skipReveal=true; settled.add(section); clearReveal(); };
    if (!media || media.matches) return;
    const effects = new AbortController(), options = {signal:effects.signal};
    const show = (el, delay) => {
      el.style.setProperty('--enter-delay',delay+'ms');
      el.classList.add('hero-enter');
      const settle = () => el.classList.remove('hero-enter');
      el.addEventListener('animationend',settle,{...options,once:true});
      el.addEventListener('focusin',settle,{...options,once:true});
    };
    if (window.scrollY < 32) entries.forEach((el,i) => show(el,i===entries.length-1?100:i*85));
    function clearReveal() {
      for (const prop of ['--heading-y','--heading-alpha','--intro-y','--intro-alpha']) {
        headingGroup.style.removeProperty(prop);
      }
    }
    function place() {
      frame = 0;
      const rawY = window.scrollY, height = window.innerHeight;
      const distance = window.innerWidth<=740 ? 12 : 16;
      const total = Math.max(0,document.documentElement.scrollHeight-height);
      const y = Math.max(0,Math.min(total,rawY));
      const drift = clamp(y / Math.max(300,art.offsetHeight));
      if (!skipReveal && range===null) {
        range = getRange(headingGroup.getBoundingClientRect().top+rawY,height,total);
      }
      header.style.setProperty('--read',(total>0 ? y/total : 0).toFixed(3));
      art.style.setProperty('--paper-shift',(drift*13).toFixed(2)+'px');
      art.style.setProperty('--paper-scale',(1+drift*.078).toFixed(4));
      if (skipReveal) return;
      if (!range) { if(lastReveal!==null) clearReveal(); lastReveal=null; return; }
      const p = clamp((y-range[0])/(range[1]-range[0]));
      if (p === lastReveal) return;
      lastReveal = p;
      if (p >= 1) { clearReveal(); return; }
      // A small overlap, not wall-clock easing: reverse and pause follow the finger.
      const q = clamp((p-.15)/.85);
      headingGroup.style.setProperty('--heading-y',((1-p)*distance).toFixed(2)+'px');
      headingGroup.style.setProperty('--heading-alpha',(.64+p*.36).toFixed(3));
      headingGroup.style.setProperty('--intro-y',((1-q)*7).toFixed(2)+'px');
      headingGroup.style.setProperty('--intro-alpha',(.90+q*.10).toFixed(3));
    }
    const refresh = () => { if (!frame) frame = requestAnimationFrame(place); };
    window.addEventListener('scroll',refresh,{...options,passive:true});
    const remeasure = () => { range=null; lastReveal=NaN; refresh(); };
    window.addEventListener('resize',remeasure,{...options,passive:true});
    window.addEventListener('pageshow',remeasure,options);
    workbook.addEventListener('load',remeasure,{...options,once:true});
    refresh();
    let canvas, ctx;
    const pixels = [];
    if (mouse?.matches) {
      canvas = document.createElement('canvas');
      canvas.className = 'motion-trail'; canvas.setAttribute('aria-hidden','true');
      ctx = canvas.getContext('2d');
      if (ctx) {
        art.appendChild(canvas);
        art.addEventListener('pointermove',sample,{...options,passive:true});
        art.addEventListener('pointerleave',()=>{lastPoint=null;},options);
        document.addEventListener('visibilitychange',()=>{ if(document.hidden) clear(); },options);
      }
    }
    function sample(e) {
      if (e.pointerType !== 'mouse' || document.hidden) return;
      const rect = art.getBoundingClientRect();
      if (e.clientY >= rect.bottom) return;
      const w = art.clientWidth, h = art.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width=w; canvas.height=h; pixels.length=0; lastPoint=null;
      }
      const now = performance.now(), x=e.clientX-rect.left, y=e.clientY-rect.top;
      const from = lastPoint ?? {x,y};
      const distance = Math.hypot(x-from.x,y-from.y);
      if (lastPoint && distance < 6) return;
      const n = Math.min(8,Math.max(1,Math.floor(distance/7)));
      for(let i=1;i<=n;i++){
        const f=i/n, shift=(i%3-1)*4;
        pixels.push({x:snap(from.x+(x-from.x)*f+shift),y:snap(from.y+(y-from.y)*f-shift),born:now});
      }
      if (pixels.length > 50) pixels.splice(0,pixels.length-50);
      lastPoint={x,y};
      if (!trailFrame) trailFrame=requestAnimationFrame(paint);
    }
    function snap(n){return Math.round(n/4)*4;}
    function paint(now) {
      trailFrame=0;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      while (pixels.length && now-pixels[0].born>=440) pixels.shift();
      for (const p of pixels) {
        ctx.fillStyle='rgba(36,72,175,'+(clamp(1-(now-p.born)/440)*.43)+')';
        ctx.fillRect(p.x,p.y,4,4);
      }
      if (pixels.length) trailFrame=requestAnimationFrame(paint);
    }
    function clear(){
      if(trailFrame) cancelAnimationFrame(trailFrame);
      trailFrame=0; pixels.length=0; lastPoint=null;
      if (ctx && canvas) ctx.clearRect(0,0,canvas.width,canvas.height);
    }
    stop = () => {
      effects.abort(); cancelAnimationFrame(frame); clear(); canvas?.remove();
      entries.forEach(el=>el.classList.remove('hero-enter'));
      clearReveal();
      header.style.removeProperty('--read');
      art.style.removeProperty('--paper-shift'); art.style.removeProperty('--paper-scale');
    };

  }
  function getRange(top,height,total) {
    const start = Math.max(0,top-height*.94);
    const end = Math.min(total-2,top-height*.58);
    return end-start>=72 ? [start,end] : false;
  }
  function clamp(n){return Math.max(0,Math.min(1,n));}
  function disconnect(){ stop(); stop=()=>{}; jump=()=>{}; currentRoot=null; }
  for (const query of [media,mouse]) query?.addEventListener?.('change',()=>{ if(currentRoot) connect(currentRoot); });
  window.NursepaperMotion = Object.freeze({connect,disconnect,showProgrammes:()=>jump()});
})();
