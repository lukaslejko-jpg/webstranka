/* TESLA_TRANSITION_DIAGNOSTICS_START
 * Temporary passive diagnostics. No player, timer, storage, UI, or network owner.
 * Data leaves only through batch() appended by the existing remote poll.
 */
(()=>{'use strict';try{
  const params=new URLSearchParams(location.search),flag=params.get('teslaDiag');
  const expires=Date.UTC(2026,11,11,0,0,0),born=Date.now();
  if((flag!==null&&flag!=='1')||params.get('remote')==='1'||born>=expires)return;
  const random=new Uint8Array(12);
  if(typeof globalThis.crypto?.getRandomValues!=='function')return;
  globalThis.crypto.getRandomValues(random);
  const pageId=Array.from(random,n=>n.toString(16).padStart(2,'0')).join('');
  const clock=typeof globalThis.performance?.now==='function'?()=>globalThis.performance.now():()=>Date.now();
  const start=clock();
  let disabled=false,sequence=0,lastSample=-5000,lastBatch=-10000,boots=[],buffer=[],characters=0;
  const kinds=new Set(['boot','sample','state-in','state-accept','state-reject','load-request','cue-request','autoplay-blocked','yt-error','app-pause','media-pause','pause-call','failure','handoff-arm','handoff-fire','handoff-cancel']);
  const enums={b:['main-diag-20261210-1','diag-20261210-1'],r:['none','no-current','unapplied','identity','state-mismatch','pause-pending','recovery','seek','intent','duplicate','unplayed','reset','playing','ended','stale','policy','load-error'],i:['match','missing','other'],v:['visible','hidden','prerender','unknown'],u:['tesla','apple','tv','desktop','other'],f:['default','on','off','invalid']};
  const booleans=['w','o','j','m','n','h','c'],epochs=['x','a','g','z'],states=['s','y'];
  function age(){return Math.round(clock()-start)}
  function active(){
    const elapsed=age(),wallAge=Date.now()-born;
    if(disabled||!Number.isFinite(elapsed)||elapsed<0||elapsed>900000||!Number.isFinite(wallAge)||wallAge<0||wallAge>900000||Date.now()>=expires){
      disabled=true;boots=[];buffer=[];characters=0;return false;
    }
    return true;
  }
  function record(kind,snapshot={}){try{
    if(!active()||!kinds.has(kind)||sequence>=4095)return;
    const event={t:age(),q:++sequence,k:kind};
    for(const [key,allowed] of Object.entries(enums)){
      if(key==='b'&&kind!=='boot')continue;
      if(allowed.includes(snapshot[key]))event[key]=snapshot[key];
    }
    for(const key of booleans)if(typeof snapshot[key]==='boolean')event[key]=snapshot[key];
    for(const key of epochs)if(Number.isSafeInteger(snapshot[key])&&snapshot[key]>=0&&snapshot[key]<=1000000)event[key]=snapshot[key];
    for(const key of states)if([-1,0,1,2,3,5].includes(snapshot[key]))event[key]=snapshot[key];
    for(const key of ['p','d'])if(Number.isSafeInteger(snapshot[key])&&snapshot[key]>=0&&snapshot[key]<=86400000)event[key]=snapshot[key];
    if(kind==='yt-error'&&Number.isSafeInteger(snapshot.ec)&&snapshot.ec>=0&&snapshot.ec<=1000)event.ec=snapshot.ec;
    const text=JSON.stringify(event);
    if(text.length>600)return;
    // ASCII-only bounded payload: <=3072 characters and <=24 records in memory.
    // This leaves headroom beneath the 16KB data budget for UTF-16 and batch copies.
    if(kind==='boot'&&(!event.b||boots.some(text=>JSON.parse(text).b===event.b)))return;
    while(buffer.length&&(buffer.length+boots.length>=24||characters+text.length>3072))characters-=buffer.shift().length;
    if(buffer.length+boots.length>=24||characters+text.length>3072)return;
    // Keep the two build markers until their first piggyback; they share the same budget.
    (kind==='boot'?boots:buffer).push(text);characters+=text.length;
  }catch{}}
  function sample(snapshot){try{
    if(!active()||age()-lastSample<5000)return;
    lastSample=age();record('sample',snapshot);
  }catch{}}
  function batch(){try{
    if(!active()||(!boots.length&&!buffer.length)||age()-lastBatch<10000)return '';
    const selected=[];let encoded='';
    for(const text of [...boots,...buffer].slice(0,6)){
      const trial=encodeURIComponent('{"v":1,"p":"'+pageId+'","e":['+[...selected,text].join(',')+']}');
      if(trial.length>2000)break;
      selected.push(text);encoded=trial;
    }
    if(!selected.length){characters-=(boots.length?boots:buffer).shift().length;return ''}
    for(let i=0;i<selected.length;i++)characters-=(boots.length?boots:buffer).shift().length;
    lastBatch=age();return encoded;
  }catch{return ''}}
  const ua=navigator.userAgent||'',tesla=/Tesla/i.test(ua),endFlag=params.get('teslaEndFix');
  const category=tesla?'tesla':/iPhone|iPad|iPod|Macintosh.*Mobile\//i.test(ua)?'apple':/Hisense|VIDAA|Smart.?TV|HbbTV|Tizen|WebOS/i.test(ua)?'tv':/Chrome|Firefox|Safari|Edg\//i.test(ua)?'desktop':'other';
  window.TeslaTransitionDiagnostics=Object.freeze({get active(){try{return active()}catch{return false}},record,sample,batch});
  record('boot',{b:'diag-20261210-1',u:category,j:tesla,f:endFlag===null?'default':endFlag==='1'?'on':endFlag==='0'?'off':'invalid',m:!!window.TeslaLegacyHandoffAddon,n:endFlag==='1'||(endFlag===null&&tesla)});
}catch{}})();
/* TESLA_TRANSITION_DIAGNOSTICS_END */

