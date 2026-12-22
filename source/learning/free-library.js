(() => {
  'use strict';
  const programmes = [
    ['gnm','GNM'],['bsc','B.Sc. Nursing'],['mlt','DMLT / BMLT'],['dpharm','D.Pharm']
  ];
  const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const numeric = new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  const disposers=new WeakMap();
  const unmount=root=>disposers.get(root)?.();
  function url(value) {
    try {const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}
  }
  function videoId(value) {
    try {
      const u=new URL(value);
      if(u.protocol!=='https:'||u.username||u.password)return '';
      const candidate=u.hostname==='youtu.be'?u.pathname.slice(1):['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)&&u.pathname==='/watch'?u.searchParams.get('v'):'';
      return /^[A-Za-z0-9_-]{11}$/.test(candidate||'')?candidate:'';
    }catch{return '';}
  }
  const tag=(role,text)=>'<span class="'+role+'">'+esc(text)+'</span>';
  const icon=(d)=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
  const shapes={
    gnm:'M2 12h5l3-6 4 12 3-6h5',
    bsc:'M3 9l9-4 9 4-9 4-9-4zm4 2v6c2 1 3 2 5 2s3-1 5-2v-6',
    mlt:'M9 3h6M10 3v7l-4 7a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-7V3M8 15h8',
    dpharm:'M7 17a4 4 0 0 1-1-6l5-5a4.2 4.2 0 0 1 6 6l-5 5a4 4 0 0 1-5 0zm2-9 7 7'
  };
  const symbol=key=>icon(shapes[key]||shapes.gnm);
  // Named entries point to the real library, not the smaller demo catalogue.
  const programmePath=(id,isBooks=false)=>(isBooks?'/books':'/library')+(id?'?programme='+id:'');
  // A course selection is shareable. Never infer a unit number from a reading's title.
  const unitKey=row=>row.unit?String(row.unit):'topic:'+row.title;
  const topicTitle=title=>title==='Subject playlist'?'Subject overview':title;
  const unitLabel=key=>key.startsWith('topic:')?topicTitle(key.slice(6)):'Unit '+key;
  function coursePath({program,stage,subject,unit},books){
    const params=[];
    if(stage)params.push('stage='+encodeURIComponent(stage));
    if(subject)params.push('subject='+encodeURIComponent(subject));
    if(unit)params.push('unit='+encodeURIComponent(unit));
    return '/courses/'+program+(books?'/books':'')+(params.length?'?'+params.join('&'):'');
  }
  function baselineRoute(path){
    const course=/^\/courses\/([a-z]+)(\/books)?(?:\?([^#]+))?$/.exec(path);
    if(course&&programmes.some(([id])=>id===course[1])){
      const params=new URL('https://localhost/?'+(course[3]||'')).searchParams;
      if([...params.keys()].some(key=>!['stage','subject','unit'].includes(key)||params.getAll(key).length!==1||!params.get(key)))return;
      const programme=course[1],subject=params.get('subject')||'';
      let unit=params.get('unit')||'';
      let stage=params.get('stage')||'';
      const data=window.NursepaperFreeData;
      const alias=data?.legacyUnitAliases?.find(a=>a.program===programme&&a.stage===stage&&a.subject===subject&&a.oldUnit===unit);
      if(alias)unit=alias.unit;
      if(unit&&(!stage||!subject))return;
      if(stage&&!data?.standards?.[programme]?.stages?.includes(stage))return;
      if(subject){
        // Older bookmarks may select a subject across years. Only infer a unique stage.
        const matching=data?.rows?.filter(r=>r.program===programme&&(!stage||r.stage===stage)&&r.subject===subject&&(!unit||unitKey(r)===unit));
        if(!matching?.length)return;
        if(!stage&&matching.every(r=>r.stage===matching[0].stage))stage=matching[0].stage;
      }
      return {isCourse:true,isBooks:!!course[2],programme,stage,subject,unit};
    }
    const isBooks=path==='/books'||path.startsWith('/books?programme=');
    const programme=programmes.find(([id])=>programmePath(id,isBooks)===path)?.[0];
    if(programme||path===programmePath('',isBooks))return {isBooks,programme};
  }
  // Only UI selections are encoded; no arbitrary external video IDs or URLs are loaded.
  // Keep the legacy route objects identical when optional selections are absent.
  function routeAt(path){
    const split=path.indexOf('?');
    if(split<0)return baselineRoute(path);
    const head=path.slice(0,split);
    const q=new URL('https://localhost/?'+path.slice(split+1)).searchParams;
    if(!['q','year','lecture'].some(k=>q.has(k)))return baselineRoute(path);
    const search=q.get('q')||'',lecture=q.get('lecture')||'',years=q.getAll('year');
    if(q.getAll('q').length>1||q.getAll('lecture').length>1||years.length>8||
       years.length!==new Set(years).size||search.length>240)return;
    for(const key of ['q','year','lecture'])q.delete(key);
    const clean=q.toString(),base=baselineRoute(head+(clean?'?'+clean:''));
    if(!base||(search&&!base.isBooks))return;
    if(years.length){
      if(!base.isCourse||base.stage||base.isBooks)return;
      const stages=window.NursepaperFreeData?.standards?.[base.programme]?.stages||[];
      if(!years.every(y=>stages.some(s=>s!==y&&yearForStage(s)===y)))return;
    }
    if(lecture){
      // A stale or manually altered selection must never open some other video.
      // The resolved unit remains usable if the clip is no longer in the catalogue.
      if(!base.isCourse||base.isBooks||!base.unit)return;
      const rows=(window.NursepaperFreeData?.rows||[]).filter(r=>r.program===base.programme&&r.stage===base.stage&&r.subject===base.subject&&unitKey(r)===base.unit);
      const seen=new Set();
      const permitted=rows.some(row=>expandCourseLectures(row,seen).videos.some(r=>{
        if(r.kind!=='video'||r.embeddable===false||!url(r.url))return false;
        const id=videoId(r.url),start=new URL(r.url).searchParams.get('t')?.match(/^(\d{1,5})s$/)?.[1];
        return id && id+(start?'@'+start:'')===lecture;
      }));
      if(permitted)base.lecture=lecture;
    }
    if(search)base.search=search;
    if(years.length)base.years=years;
    return base;
  }
  const shortcuts=programmes.filter(([id])=>id==='mlt'||id==='dpharm').map(([id,name])=>
    Object.freeze({id,name,icon:symbol(id),href:'#/courses/'+id}));
  const normal=v=>String(v??'').toLowerCase();
  const label=p=>programmes.find(x=>x[0]===p)?.[1]||p;
  // Use the same URL check as resource(). Several links on one card count once per type.
  function coverage(rows,programme=''){
    let lectures=0,readings=0,both=0;
    for(const row of rows){
      const lecture=row.lectures?.some(r=>url(r.url));
      const reading=row.notes?.some(r=>url(r.url));
      if(lecture)lectures++;
      if(reading)readings++;
      if(lecture&&reading)both++;
    }
    const total=rows.length+(rows.length===1?' card':' cards')+(programme?' · '+programme:'');
    return '<span class="library-figures"><strong>'+esc(total)+'</strong> '+
      '<span>'+lectures+' with lectures or playlists</span> <span>'+readings+' with readings</span> '+
      '<span>'+both+' counted in both</span></span>';
  }
  function yearForStage(stage){
    const semester=/^(BMLT · )?Semester ([1-8])$/.exec(stage);
    return semester?(semester[1]||'')+'Year '+Math.ceil(Number(semester[2])/2):stage;
  }
  function stageLabel(program,stage){
    if(program==='bsc'&&stage==='Semester 8')return 'Semester 8 · Clinical internship';
    if(program==='dpharm'){
      if(stage==='Year 1')return 'Year 1 · Part I';
      if(stage==='Year 2')return 'Year 2 · Part II';
      if(stage==='Practical training')return 'Practical training · Part III';
    }
    return stage;
  }
  const playIcon=icon('M9 5l11 7-11 7V5');
  function setPlayerOpen(button,open){
    const title=button.closest('.resource-line').querySelector('strong,a').textContent;
    const action=(open?'Close video: ':'Play ')+title;
    button.title=action;
    button.setAttribute('aria-label',action);
    button.setAttribute('aria-expanded',String(open));
    if(open)button.setAttribute('aria-controls','library-video');
    else button.removeAttribute('aria-controls');
    const mark=button.querySelector('.unit-track-mark');
    if(mark)mark.innerHTML=open?icon('M6 6l12 12M18 6 6 18'):playIcon;
    else button.innerHTML=open?icon('M6 6l12 12M18 6 6 18'):playIcon;
  }
  // Local workbook art, not publisher stills. Only fixed paths and numbers enter the SVG.
  const stamps=[
    [/\b(?:heart|cardi|circulat)/i,'M12 21 4 13C-2 6 7 0 12 6c5-6 14 0 8 7Z M5 11h4l2-3 2 6 2-3h4'],
    [/\b(?:blood|haemat|hemato|clotting)/i,'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z M9 15q0 3 3 3'],
    [/\b(?:lung|respirat|breath)/i,'M12 2v9l-5 5m5-5 5 5M9 7Q4 7 2 19q2 3 7 0ZM15 7q5 0 7 12-2 3-7 0Z'],
    [/\b(?:cell|tissue|cytolog|genetic)/i,'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM14 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM15 8h.5M7 8h.5M17 15h.5'],
    [/\b(?:anatom|body|bone|muscl|physiolog)/i,'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 9l9 2 9-2M12 11v4l-5 7m5-7 5 7'],
    [/\b(?:community|child|midwif|mental|psycholog|sociolog)/i,'M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM2 20q0-7 6-7t6 7M15 5a3 3 0 1 1 0 6m2 3q5 0 5 6'],
    [/\b(?:nutrition|diet|pharmacognos)/i,'M5 17C0 5 14 7 20 3q2 18-12 16M3 21 15 10'],
    [/\b(?:chemi|laboratory|biolog|patholog|toxicolog|enzym)/i,shapes.mlt],
    [/\b(?:pharm|medication|drug)/i,shapes.dpharm],
    [/\b(?:care|nursing|health)/i,'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z']
  ];
  function lectureThumb(row,r,index){
    if(r.kind==='video'&&Object.hasOwn(shapes,row.program))return '<span class="lecture-thumb lecture-thumb--photo photo-'+row.program+'" aria-hidden="true"></span>';
    const motif=text=>stamps.find(([pattern])=>pattern.test(text))?.[1];
    const stamp=motif(r.title)||motif(row.title)||motif(row.subject)||shapes.bsc;
    // Keep the orbit fixed through searches, sorting and pagination, even for unnumbered units.
    let seed=0;
    for(const c of [row.program,row.stage,row.subject,row.unit,row.title,r.url].join('|')){
      seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    }
    // Alternate adjacent ink stamps between the upper and lower page edges.
    const x=32+(seed%20)/2,y=(index%2)*18+((seed>>>8)%21)/2,radius=6+((seed>>>16)%16)/2;
    const stack=r.kind==='playlist'?'<path d="M28 15h10m-10 4h10m-10 4h6"/>':'';
    return '<span class="lecture-thumb" aria-hidden="true"><svg width="42" height="28" viewBox="0 0 42 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+
      '<g opacity=".17" transform="translate('+x+' '+y+')"><circle r="'+radius+'" fill="currentColor" stroke="none"/><circle r="'+(radius+4)+'" stroke-width="1"/></g>'+
      '<path transform="translate(3 4) scale(.83)" d="'+stamp+'"/>'+stack+'</svg></span>';
  }
  function resource(r,row,index,queue=false){
    const href=url(r.url);
    if(!href)return '';
    const id=row&&r.kind==='video'&&r.embeddable!==false?videoId(href):'';
    const start=id ? new URL(href).searchParams.get('t')?.match(/^(\d{1,5})s$/)?.[1] : null;
    const type=r.kind==='pdf'?'PDF':r.kind==='playlist'?'Playlist':row?(/(^|\.)youtube\.com$|^youtu\.be$/.test(new URL(href).hostname)?'YouTube':'Video'):'Notes';
    const hrefTag='<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(r.title)+'</a>';
    const playAttrs=id?' data-resource-play="'+id+'" data-lecture-source="'+esc(r.source||'')+'"'+(start?' data-resource-start="'+start+'"':'')+' aria-expanded="false"':'';
    const meta='<span class="resource-source">'+esc(r.source)+(queue?'':' · '+type)+(r.accessNote?' · '+esc(r.accessNote):'')+'</span>';
    if(queue){
      const number='<span class="unit-track-number" aria-hidden="true">'+String(index+1).padStart(2,'0')+'</span>';
      const text='<span class="unit-track-copy"><strong>'+esc(r.title)+'</strong></span>';
      const mark='<span class="unit-track-mark">'+(id?playIcon:icon('M7 17 17 7M7 7h10v10'))+'</span>';
      const label=esc((id?'Play ':'Open ')+r.title+(id?'':' (new tab)'));
      return '<li class="resource-line unit-track">'+(id?
        '<button class="unit-track-action" type="button"'+playAttrs+' aria-label="'+label+'">'+number+text+mark+'</button>':
        '<span class="unit-track-action">'+number+text+'<span class="resource-source">Unavailable here</span></span>')+'</li>';
    }
    return '<li class="resource-line">'+(row?lectureThumb(row,r,index):'')+'<div>'+hrefTag+meta+'</div>'+
      (id?'<button class="resource-play icon-control" type="button"'+playAttrs+' aria-label="Play '+esc(r.title)+'" title="Play '+esc(r.title)+'">'+playIcon+'</button>':'')+'</li>';
  }
  function expandCourseLectures(row,seen){
    const lectures=row.lectures||[];
    const group=window.NursepaperCoursePlaylists?.group;
    if(group)return group(lectures,seen);
    return {videos:lectures.filter(r=>r.kind!=='playlist'),sources:lectures.filter(r=>r.kind==='playlist')};
  }
  function syllabusReview(row){
    const audit=row.topicAudit;
    const syllabus=url(audit?.syllabusUrl||row.syllabusUrl);
    const items=values=>'<ul>'+values.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>';
    const link=syllabus?'<p><a href="'+esc(syllabus)+'" target="_blank" rel="noopener noreferrer">Official syllabus</a></p>':'';
    if(row.updatedCoverage?.length){
      const labels={direct:'Direct video match',partial:'Partial video match',reading:'Reading only',gap:'Gap'};
      const lines=row.updatedCoverage.map(t=>t.topic+' · '+(labels[t.status]||'Not verified')+'. '+t.detail);
      return '<details class="course-sources course-topic-audit"><summary>Coverage by topic</summary>'+
        '<p>Matched against the syllabus using publisher descriptions or chapters. Full teaching coverage and playback have not been verified.</p>'+
        items(lines)+link+'</details>';
    }
    const score=row.reviewScore;
    const grade=score?'<p>'+(row.originalChannelReview?'Original channels: ':'')+'Direct examples: '+esc(score.direct)+' of '+esc(score.total)+' syllabus topics. '+esc(score.context)+' context-only. Full teaching coverage not verified.</p>':'';
    const extra=row.fallbackTopics?.length?'<p>Institutional fallback coverage</p>'+items(row.fallbackTopics):'';
    const checklist=row.syllabusChecklist?.length?'<p>Syllabus topics</p>'+items(row.syllabusChecklist):'';
    if(audit?.kind!=='partial'||!audit.matched?.length||!audit.unverified?.length){
      if(!row.syllabusOnly&&!checklist&&!extra)return '';
      return '<details class="course-sources course-topic-audit"><summary>'+(row.syllabusOnly?'No verified lectures yet':'Syllabus checklist')+'</summary>'+grade+extra+checklist+link+'</details>';
    }
    return '<details class="course-sources course-topic-audit"><summary>'+(!extra&&score?.direct===0&&score.context>0?'Related revision only':'Partial coverage')+'</summary>'+
      '<p>Matched in lecture titles or descriptions</p>'+items(audit.matched)+
      '<p>Still unverified'+(row.originalChannelReview?' in the original channels':'')+'</p>'+items(audit.unverified)+
      grade+extra+checklist+link+'</details>';
  }
  function originalSources(sources){
    const links=sources.filter(r=>url(r.url)).map(r=>'<li><a href="'+esc(url(r.url))+'" target="_blank" rel="noopener noreferrer">'+esc(r.title)+' · '+esc(r.source)+'</a></li>').join('');
    return links?'<details class="course-sources"><summary>Original sources</summary><ul>'+links+'</ul></details>':'';
  }
  // Only the selected level is mounted. The URL is the selection, so Back and
  // bookmarks work without a second, mutable copy of the course hierarchy.
  function courseHeading({program,stage,subject,unit},isBooks,unitTitle){
    const trail=[['Courses','/courses'],[label(program),coursePath({program})]];
    if(stage)trail.push([stageLabel(program,stage),coursePath({program,stage})]);
    if(subject)trail.push([subject,coursePath({program,stage,subject})]);
    if(unit&&(isBooks||!unitTitle))trail.push([unitLabel(unit),coursePath({program,stage,subject,unit})]);
    const title=isBooks?'Books':unitTitle||trail.pop()[0];
    const crumbs='<nav class="course-breadcrumbs" aria-label="Breadcrumb">'+
      trail.map(([text,path])=>'<a href="#'+esc(path)+'">'+esc(text)+'</a>').join('<span aria-hidden="true">/</span>')+
      (!isBooks&&unitTitle&&!unit.startsWith('topic:')?'<span aria-hidden="true">/</span><span aria-current="page">'+esc(unitLabel(unit))+'</span>':'')+'</nav>';
    return {title,crumbs};
  }
  const bySubject=(a,b)=>(Number(a.subjectOrder)||999)-(Number(b.subjectOrder)||999)||numeric.compare(a.subject,b.subject);
  function groupBy(rows,key){
    const groups=new Map();
    for(const row of rows){
      const id=key(row);
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(row);
    }
    return groups;
  }
  function courseSteps({program,stage,subject,expandedYears=[]},years,rows){
    const level=!stage?'stage':!subject?'subject':'unit';
    const chevron='<span aria-hidden="true" class="prog-arrow">'+icon('m9 18 6-6-6-6')+'</span>';
    const count=(n,what)=>n+' '+what+(n===1?'':'s');
    const step=(key,title,details)=>{
      const next={program,stage,subject,[level]:key};
      return '<a class="course-step resource-'+program+'" data-course-'+level+'="'+esc(key)+'" href="#'+esc(coursePath(next))+'">'+
        '<span class="resource-thumb" aria-hidden="true">'+symbol(program)+'</span><span class="course-step-copy"><strong>'+esc(title)+'</strong>'+
        (details?'<small>'+esc(details)+'</small>':'')+'</span>'+chevron+'</a>';
    };
    let content;
    let groupedStages=false;
    if(!stage){
      const stages=groupBy(subject?rows.filter(r=>r.subject===subject):rows,r=>r.stage);
      const choices=years.filter(key=>!subject||stages.has(key));
      const stageStep=key=>{
        if(subject)return step(key,stageLabel(program,key),'');
        const number=new Set((stages.get(key)||[]).map(r=>r.subject)).size;
        const details=number?count(number,'subject'):program==='dpharm'&&key==='Practical training'?'Supervised training':'No subjects listed';
        return step(key,stageLabel(program,key),details);
      };
      groupedStages=choices.some(key=>yearForStage(key)!==key);
      content=groupedStages?[...groupBy(choices,yearForStage)].map(([year,keys])=>{
        if(keys.length===1&&year===keys[0])return '<nav class="course-steps" aria-label="'+esc(year)+'">'+stageStep(year)+'</nav>';
        return '<details class="study-year study-year-picker" data-study-year="'+esc(year)+'"'+(expandedYears.includes(year)?' open':'')+'><summary>'+esc(year)+'</summary><nav class="course-steps" aria-label="'+esc(year)+' semesters">'+keys.map(stageStep).join('')+'</nav></details>';
      }).join(''):choices.map(stageStep).join('');
    }else if(!subject){
      const subjects=groupBy(rows.filter(r=>r.stage===stage).sort(bySubject),r=>r.subject);
      content=[...subjects].map(([name,group])=>{
        const units=new Set(group.filter(r=>r.unit).map(unitKey)).size;
        const topics=new Set(group.filter(r=>!r.unit).map(unitKey)).size;
        const details=[units&&count(units,'unit'),topics&&count(topics,'topic')].filter(Boolean).join(' · ');
        return step(name,name,details);
      }).join('');
    }else{
      const groups=groupBy(rows.filter(r=>r.stage===stage&&r.subject===subject),unitKey);
      // Keep topics without syllabus numbers in catalogue order, after numbered units.
      content=[...groups].sort(([,a],[,b])=>Number(b[0].title==='Subject playlist')-Number(a[0].title==='Subject playlist')||numeric.compare(a[0].unit||'999',b[0].unit||'999')).map(([key,group])=>{
        const details=group[0].syllabusUnitTitle||(group.length>1?count(group.length,'topic'):group[0].unit?group[0].title:'');
        return step(key,unitLabel(key),details);
      }).join('');
    }
    if(!content)return '<p class="library-empty">'+(program==='dpharm'&&stage==='Practical training'?'No study cards are listed for Part III.':'No subjects are listed for this stage.')+'</p>';
    const title=level==='stage'?'Years and semesters':level==='subject'?'Subjects':'Units and topics';
    if(groupedStages)return '<div class="study-year-groups">'+content+'</div>';
    return '<nav class="course-steps" aria-label="'+title+'">'+content+'</nav>';
  }
  function mount(root,{isBooks,programme:entryProgram,isCourse=false,stage:entryStage='',subject:entrySubject='',unit:entryUnit='',search:entrySearch='',years=[],lecture=''}){
    // Each history entry is self-contained: a fresh document can reconstruct it.
    const state={program:entryProgram||'gnm',stage:entryStage,subject:entrySubject,unit:entryUnit,search:entrySearch,expandedYears:years,lecture};
    let namedProgram=!!entryProgram;
    if(entryProgram)root.setAttribute('data-library-entry',isCourse?'course:'+entryProgram:entryProgram);
    function address(booksTab=isBooks,withSelection=true){
      const base=isCourse?coursePath(state,booksTab):booksTab?programmePath(namedProgram?state.program:'',true):'/courses/'+state.program;
      if(!withSelection)return '#'+base;
      const extras=[];
      if(booksTab&&state.search)extras.push('q='+encodeURIComponent(state.search));
      if(!booksTab&&!state.stage)for(const y of state.expandedYears)extras.push('year='+encodeURIComponent(y));
      if(!booksTab&&state.unit&&state.lecture)extras.push('lecture='+encodeURIComponent(state.lecture));
      return '#'+base+(extras.length?(base.includes('?')?'&':'?')+extras.join('&'):'');
    }
    const tabHref=booksTab=>address(booksTab,booksTab===isBooks);
    let typing=false;
    function writeSelection(mode='push'){
      const hash=address(), previous=location.hash;
      if(previous===hash)return;
      const prior=history.state&&typeof history.state==='object'?history.state:{};
      const prevHash=mode==='replace'?(prior.ditrStudyPrev||''):previous;
      const next={...prior,ditrStudyPrev:prevHash,ditrStudyScroll:Math.max(0,window.scrollY||0)};
      history[mode==='replace'?'replaceState':'pushState'](next,'',hash);
      tabs.querySelector('[data-library-lectures]').setAttribute('href',tabHref(false));
      tabs.querySelector('[data-library-books]').setAttribute('href',tabHref(true));
    }
    const data=window.NursepaperFreeData||{};
    const items=Array.isArray(data.rows)?data.rows:[];
    const standards=data.standards||{};
    const books=Array.isArray(data.books)?data.books:[];
    // The same publisher file can appear in another programme. Ignore only the page fragment.
    const documentUrl=value=>String(value??'').split('#',1)[0];
    const accessByUrl=new Map(), bookYears=new Map();
    const bookKey=(program,value)=>program+'|'+documentUrl(value).replace(/^https:\/\/www\./,'https://');
    if(isBooks){
      for(const row of items)for(const note of row.notes||[]){
        if(note.accessNote)accessByUrl.set(documentUrl(note.url),note.accessNote);
        const key=bookKey(row.program,note.url);
        if(!bookYears.has(key))bookYears.set(key,new Set());
        bookYears.get(key).add(yearForStage(row.stage));
      }
    }
    const unitPage=isCourse&&!isBooks&&!!state.unit;
    const unitRows=unitPage?items.filter(r=>r.program===state.program&&r.stage===state.stage&&r.subject===state.subject&&unitKey(r)===state.unit):[];
    const unitTitle=unitRows.length>1 ? (unitRows.find(r=>r.syllabusUnitTitle)?.syllabusUnitTitle||'') : (unitRows[0]?.syllabusUnitTitle||topicTitle(unitRows[0]?.title||''));
    const heading=isCourse?courseHeading(state,isBooks,unitTitle):{title:'Books',crumbs:''};
    const description=isCourse?(isBooks?'All books and collections for '+label(state.program)+'.':''):
      isBooks?'Free books and modules from the original publishers.':'Lectures and notes, ordered by the Indian syllabus.';
    const search='<label><span class="sr">Search resources</span><input type="search" maxlength="240" placeholder="Search resources" data-library-search value="'+esc(state.search)+'"></label>';
    const controls=isCourse?(isBooks?search:''):
      '<label><span class="sr">Programme</span><select data-library-program aria-label="Programme">'+programmes.map(([p,n])=>'<option value="'+p+'"'+(state.program===p?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
      (!isBooks?'<label><span class="sr">Semester or year</span><select data-library-stage aria-label="Semester or year"></select></label>':'')+search;
    root.innerHTML=heading.crumbs+'<div class="library-heading"><div><h1>'+esc(heading.title)+'</h1>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+
      '<nav class="library-pages" aria-label="Resource library"><a data-library-lectures href="'+esc(tabHref(false))+'"'+(!isBooks?' aria-current="page"':'')+'>Lectures</a><a data-library-books href="'+esc(tabHref(true))+'"'+(isBooks?' aria-current="page"':'')+'>Books</a></nav></div>'+
      (controls?'<div class="library-controls" role="group" aria-label="Filter resources">'+controls+'</div>':'')+
      (isCourse?'':'<div class="library-syllabus" data-syllabus></div>')+
      (unitPage?'<section class="unit-screen" data-unit-screen hidden aria-label="Lecture player"></section>':'')+
      '<p class="library-count" data-library-count role="status"></p><div data-library-results'+(unitPage?' class="unit-layout"':'')+'></div>';
    const tabs=root.querySelector('.library-pages');
    tabs.addEventListener('click',e=>{
      if(e.target.closest('a[aria-current="page"]')&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)e.preventDefault();
    });
    const results=root.querySelector('[data-library-results]');
    const syllabus=root.querySelector('[data-syllabus]');
    const count=root.querySelector('[data-library-count]');
    const stage=root.querySelector('[data-library-stage]');
    const pageSize=18;
    function writeStages(){
      if(!stage)return;
      const relevant=items.filter(x=>x.program===state.program);
      const official=standards[state.program]?.stages;
      const values=[...new Set([...(Array.isArray(official)?official:[]),...relevant.map(x=>x.stage)])];
      if(!values.includes(state.stage))state.stage='';
      stage.innerHTML='<option value="">All years or semesters</option>'+values.map(s=>'<option value="'+esc(s)+'"'+(state.stage===s?' selected':'')+'>'+esc(s)+'</option>').join('');
    }
    function render(){
      const standard=standards[state.program]||{};
      const matched=items.filter(x=>x.program===state.program);
      const href=url(standard.url);
      const byStage=groupBy(matched,r=>r.stage);
      const years=[...new Set([...(Array.isArray(standard.stages)?standard.stages:[]),...byStage.keys()])];
      const boardLinks=Array.isArray(standard.boardSources)?standard.boardSources.map(b=>url(b.url)?'<a href="'+esc(url(b.url))+'" target="_blank" rel="noopener noreferrer">'+esc(b.label)+'</a>':'').join(''):'';
      if(syllabus)syllabus.innerHTML='<div class="library-syllabus-links">'+(href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(standard.label||'Indian syllabus')+'</a>':'')+boardLinks+'</div>'+
        (!isBooks&&years.length?'<details><summary>Coverage by year or semester</summary>'+
        (standard.scope?'<p>'+esc(standard.scope)+'</p>':'')+(standard.caveat?'<p>'+esc(standard.caveat)+'</p>':'')+
        '<p>Stage totals ignore filters. A card can count toward both lectures and readings. This library is incomplete and cannot replace supervised training.</p>'+
        '<ul>'+years.map(s=>'<li><span>'+esc(stageLabel(state.program,s))+'</span> '+coverage(byStage.get(s)||[])+'</li>').join('')+'</ul></details>':'');
      const query=normal(state.search.trim());
      const match=(...parts)=>normal(parts.join(' ')).includes(query);
      if(isBooks){
        const selection=books.filter(b=>b.program===state.program&&url(b.url)&&match(b.title,b.source));
        count.textContent=selection.length+' '+(selection.length===1?'book or collection':'books and collections');
        let i=0;
        const bookCard=b=>{
          const href=b.localFile&&/^\.\/media\/free-books\/[a-z0-9-]+\.pdf$/.test(b.localFile)?b.localFile:url(b.url);
          const rights=b.localFile?'Download PDF':b.kind==='pdf'?'Open publisher PDF':'Open collection';
          const access=href.startsWith('https:')&&accessByUrl.get(documentUrl(b.url));
          const accessId='book-access-'+i++;
          const qualifier=access?' · <span id="'+accessId+'">'+esc(access)+'</span>':'';
          return '<li><span class="resource-thumb" aria-hidden="true">'+icon('M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4zm0 13h14M9 8h6M9 11h6')+'</span>'+
            '<div><h3>'+esc(b.title)+'</h3><p>'+esc(b.source)+qualifier+'</p></div>'+
            '<a class="btn secondary" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" aria-label="'+rights+': '+esc(b.title)+'"'+
            (access?' aria-describedby="'+accessId+'"':'')+'>'+rights+'</a></li>';
        };
        const groups=new Map();
        for(const book of selection){
          const labels=bookYears.get(bookKey(book.program,book.url));
          for(const year of labels?.size?labels:['General references']){
            if(!groups.has(year))groups.set(year,[]);
            groups.get(year).push(book);
          }
        }
        const groupOrder=[...new Set(years.map(yearForStage)),'General references'];
        const preferred=yearForStage(state.stage);
        if(groups.has(preferred))groupOrder.unshift(preferred);
        results.innerHTML=selection.length?'<div class="study-year-groups">'+[...new Set(groupOrder)].filter(year=>groups.has(year)).map(year=>
          '<section class="study-year"><h2>'+esc(year)+'</h2><ul class="library-books">'+groups.get(year).map(bookCard).join('')+'</ul></section>'
        ).join('')+'</div>':'<p class="library-empty">No verified free books match this selection.</p>';
        return;
      }
      const internship=state.program==='bsc'&&state.stage==='Semester 8';
      const practical=state.program==='dpharm'&&state.stage==='Practical training';
      const training=internship?'Semester 8 is a clinical internship. Readings cannot replace supervised training.':
        practical?'Part III is supervised practical training, separate from Parts I and II. Study materials cannot replace it.':'';
      if(isCourse){
        count.hidden=!training;
        count.innerHTML=training?tag('library-training',training):'';
        if(!state.unit){
          results.innerHTML=courseSteps(state,years,matched);
          return;
        }
      }
      // A reading can use different unit numbers. Only a standalone label targets the card.
      const unit=/^unit\s+(\d+)$/.exec(query)?.[1];
      const shown=matched.filter(x=>{
        if(state.stage&&state.stage!==x.stage)return false;
        if(isCourse&&(state.subject!==x.subject||state.unit!==unitKey(x)))return false;
        if(unit)return String(x.unit)===unit;
        return match(x.title,x.stage,x.subject,x.unit,...(x.lectures||[]).map(r=>r.title+' '+r.source),...(x.notes||[]).map(r=>r.title+' '+r.source));
      });
      const sorted=shown.slice().sort((a,b)=>{
        const ra=years.indexOf(a.stage),rb=years.indexOf(b.stage);
        return (ra<0?999:ra)-(rb<0?999:rb)||numeric.compare(a.stage,b.stage)||
          bySubject(a,b)||
          numeric.compare(a.unit||'999',b.unit||'999')||numeric.compare(a.title,b.title);
      });
      if(!isCourse)count.innerHTML=coverage(sorted,label(state.program))+(training?' '+tag('library-training',training):'');
      const seen=new Set();
      const page=start=>sorted.slice(start,start+pageSize).map((x,i)=>{
        const {videos,sources}=isCourse?expandCourseLectures(x,seen):{videos:x.lectures||[],sources:[]};
        const clips=videos.map((r,j)=>resource(r,x,j,unitPage)).join('');
        const originals=unitPage?'':originalSources(sources);
        const audit=isCourse?syllabusReview(x):'';
        const notes=(x.notes||[]).filter(r=>!unitPage||!/(^|\.)(youtube(?:-nocookie)?\.com|youtu\.be)$/.test(new URL(url(r.url)||'https://invalid.test').hostname)).map(r=>resource(r)).join('');
        let missingLecture='Not verified yet';
        if(x.program==='bsc'&&x.stage==='Semester 8'){
          missingLecture=internship?'No lecture or playlist linked.':'No lecture linked. Readings cannot replace supervised clinical training.';
        }
        const context=x.stage+' · '+x.subject+(x.unit?' · Unit '+x.unit:'');
        const title=isCourse?topicTitle(x.title):x.title;
        const name=isCourse?' aria-label="'+esc(context+' · '+title)+'"':'';
        if(unitPage)return '<article class="unit-study'+(unitRows.length>1?' unit-study--group':'')+'" tabindex="-1" data-resource-index="'+(start+i)+'"'+name+'>'+
          '<section class="unit-lectures"><h2>'+esc(unitRows.length>1?title:'Lectures')+'</h2>'+
          (clips?'<ol class="unit-queue">'+clips+'</ol>':'<p class="unit-empty">'+(originals?'No individual lecture linked.':missingLecture)+'</p>')+originals+'</section>'+
          '<aside class="unit-notes" aria-label="Unit notes and syllabus"><h2>Notes</h2>'+(notes?'<ul>'+notes+'</ul>':'<p class="unit-empty">No notes linked.</p>')+audit+'</aside></article>';
        return '<article class="resource-unit resource-'+esc(x.program)+'" tabindex="-1" data-resource-index="'+(start+i)+'"'+name+'><div class="resource-head"><span class="resource-thumb" aria-hidden="true">'+symbol(x.program)+'</span><div>'+
          tag('resource-meta',context)+'<h2>'+esc(title)+'</h2></div></div>'+
          '<div class="resource-columns"><div><h3>Lectures</h3>'+audit+(clips?'<ol>'+clips+'</ol>':'<p>'+(originals?'No individual lecture linked.':missingLecture)+'</p>')+originals+'</div><div><h3>Notes</h3>'+(notes?'<ul>'+notes+'</ul>':'<p>Not verified yet</p>')+'</div></div></article>';
      }).join('');
      const empty=practical&&!byStage.has(state.stage)?'No study cards are listed for Part III.':'No verified resources match this selection.';
      results.innerHTML=sorted.length?'<div class="library-units">'+page(0)+'</div>'+(sorted.length>pageSize?'<button class="btn secondary library-more" type="button" data-resource-more>Show more</button>':''):'<p class="library-empty">'+empty+'</p>';
      // Only filter changes rebuild results. Appending keeps the active player and coverage intact.
      const more=results.querySelector('[data-resource-more]');
      more?.addEventListener('click',()=>{
        const units=results.querySelector('.library-units');
        const start=units.children.length;
        units.insertAdjacentHTML('beforeend',page(start));
        if(units.children.length>=sorted.length)more.remove();
        units.children[start]?.focus();
      });
    }
    root.addEventListener('change',e=>{
      if(e.target.hasAttribute('data-library-program')){
        state.program=e.target.value;state.stage='';namedProgram=true;typing=false;
        root.setAttribute('data-library-entry',state.program);
        writeStages();writeSelection();render();
      }
      if(e.target.hasAttribute('data-library-stage')){state.stage=e.target.value;writeSelection();render();}
    });
    root.addEventListener('input',e=>{
      if(!e.target.hasAttribute('data-library-search'))return;
      state.search=e.target.value;writeSelection(typing?'replace':'push');typing=true;render();
    });
    root.addEventListener('focusout',e=>{if(e.target.hasAttribute('data-library-search'))typing=false;});
    root.addEventListener('toggle',e=>{
      if(!e.target.hasAttribute?.('data-study-year'))return;
      const open=[...root.querySelectorAll('details[data-study-year][open]')].map(d=>d.dataset.studyYear);
      if(open.length===state.expandedYears.length&&open.every(y=>state.expandedYears.includes(y)))return;
      state.expandedYears=open;writeSelection();
    },true);
    let active=null, disposeCinema=null;
    const player=root.querySelector('[data-unit-screen]');
    const close=({restore=false,record=false}={})=>{
      if(!active)return;
      const previous=active;
      active=null;
      disposeCinema?.();disposeCinema=null;
      setPlayerOpen(previous,false);
      player.replaceChildren();
      player.hidden=true;
      if(record){
        state.lecture='';
        // Closing a clip opened from this unit goes back to that very entry.
        // A directly shared clip instead creates an explicit closed-unit entry.
        const prev=history.state?.ditrStudyPrev;
        const prior=typeof prev==='string'&&prev.startsWith('#')?routeAt(prev.slice(1)):null;
        if(prior?.isCourse&&!prior.isBooks&&!prior.lecture&&prior.programme===state.program&&
           prior.stage===state.stage&&prior.subject===state.subject&&prior.unit===state.unit)history.back();
        else writeSelection();
      }
      if(restore)previous.focus({preventScroll:true});
    };
    const clipKey=button=>button.dataset.resourcePlay+(button.dataset.resourceStart?'@'+button.dataset.resourceStart:'');
    function show(button,{record=true,bringIntoView=true}={}){
      const src=window.NursepaperYouTube?.embedUrl(button.dataset.resourcePlay,{start:Number(button.dataset.resourceStart)});
      if(!src||!player)return;
      close();
      active=button;
      state.lecture=clipKey(button);
      if(record)writeSelection();
      const title=button.closest('.resource-line').querySelector('strong').textContent;
      const bar=document.createElement('div');bar.className='unit-player-bar';
      bar.innerHTML='<strong>'+esc(title)+'</strong><button class="icon-control quiet-button" type="button" data-player-close aria-label="Close lecture player" title="Close player">'+icon('M6 6l12 12M18 6 6 18')+'</button>';
      if(document.documentElement.hasAttribute('data-private-crop-preview')){
        const credit=document.createElement('small');credit.className='lecture-source-credit';
        credit.textContent=['YouTube',button.dataset.lectureSource].filter(Boolean).join(' · ');
        bar.insertBefore(credit,bar.querySelector('[data-player-close]'));
      }
      const box=document.createElement('div');box.id='library-video';
      player.hidden=false;
      player.replaceChildren(bar,box);
      if(window.DITRCinema){
        disposeCinema=window.DITRCinema.mount(box,{id:button.dataset.resourcePlay,start:Number(button.dataset.resourceStart),title,source:button.dataset.lectureSource||''});
      }else{
        // Unmarked builds can use the native player. The private design keeps
        // its frame and tells the truth if the enhanced controls did not load.
        if(document.documentElement.hasAttribute('data-private-crop-preview')){
          box.className='cinema-player';box.setAttribute('data-crop-preview','true');
          const stage=document.createElement('div');stage.className='cinema-stage';
          const note=document.createElement('div');note.className='cinema-note';
          const status=document.createElement('span');status.className='cinema-status';status.setAttribute('role','status');
          status.textContent='Lecture controls did not load. Reopen the page to retry.';
          note.append(status);box.append(stage,note);
        }else box.className='resource-video';
        const frame=document.createElement('iframe');
        frame.title=title;frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
        frame.referrerPolicy='strict-origin-when-cross-origin';frame.src=src;(box.querySelector('.cinema-stage')||box).appendChild(frame);
      }
      setPlayerOpen(button,true);
      if(bringIntoView){
        bar.querySelector('[data-player-close]').focus({preventScroll:true});
        player.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
    disposers.set(root,close);
    root.addEventListener('click',e=>{
      if(e.target.closest('[data-player-close]')){close({restore:true,record:true});return;}
      const button=e.target.closest('[data-resource-play]');
      if(!button)return;
      if(button===active){close({restore:true,record:true});return;}
      show(button);
    });
    root.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!document.fullscreenElement&&active&&(player.contains(e.target)||e.target===active)){
        e.preventDefault();close({restore:true,record:true});
      }
    });
    writeStages();render();
    if(lecture){
      const wanted=[...root.querySelectorAll('[data-resource-play]')].find(b=>clipKey(b)===lecture);
      if(wanted)show(wanted,{record:false,bringIntoView:false});
    }
  }
  window.NursepaperFreeLibrary=Object.freeze({mount,unmount,routeAt,shortcuts:Object.freeze(shortcuts)});
})();
