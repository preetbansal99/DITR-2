(function (root) {
  // Mock lessons: [title, label, display duration, YouTube ID]. A null ID shows a preview only.
  const catalogue = [
    {id:'nursing-foundations', program:'GNM', year:1, semester:1, title:'Nursing Foundations', category:'Core skills', theme:'cobalt', art:'cross',
     description:'Build a study routine around the principles, vocabulary, and habits of nursing.',
     lessons:[['Getting started with nursing','Orientation','12:30',null],['The care environment','Study guide','17:20',null],['Documentation and reflection','Review','09:10',null]]},
    {id:'community-health', program:'GNM', year:2, semester:3, title:'Community Health Nursing', category:'Community care', theme:'mint', art:'community',
     description:'Explore how community context shapes health education, access, and care.',
     lessons:[['What is community health?','Orientation','10:45',null],['Mapping community resources','Study guide','19:30',null],['Planning a health education session','Review','14:45',null]]},
    {id:'anatomy-physiology', program:'B.Sc. Nursing', year:1, semester:1, title:'Anatomy & Physiology', category:'Basic sciences', theme:'lilac', art:'pulse',
     description:'Make sense of the language, organization, and core systems of the human body.',
     lessons:[['Anatomical terms and orientation','Orientation',null,'xVEHxsMiPHw','RajNEET Medical Education'],['Cells, tissues, and organs','Study guide',null,'8NfgKzRwB2A','RajNEET Medical Education'],['Organ systems at a glance','Review',null,'VbIpnxwczkk','PW Nursing College Prep · A&P review']]},
    {id:'medical-surgical', program:'B.Sc. Nursing', year:2, semester:3, title:'Medical-Surgical Nursing', category:'Applied nursing', theme:'peach', art:'case',
     description:'Organize your revision around patient assessment concepts and case reflection.',
     lessons:[['An introduction to case reflection','Orientation','13:40',null],['Organizing assessment concepts','Study guide','22:10',null],['Building a revision checklist','Review','08:10',null]]}
  ].map(course => ({...course, lessons:course.lessons.map(([title,label,duration,videoId,creator],i)=>({
    id:String(i+1),title,label,duration,media:{kind:'youtube',videoId,...(creator?{creator}:{})}, pdf:'./media/'+course.id+'-'+(i+1)+'.pdf'
  }))}));
  function filterCourses({program='',year='',semester='',query=''}={}) {
    const term=query.trim().toLowerCase();
    return catalogue.filter(c=>(!program||c.program===program)&&(!year||c.year===Number(year))&&(!semester||c.semester===Number(semester))&&
      (!term||[c.title,c.program,c.category,c.description,...c.lessons.map(l=>l.title)].join(' ').toLowerCase().includes(term)));
  }
  function lookup(courseId,lessonId='1'){
    const course=catalogue.find(c=>c.id===courseId);
    const lesson=course?.lessons.find(l=>l.id===lessonId);
    return {course,lesson};
  }
  const model={catalogue,filterCourses,lookup};
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.Nursepaper=model;
})(typeof window!=='undefined'?window:globalThis);