(()=>{'use strict';const $=x=>document.getElementById(x),API='/api/youtube-search?q=';const params=new URLSearchParams(location.search);if(params.get('remote')==='1'){document.body.classList.add('remoteMode');$('desktopApp').style.display='none';$('qrBtn').style.display='none';$('qrBox').style.display='none';const box=$('remoteApp');box.style.display='block';box.className='remote';box.innerHTML='<div class="rTop"><b>Music</b><form id="rf"><input id="rq" placeholder="Hľadať skladbu alebo interpreta"><button>Hľadať</button></form></div><div id="rst">Vyhľadaj hudbu a ťukni na skladbu.</div><div id="rg" class="remoteGrid"></div>';const ses=params.get('s')||'';let sending=false;const esc=s=>String(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));async function rs(){const q=$('rq').value.trim();if(!q)return;$('rst').textContent='Hľadám…';try{let r=await fetch(API+encodeURIComponent(q)+'&limit=60&_='+Date.now(),{cache:'no-store'}),d=await r.json();if(d&&d.success&&typeof d.text==='string')d=JSON.parse(d.text);const a=(d.items||[]).slice(0,30);$('rg').innerHTML=a.map((x,i)=>'<button type="button" class="remoteCard" data-i="'+i+'"><img src="'+esc(x.artwork||'')+'"><span>'+esc(x.title||'')+'</span></button>').join('');document.querySelectorAll('.remoteCard').forEach(c=>c.onclick=async()=>{
  if(sending)return;
  const x=a[+c.dataset.i];if(!x||!ses)return;
  sending=true;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),9000);
  $('rst').textContent='Posielam: '+x.title;
  try{
    const r=await fetch('/api/simple-remote',{method:'POST',headers:{'content-type':'application/json'},
      signal:controller.signal,
      body:JSON.stringify({action:'send',session:ses,
        track:{id:x.youtubeId,title:x.title,uploader:x.artist,duration:x.duration,thumbnail:x.artwork}})});
    if(!r.ok||(await r.json())?.ok!==true)throw Error('not confirmed');
    $('rst').textContent='Odoslané do Tesly: '+x.title;
  }catch{$('rst').textContent='Odoslanie do Tesly sa nepodarilo potvrdiť.'}
  finally{clearTimeout(timeout);sending=false}
});$('rst').textContent=a.length+' výsledkov'}catch(e){$('rst').textContent='Chyba vyhľadávania'}}$('rf').onsubmit=e=>{e.preventDefault();rs()};return}function silentWavUrl(){const rate=8000,n=rate,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,x)=>{for(let i=0;i<x.length;i++)v.setUint8(o+i,x.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}const keepAlive=new Audio(silentWavUrl());keepAlive.loop=true;keepAlive.volume=0;const hold=()=>Promise.resolve(keepAlive.play()).catch(()=>{});document.addEventListener('pointerdown',hold,{once:true,capture:true});document.addEventListener('touchstart',hold,{once:true,capture:true});let player,ready=false,items=[],queue=[],idx=-1,current=null,shuffle=true,repeat=false,view='home';
let activeQueue=[], playbackEpoch=0, appliedEpoch=0, playingEpoch=0, endedEpoch=0, pendingStart=null, wantPlayback=false, pausePending=false;
let bootTimer=0, bootPoll=0, stallTimer=0, stateCheck=null, queueExpansion=null, pendingAdvance=null;
let mediaTrack=null, mediaState='', mediaPositionAt=0;
// Single embedded YouTube playlist owns automatic transitions. The app owns
// metadata, queue selection, seek and deliberate Next/Previous. No new player.
let nativePlaylist=null, nativeAdvanceWatch=null;
function cancelNativeAdvance() {
  const watch=nativeAdvanceWatch;
  nativeAdvanceWatch=null;
  if(watch?.timer)clearTimeout(watch.timer);
}
function nativeVideoUrlId(){
  try{
    const value=player?.getVideoUrl?.();
    if(!value)return '';
    const url=new URL(value,location.origin);
    const id=url.searchParams.get('v')||url.pathname.split('/').filter(Boolean).at(-1);
    return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';
  }catch{return ''}
}
// One-shot fallback only if the visible YouTube iframe did not advance itself.
// Never infer that a changed playlist index proves the video actually changed.
function scheduleNativeAdvance() {
  cancelNativeAdvance();
  const native=nativePlaylist;
  if(!native||!current||!wantPlayback||pausePending)return;
  const from=current.id,at=native.ids.indexOf(from),nextId=native.ids[at+1];
  if(at<0||!nextId)return;
  const watch={native,from,nextId,epoch:playbackEpoch,timer:0,
    pauseUntil:Date.now()+220,ignoredPause:false};
  nativeAdvanceWatch=watch;
  watch.timer=setTimeout(()=>{
    if(nativeAdvanceWatch!==watch)return;
    nativeAdvanceWatch=null;
    if(nativePlaylist!==native||current?.id!==from||playbackEpoch!==watch.epoch||
       !wantPlayback||pausePending||document.hidden||document.visibilityState==='hidden')return;
    if(syncNativePlaylistTrack())return;
    let state,actualId,index;
    try{
      state=player.getPlayerState();
      actualId=player.getVideoData()?.video_id;
      index=player.getPlaylistIndex();
    }catch{return}
    // Never trust a new playlist index alone: the old iframe picture may remain.
    // If the new video is genuinely playing, the ordinary sync path already won.
    if(state===YT.PlayerState.PLAYING&&actualId===nextId&&
       nativeVideoUrlId()===nextId&&player.getCurrentTime()>=0.20){
      syncNativePlaylistTrack();return;
    }
    // At most one explicit supported API command; never skip B when the
    // playlist index already moved beyond A while the picture is stale.
    try{
      if(index===at&&actualId===from&&typeof player.nextVideo==='function'){
        player.nextVideo();
      }else if(typeof player.loadVideoById==='function'){
        const target=activeQueue.find(v=>v.id===nextId);
        if(target)start(target,true);
      }
    }catch{}
  },3000);
}
function nativePlaylistEligible() {
  const ua=navigator.userAgent||'';
  return params.get('teslaNativePlaylist')!=='0'&&
    !/iPhone|iPad|iPod|Macintosh.*Mobile\//i.test(ua)&&
    !/Hisense|VIDAA|HbbTV|Tizen|WebOS|Smart.?TV/i.test(ua);
}
function nativePlaylistIds(track) {
  if(!nativePlaylistEligible()||repeat||!activeQueue.length)return [];
  const remaining=activeQueue.filter(item=>item.id!==track.id&&!playedIds.has(item.id));
  const available=remaining.length?remaining:activeQueue.filter(item=>item.id!==track.id);
  if(shuffle)for(let i=available.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[available[i],available[j]]=[available[j],available[i]];
  }
  return [track.id,...available.map(item=>item.id)].slice(0,140);
}
function syncNativePlaylistTrack() {
  if(!nativePlaylist||!ready||!wantPlayback||pausePending)return false;
  let index,id,list,state,position;
  try{
    state=player.getPlayerState();
    position=player.getCurrentTime();
    index=player.getPlaylistIndex();
    list=player.getPlaylist();
    id=player.getVideoData()?.video_id;
  }catch{return false}
  const native=nativePlaylist;
  // Do not change the displayed song on BUFFERING, CUED or a stale iframe.
  // Wait for the new video URL and forward-playing timeline to agree.
  if(state!==YT.PlayerState.PLAYING||!Number.isFinite(position)||position<0.20)return false;
  const urlId=nativeVideoUrlId();
  if(urlId&&urlId!==id)return false;
  if(!Number.isInteger(index)||index<0||index>=native.ids.length||
     !Array.isArray(list)||list.length!==native.ids.length||
     list.some((v,i)=>v!==native.ids[i])||native.ids[index]!==id)return false;
  if(id===current?.id){native.index=index;return false}
  const track=activeQueue.find(v=>v.id===id);
  if(!track)return false;
  cancelNativeAdvance();
  native.index=index;
  // A native YouTube transition must not invoke loadVideoById on B.
  const epoch=++playbackEpoch;
  appliedEpoch=epoch;playingEpoch=0;pendingStart=null;pendingAdvance=null;
  pendingSeek=null;sliderPreview=false;seekSettled=false;lastVerifiedTimeline=null;
  html5Recovery=null;clearStall();cancelStateCheck();clearCode5Timer();
  autoMediaHandoff={epoch,until:Date.now()+220,used:false};
  current=track;idx=activeQueue.findIndex(v=>v.id===id);
  recent=[track,...recent.filter(v=>v.id!==id)].slice(0,60);
  playedIds.add(id);save(STORE.recent,recent);
  localStorage.setItem(STORE.last,JSON.stringify(track));
  $('now').textContent=track.title;$('artist').textContent=track.artist;
  $('seek').value=0;$('elapsed').textContent='0:00';$('remaining').textContent='-0:00';
  mediaTrack=null;refreshPlayButton(true);drawQueue();persistSession();
  playingEpoch=epoch;
  autoMediaHandoff=null;
  $('status').textContent='Prehráva sa';
  claimTeslaMedia();media();
  return true;
}const STORE={likes:'teslaYT:likes',recent:'teslaYT:recent',last:'teslaYT:last'};const load=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch{return[]}},save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));let likes=load(STORE.likes),recent=load(STORE.recent),filter='music';const fmt=n=>{n=Math.max(0,Math.round(Number(n)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};const esc=s=>String(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));const map=x=>({id:x.youtubeId||String(x.id||'').replace(/^youtube:/,''),title:x.title||'',artist:x.artist||'YouTube',duration:Number(x.duration||0),art:x.artwork||''});function render(){ $('grid').innerHTML=items.map((x,i)=>'<div class="card" data-i="'+i+'"><div class="thumbWrap"><img class="thumb" src="'+esc(x.art)+'"><span class="dur">'+fmt(x.duration)+'</span><button class="fav '+(likes.some(l=>l.id===x.id)?'on':'')+'" data-like="'+i+'" aria-label="Obľúbené">'+(likes.some(l=>l.id===x.id)?'♥':'♡')+'</button></div><div class="ct">'+esc(x.title)+'</div><div class="ca">'+esc(x.artist)+'</div></div>').join('');document.querySelectorAll('.card').forEach(c=>c.onclick=e=>{if(e.target.closest('[data-like]'))return;start(items[+c.dataset.i])});document.querySelectorAll('[data-like]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=items[+b.dataset.like],on=likes.some(l=>l.id===x.id);likes=on?likes.filter(l=>l.id!==x.id):[x,...likes];save(STORE.likes,likes);if(view==='likes')items=[...likes];render()});drawQueue()}function drawQueue(){$('queue').innerHTML=(current?activeQueue:queue).map((x,i)=>'<div class="qi '+(i===idx?'on':'')+'">'+esc(x.title)+'</div>').join('')}let searchPage=0,searchQuery='',searchLoading=null,searchHasMore=false,relatedLoading=false,searchGeneration=0,searchItems=[],searchAbort=null,searchSupplementStarted=false;const playedIds=new Set(recent.slice(0,60).map(x=>x.id));
const SESSION_KEY='teslaYT:session';const safeLoadSession=()=>{try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch{return null}};function persistSession(){try{localStorage.setItem(SESSION_KEY,JSON.stringify({version:2,view,filter,query:$('q').value,searchQuery,items:items.slice(0,110),queue:(current?activeQueue:queue).slice(0,140),idx,current:current||null,shuffle,repeat}))}catch{}}function restoreSession(){const old=safeLoadSession();if(!old)return false;const valid=x=>x&&/^[A-Za-z0-9_-]{11}$/.test(String(x.id||''));view=['home','search','likes','recent'].includes(old.view)?old.view:'search';filter=['music','similar','artist'].includes(old.filter)?old.filter:'music';$('q').value=String(old.query||old.searchQuery||'');searchQuery=String(old.searchQuery||'');items=(Array.isArray(old.items)?old.items:[]).filter(valid).slice(0,110);queue=(Array.isArray(old.queue)?old.queue:[]).filter(valid).slice(0,140);if(!queue.length)queue=[...items];idx=Math.max(0,Math.min(queue.length-1,Number(old.idx)||0));shuffle=old.shuffle!==false;repeat=!!old.repeat;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));$('heading').textContent=view==='search'?'Vyhľadané · '+searchQuery:view==='recent'?'Naposledy prehrané':view==='likes'?'Obľúbené':'Pre teba';render();return true}

const showSearchStatus=message=>{const el=$('searchFeedback');if(el)el.textContent=message};

const SEARCH_LIMIT=100;
const searchIsCurrent=(q,gen)=>gen===searchGeneration&&q===searchQuery&&view==='search';
function stopSearchRequests(){
  ++searchGeneration;
  searchAbort?.abort();
  searchAbort=null;
  searchLoading=null;
}
function search(){
  const q=$('q').value.trim();if(!q)return;
  stopSearchRequests();++discoveryRequest;
  searchQuery=q;searchPage=0;searchHasMore=true;searchSupplementStarted=false;
  searchItems=[];items=searchItems;queue=[];view='search';
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  $('heading').textContent='Vyhľadané · '+q;render();persistSession();
  void loadSearchPage();
}
function addSearchRows(rows){
  const seen=new Set(searchItems.map(x=>x.id));
  const queued=new Set(queue.map(x=>x.id));
  for(const row of rows){
    if(searchItems.length>=SEARCH_LIMIT)break;
    if(!row||typeof row!=='object')continue;
    const item=map(row);
    if(!/^[A-Za-z0-9_-]{11}$/.test(item.id)||seen.has(item.id))continue;
    seen.add(item.id);searchItems.push(item);
    if(!queued.has(item.id)){queued.add(item.id);queue.push(item)}
  }
  items=searchItems;
}
function searchFeedback(){
  showSearchStatus(items.length
    ? items.length+' výsledkov'+(searchHasMore?' · ďalšie pri posunutí':'')
    : searchHasMore?'Ďalšie výsledky pri posunutí':'Žiadne výsledky. Skús iný výraz.');
}
const narrowLayout=()=>window.matchMedia?.('(max-width:850px)').matches===true;
const nearSearchBottom=()=>{const el=document.querySelector('.browse');if(!el)return false;return narrowLayout()?el.getBoundingClientRect().bottom<=window.innerHeight+500:el.scrollTop+el.clientHeight>=el.scrollHeight-500};

function fillSearchViewport(){
  if(view!=='search'||!searchHasMore||searchLoading||!searchItems.length)return;
  const el=document.querySelector('.browse');if(!el)return;
  const fits=narrowLayout()?document.scrollingElement?.scrollHeight<=window.innerHeight+2:el.clientHeight>0&&el.scrollHeight<=el.clientHeight+2;
  if(fits)void loadSearchPage();
}
window.addEventListener('resize',()=>setTimeout(fillSearchViewport,0),{passive:true});
async function loadSearchPage(){
  const q=searchQuery,gen=searchGeneration;
  if(!q||!searchHasMore||searchLoading||!searchIsCurrent(q,gen))return;
  const request={};searchLoading=request;
  const controller=searchAbort||(searchAbort=new AbortController());
  const signal=controller.signal;
  let fillEmpty=false,loadedPage=false;
  showSearchStatus(items.length?items.length+' výsledkov · načítavam…':'Hľadám prvé výsledky…');
  try{
    const p=searchPage;
    const r=await fetch(API+encodeURIComponent(q)+'&page='+p,{cache:'no-store',signal});
    if(!r.ok)throw Error('HTTP '+r.status);
    const d=await r.json();
    if(!searchIsCurrent(q,gen))return;
    if(!d||!Array.isArray(d.items))throw Error('Invalid search response');
    addSearchRows(d.items);loadedPage=true;
    searchPage=p+1;
    searchHasMore=!!d.hasMore&&searchPage<12&&searchItems.length<SEARCH_LIMIT;
    fillEmpty=searchItems.length===0&&searchHasMore;
    render();searchFeedback();persistSession();
    if(!searchSupplementStarted&&p===0){searchSupplementStarted=true;void appendNewMusic(q,gen,signal)}
  }catch(e){
    if(searchIsCurrent(q,gen)&&e?.name!=='AbortError')showSearchStatus('Načítanie zlyhalo. Skús vyhľadať znova.');
  }finally{
    if(searchLoading===request)searchLoading=null;
    if(loadedPage&&searchIsCurrent(q,gen))setTimeout(()=>{if(searchIsCurrent(q,gen))fillSearchViewport()},0);
    if(fillEmpty&&searchIsCurrent(q,gen))setTimeout(()=>{if(searchIsCurrent(q,gen)&&!searchItems.length)void loadSearchPage()},250);
  }
}
async function appendNewMusic(q,gen,signal){
  try{
    const r=await fetch('/api/youtube-new-results?q='+encodeURIComponent(q),{cache:'no-store',signal});
    if(!r.ok||!searchIsCurrent(q,gen))return;
    const data=await r.json();
    if(!searchIsCurrent(q,gen)||!Array.isArray(data?.items))return;
    // Keep room for demand-loaded pages rather than filling the whole view from suggestions.
    const before=searchItems.length;addSearchRows(data.items.slice(0,20));
    if(searchItems.length>=SEARCH_LIMIT)searchHasMore=false;
    if(searchItems.length!==before){render();searchFeedback();persistSession()}
  }catch{}
}

function uniqueTracks(list) {
  const seen=new Set();
  return list.filter(track=>track&&/^[A-Za-z0-9_-]{11}$/.test(track.id)&&!seen.has(track.id)&&seen.add(track.id));
}
async function queueRequest(path,timeout) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const r=await fetch(path,{cache:'no-store',signal:controller.signal});
    if(!r.ok)return [];
    const data=await r.json();
    return Array.isArray(data?.items)?data.items:[];
  }catch{return []}
  finally{clearTimeout(timer)}
}
function expandQueue(force=false) {
  if(!current||(!force&&activeQueue.length>idx+6))return Promise.resolve(false);
  const target=current.id, list=activeQueue, epoch=playbackEpoch;
  if(queueExpansion?.epoch===epoch)return queueExpansion.promise;
  const job={epoch,promise:null};
  const isCurrent=()=>playbackEpoch===epoch&&activeQueue===list&&current?.id===target;
  const seed=[current.artist!=='YouTube'?current.artist:'',current.title].filter(Boolean).join(' ').trim().slice(0,100);
  queueExpansion=job;
  job.promise=(async()=>{
    try {
      const excluded=new Set([target,...list.map(x=>x.id),...playedIds]);
      const valid=rows=>uniqueTracks(rows.filter(x=>x&&typeof x==='object').map(map)).filter(x=>!excluded.has(x.id));
      const related='/api/youtube-related?id='+encodeURIComponent(target)+'&exclude='+encodeURIComponent([...excluded].slice(0,80).join(','));
      let fresh=valid(await queueRequest(related,4500));
      if(!isCurrent())return false;
      if(!fresh.length&&seed){
        fresh=valid(await queueRequest(API+encodeURIComponent(seed)+'&page=0',9500));
      }
      if(!isCurrent())return false;
      list.push(...fresh);
      if(fresh.length){drawQueue();persistSession()}
      return fresh.length>0;
    } catch(e) {console.warn('related_failed',e.message);return false}
    finally {if(queueExpansion===job)queueExpansion=null}
  })();
  return job.promise;
}
function playerTrackId() {
  try {
    const value=player?.getVideoUrl?.();
    if(value){
      const url=new URL(value,location.origin);
      const id=url.searchParams.get('v')||url.pathname.split('/').filter(Boolean).at(-1);
      if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return id;
    }
  } catch {}
  try{return player?.getVideoData?.()?.video_id||''}catch{return ''}
}
function matchesCurrentVideo() {
  const id=playerTrackId();
  return !id||id===current?.id;
}
function claimTeslaMedia() {
  try {
    keepAlive.muted=false;keepAlive.volume=0.01;keepAlive.loop=true;
    if(keepAlive.paused)hold();
  } catch {}
}
function refreshPlayButton(playing=wantPlayback) {
  $('play').classList.toggle('paused',playing);
  $('play').setAttribute('aria-label',playing?'Pozastaviť':'Prehrať');
}
function clearStall(){if(stallTimer){clearTimeout(stallTimer);stallTimer=0}}
function watchStall(){
  if(stallTimer||!ready||!wantPlayback)return;
  const epoch=playbackEpoch;
  stallTimer=setTimeout(()=>{
    stallTimer=0;
    if(epoch!==playbackEpoch||appliedEpoch!==epoch||!wantPlayback)return;
    const state=player?.getPlayerState?.();
    if(matchesCurrentVideo()&&(state===YT.PlayerState.PLAYING||state===YT.PlayerState.ENDED))return;
    if(playingEpoch===epoch&&state===YT.PlayerState.BUFFERING&&!html5Recovery?.tried){
      $('status').textContent='Pripojenie je pomalé. Prehrávač čaká na dáta.';
      return;
    }
    playbackFailure('Skladba sa načítava dlhšie. Stlač Prehrať a skús znova.');
  },14000);
}
function cancelStateCheck(){if(stateCheck){clearTimeout(stateCheck.timer);stateCheck=null}}
function pausePlayback() {
  cancelNativeAdvance();
  autoMediaHandoff=null;
  transitionDiagnostic('pause-call');
  terminalEndAddon('reset');
  clearCode5Timer();
  const mustPause=wantPlayback||playingEpoch===playbackEpoch;
  wantPlayback=false;pendingAdvance=null;pausePending=ready&&mustPause;clearStall();cancelStateCheck();
  if(ready&&mustPause)try{player?.pauseVideo()}catch{}
  try{keepAlive.pause()}catch{}
  if(current)$('status').textContent='Pozastavené';
  refreshPlayButton(false);media();
}
function tvPageVisible(){
  return !document.hidden&&document.visibilityState!=='hidden'&&document.visibilityState!=='prerender'&&navigator.onLine!==false;
}
function clearCode5Timer(){
  if(html5Recovery?.timer){clearTimeout(html5Recovery.timer);html5Recovery.timer=0}
}
function retryCode5(recovery,mode){
  if(recovery!==html5Recovery||recovery.epoch!==playbackEpoch||recovery.tried)return;
  clearCode5Timer();
  recovery.tried=true;recovery.mode=mode;wantPlayback=true;pausePending=false;
  refreshPlayButton(true);
  $('status').textContent='Obnovujem prehrávanie od '+fmt(recovery.position)+'…';
  try{player.loadVideoById({videoId:recovery.id,startSeconds:recovery.position});watchStall()}
  catch{playbackFailure('Prehrávanie sa nepodarilo obnoviť. Použi Otvoriť v YouTube.')}
}
function videoAlreadyRecovered(recovery){
  if(!recovery||recovery!==html5Recovery||recovery.epoch!==playbackEpoch||playerTrackId()!==recovery.id)return false;
  try{
    if(player.getPlayerState()!==YT.PlayerState.PLAYING)return false;
    const t=readCurrentTimeline();
    return !!t&&t.position>recovery.positionAtFailure+0.25;
  }catch{return false}
}
function scheduleCode5(recovery){
  autoRecoveryUsedEpoch=playbackEpoch;
  clearStall();cancelStateCheck();pendingAdvance=null;
  $('status').textContent='YouTube prerušil prehrávanie. Skúšam pokračovať od '+fmt(recovery.position)+'…';
  drawTimeline(recovery.timeline);updateOfficialLink(true);
  recovery.timer=setTimeout(()=>{
    recovery.timer=0;
    if(recovery!==html5Recovery||recovery.epoch!==playbackEpoch||current?.id!==recovery.id||!wantPlayback||pausePending)return;
    if(!tvPageVisible()||playerTrackId()!==recovery.id){
      playbackFailure('Obnova je pozastavená. Stlač Prehrať.');
      return;
    }
    if(videoAlreadyRecovered(recovery)){
      onPlayerState({data:YT.PlayerState.PLAYING});
      return;
    }
    retryCode5(recovery,'auto');
  },400);
}
function playPlayback() {
  if(!current)return;
  const recovery=html5Recovery;
  if(recovery?.epoch===playbackEpoch){
    if(recovery.tried){
      $('status').textContent='YouTube prehrávač má problém (kód 5). Použi Otvoriť v YouTube.';
      return;
    }
    retryCode5(recovery,'manual');
    return;
  }
  wantPlayback=true;pausePending=false;
  refreshPlayButton(true);claimTeslaMedia();
  if(!ready){pendingStart={track:current,epoch:playbackEpoch};armBoot();return}
  if(appliedEpoch!==playbackEpoch){applyStart({track:current,epoch:playbackEpoch});return}
  try{player.playVideo();watchStall()}catch{playbackFailure('Prehrávanie sa nepodarilo spustiť. Skús znova.')}
}
function playbackFailure(message) {
  transitionDiagnostic('failure');
  terminalEndAddon('reset');
  clearCode5Timer();
  pendingStart=null;wantPlayback=false;pausePending=false;pendingAdvance=null;clearStall();cancelStateCheck();
  try{keepAlive.pause()}catch{}
  $('status').textContent=message;
  refreshPlayButton(false);media();
}
function applyStart(intent) {
  if(!ready||intent.epoch!==playbackEpoch||appliedEpoch===intent.epoch)return;
  pendingStart=null;
  appliedEpoch=intent.epoch;
  $('status').textContent=wantPlayback?'Načítavam skladbu…':'Skladba je pripravená';
  try {
    const request={videoId:intent.track.id,startSeconds:0};
    const ids=nativePlaylistIds(intent.track);
    nativePlaylist=null;
    if(wantPlayback&&ids.length>1&&typeof player.loadPlaylist==='function'&&
       typeof player.getPlaylist==='function'&&typeof player.getPlaylistIndex==='function'){
      // Official YouTube IFrame playlist keeps playing B internally when the
      // host page is not scheduled. No JS next()/loadVideoById for each song.
      try {
        player.loadPlaylist(ids,0,0);
        if(typeof player.setLoop==='function')player.setLoop(false);
        nativePlaylist={ids,index:0};
      }catch {
        // Unsupported iframe version: use the original single-video owner.
        nativePlaylist=null;player.loadVideoById(request);
      }
      transitionDiagnostic('load-request');
      watchStall();
    }else if(wantPlayback){transitionDiagnostic('load-request');player.loadVideoById(request);watchStall()}
    else {transitionDiagnostic('cue-request');player.cueVideoById(request)}
  } catch(e) {
    appliedEpoch=0;
    playbackFailure('Prehrávač odmietol spustenie: '+(e?.message||'neznáma chyba'));
  }
}
// Ignore at most one transient system PAUSE in the first 220ms of a natural
// handoff while B is not playing. The app Pause, deliberate MediaSession pauses
// outside this narrow window, and YouTube autoplay restrictions are unchanged.
let autoMediaHandoff=null;
function ignoreTransientMediaPause() {
  // Native iframe may report B while the app correctly still displays A.
  // Ignore at most one spontaneous OS pause in that exact handoff window.
  const native=nativeAdvanceWatch;
  if(native&&!native.ignoredPause&&native.epoch===playbackEpoch&&
     native.from===current?.id&&Date.now()<=native.pauseUntil&&
     wantPlayback&&!pausePending){
    try{
      const state=player.getPlayerState();
      if(state===YT.PlayerState.UNSTARTED||state===YT.PlayerState.BUFFERING||
         state===YT.PlayerState.CUED||state===YT.PlayerState.ENDED){
        native.ignoredPause=true;return true;
      }
    }catch{}
  }
  const h=autoMediaHandoff;
  if(!h||h.used||h.epoch!==playbackEpoch||Date.now()>h.until||
      playingEpoch===playbackEpoch||!wantPlayback||pausePending||
      !ready||appliedEpoch!==playbackEpoch||!matchesCurrentVideo())return false;
  let state;
  try{state=player.getPlayerState()}catch{return false}
  if(state!==YT.PlayerState.UNSTARTED&&state!==YT.PlayerState.BUFFERING&&state!==YT.PlayerState.CUED)return false;
  h.used=true;
  return true;
}
function handleMediaPause() {
  transitionDiagnostic('media-pause');
  if(ignoreTransientMediaPause())return;
  autoMediaHandoff=null;
  pausePlayback();
}
function start(t, keepQueue=false) {
  if(!t||!/^[A-Za-z0-9_-]{11}$/.test(t.id))return;
  const automaticEnd=keepQueue&&endedEpoch===playbackEpoch&&wantPlayback&&
    params.get('teslaMediaHandoff')!=='0'&&
    !/Hisense|VIDAA|HbbTV|Tizen|WebOS|Smart.?TV/i.test(navigator.userAgent||'');
  if(!keepQueue){
    const fromBrowse=items.some(x=>x.id===t.id);
    activeQueue=uniqueTracks(fromBrowse?items:[t,...queue]);
  }
  if(!activeQueue.some(x=>x.id===t.id))activeQueue.unshift(t);
  pendingAdvance=null;clearStall();cancelStateCheck();
  clearCode5Timer();
  const epoch=++playbackEpoch;
  cancelNativeAdvance();
  nativePlaylist=null;
  autoMediaHandoff=automaticEnd?{epoch,until:Date.now()+220,used:false}:null;
  pendingSeek=null;sliderPreview=false;seekSettled=false;lastVerifiedTimeline=null;html5Recovery=null;
  current=t;idx=activeQueue.findIndex(x=>x.id===t.id);
  updateOfficialLink(false);
  wantPlayback=true;pausePending=false;
  document.body.classList.add('musicPlaying');
  if(!keepQueue&&!document.body.classList.contains('miniPlayer')&&window.innerWidth<=850)window.scrollTo({top:0,behavior:'smooth'});
  if(!automaticEnd)claimTeslaMedia();
  recent=[t,...recent.filter(x=>x.id!==t.id)].slice(0,60);
  playedIds.add(t.id);save(STORE.recent,recent);
  localStorage.setItem(STORE.last,JSON.stringify(t));
  $('now').textContent=t.title;$('artist').textContent=t.artist;
  $('seek').value=0;$('elapsed').textContent='0:00';$('remaining').textContent='-0:00';
  refreshPlayButton(true);drawQueue();persistSession();
  if(!automaticEnd)media();
  const intent={track:t,epoch};
  if(ready)applyStart(intent);
  else {pendingStart=intent;$('status').textContent='Player sa inicializuje…';armBoot()}
}
function pickNext() {
  if(!activeQueue.length)return null;
  if(repeat&&current)return current;
  const at=activeQueue.findIndex(x=>x.id===current?.id);
  if(!shuffle)return activeQueue[at+1]||null;
  const choices=activeQueue.filter(({id})=>id!==current?.id&&!playedIds.has(id));
  return choices.length?choices[Math.floor(Math.random()*choices.length)]:null;
}
function next() {
  if(html5Recovery?.timer)playbackFailure('Obnova je pozastavená.');
  if(!current&&!activeQueue.length)return;
  const pick=pickNext();
  if(pick){start(pick,true);return}
  if(!current||pendingAdvance)return;
  const request={epoch:playbackEpoch};
  pendingAdvance=request;
  void expandQueue(true).then(()=>{
    if(pendingAdvance!==request||request.epoch!==playbackEpoch)return;
    pendingAdvance=null;
    const candidate=pickNext();
    if(candidate)start(candidate,true);
    else if(endedEpoch===playbackEpoch){pausePlayback();$('status').textContent='Ďalšia skladba nie je dostupná.'}
  });
}
function prev() {
  if(!activeQueue.length)return;
  const at=activeQueue.findIndex(x=>x.id===current?.id);
  start(activeQueue[(at<=0?activeQueue.length:at)-1],true);
}
let pendingSeek=null, sliderPreview=false, seekSettled=false;
let lastVerifiedTimeline=null,html5Recovery=null,autoRecoveryUsedEpoch=-1;
function readCurrentTimeline() {
  if(!ready||!current||appliedEpoch!==playbackEpoch||!matchesCurrentVideo())return null;
  try {
    const duration=player.getDuration(), position=player.getCurrentTime();
    if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(position))return null;
    return {duration, position:Math.max(0,Math.min(duration,position))};
  } catch{return null}
}
function displayTimeline(sample) {
  const cmd=pendingSeek;if(cmd?.epoch!==playbackEpoch)return sample;
  const dt=Date.now()-cmd.at;
  if((dt>=180&&Math.abs(sample.position-cmd.target)<=1.25)||dt>=2200){
    pendingSeek=null;seekSettled=true;return sample;
  }
  return {...sample,position:Math.min(sample.duration,cmd.target)};
}
function updateOfficialLink(withPosition) {
  const link=$('openYouTube');if(!link)return;
  if(!/^[A-Za-z0-9_-]{11}$/.test(current?.id||'')){link.hidden=true;return}
  const linkUrl=new URL('https://www.youtube.com/watch');
  linkUrl.searchParams.set('v',current.id);
  if(withPosition){
    const t=html5Recovery?.epoch===playbackEpoch?html5Recovery.timeline:readCurrentTimeline();
    if(t&&t.position>=1&&t.position<t.duration-1)linkUrl.searchParams.set('t',Math.floor(t.position)+'s');
  }
  link.href=linkUrl.href;link.hidden=false;
}
const officialLink=$('openYouTube');
if(officialLink)officialLink.onclick=()=>updateOfficialLink(true);
function drawTimeline(t) {
  if(!t)return;
  if(!sliderPreview)$('seek').value=Math.round(t.position/t.duration*1000);
  $('elapsed').textContent=fmt(t.position);$('remaining').textContent='-'+fmt(Math.max(0,t.duration-t.position));
}
function seekTrack(value, relative=false) {
  if(html5Recovery?.timer){playbackFailure('Obnova je pozastavená. Stlač Prehrať.');return}
  if(!Number.isFinite(value)||typeof player?.seekTo!=='function')return;
  const t=readCurrentTimeline();if(!t)return;
  // YouTube seekTo starts playback from CUED or UNSTARTED. Only seek a live or truly paused item.
  let state;try{state=player.getPlayerState()}catch{return}
  const states=YT.PlayerState;
  if(state!==states.PAUSED&&(!wantPlayback||(state!==states.PLAYING&&state!==states.BUFFERING)))return;
  const cmd=pendingSeek;
  const base=(cmd?.epoch===playbackEpoch&&Date.now()-cmd.at<2200)?cmd.target:t.position;
  // Stay inside the current item; an explicit seek must not become Next.
  const target=Math.max(0,Math.min(Math.max(0,t.duration-0.25),relative?base+value:value));
  try {
    terminalEndAddon('seek');
    player.seekTo(target,true);
    pendingSeek={epoch:playbackEpoch,target,at:Date.now()};
    drawTimeline({...t,position:target});teslaPanelBridge(true,{...t,position:target});
  } catch {}
}
function seekOffset(details) {
  const n=details?.seekOffset;return Number.isFinite(n)&&n>0?n:10;
}
function tick() {
  if(!ready||!current)return;
  if(nativePlaylist&&wantPlayback)syncNativePlaylistTrack();
  const sample=readCurrentTimeline();
  const recovery=html5Recovery?.epoch===playbackEpoch?html5Recovery:null;
  if(sample&&!recovery&&playingEpoch===playbackEpoch&&wantPlayback&&!pendingSeek){
    try{if(player.getPlayerState()===YT.PlayerState.PLAYING)lastVerifiedTimeline=sample}catch{}
  }
  const t=recovery?.timeline||(sample?displayTimeline(sample):null);
  drawTimeline(t);
  teslaPanelBridge(seekSettled,t);seekSettled=false;
  terminalEndAddon('tick');
  transitionDiagnostic('sample',{},sample);
}
/* Focus refreshes Media Session only; optional historical handoff uses the existing tick. */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&current){teslaPanelBridge(true);if(wantPlayback&&player?.getPlayerState?.()===1)claimTeslaMedia()}});window.addEventListener('focus',()=>{if(current)teslaPanelBridge(true)});

