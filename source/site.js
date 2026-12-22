'use strict';
(() => {
const qs=(s,p=document)=>p.querySelector(s), all=(s,p=document)=>Array.from(p.querySelectorAll(s)), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const menu=qs('#menu'), toggle=qs('.menu-button');
function setMenu(open,refocus=true){menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));qs('.menu-text',toggle).textContent=open?'Close':'Menu';menu.classList.toggle('is-open',open);document.body.classList.toggle('menu-open',open);qs('main').inert=open;qs('footer').inert=open;if(open){qs('a',menu).focus({preventScroll:true})}else if(refocus)toggle.focus({preventScroll:true});}
all('nav a',menu).forEach((el,i)=>el.style.setProperty('--row',i));toggle.addEventListener('click',()=>setMenu(menu.hidden));
document.addEventListener('keydown',e=>{if(!menu.hidden){if(e.key==='Escape'){setMenu(false);return}if(e.key==='Tab'){let list=[...all('.mast a,.mast button'),...all('#menu nav a')].filter(x=>x.offsetParent!==null);if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1).focus()}if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus()}}}});
addEventListener('pageshow',()=>{if(!menu.hidden)setMenu(false,false)});
if(!reduced&&'IntersectionObserver'in window){document.documentElement.classList.add('motion-ready');let obs=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(isIntersecting){target.classList.remove('pre');obs.unobserve(target)}}),{threshold:0.08});all('.reveal').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight*.95){el.classList.add('pre');obs.observe(el)}})}
all('.gallery-wrap').forEach(w=>{const g=qs('.gallery',w);let startX=0,startLeft=0,id=null,moved=false;const ctrls=all('[data-slide]',w);
const set=()=>{ctrls[0].disabled=g.scrollLeft<3;ctrls[1].disabled=g.scrollLeft+g.clientWidth>g.scrollWidth-3};
ctrls.forEach(b=>b.addEventListener('click',()=>g.scrollBy({left:(qs('.slide',g).getBoundingClientRect().width+16)*Number(b.dataset.slide),behavior:reduced?'instant':'smooth'})));
g.addEventListener('scroll',set,{passive:true});window.addEventListener('resize',set,{passive:true});set();
g.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;startX=e.clientX;startLeft=g.scrollLeft;id=e.pointerId;moved=false;});
g.addEventListener('pointermove',e=>{if(id==null||e.pointerId!==id)return;let dx=e.clientX-startX;if(!moved&&Math.abs(dx)>5){g.setPointerCapture(id);g.classList.add('is-dragging');moved=true}if(moved)g.scrollLeft=startLeft-dx;});
const end=()=>{if(id!==null&&g.hasPointerCapture(id))g.releasePointerCapture(id);id=null;g.classList.remove('is-dragging')};window.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);g.addEventListener('dragstart',e=>e.preventDefault());g.addEventListener('click',e=>{if(moved){e.preventDefault();moved=false}},true);});
all('[data-tabs]').forEach(w=>{const bs=all('[role=tab]',w), panels=all('[role=tabpanel]',w);
const pick=(i,focus)=>{bs.forEach((b,n)=>{b.setAttribute('aria-selected',String(n===i));b.tabIndex=n===i?0:-1;panels[n].hidden=n!==i});if(focus)bs[i].focus()};
bs.forEach((b,i)=>{b.addEventListener('click',()=>pick(i,false));b.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();pick(e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+bs.length)%bs.length,true)}})});pick(0,false);});
// A filter edit describes this directory entry, not a new page in the
// visitor's Back history. Unrelated parameters and section anchors survive.
all('[data-search-input]').forEach(input=>{
 const wrap=input.closest('.section'),sel=qs('[data-field]',wrap),countLabel=qs('[data-match]',wrap);
 const enhanced=qs('[data-enhanced-filters]',wrap);if(enhanced)enhanced.hidden=false;
 const rows=all('[data-search]',wrap),topics=all('.topic-filters [data-topic]',wrap),reset=qs('[data-reset-filters]',wrap);
 const normalize=s=>s.normalize('NFKD').toLocaleLowerCase().replace(/[.']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 let topic='All';
 const groups=all('[data-directory-group]',wrap),initialOpen=new Map(groups.map(group=>[group,group.open]));
 let wasFiltering=false;
 const show=()=>{
   const words=normalize(input.value).split(' ').filter(Boolean),field=sel?.value||'';
   let count=0;
   for(const row of rows){
     const text=normalize(row.dataset.search),compact=text.replaceAll(' ','');
     row.hidden=!words.every(w=>text.includes(w)||compact.includes(w))||
       Boolean(field&&row.dataset.filter!==field)||(topic!=='All'&&row.dataset.articleTopic!==topic);
     if(!row.hidden)count++;
   }
   const filtering=Boolean(words.length||field);
   if(groups.length){
     for(const group of groups){
       const n=all('[data-search]:not([hidden])',group).length;
       group.hidden=n===0;
       const label=qs('[data-group-count]',group);
       if(label)label.textContent=n+' entr'+(n===1?'y':'ies');
       if(filtering&&!wasFiltering)initialOpen.set(group,group.open);
       if(filtering&&n)group.open=true;
       else if(!filtering&&wasFiltering)group.open=initialOpen.get(group);
     }
     wasFiltering=filtering;
   }else all('.group-title',wrap).forEach(x=>{x.hidden=!x.nextElementSibling?.querySelector('a:not([hidden])')});
   for(const button of topics)button.setAttribute('aria-pressed',String(button.dataset.topic===topic));
   if(reset){reset.hidden=false;reset.disabled=!input.value&&!field&&topic==='All';}
   const noun=topics.length?'article':'result';
   countLabel.textContent=count?count+' '+noun+(count===1?'':'s'):topics.length?'No matching articles.':'No matches. Try another search.';
 };
 const restore=()=>{
   const params=new URL(location.href).searchParams;
   input.value=params.get('q')||'';
   if(sel){const v=params.get('field')||'';sel.value=[...sel.options].some(o=>o.value===v)?v:'';}
   const chosen=params.get('topic');topic=topics.some(b=>b.dataset.topic===chosen)?chosen:'All';
   show();
 };
 const change=()=>{
   show();
   const url=new URL(location.href);
   const put=(key,v)=>v?url.searchParams.set(key,v):url.searchParams.delete(key);
   put('q',input.value);if(sel)put('field',sel.value);if(topics.length)put('topic',topic==='All'?'':topic);
   if(url.href!==location.href){try{history.replaceState(history.state,'',url.href)}catch{/* Browser rate/privacy limits should never break filtering. */}}
 };
 input.addEventListener('input',change);if(sel)sel.addEventListener('change',change);
 if(reset)reset.addEventListener('click',()=>{input.value='';if(sel)sel.value='';topic='All';change();input.focus();});
 for(const button of topics)button.addEventListener('click',()=>{topic=button.dataset.topic;change()});
 restore();addEventListener('pageshow',restore);addEventListener('popstate',restore);
});
all('[data-enquiry]').forEach(form=>qs('[data-checklist]',form).addEventListener('click',e=>{e.preventDefault();const area=form.elements.area,subject=form.elements.subject.value;area.required=true;if(!area.reportValidity())return;const out=qs('.draft-output',form);out.replaceChildren();let h=document.createElement('strong');h.textContent=area.value+' · '+subject;out.append(h);const questions={'Entry requirements':['Which qualifications do I need?','Which supporting documents should I bring?'],'Fees and availability':['Is this course accepting applications?','What is the current full fee schedule?'],'Syllabus and practical training':['Can I see the current syllabus?','How is practical training organised?'],'Admissions process':['What are the next steps for this intake?','What dates and documents should I confirm?']};let ul=document.createElement('ul');(questions[subject]||[]).forEach(s=>{let li=document.createElement('li');li.textContent=s;ul.append(li)});out.append(ul);let a=document.createElement('a');a.href='/contact/#section-1';a.textContent='View institute contacts';out.append(a);out.hidden=false;}));
})();
(() => {
const all=(s,p=document)=>[...p.querySelectorAll(s)],q=(s,p=document)=>p.querySelector(s), reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
all('.hero-lines i').forEach((line,li)=>{if(!reduce&&matchMedia('(min-width:1200px) and (hover:hover) and (pointer:fine)').matches){const txt=line.textContent;line.className='hero-chars';line.setAttribute('aria-label',txt);line.textContent='';[...txt].forEach((ch,i)=>{let b=document.createElement('b');b.setAttribute('aria-hidden','true');b.textContent=ch;b.style.setProperty('--i',i+li*6);line.append(b)})}});
if(!reduce&&'IntersectionObserver'in window){const ob=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;ob.unobserve(e.target);let target=Number(e.target.dataset.n),start=performance.now();const go=t=>{const k=Math.min(1,(t-start)/750);e.target.textContent=Math.round(target*(1-(1-k)**3));if(k<1)requestAnimationFrame(go)};requestAnimationFrame(go)}),{threshold:.5});all('.night .facts strong').forEach(el=>{el.dataset.n=el.textContent;ob.observe(el)})}
all('.reading').forEach(w=>{const lines={student:['Start with the subjects, not just the course title.','Read two courses in the same field side by side.','Write down one question the syllabus does not answer.'],family:['Compare the course route. Confirm the details together.','Ask for the current intake dates and the full fee schedule.','Find out who can answer placement or practical-training questions.']};const indexes={student:0,family:0};const update=step=>{let panel=q('[role=tabpanel]:not([hidden])',w);if(!panel)return;let k=panel.dataset.readingSlides;indexes[k]=(indexes[k]+step+3)%3;q('p',panel).textContent=lines[k][indexes[k]];q('[data-reading-index]',w).textContent='0'+(indexes[k]+1)+' / 03'};all('[data-reading-move]',w).forEach(b=>b.addEventListener('click',()=>update(Number(b.dataset.readingMove))));all('[role=tab]',w).forEach(b=>{b.addEventListener('click',()=>update(0));b.addEventListener('keydown',()=>queueMicrotask(()=>update(0)))})});
const field=new URLSearchParams(location.search).get('field');all('[data-enquiry]').forEach(f=>{const sel=f.elements.area;if(field)for(const opt of sel.options){if(opt.textContent.toLowerCase().replace(/[^a-z]+/g,'-').replace(/-$/,'')===field){sel.value=opt.value;break}}q('[data-checklist]',f).addEventListener('click',()=>{if(!f.elements.area.value)return;const note=f.elements.note.value.trim(),out=q('.draft-output',f),x=document.createElement('p');x.textContent=f.elements.role.value+(note?' · '+note:'');out.prepend(x);})});
all('.legal-tabs a').forEach(a=>{if(a.pathname===location.pathname)a.setAttribute('aria-current','page')});
})();

