(() => {
  'use strict';
  const hostnames=new Set(['www.youtube.com','youtube.com','m.youtube.com']);
  function playlistID(href){
    try{
      const u=new URL(href),id=u.searchParams.get('list');
      return u.protocol==='https:'&&!u.username&&!u.password&&hostnames.has(u.hostname)&&/^[A-Za-z0-9_-]{10,100}$/.test(id||'')?id:'';
    }catch{return '';}
  }
  function expand(playlist){
    const id=playlistID(playlist.url);
    const data=window.NursepaperPlaylistManifest;
    if(!id||data?.schemaVersion!==1||!Number.isFinite(Date.parse(data.expiresAt))||Date.parse(data.expiresAt)<=Date.now())return null;
    const match=data.playlists?.[id];
    if(!match||match.status!=='checked'||!Array.isArray(match.items)||match.source!==playlist.source)return null;
    const eligible=match.items.filter(v=>v&&/^[A-Za-z0-9_-]{11}$/.test(v.id||'')&&Number.isSafeInteger(v.position)&&v.position>=0&&typeof v.title==='string'&&v.title.trim());
    const ordered=eligible.slice().sort((a,b)=>a.position-b.position);
    if(!ordered.length)return null;
    return ordered.map(v=>({kind:'video',url:'https://www.youtube.com/watch?v='+v.id,title:v.title,source:playlist.source,embeddable:v.embeddable===true}));
  }
  function group(lectures,seen=new Set()){
    const ids=new Set();
    const videos=[],sources=[];
    for(const r of lectures||[]){
      if(r.kind!=='playlist'){
        const k=key(r);
        if(!seen.has(k)){videos.push(r);seen.add(k);}
        continue;
      }
      const listId=playlistID(r.url);
      if(!listId||ids.has(listId))continue;
      ids.add(listId);
      const expanded=expand(r);
      if(!expanded){sources.push(r);continue;}
      for(const v of expanded){
        const k=key(v);
        if(!seen.has(k)){videos.push(v);seen.add(k);}
      }
    }
    return {videos,sources};
  }
  function key(r){
    try{
      const u=new URL(r.url);
      const videoId=hostnames.has(u.hostname)?u.searchParams.get('v'):u.hostname==='youtu.be'?u.pathname.slice(1):'';
      if(u.protocol==='https:'&&/^[A-Za-z0-9_-]{11}$/.test(videoId||''))return 'youtube:'+videoId;
    }catch{}
    return r.url;
  }
  window.NursepaperCoursePlaylists=Object.freeze({expand,group});
})();