function teslaPanelBridge(force=false,sample) {
  if(!current||!('mediaSession' in navigator))return;
  // Do not publish B as playing while it is still UNSTARTED/BUFFERING.
  if(autoMediaHandoff?.epoch===playbackEpoch&&playingEpoch!==playbackEpoch)return;
  try {
    const ms=navigator.mediaSession;
    if(mediaTrack!==current){
      ms.metadata=new MediaMetadata({title:String(current.title||'Music'),artist:String(current.artist||'YouTube'),album:'Music',artwork:current.art?[{src:current.art,sizes:'512x512'}]:[]});
      mediaTrack=current;
      mediaPositionAt=0;
      try{ms.setPositionState?.()}catch{}
    }
    const state=wantPlayback?'playing':'paused';
    if(mediaState!==state){ms.playbackState=state;mediaState=state}
    const now=Date.now();
    if((force||now-mediaPositionAt>=1000)&&typeof ms.setPositionState==='function'){
      const raw=sample===undefined?(html5Recovery?.timeline||readCurrentTimeline()):sample;
      const t=sample===undefined&&raw?displayTimeline(raw):raw;
      if(t){ms.setPositionState({duration:t.duration,position:t.position,playbackRate:1});mediaPositionAt=now}
    }
  } catch(e) {console.warn('tesla_media_sync_failed',e?.message||'unknown')}
}
function media(){teslaPanelBridge(true)}
function bindMediaActions() {
  if(!('mediaSession' in navigator))return;
  const ms=navigator.mediaSession;
  for(const [a,h] of [['play',playPlayback],['pause',handleMediaPause],['nexttrack',next],['previoustrack',prev],['seekbackward',d=>seekTrack(-seekOffset(d),true)],['seekforward',d=>seekTrack(seekOffset(d),true)],['seekto',d=>seekTrack(d?.seekTime)]])
    try{ms.setActionHandler(a,h)}catch{}
}
function restoreLastTrack() {
  let track=null;
  try{track=JSON.parse(localStorage.getItem(STORE.last)||'null')}catch{}
  if(!track||!/^[A-Za-z0-9_-]{11}$/.test(track.id))return;
  activeQueue=uniqueTracks([...(queue.some(x=>x.id===track.id)?[]:[track]),...queue]);
  start(track,true);
}
// Diagnostic adapter reads scalars only and always fails closed before transport.
let diagnosticSampleAt=-Infinity;
function transitionDiagnostic(kind,extra={},sample) {
  try{
    if(params.get('teslaDiag')==='0')return;
    const collector=window.TeslaTransitionDiagnostics;
    if(collector?.active!==true)return;
    if(kind==='sample'){
      const now=Date.now();if(now-diagnosticSampleAt<5000)return;diagnosticSampleAt=now;
    }
    const id=playerTrackId();
    const timeline=sample===undefined&&ready&&current&&appliedEpoch===playbackEpoch&&id===current.id
      ?{position:player?.getCurrentTime?.(),duration:player?.getDuration?.()}:sample;
    const flag=params.get('teslaEndFix'),tesla=/Tesla/i.test(navigator.userAgent||'');
    const state=Object.prototype.hasOwnProperty.call(extra,'s')?extra.s:player?.getPlayerState?.();
    const snapshot={x:playbackEpoch,a:appliedEpoch,g:playingEpoch,z:endedEpoch,s:state,
      i:!id?'missing':id===current?.id?'match':'other',w:wantPlayback,o:pausePending,
      v:document.hidden?'hidden':['visible','hidden','prerender'].includes(document.visibilityState)?document.visibilityState:'unknown',
      m:!!window.TeslaLegacyHandoffAddon,n:flag==='1'||(flag===null&&tesla),
      h:!!pendingSeek,c:!!html5Recovery,...extra};
    if(timeline){snapshot.p=Math.round(timeline.position*1000);snapshot.d=Math.round(timeline.duration*1000)}
    if(kind==='sample')collector.sample(snapshot);else collector.record(kind,snapshot);
  }catch{}
}
function transitionDiagnosticQuery(){
  try{
    if(params.get('teslaDiag')==='0')return '';
    const collector=window.TeslaTransitionDiagnostics;
    if(collector?.active!==true)return '';
    const encoded=collector.batch();
    if(typeof encoded!=='string'||!encoded||encoded.length>2000)return '';
    const raw=decodeURIComponent(encoded);
    if(encodeURIComponent(raw)!==encoded)return '';
    const data=JSON.parse(raw);
    if(data?.v!==1||!/^[a-f0-9]{24}$/.test(data.p)||!Array.isArray(data.e)||!data.e.length||data.e.length>6)return '';
    return '&td='+encoded;
  }catch{return ''}
}
// Optional historical handoff: one 80ms timeout, all transport remains with this owner.
let legacyHandoff=null;
function terminalEndAddon(action) {
  if(nativePlaylist&&action==='tick')return false;
  const flag=params.get('teslaEndFix');
  if(flag!=='1'&&(flag!==null||!/Tesla/i.test(navigator.userAgent||'')))return false;
  if(action==='reset'||action==='seek'){
    if(legacyHandoff){transitionDiagnostic('handoff-cancel',{r:action});clearTimeout(legacyHandoff.timer)}
    legacyHandoff=null;
  }
  try{
    const addon=window.TeslaLegacyHandoffAddon;
    if(!addon)return false;
    if(action==='reset'||action==='seek'){addon[action]?.(playbackEpoch);return false}
    if(action!=='tick'||legacyHandoff||typeof addon.arm!=='function'||typeof addon.confirm!=='function')return false;
    const snapshot=()=>{
      const timeline=readCurrentTimeline();
      return {epoch:playbackEpoch,id:current?.id||'',actualState:player?.getPlayerState?.(),
        active:ready&&playingEpoch===playbackEpoch&&appliedEpoch===playbackEpoch&&playerTrackId()===current?.id,
        ended:endedEpoch===playbackEpoch,wanted:wantPlayback,pausePending,
        blocked:!!(pendingSeek||sliderPreview||html5Recovery),
        position:timeline?.position,duration:timeline?.duration};
    };
    if(addon.arm(snapshot())!==true)return false;
    const request={epoch:playbackEpoch,id:current.id,timer:0};
    legacyHandoff=request;
    transitionDiagnostic('handoff-arm');
    request.timer=setTimeout(()=>{
      if(legacyHandoff!==request)return;
      legacyHandoff=null;
      try{
        if(request.epoch!==playbackEpoch||request.id!==current?.id||window.TeslaLegacyHandoffAddon!==addon){transitionDiagnostic('handoff-cancel',{r:'stale'});addon.reset?.();return}
        const fresh=snapshot();
        if(addon.confirm(fresh)!==true){transitionDiagnostic('handoff-cancel',{r:'policy'});return}
        transitionDiagnostic('handoff-fire',{r:fresh.actualState===YT.PlayerState.ENDED?'ended':'playing',s:fresh.actualState},{position:fresh.position,duration:fresh.duration});
        if(fresh.actualState===YT.PlayerState.ENDED){onPlayerState({data:YT.PlayerState.ENDED});return}
        endedEpoch=playbackEpoch;clearStall();next();
      }catch{try{addon.reset?.()}catch{}}
    },80);
  }catch{return false}
  return false;
}
function onPlayerState(e, confirming=false) {
  transitionDiagnostic('state-in',{y:e?.data});
  if(e?.data===YT.PlayerState.PLAYING)syncNativePlaylistTrack();
  if(!current||appliedEpoch!==playbackEpoch||!matchesCurrentVideo()){
    transitionDiagnostic('state-reject',{y:e?.data,r:!current?'no-current':appliedEpoch!==playbackEpoch?'unapplied':'identity'});return;
  }
  const states=YT.PlayerState;
  const actual=player?.getPlayerState?.();
  if(Number.isFinite(actual)&&actual!==e.data){
    transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'state-mismatch'});
    if(!confirming&&!stateCheck){
      const epoch=playbackEpoch;
      const check={timer:0};
      stateCheck=check;
      check.timer=setTimeout(()=>{
        if(stateCheck!==check)return;
        stateCheck=null;
        if(epoch===playbackEpoch)onPlayerState(e,true);
      },90);
    }
    return;
  }
  cancelStateCheck();
  if(e.data===states.PLAYING){
    if(pausePending||(html5Recovery?.timer&&!videoAlreadyRecovered(html5Recovery))){transitionDiagnostic('state-reject',{y:e.data,s:actual,r:pausePending?'pause-pending':'recovery'});return}
    transitionDiagnostic('state-accept',{y:e.data,s:actual,r:'playing'});
    terminalEndAddon('reset');
    clearCode5Timer();html5Recovery=null;clearStall();
    const first=playingEpoch!==playbackEpoch;
    playingEpoch=playbackEpoch;
    autoMediaHandoff=null;
    wantPlayback=true;
    refreshPlayButton(true);claimTeslaMedia();$('status').textContent='Prehráva sa';
    if(first)void expandQueue();
  } else if(e.data===states.PAUSED){
    if(html5Recovery?.timer&&!pausePending){transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'recovery'});return}
    if(pausePending||playingEpoch===playbackEpoch){
      transitionDiagnostic('state-accept',{y:e.data,s:actual});
      terminalEndAddon('reset');
      pausePending=false;wantPlayback=false;pendingAdvance=null;clearStall();
      try{keepAlive.pause()}catch{}
      refreshPlayButton(false);$('status').textContent='Pozastavené';
    }else transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'unplayed'});
  } else if(e.data===states.BUFFERING){
    if(wantPlayback){transitionDiagnostic('state-accept',{y:e.data,s:actual});$('status').textContent='Načítavam skladbu…';watchStall()}
    else transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'intent'});
  } else if(e.data===states.ENDED){
    terminalEndAddon('reset');
    if(html5Recovery?.epoch===playbackEpoch){transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'recovery'});return}
    const seek=pendingSeek;
    const timeline=seek?readCurrentTimeline():null;
    if(seek?.epoch===playbackEpoch&&timeline&&seek.target<timeline.duration-3&&Date.now()-seek.at<2200){transitionDiagnostic('state-reject',{y:e.data,s:actual,r:'seek'});return}
    if(!wantPlayback||playingEpoch!==playbackEpoch||endedEpoch===playbackEpoch){transitionDiagnostic('state-reject',{y:e.data,s:actual,r:!wantPlayback?'intent':playingEpoch!==playbackEpoch?'unplayed':'duplicate'});return}
    transitionDiagnostic('state-accept',{y:e.data,s:actual,r:'ended'});
    endedEpoch=playbackEpoch;clearStall();
    // With a native playlist the YouTube iframe owns A → B. Avoid replacing
    // the iframe with a new loadVideoById while it advances internally.
    const native=nativePlaylist;
    let actualNative=false;
    if(native&&native.ids.indexOf(current.id)>=0&&
       native.ids.indexOf(current.id)<native.ids.length-1){
      try{
        const list=player.getPlaylist();
        actualNative=Array.isArray(list)&&list.length===native.ids.length&&
          list.every((id,i)=>id===native.ids[i]);
      }catch{}
    }
    if(actualNative){
      $('status').textContent='Načítavam ďalšiu skladbu…';
      autoMediaHandoff={epoch:playbackEpoch,until:Date.now()+220,used:false};
      scheduleNativeAdvance();
    }else {
      $('status').textContent='Hľadám ďalšiu skladbu…';next();
    }
  }
  media();
}
function clearBoot() {
  if(bootPoll){clearInterval(bootPoll);bootPoll=0}
  if(bootTimer){clearTimeout(bootTimer);bootTimer=0}
}
function armBoot() {
  if(ready)return;
  if(!bootTimer)bootTimer=setTimeout(()=>{
    clearBoot();
    if(ready)return;
    if(pendingStart)playbackFailure('YouTube sa nepripravil včas. Stlač Prehrať a skús znova.');
  },12000);
  if(!player&&!bootPoll)bootPoll=setInterval(initYT,250);
  initYT();
}
function initYT() {
  if(ready||player||!window.YT||!YT.Player)return;
  try {
    player=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,autoplay:1,controls:1,rel:0,origin:location.origin},events:{
      onReady:e=>{
        if(ready)return;
        if(!player&&e?.target)player=e.target;
        ready=true;clearBoot();$('status').textContent='Player pripravený';
        setInterval(tick,350);
        if(pendingStart)applyStart(pendingStart);
        else if(!current)restoreLastTrack();
      },
      onStateChange:onPlayerState,
      onAutoplayBlocked:()=>{
        transitionDiagnostic('autoplay-blocked');
        if(current&&appliedEpoch===playbackEpoch&&wantPlayback&&matchesCurrentVideo()){
          if(html5Recovery?.mode==='auto'){html5Recovery.tried=false;html5Recovery.mode='';}
          playbackFailure('Automatické prehrávanie je blokované. Stlač Prehrať.');
        }
      },
      onError:e=>{
        transitionDiagnostic('yt-error',{ec:e?.data});
        if(current&&appliedEpoch===playbackEpoch&&matchesCurrentVideo()){
          terminalEndAddon('reset');
          if(e.data===5){
            const previous=html5Recovery?.epoch===playbackEpoch?html5Recovery:null;
            if(previous?.timer)return; // Duplicate failure while the first recovery is queued.
            const hadPendingSeek=!!pendingSeek;
            if(!previous){
              const timeline=lastVerifiedTimeline;
              const position=timeline?Math.max(0,Math.min(timeline.position,timeline.duration-0.25)):0;
              html5Recovery={epoch:playbackEpoch,id:current.id,position,timeline,positionAtFailure:Math.max(position,readCurrentTimeline()?.position||0),tried:autoRecoveryUsedEpoch===playbackEpoch,timer:0,mode:''};
            }
            pendingSeek=null;sliderPreview=false;
            const recovery=html5Recovery;
            if(!previous&&!recovery.tried&&!hadPendingSeek&&wantPlayback&&!pausePending&&playingEpoch===playbackEpoch&&
              recovery.timeline&&recovery.position>0&&recovery.position<recovery.timeline.duration-3&&
              tvPageVisible()&&playerTrackId()===recovery.id){
              scheduleCode5(recovery);
            }else{
              playbackFailure(recovery.tried
                ?'YouTube prehrávač má problém (kód 5). Použi Otvoriť v YouTube.'
                :'YouTube prehrávač má problém (kód 5). Stlač Prehrať a skús pokračovať od '+fmt(recovery.position)+'.');
              drawTimeline(recovery.timeline);updateOfficialLink(true);
            }
          }else{
            playbackFailure('YouTube odmietol prehratie (kód '+e.data+'). Skús inú skladbu.');
          }
          console.warn('youtube_player_error',e.data,current.id);
        }
      }
    }});
    if(bootPoll){clearInterval(bootPoll);bootPoll=0}
  } catch(e) {
    clearBoot();
    playbackFailure('YouTube prehrávač sa nepodarilo inicializovať. Stlač Prehrať a skús znova.');
    console.warn('youtube_player_init_failed',e?.message||'unknown');
  }
}
window.onYouTubeIframeAPIReady=initYT;
transitionDiagnostic('boot',{b:'main-diag-20261210-1'});
bindMediaActions();
armBoot();
const remoteSession=localStorage.getItem('teslaYT:remoteSession')||('t'+Date.now().toString(36)+Math.random().toString(36).slice(2));localStorage.setItem('teslaYT:remoteSession',remoteSession);const qrUrl=location.origin+'/?remote=1&s='+encodeURIComponent(remoteSession);$('qrImg').src='https://api.qrserver.com/v1/create-qr-code/?size=320x320&data='+encodeURIComponent(qrUrl);$('qrBtn').onclick=()=>$('qrBox').classList.toggle('show');
const REMOTE_POLL_MS=1500;
let remoteSeq=0,remoteEpoch='',remoteTimer=null,remoteRequest=null,remoteRunning=true,remoteDelay=REMOTE_POLL_MS;
function scheduleRemote(delay=remoteDelay){
  if(!remoteRunning||remoteRequest)return;
  if(remoteTimer!==null)clearTimeout(remoteTimer);
  remoteTimer=setTimeout(()=>{remoteTimer=null;void pollRemote()},delay);
}
async function pollRemote(){
  if(!remoteRunning||remoteRequest)return;
  const controller=new AbortController();
  remoteRequest=controller;
  const timeout=setTimeout(()=>controller.abort(),4200);
  try{
    const r=await fetch('/api/simple-remote?session='+encodeURIComponent(remoteSession)+'&last='+remoteSeq+transitionDiagnosticQuery(),
      {cache:'no-store',signal:controller.signal});
    if(!r.ok)throw Error('remote');
    let d=await r.json();
    if(d&&d.success&&typeof d.text==='string')d=JSON.parse(d.text);
    if(!remoteRunning||controller.signal.aborted)return;
    remoteDelay=REMOTE_POLL_MS;
    if(typeof d?.epoch==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(d.epoch)&&d.epoch!==remoteEpoch){
      remoteEpoch=d.epoch;remoteSeq=0;
    }
    if(d&&Number.isSafeInteger(d.seq)&&d.seq>remoteSeq&&d.track&&typeof d.track==='object'){
      const t=map(d.track);
      if(typeof t.id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(t.id))return;
      remoteSeq=d.seq;
      if(!queue.some(x=>x.id===t.id))queue.unshift(t);
      start(t);
    }
  }catch{if(remoteRunning)remoteDelay=Math.min(remoteDelay*2,7200)}
  finally{
    clearTimeout(timeout);
    if(remoteRequest===controller)remoteRequest=null;
    scheduleRemote();
  }
}
scheduleRemote();
document.querySelector('.browse')?.addEventListener('scroll',()=>{if(view==='search'&&nearSearchBottom())void loadSearchPage()},{passive:true});
window.addEventListener('scroll',()=>{if(narrowLayout()&&view==='search'&&nearSearchBottom())void loadSearchPage()},{passive:true});
window.addEventListener('pagehide',()=>{
  if(html5Recovery?.timer)playbackFailure('Obnova je pozastavená. Stlač Prehrať.');
  persistSession();remoteRunning=false;
  if(remoteTimer!==null)clearTimeout(remoteTimer);
  remoteTimer=null;remoteRequest?.abort();
});
window.addEventListener('pageshow',()=>{
  if(!remoteRunning){remoteRunning=true;remoteDelay=REMOTE_POLL_MS;scheduleRemote(0)}
});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'||document.hidden){if(html5Recovery?.timer)playbackFailure('Obnova je pozastavená. Stlač Prehrať.');persistSession();}
  else{remoteDelay=REMOTE_POLL_MS;scheduleRemote(0)}
});
const miniToggle=$('miniToggle');const upperMini=$('minimizePlayer');const toggleMini=()=>{const minimized=document.body.classList.toggle('miniPlayer');miniToggle.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';miniToggle.setAttribute('aria-label',minimized?'Rozbaliť prehrávač':'Minimalizovať prehrávač');if(upperMini){upperMini.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';upperMini.setAttribute('aria-expanded',String(!minimized))}if(!minimized)window.scrollTo({top:0,behavior:'smooth'});setTimeout(fillSearchViewport,0)};if(miniToggle)miniToggle.onclick=toggleMini;if(upperMini)upperMini.onclick=toggleMini;const main=$('main'),split=$('splitter');let resizing=false;split.onpointerdown=e=>{resizing=true;split.setPointerCapture?.(e.pointerId)};split.onpointermove=e=>{if(!resizing)return;const r=main.getBoundingClientRect(),pct=Math.max(38,Math.min(72,(e.clientX-r.left)/r.width*100));main.style.setProperty('--browse',pct+'%')};split.onpointerup=()=>resizing=false;$('swap').onclick=()=>{main.classList.toggle('playerLeft');const left=main.classList.contains('playerLeft');main.style.gridTemplateColumns=left?'1fr 7px minmax(430px,46%)':'minmax(430px,46%) 7px 1fr';const b=main.querySelector('.browse'),p=main.querySelector('.player'),sp=$('splitter');if(left){main.insertBefore(p,main.firstChild);main.insertBefore(sp,b)}else{main.insertBefore(b,main.firstChild);main.insertBefore(sp,p)}};$('wide').onclick=()=>{const wide=main.dataset.wide==='1';main.dataset.wide=wide?'0':'1';main.style.gridTemplateColumns=wide?'minmax(430px,46%) 7px 1fr':'minmax(330px,34%) 7px 1fr';$('wide').classList.toggle('active',!wide)};const qi=$('q');$('clearSearch').onclick=()=>{qi.value='';qi.focus()};document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;if(filter==='similar'&&current){qi.value=(current.artist||'')+' '+(current.title||'')+' similar music';search()}else if(filter==='artist'&&current){qi.value=current.artist||'';search()}});const sf=$('searchForm');sf.onsubmit=e=>{e.preventDefault();search();return false};$('go').onclick=e=>{e.preventDefault();search()};qi.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};$('next').onclick=next;$('prev').onclick=prev;$('play').onclick=()=>{if(wantPlayback){transitionDiagnostic('app-pause');pausePlayback()}else playPlayback()};$('shuffle').classList.add('active');$('shuffle').onclick=()=>{shuffle=!shuffle;$('shuffle').classList.toggle('active',shuffle)};$('repeat').onclick=()=>{repeat=!repeat;$('repeat').classList.toggle('active',repeat)};$('seek').oninput=()=>{sliderPreview=true};$('seek').onblur=$('seek').onpointercancel=()=>{sliderPreview=false};$('seek').onchange=()=>{sliderPreview=false;const t=readCurrentTimeline();if(t)seekTrack(Number($('seek').value)/1000*t.duration)};const DISCOVERY_KEY='teslaYT:forYouSeen';let discoveryRequest=0;async function openForYou(){const request=++discoveryRequest;const saved=(()=>{try{return JSON.parse(localStorage.getItem(DISCOVERY_KEY)||'[]')}catch{return[]}})();const seen=new Set([...saved,...recent.slice(0,60).map(x=>x.id)]);const seed=current||recent[0]||(()=>{try{return JSON.parse(localStorage.getItem(STORE.last)||'null')}catch{return null}})();const genre=seed?(seed.artist||'')+' '+(seed.title||'').split(/[|–—-]/)[0]:(searchQuery||'popular music');const variants=[genre+' similar artists',genre+' new music '+new Date().getFullYear(),genre+' mix live',genre+' remix',genre+' similar music'];const offset=Math.floor(Date.now()/86400000)%variants.length;const queries=[...variants.slice(offset),...variants.slice(0,offset)];view='home';items=[];$('heading').textContent='Pre teba';render();showSearchStatus('Hľadám nové odporúčania…');let selected=[],ids=new Set(),fallback=[];for(let page=0;page<5&&selected.length<100;page++){const results=await Promise.allSettled(queries.map(q=>fetch(API+encodeURIComponent(q)+'&page='+page,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('search '+r.status);return r.json()})));if(request!==discoveryRequest||view!=='home')return;let added=0;const batches=results.filter(r=>r.status==='fulfilled').map(r=>(r.value.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)));for(let n=0;n<20;n++)for(const batch of batches){const item=batch[n];if(item&&!ids.has(item.id)){ids.add(item.id);if(seen.has(item.id))fallback.push(item);else{selected.push(item);added++}}}if(added){items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length+' odporúčaní · načítavam ďalšie…')}if(!batches.length)break}if(selected.length<100)selected.push(...fallback.slice(0,100-selected.length));if(request!==discoveryRequest||view!=='home')return;items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length?items.length+' odporúčaní · načítané':'Odporúčania teraz nie sú dostupné');if(items.length)try{localStorage.setItem(DISCOVERY_KEY,JSON.stringify([...items.map(x=>x.id),...saved].slice(0,300)))}catch{}persistSession()}

