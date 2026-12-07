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
});$('rst').textContent=a.length+' výsledkov'}catch(e){$('rst').textContent='Chyba vyhľadávania'}}$('rf').onsubmit=e=>{e.preventDefault();rs()};return}function silentWavUrl(){const rate=8000,n=rate,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,x)=>{for(let i=0;i<x.length;i++)v.setUint8(o+i,x.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
// The accepted mobile player lets the audible YouTube iframe own the system clock and controls.
const nativeMobileMedia=params.get('mobile')==='1'||/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const keepAlive=nativeMobileMedia?null:new Audio(silentWavUrl());
const hold=()=>Promise.resolve(keepAlive?.play()).catch(()=>{});
if(keepAlive){
  keepAlive.loop=true;keepAlive.volume=0;
  document.addEventListener('pointerdown',hold,{once:true,capture:true});
  document.addEventListener('touchstart',hold,{once:true,capture:true});
}
let player,ready=false,items=[],queue=[],idx=-1,current=null,shuffle=true,repeat=false,view='home';
let activeQueue=[], playbackEpoch=0, appliedEpoch=0, playingEpoch=0, endedEpoch=0, pendingStart=null, wantPlayback=false, pausePending=false;
let nativeQueue=null;
let openingEpoch=0, openingTimer=0, openingPlaySent=false, suspendedEpoch=0;
let resumeTimer=0;
function clearOpening(){
  if(openingTimer)clearTimeout(openingTimer);
  openingTimer=0;openingEpoch=0;openingPlaySent=false;
}
let bootTimer=0, bootPoll=0, stallTimer=0, stateCheck=null, queueExpansion=null, pendingAdvance=null;
let mediaTrack=null, mediaState='', mediaAnchor=null, mediaSample=null;const STORE={likes:'teslaYT:likes',recent:'teslaYT:recent',last:'teslaYT:last'};
function readStored(key){
  try{return localStorage.getItem(key)}catch{return null}
}
function writeStored(key,value){
  try{localStorage.setItem(key,value)}catch{}
}
function load(key){
  try{return JSON.parse(readStored(key))}catch{return null}
}
function save(key,value){writeStored(key,JSON.stringify(value))}
function savedTrack(value){
  if(!value||typeof value!=='object')return null;
  const raw=typeof value.id==='string'?value.id:value.youtubeId;
  const id=typeof raw==='string'?raw.replace(/^youtube:/,''):'';
  if(!/^[\w-]{11}$/.test(id))return null;
  const seconds=Number(value.duration);
  return {id,title:typeof value.title==='string'?value.title:'',
    artist:typeof value.artist==='string'?value.artist:'YouTube',
    duration:Number.isFinite(seconds)?Math.max(0,seconds):0,
    art:typeof value.art==='string'?value.art:typeof value.artwork==='string'?value.artwork:''};
}
function savedTracks(values){return Array.isArray(values)?values.map(savedTrack).filter(Boolean):[]}
let likes=savedTracks(load(STORE.likes)),recent=savedTracks(load(STORE.recent)),filter='music';
const fmt=n=>{n=Math.max(0,Math.round(Number(n)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};const esc=s=>String(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));const map=x=>({id:x.youtubeId||String(x.id||'').replace(/^youtube:/,''),title:x.title||'',artist:x.artist||'YouTube',duration:Number(x.duration||0),art:x.artwork||''});function render(){ $('grid').innerHTML=items.map((x,i)=>'<div class="card" data-i="'+i+'"><div class="thumbWrap"><img class="thumb" src="'+esc(x.art)+'"><span class="dur">'+fmt(x.duration)+'</span><button class="fav '+(likes.some(l=>l.id===x.id)?'on':'')+'" data-like="'+i+'" aria-label="Obľúbené">'+(likes.some(l=>l.id===x.id)?'♥':'♡')+'</button></div><div class="ct">'+esc(x.title)+'</div><div class="ca">'+esc(x.artist)+'</div></div>').join('');document.querySelectorAll('.card').forEach(c=>c.onclick=e=>{if(e.target.closest('[data-like]'))return;start(items[+c.dataset.i])});document.querySelectorAll('[data-like]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=items[+b.dataset.like],on=likes.some(l=>l.id===x.id);likes=on?likes.filter(l=>l.id!==x.id):[x,...likes];save(STORE.likes,likes);if(view==='likes')items=[...likes];render()});drawQueue()}function drawQueue(){$('queue').innerHTML=(current?activeQueue:queue).map((x,i)=>'<div class="qi '+(i===idx?'on':'')+'">'+esc(x.title)+'</div>').join('')}let searchPage=0,searchQuery='',searchLoading=null,searchHasMore=false,relatedLoading=false,searchGeneration=0,searchItems=[],searchAbort=null,searchSupplementStarted=false;const playedIds=new Set(recent.slice(0,60).map(x=>x.id));
const SESSION_KEY='teslaYT:session';
const savedSession=load(SESSION_KEY);
// Capture the previous visit before discovery, visibility or navigation can write a new snapshot.
let startupTrack=savedTrack(savedSession?.current)||savedTrack(load(STORE.last))||recent[0]||null;
function persistSession(){try{localStorage.setItem(SESSION_KEY,JSON.stringify({version:2,view,filter,query:$('q').value,searchQuery,items:items.slice(0,110),queue:(current?activeQueue:queue).slice(0,140),idx,current:current||startupTrack,shuffle,repeat}))}catch{}}function restoreSession(){const old=savedSession;if(!old||typeof old!=='object'||Array.isArray(old))return false;view=['home','search','likes','recent'].includes(old.view)?old.view:'search';filter=['music','similar','artist'].includes(old.filter)?old.filter:'music';$('q').value=String(old.query||old.searchQuery||'');searchQuery=String(old.searchQuery||'');items=savedTracks(old.items).slice(0,110);queue=savedTracks(old.queue).slice(0,140);if(!queue.length)queue=[...items];idx=Math.max(0,Math.min(queue.length-1,Number(old.idx)||0));shuffle=old.shuffle!==false;repeat=!!old.repeat;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));$('heading').textContent=view==='search'?'Vyhľadané · '+searchQuery:view==='recent'?'Naposledy prehrané':view==='likes'?'Obľúbené':'Pre teba';render();return true}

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
  if(!keepAlive)return;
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
    if((playingEpoch===epoch||openingEpoch===epoch)&&state===YT.PlayerState.BUFFERING&&!html5Recovery?.tried){
      $('status').textContent='Pripojenie je pomalé. Prehrávač čaká na dáta.';
      return;
    }
    playbackFailure('Skladba sa načítava dlhšie. Stlač Prehrať a skús znova.');
  },14000);
}
function cancelStateCheck(){if(stateCheck){clearTimeout(stateCheck.timer);stateCheck=null}}
function pausePlayback() {
  suspendedEpoch=0;clearOpening();
  syncForControl();
  clearCode5Timer();
  if(nativeQueue)nativeQueue.allowAdvance=false;
  const mustPause=wantPlayback||playingEpoch===playbackEpoch;
  wantPlayback=false;pendingAdvance=null;pausePending=mustPause;clearStall();cancelStateCheck();
  if(ready&&mustPause)try{player?.pauseVideo()}catch{}
  try{keepAlive?.pause()}catch{}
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
  try{loadTrack(recovery.position,true);watchStall()}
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
  clearOpening();
  syncForControl();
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
  if(nativeQueue)nativeQueue.allowAdvance=true;
  refreshPlayButton(true);claimTeslaMedia();
  if(!ready){
    if(appliedEpoch===playbackEpoch)openingEpoch=playbackEpoch;
    pendingStart={track:current,epoch:playbackEpoch};armBoot();return;
  }
  if(appliedEpoch!==playbackEpoch){applyStart({track:current,epoch:playbackEpoch});return}
  try{player.playVideo();watchStall()}catch{playbackFailure('Prehrávanie sa nepodarilo spustiť. Skús znova.')}
}
function playbackFailure(message) {
  suspendedEpoch=0;clearOpening();clearCode5Timer();
  if(nativeQueue)nativeQueue.allowAdvance=false;
  pendingStart=null;wantPlayback=false;pausePending=false;pendingAdvance=null;clearStall();cancelStateCheck();
  try{keepAlive?.pause()}catch{}
  $('status').textContent=message;
  refreshPlayButton(false);media();
}
function nativeTrackIds() {
  if(repeat)return [current.id];
  const rest=shuffle?activeQueue.filter(t=>!playedIds.has(t.id)):activeQueue.slice(idx+1);
  if(shuffle){
    for(let i=rest.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [rest[i],rest[j]]=[rest[j],rest[i]];
    }
  }
  return [current.id,...rest.slice(0,49).map(t=>t.id)];
}
function loadTrack(position,play) {
  nativeQueue=null;
  const method=play?'loadPlaylist':'cuePlaylist';
  if(typeof player[method]==='function'){
    const ids=nativeTrackIds();
    nativeQueue={ids,index:0,shuffle,repeat,allowAdvance:play};
    player[method](ids,0,position);
    player.setLoop(repeat);
  }else{
    player[play?'loadVideoById':'cueVideoById']({videoId:current.id,startSeconds:position});
  }
}
// YouTube cannot append to a running playlist. Re-arm at the actual position only
// when the last prepared item gains successors or the user changes a playback mode.
function refreshNativeQueue() {
  const batch=nativeQueue;
  if(!batch||!wantPlayback||pausePending||html5Recovery||!matchesCurrentVideo())return;
  const changed=batch.shuffle!==shuffle||batch.repeat!==repeat;
  if(!changed&&(repeat||batch.index<batch.ids.length-1||!pickNext()))return;
  if(player.getPlayerState()!==YT.PlayerState.PLAYING)return;
  const position=pendingSeek?.target??player.getCurrentTime();
  if(Number.isFinite(position))loadTrack(position,true);
}
function syncNativeTrack(state) {
  const batch=nativeQueue;
  if(!batch?.allowAdvance||pausePending||html5Recovery)return false;
  const index=player.getPlaylistIndex?.();
  if(!Number.isInteger(index)||index<0||index===batch.index||index>=batch.ids.length)return false;
  const id=playerTrackId(),list=player.getPlaylist?.();
  if(id!==batch.ids[index]||list?.length!==batch.ids.length||list[0]!==batch.ids[0]||list[index]!==id)return false;
  const track=activeQueue.find(t=>t.id===id);
  if(!track)return false;
  for(const skipped of batch.ids.slice(batch.index+1,index))playedIds.add(skipped);
  batch.index=index;
  start(track,true,true);
  if(state===YT.PlayerState.ENDED||state===YT.PlayerState.PAUSED)playingEpoch=playbackEpoch;
  return true;
}
function syncForControl() {
  if(!nativeQueue?.allowAdvance||!ready)return;
  const state=player.getPlayerState();
  if(state!==YT.PlayerState.PLAYING&&state!==YT.PlayerState.PAUSED&&state!==YT.PlayerState.BUFFERING)return;
  if(syncNativeTrack(state)&&(state===YT.PlayerState.PLAYING||state===YT.PlayerState.PAUSED)){
    onPlayerState({data:state});
  }
}
function applyStart(intent) {
  if(!ready||intent.epoch!==playbackEpoch||appliedEpoch===intent.epoch)return;
  pendingStart=null;
  appliedEpoch=intent.epoch;
  $('status').textContent=wantPlayback?'Načítavam skladbu…':'Skladba je pripravená';
  try {
    loadTrack(0,wantPlayback);
    if(wantPlayback)watchStall();
  } catch(e) {
    appliedEpoch=0;
    playbackFailure('Prehrávač odmietol spustenie: '+(e?.message||'neznáma chyba'));
  }
}
function start(t, keepQueue=false, alreadyPlaying=false) {
  if(!t||!/^[A-Za-z0-9_-]{11}$/.test(t.id))return;
  if(!keepQueue){
    const fromBrowse=items.some(x=>x.id===t.id);
    activeQueue=uniqueTracks(fromBrowse?items:[t,...queue]);
  }
  if(!activeQueue.some(x=>x.id===t.id))activeQueue.unshift(t);
  pendingAdvance=null;clearStall();cancelStateCheck();
  clearCode5Timer();
  const restoring=!ready&&keepQueue&&!alreadyPlaying&&t===startupTrack;
  suspendedEpoch=0;clearOpening();
  const epoch=++playbackEpoch;
  if(restoring)openingEpoch=epoch;
  if(alreadyPlaying)appliedEpoch=epoch;
  else nativeQueue=null;
  pendingSeek=null;seekGuard=null;sliderPreview=false;seekSettled=false;lastVerifiedTimeline=null;html5Recovery=null;
  current=t;idx=activeQueue.findIndex(x=>x.id===t.id);
  updateOfficialLink(false);
  wantPlayback=true;pausePending=false;
  document.body.classList.add('musicPlaying');
  if(!keepQueue&&!document.body.classList.contains('miniPlayer')&&window.innerWidth<=850)window.scrollTo({top:0,behavior:'smooth'});
  claimTeslaMedia();
  recent=[t,...recent.filter(x=>x.id!==t.id)].slice(0,60);
  playedIds.add(t.id);save(STORE.recent,recent);
  startupTrack=null;save(STORE.last,t);
  $('now').textContent=t.title;$('artist').textContent=t.artist;
  const playingTime=alreadyPlaying&&readCurrentTimeline();
  if(playingTime)drawTimeline(playingTime);
  else{$('seek').value=0;$('elapsed').textContent='0:00';$('remaining').textContent='-0:00'}
  refreshPlayButton(!restoring);drawQueue();persistSession();media();
  if(alreadyPlaying)return;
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
  syncForControl();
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
  syncForControl();
  if(!activeQueue.length)return;
  const at=activeQueue.findIndex(x=>x.id===current?.id);
  start(activeQueue[(at<=0?activeQueue.length:at)-1],true);
}
let pendingSeek=null, seekGuard=null, sliderPreview=false, seekSettled=false;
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
  const now=Date.now(),cmd=pendingSeek;
  if(cmd?.epoch===playbackEpoch){
    const age=now-cmd.at;
    const state=player.getPlayerState(),buffering=state===YT.PlayerState.BUFFERING;
    if(document.hidden||buffering)cmd.visibleSince=null;
    else if(cmd.visibleSince===null)cmd.visibleSince=now;
    const advance=state===YT.PlayerState.PLAYING?age/1000:0;
    const delta=sample.position-cmd.target;
    const landed=Math.abs(delta)<=1.25||
      (delta>0&&Math.abs(delta-advance)<=1.25&&Math.abs(sample.position-cmd.origin)>1.25);
    // Hidden or buffering frames can keep reporting the old time until they resume.
    if(age>=180&&landed){
      pendingSeek=null;seekSettled=true;
      seekGuard={position:sample.position,at:now,expires:now+3000};
    }else if(cmd.visibleSince!==null&&now-cmd.visibleSince>=2200){
      pendingSeek=null;seekSettled=true;
    }else return {...sample,position:Math.min(sample.duration,cmd.target)};
  }
  if(seekGuard){
    if(now>=seekGuard.expires)seekGuard=null;
    else{
      const delta=sample.position-seekGuard.position;
      if(delta < -1.25||delta>(now-seekGuard.at)/1000+1.25)
        return {...sample,position:seekGuard.position};
      seekGuard.position=sample.position;seekGuard.at=now;
    }
  }
  return sample;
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
  const slider=$('seek'),value=Math.round(t.position/t.duration*1000);
  if(!sliderPreview&&Number(slider.value)!==value)slider.value=value;
  $('elapsed').textContent=fmt(t.position);$('remaining').textContent='-'+fmt(Math.max(0,t.duration-t.position));
}
function seekTrack(value, relative=false) {
  syncForControl();
  if(html5Recovery?.timer){playbackFailure('Obnova je pozastavená. Stlač Prehrať.');return}
  if(!Number.isFinite(value)||typeof player?.seekTo!=='function')return;
  const t=readCurrentTimeline();if(!t)return;
  // YouTube seekTo starts playback from CUED or UNSTARTED. Only seek a live or truly paused item.
  let state;try{state=player.getPlayerState()}catch{return}
  const states=YT.PlayerState;
  if(state!==states.PAUSED&&(!wantPlayback||(state!==states.PLAYING&&state!==states.BUFFERING)))return;
  const base=displayTimeline(t).position;
  // Stay inside the current item; an explicit seek must not become Next.
  const target=Math.max(0,Math.min(Math.max(0,t.duration-0.25),relative?base+value:value));
  try {
    player.seekTo(target,true);
    const now=Date.now();
    seekGuard=null;pendingSeek={epoch:playbackEpoch,origin:t.position,target,at:now,
      visibleSince:document.hidden||state===states.BUFFERING?null:now};
    drawTimeline({...t,position:target});teslaPanelBridge(true,{...t,position:target},true);
  } catch {}
}
function seekOffset(details) {
  const n=details?.seekOffset;return Number.isFinite(n)&&n>0?n:10;
}
function tick() {
  if(!ready||!current)return;
  if(nativeQueue?.allowAdvance){
    const state=player.getPlayerState();
    if(state===YT.PlayerState.PLAYING||state===YT.PlayerState.PAUSED||state===YT.PlayerState.ENDED){
      const moved=syncNativeTrack(state);
      const missedEnd=state===YT.PlayerState.ENDED&&endedEpoch!==playbackEpoch&&
        !repeat&&nativeQueue.index===nativeQueue.ids.length-1;
      if(moved||missedEnd)onPlayerState({data:state});
    }
  }
  const sample=readCurrentTimeline();
  if(nativeQueue?.retryEpoch===playbackEpoch&&sample&&sample.position>0&&
     sample.duration-sample.position<=30&&wantPlayback&&!pausePending&&!html5Recovery&&
     player.getPlayerState()===YT.PlayerState.PLAYING&&navigator.onLine!==false){
    const epoch=playbackEpoch;
    delete nativeQueue.retryEpoch;
    void expandQueue(true).then(()=>{if(playbackEpoch===epoch)refreshNativeQueue()});
  }
  const recovery=html5Recovery?.epoch===playbackEpoch?html5Recovery:null;
  const t=recovery?.timeline||(sample?displayTimeline(sample):null);
  if(t&&!recovery&&playingEpoch===playbackEpoch&&wantPlayback&&!pendingSeek){
    try{if(player.getPlayerState()===YT.PlayerState.PLAYING)lastVerifiedTimeline=t}catch{}
  }
  drawTimeline(t);
  teslaPanelBridge(seekSettled,t,seekSettled);seekSettled=false;
}
/* Refresh the existing Media Session on focus; the app never forces playback from a timer. */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&current){teslaPanelBridge(true);if(wantPlayback&&player?.getPlayerState?.()===1)claimTeslaMedia()}});window.addEventListener('focus',()=>{if(current)teslaPanelBridge(true)});

