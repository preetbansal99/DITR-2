(() => {
  'use strict';
  const app=document.getElementById('app');

  const icons={
    mark:'<path d="M3 12h5l3-6 3 12 2.5-6H21"/>',
    chevron:'<path d="m9 18 6-6-6-6"/>'
  };
  const ic=(n,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(icons[n]||'')+'</svg>';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const screen=()=>location.hash==='#programmes'?'/':location.hash.replace(/^#/,'')||'/';
  const routeTo=(path,replace=false)=>{
    if(replace){history.replaceState(history.state,'','#'+path);render(true);}
    else if(screen()===path){render(true);}
    else location.hash=path;
  };
  const brand=()=>'<a class="ditr-brand" href="/" aria-label="DITR institute home"><span class="ditr-lockup"><img src="./brand/ditr-official-logo.png" alt="DITR" width="676" height="209"></span></a>';
  const cta=(label,href)=>'<a class="btn secondary" href="'+href+'">'+esc(label)+'</a>';
  const header=(isBooks=false)=>'<header class="ditr-mast"><div class="ditr-mast-inner">'+brand()+'<a class="study-mark" href="#/courses">Learning</a><nav aria-label="Learning navigation"><a class="mast-link institute-link" href="/">Institute</a><a class="mast-link" href="#/courses"'+(!isBooks?' aria-current="true"':'')+'>Courses</a><a class="mast-link" href="#/books"'+(isBooks?' aria-current="true"':'')+'>Books</a></nav></div></header>';
  const footer=()=>'<footer class="study-footer"><a href="/" class="footer-wordmark" aria-label="DITR institute home">DITR<span>India</span></a><nav aria-label="Footer"><a href="/">Institute</a><a href="#/courses">Study courses</a><a href="#/books">Books</a></nav></footer>';
  const library=window.NursepaperFreeLibrary;
  // Public curricula are independent of the four sample courses and their saved progress.
  const curricula=[
    ['gnm','GNM','Years 1–3','cross','cobalt'],
    ['bsc','B.Sc. Nursing','Semesters 1–8','pulse','lilac'],
    ['mlt','DMLT / BMLT','Diploma years & degree semesters','lab','mint'],
    ['dpharm','D.Pharm','Years 1–2 & practical training','capsule','peach']
  ];
  const pictures={gnm:'nursing.webp',bsc:'nursing.webp',mlt:'laboratory.webp',dpharm:'pharmacy.webp'};
  const programmeCards=()=>'<div class="study-index">'+curricula.map(([id,name,details])=>
    '<a class="study-row" href="#/courses/'+id+'"><span class="study-photo"><img loading="lazy" decoding="async" src="./brand/'+pictures[id]+'" alt=""></span>'+
    '<span class="study-row-text"><h2>'+esc(name)+'</h2><small>'+esc(details)+'</small></span><span class="study-open" aria-hidden="true">'+ic('chevron',18)+'</span></a>').join('')+'</div>';
  function coursesHub(){
    return header()+'<main id="main" tabindex="-1" class="study-hub"><section class="study-hero"><img class="study-hero-image" src="./brand/nursing.webp" alt="" fetchpriority="high">'+
      '<div class="study-hero-copy"><p class="study-kicker">DITR Learning</p><h1>Study courses</h1><p>Lectures, notes and books for nursing, lab technology and pharmacy.</p></div></section>'+
      '<section id="programmes" tabindex="-1" class="study-index-wrap" aria-label="Study programmes">'+programmeCards()+'</section></main>';
  }
  // Store scroll on the existing entry, never as another navigation. Timers
  // capture their original URL, so a late scroll cannot overwrite the next page.
  let scrollTimer;
  function rememberScroll(){
    const y=Math.max(0,window.scrollY||0),old=history.state||{};
    if(old.ditrStudyScroll!==y)history.replaceState({...old,ditrStudyScroll:y},'');
  }
  window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);const at=location.href;scrollTimer=setTimeout(()=>{if(location.href===at)rememberScroll();},160);},{passive:true});
  window.addEventListener('pagehide',rememberScroll);
  app.addEventListener('click',rememberScroll,true);
  function render(focus=false){
    const restoreY=history.state?.ditrStudyScroll;
    const path=screen();
    // Retire the sample workspace without breaking bookmarks.
    const retired=/^\/(?:login|dashboard)$/.test(path)||/^\/course\/(?:nursing-foundations|community-health|anatomy-physiology|medical-surgical)$/.test(path)||/^\/lesson\/(?:nursing-foundations|community-health|anatomy-physiology|medical-surgical)\/[123]$/.test(path);
    if(retired){routeTo('/courses',true);return;}
    const resources=library?.routeAt(path);
    if(resources&&!resources.isCourse&&!resources.isBooks){routeTo('/courses'+(resources.programme?'/'+resources.programme:''),true);return;}
    const lastProgramme=resources&&app.querySelector('[data-library-entry]')?.getAttribute('data-library-entry');
    let view;
    if(path==='/')view=coursesHub();
    else if(path==='/courses')view=coursesHub();
    else if(resources)view=header(resources.isBooks)+'<main id="main" tabindex="-1" class="library-page wrap" data-resource-library></main>';
    if(!view)view=header()+'<main id="main" tabindex="-1" class="wrap missing"><h1>Page not found</h1>'+cta('Return home','#/')+'</main>';
    window.NursepaperMotion?.disconnect();
    library?.unmount(app.querySelector('[data-resource-library]'));
    app.innerHTML=view+footer();
    if(resources)library.mount(app.querySelector('[data-resource-library]'),resources,lastProgramme);
    if(focus)document.getElementById('main')?.focus({preventScroll:true});
    if(Number.isFinite(restoreY)){
      const at=location.href;requestAnimationFrame(()=>{if(at===location.href)window.scrollTo({top:restoreY,behavior:'instant'});});
    }else if(focus)window.scrollTo({top:0,behavior:'instant'});
    window.NursepaperMotion?.connect(app);
    if(location.hash==='#programmes'){
      window.NursepaperMotion?.showProgrammes();
      const section=document.getElementById('programmes');
      section?.focus({preventScroll:true});
      section?.scrollIntoView({behavior:'instant'});
    }
    const h=app.querySelector('h1');
    document.title=(path==='/'?'Study courses | DITR Learning':(h?.textContent.trim()||'Study courses')+' | DITR Learning');
  }
  app.addEventListener('focusin',e=>{
    const link=e.target.closest('.landing a');
    if(!link)return;
    if(link.closest('#programmes'))window.NursepaperMotion?.showProgrammes();
    const mast=app.querySelector('.landing-top');
    if(mast&&link.getBoundingClientRect().top<mast.getBoundingClientRect().bottom){
      link.scrollIntoView({block:'center',behavior:'instant'});
    }
  });
  document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();document.getElementById('main')?.focus();});
  window.addEventListener('hashchange',()=>render(true));
  render();
})();