let homeDiscovery=null;
function ensureHomeDiscovery(){
  if(homeDiscovery&&homeDiscovery.gen===discoveryRequest)return;
  const task=openForYou();
  const entry={gen:discoveryRequest,task};
  homeDiscovery=entry;
  void task.catch(()=>{if(view==='home'&&homeDiscovery===entry)showSearchStatus('Odporúčania teraz nie sú dostupné')})
    .finally(()=>{if(homeDiscovery===entry)homeDiscovery=null});
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
  const nextView=b.dataset.view;
  if(view===nextView){if(nextView==='home')ensureHomeDiscovery();return}
  if(view==='search')stopSearchRequests();
  ++discoveryRequest;
  document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x===b));
  view=nextView;
  if(view==='search'){
    items=searchItems;$('heading').textContent=searchQuery?'Vyhľadané · '+searchQuery:'Vyhľadané';
    render();if(searchQuery){searchFeedback();if(!items.length&&searchHasMore)void loadSearchPage()}
  }else if(view==='likes'){items=[...likes];$('heading').textContent='Obľúbené';render()}
  else if(view==='recent'){items=[...recent];$('heading').textContent='Naposledy prehrané';render()}
  else{ensureHomeDiscovery()}
  persistSession();
});
const restored=restoreSession();
if(restored&&searchQuery){
  if(view==='search'){
    searchItems=items.slice(0,SEARCH_LIMIT);items=searchItems;
  }
  searchHasMore=searchItems.length<SEARCH_LIMIT;
  if(view==='search'&&!searchItems.length)void loadSearchPage();
}
if(view==='home'&&!items.length)ensureHomeDiscovery();
 })();