function teslaPanelBridge(force=false,sample,resetPosition=false) {
  if(nativeMobileMedia||!current||!('mediaSession' in navigator))return;
  try {
    const ms=navigator.mediaSession;
    if(mediaTrack!==current){
      ms.metadata=new MediaMetadata({title:String(current.title||'Music'),artist:String(current.artist||'YouTube'),album:'Music',artwork:current.art?[{src:current.art,sizes:'512x512'}]:[]});
      mediaTrack=current;
      mediaAnchor=null;mediaSample=null;
    }
    const state=wantPlayback&&openingEpoch!==playbackEpoch?'playing':'paused';
    const stateChanged=mediaState!==state;
    if(stateChanged){ms.playbackState=state;mediaState=state}
    if(typeof ms.setPositionState!=='function')return;
    const raw=sample===undefined?(html5Recovery?.timeline||readCurrentTimeline()):sample;
    const t=sample===undefined&&raw?displayTimeline(raw):raw;
    if(!t)return;
    const now=Date.now();
    const sameSample=t.position===mediaSample;
    mediaSample=t.position;
    if(mediaAnchor&&!stateChanged&&!resetPosition&&t.duration===mediaAnchor.duration){
      // The OS advances its own clock. Republishing a frozen iframe sample rewinds it.
      if(sameSample)return;
      const expected=mediaAnchor.position+(state==='playing'?(now-mediaAnchor.at)/1000:0);
      if(!force&&Math.abs(t.position-expected)<1.25)return;
    }
    ms.setPositionState({duration:t.duration,position:t.position,playbackRate:1});
    mediaAnchor={duration:t.duration,position:t.position,at:now};
  } catch(e) {console.warn('tesla_media_sync_failed',e?.message||'unknown')}
}
function media(){teslaPanelBridge(true)}
function bindMediaActions() {
  if(nativeMobileMedia||!('mediaSession' in navigator))return;
  const ms=navigator.mediaSession;
  for(const [a,h] of [['play',playPlayback],['pause',pausePlayback],['nexttrack',next],['previoustrack',prev],['seekbackward',d=>seekTrack(-seekOffset(d),true)],['seekforward',d=>seekTrack(seekOffset(d),true)],['seekto',d=>seekTrack(d?.seekTime)]])
    try{ms.setActionHandler(a,h)}catch{}
}
function restoreLastTrack() {
  if(!startupTrack)return;
  const track=startupTrack;
  activeQueue=uniqueTracks(queue.some(item=>item.id===track.id)?queue:[track,...queue]);
  start(track,true);
}
function onPlayerState(e, confirming=false) {
  if(!ready||!current||appliedEpoch!==playbackEpoch)return;
  const states=YT.PlayerState;
  const actual=player?.getPlayerState?.();
  if(actual===e.data&&(actual===states.PLAYING||actual===states.PAUSED||actual===states.ENDED))syncNativeTrack(actual);
  if(!matchesCurrentVideo())return;
  if(Number.isFinite(actual)&&actual!==e.data){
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
    if(pausePending){try{player.pauseVideo()}catch{};return}
    if(html5Recovery?.timer&&!videoAlreadyRecovered(html5Recovery))return;
    clearCode5Timer();html5Recovery=null;clearStall();
    clearOpening();
    const first=playingEpoch!==playbackEpoch;
    playingEpoch=playbackEpoch;
    wantPlayback=true;
    refreshPlayButton(true);claimTeslaMedia();$('status').textContent='Prehráva sa';
    if(nativeQueue)nativeQueue.allowAdvance=true;
    refreshNativeQueue();
    if(first){
      const epoch=playbackEpoch;
      const almostEmpty=nativeQueue&&!repeat&&nativeQueue.ids.length-nativeQueue.index<=5;
      void expandQueue(almostEmpty).then(added=>{
        if(epoch!==playbackEpoch)return;
        refreshNativeQueue();
        if(!added&&almostEmpty&&nativeQueue&&nativeQueue.index===nativeQueue.ids.length-1)
          nativeQueue.retryEpoch=epoch;
      });
    }
  } else if(openingEpoch===playbackEpoch&&(e.data===states.CUED||e.data===states.PAUSED)){
    playOpeningIfIdle(openingEpoch);
  } else if(e.data===states.PAUSED){
    if(html5Recovery?.timer&&!pausePending)return;
    if(pausePending||playingEpoch===playbackEpoch){
      pausePending=false;wantPlayback=false;pendingAdvance=null;clearStall();
      try{keepAlive?.pause()}catch{}
      refreshPlayButton(false);$('status').textContent='Pozastavené';
    }
  } else if(e.data===states.BUFFERING){
    if(wantPlayback){$('status').textContent='Načítavam skladbu…';watchStall()}
  } else if(e.data===states.ENDED){
    if(html5Recovery?.epoch===playbackEpoch)return;
    const seek=pendingSeek;
    const timeline=seek?readCurrentTimeline():null;
    if(seek?.epoch===playbackEpoch&&timeline&&seek.target<timeline.duration-3&&Date.now()-seek.at<2200)return;
    if(!wantPlayback||playingEpoch!==playbackEpoch||endedEpoch===playbackEpoch)return;
    // A prepared successor is already owned by the iframe, even if the page is asleep.
    if(nativeQueue&&(nativeQueue.repeat||nativeQueue.index<nativeQueue.ids.length-1))return;
    endedEpoch=playbackEpoch;clearStall();
    $('status').textContent='Hľadám ďalšiu skladbu…';
    if(nativeQueue){
      const epoch=playbackEpoch;
      const finish=()=>{
        if(epoch!==playbackEpoch||!wantPlayback||pausePending)return;
        const successor=pickNext();
        if(successor)start(successor,true);
        else{pausePlayback();$('status').textContent='Ďalšia skladba nie je dostupná.'}
      };
      if(queueExpansion?.epoch===epoch)void queueExpansion.promise.then(finish);
      else finish();
    }else next();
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
// YouTube can cue the item after onReady without starting it or reporting an autoplay denial.
function playOpeningIfIdle(epoch,includeUnstarted=false){
  if(!ready||openingEpoch!==epoch||playbackEpoch!==epoch||openingPlaySent||
     !wantPlayback||pausePending||!matchesCurrentVideo())return;
  const state=player.getPlayerState(),states=YT.PlayerState;
  if(state!==states.CUED&&state!==states.PAUSED&&!(includeUnstarted&&state===states.UNSTARTED))return;
  openingPlaySent=true;
  try{player.playVideo()}catch{playbackFailure('Prehrávanie sa nepodarilo spustiť. Skús znova.')}
}
function finishOpening(epoch){
  pendingStart=null;
  const state=player.getPlayerState(),states=YT.PlayerState;
  if(!wantPlayback){
    if(state===states.PLAYING||state===states.BUFFERING){
      pausePending=true;player.pauseVideo();
    }
    return;
  }
  if(state===states.PLAYING){onPlayerState({data:state});return}
  $('status').textContent='Načítavam skladbu…';
  if(state===states.CUED||state===states.PAUSED)playOpeningIfIdle(epoch);
  else if(state===states.UNSTARTED)openingTimer=setTimeout(()=>playOpeningIfIdle(epoch,true),900);
  watchStall();
}
function initYT() {
  if(ready||player||!window.YT||!YT.Player)return;
  try {
    const opening=pendingStart&&openingEpoch===pendingStart.epoch?pendingStart:null;
    const playerVars={playsinline:1,autoplay:1,controls:1,rel:0,origin:location.origin};
    if(opening){
      const ids=nativeTrackIds();
      nativeQueue={ids,index:0,shuffle,repeat,allowAdvance:true};
      // In the official iframe the playlist CSV becomes the entire list, including the initial video.
      playerVars.playlist=ids.join(',');
      if(repeat)playerVars.loop=1;
      appliedEpoch=opening.epoch;
    }
    player=new YT.Player('yt',{width:'100%',height:'100%',...(opening?{videoId:opening.track.id}:{}),playerVars,events:{
      onReady:e=>{
        if(ready)return;
        if(!player&&e?.target)player=e.target;
        ready=true;clearBoot();
        setInterval(tick,350);
        if(opening&&opening.epoch===playbackEpoch)finishOpening(opening.epoch);
        else if(pendingStart)applyStart(pendingStart);
        else if(!current)$('status').textContent='Player pripravený';
      },
      onStateChange:onPlayerState,
      onAutoplayBlocked:()=>{
        syncNativeTrack();
        if(current&&appliedEpoch===playbackEpoch&&wantPlayback&&matchesCurrentVideo()){
          if(html5Recovery?.mode==='auto'){html5Recovery.tried=false;html5Recovery.mode='';}
          playbackFailure('Automatické prehrávanie je blokované. Stlač Prehrať.');
        }
      },
      onError:e=>{
        syncNativeTrack();
        if(current&&appliedEpoch===playbackEpoch&&matchesCurrentVideo()){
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
bindMediaActions();
const remoteSession=readStored('teslaYT:remoteSession')||('t'+Date.now().toString(36)+Math.random().toString(36).slice(2));writeStored('teslaYT:remoteSession',remoteSession);const qrUrl=location.origin+'/?remote=1&s='+encodeURIComponent(remoteSession);$('qrImg').src='https://api.qrserver.com/v1/create-qr-code/?size=320x320&data='+encodeURIComponent(qrUrl);$('qrBtn').onclick=()=>$('qrBox').classList.toggle('show');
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
    const r=await fetch('/api/simple-remote?session='+encodeURIComponent(remoteSession)+'&last='+remoteSeq,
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
window.addEventListener('pagehide',e=>{
  clearTimeout(resumeTimer);
  suspendedEpoch=e?.persisted&&wantPlayback&&ready&&playingEpoch===playbackEpoch&&
    player.getPlayerState()===YT.PlayerState.PLAYING?playbackEpoch:0;
  if(html5Recovery?.timer)playbackFailure('Obnova je pozastavená. Stlač Prehrať.');
  persistSession();remoteRunning=false;
  if(remoteTimer!==null)clearTimeout(remoteTimer);
  remoteTimer=null;remoteRequest?.abort();
});
window.addEventListener('pageshow',e=>{
  const epoch=suspendedEpoch;
  suspendedEpoch=0;
  if(e?.persisted&&epoch&&epoch===playbackEpoch&&wantPlayback&&ready&&matchesCurrentVideo()){
    const state=player.getPlayerState(),states=YT.PlayerState;
    if(state===states.PAUSED)playPlayback();
    else if(state===states.PLAYING){
      // A cached iframe can still report PLAYING after WebKit has suspended its audio.
      const position=player.getCurrentTime();
      resumeTimer=setTimeout(()=>{
        if(epoch!==playbackEpoch||!wantPlayback||pausePending||pendingSeek||!tvPageVisible()||!matchesCurrentVideo())return;
        const actual=player.getPlayerState();
        if(actual===states.PAUSED||(actual===states.PLAYING&&Math.abs(player.getCurrentTime()-position)<0.05))playPlayback();
      },750);
    }
  }
  if(!remoteRunning){remoteRunning=true;remoteDelay=REMOTE_POLL_MS;scheduleRemote(0)}
});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'||document.hidden){clearTimeout(resumeTimer);if(html5Recovery?.timer)playbackFailure('Obnova je pozastavená. Stlač Prehrať.');persistSession();}
  else{remoteDelay=REMOTE_POLL_MS;scheduleRemote(0)}
});
const miniToggle=$('miniToggle');const upperMini=$('minimizePlayer');const toggleMini=()=>{const minimized=document.body.classList.toggle('miniPlayer');miniToggle.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';miniToggle.setAttribute('aria-label',minimized?'Rozbaliť prehrávač':'Minimalizovať prehrávač');if(upperMini){upperMini.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';upperMini.setAttribute('aria-expanded',String(!minimized))}if(!minimized)window.scrollTo({top:0,behavior:'smooth'});setTimeout(fillSearchViewport,0)};if(miniToggle)miniToggle.onclick=toggleMini;if(upperMini)upperMini.onclick=toggleMini;const main=$('main'),split=$('splitter');let resizing=false;split.onpointerdown=e=>{resizing=true;split.setPointerCapture?.(e.pointerId)};split.onpointermove=e=>{if(!resizing)return;const r=main.getBoundingClientRect(),pct=Math.max(38,Math.min(72,(e.clientX-r.left)/r.width*100));main.style.setProperty('--browse',pct+'%')};split.onpointerup=()=>resizing=false;$('swap').onclick=()=>{main.classList.toggle('playerLeft');const left=main.classList.contains('playerLeft');main.style.gridTemplateColumns=left?'1fr 7px minmax(430px,46%)':'minmax(430px,46%) 7px 1fr';const b=main.querySelector('.browse'),p=main.querySelector('.player'),sp=$('splitter');if(left){main.insertBefore(p,main.firstChild);main.insertBefore(sp,b)}else{main.insertBefore(b,main.firstChild);main.insertBefore(sp,p)}};$('wide').onclick=()=>{const wide=main.dataset.wide==='1';main.dataset.wide=wide?'0':'1';main.style.gridTemplateColumns=wide?'minmax(430px,46%) 7px 1fr':'minmax(330px,34%) 7px 1fr';$('wide').classList.toggle('active',!wide)};const qi=$('q');$('clearSearch').onclick=()=>{qi.value='';qi.focus()};document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;if(filter==='similar'&&current){qi.value=(current.artist||'')+' '+(current.title||'')+' similar music';search()}else if(filter==='artist'&&current){qi.value=current.artist||'';search()}});const sf=$('searchForm');sf.onsubmit=e=>{e.preventDefault();search();return false};$('go').onclick=e=>{e.preventDefault();search()};qi.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};$('next').onclick=next;$('prev').onclick=prev;$('play').onclick=()=>{if(wantPlayback&&openingEpoch!==playbackEpoch)pausePlayback();else playPlayback()};$('shuffle').classList.add('active');$('shuffle').onclick=()=>{shuffle=!shuffle;$('shuffle').classList.toggle('active',shuffle);refreshNativeQueue()};$('repeat').onclick=()=>{repeat=!repeat;$('repeat').classList.toggle('active',repeat);refreshNativeQueue()};$('seek').onpointerdown=$('seek').oninput=()=>{sliderPreview=true};$('seek').onpointerup=$('seek').onblur=$('seek').onpointercancel=()=>{sliderPreview=false};$('seek').onchange=()=>{const units=Number($('seek').value);sliderPreview=false;syncForControl();const t=readCurrentTimeline();if(t)seekTrack(units*t.duration/1000)};const DISCOVERY_KEY='teslaYT:forYouSeen';let discoveryRequest=0;async function openForYou(){const request=++discoveryRequest;const saved=(()=>{try{return JSON.parse(localStorage.getItem(DISCOVERY_KEY)||'[]')}catch{return[]}})();const seen=new Set([...saved,...recent.slice(0,60).map(x=>x.id)]);const seed=current||recent[0]||(()=>{try{return JSON.parse(localStorage.getItem(STORE.last)||'null')}catch{return null}})();const genre=seed?(seed.artist||'')+' '+(seed.title||'').split(/[|–—-]/)[0]:(searchQuery||'popular music');const variants=[genre+' similar artists',genre+' new music '+new Date().getFullYear(),genre+' mix live',genre+' remix',genre+' similar music'];const offset=Math.floor(Date.now()/86400000)%variants.length;const queries=[...variants.slice(offset),...variants.slice(0,offset)];view='home';items=[];$('heading').textContent='Pre teba';render();showSearchStatus('Hľadám nové odporúčania…');let selected=[],ids=new Set(),fallback=[];for(let page=0;page<5&&selected.length<100;page++){const results=await Promise.allSettled(queries.map(q=>fetch(API+encodeURIComponent(q)+'&page='+page,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('search '+r.status);return r.json()})));if(request!==discoveryRequest||view!=='home')return;let added=0;const batches=results.filter(r=>r.status==='fulfilled').map(r=>(r.value.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)));for(let n=0;n<20;n++)for(const batch of batches){const item=batch[n];if(item&&!ids.has(item.id)){ids.add(item.id);if(seen.has(item.id))fallback.push(item);else{selected.push(item);added++}}}if(added){items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length+' odporúčaní · načítavam ďalšie…')}if(!batches.length)break}if(selected.length<100)selected.push(...fallback.slice(0,100-selected.length));if(request!==discoveryRequest||view!=='home')return;items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length?items.length+' odporúčaní · načítané':'Odporúčania teraz nie sú dostupné');if(items.length)try{localStorage.setItem(DISCOVERY_KEY,JSON.stringify([...items.map(x=>x.id),...saved].slice(0,300)))}catch{}persistSession()}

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
if(startupTrack)restoreLastTrack();else armBoot();
if(restored&&searchQuery){
  if(view==='search'){
    searchItems=items.slice(0,SEARCH_LIMIT);items=searchItems;
  }
  searchHasMore=searchItems.length<SEARCH_LIMIT;
  if(view==='search'&&!searchItems.length)void loadSearchPage();
}
if(view==='home'&&!items.length)ensureHomeDiscovery();
 })();
