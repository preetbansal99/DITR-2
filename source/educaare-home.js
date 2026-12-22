/* All links/content are present in the HTML. Enhance local controls only. */
(() => {
  const home=document.querySelector('.eh-home'); if(!home) return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  home.classList.add('eh-js');
  const ticker=home.querySelector('.eh-ticker'),toggle=home.querySelector('[data-eh-ticker-toggle]');
  if(ticker && toggle) {toggle.hidden=false; toggle.addEventListener('click',()=>{
    const off=ticker.toggleAttribute('data-paused');toggle.setAttribute('aria-pressed',String(off));toggle.setAttribute('aria-label',off?'Resume notices':'Pause notices');toggle.textContent=off?'▶':'Ⅱ';
  });}
  home.querySelectorAll('[data-eh-carousel]').forEach(deck=>{
    const slides=Array.from(deck.querySelectorAll('[data-eh-slide]')),bar=deck.querySelector('[data-eh-controls]'); if(slides.length<2||!bar) return;
    let selected=0;
    const render=()=>{slides.forEach((slide,i)=>{slide.hidden=i!==selected;});bar.querySelector('[role=status]').textContent=String(selected+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');};
    bar.querySelectorAll('[data-eh-step]').forEach(button=>button.addEventListener('click',()=>{selected=(selected+Number(button.dataset.ehStep)+slides.length)%slides.length;render();}));
    render();bar.hidden=false;deck.dataset.ready='';
  });
  home.querySelectorAll('[data-eh-switch]').forEach(group=>{
    const buttons=Array.from(group.querySelectorAll('[data-eh-pick]')),images=Array.from(group.querySelectorAll('[data-eh-image]'));
    const select=(i)=>{buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));images.forEach((p,n)=>{p.hidden=n!==i;});};
    buttons.forEach((button,i)=>{button.disabled=false;button.addEventListener('click',()=>select(i));button.addEventListener('focus',()=>select(i));button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select(i);});});
  });
  if(reduced.matches)return;
  const title=home.querySelector('.eh-hero h1');
  if(title){let full=title.textContent.trim();title.setAttribute('aria-label',full);title.replaceChildren();full.split(/\s+/).forEach((word,i)=>{if(i)title.append(' ');const part=document.createElement('span');part.className='eh-word';part.setAttribute('aria-hidden','true');part.style.setProperty('--i',i);part.textContent=word;title.append(part);});}
  if(!('IntersectionObserver' in window))return;
  const io=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add('eh-enter');io.unobserve(entry.target);}}},{threshold:.2});
  home.querySelectorAll('.eh-rise').forEach(el=>io.observe(el));
})();
