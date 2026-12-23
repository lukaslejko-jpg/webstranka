(()=>{'use strict';const $=x=>document.getElementById(x),API='/api/youtube-search?q=';const params=new URLSearchParams(location.search);if(params.get('remote')==='1'){document.body.classList.add('remoteMode');$('desktopApp').style.display='none';$('qrBtn').style.display='none';$('qrBox').style.display='none';const box=$('remoteApp');box.style.display='block';box.className='remote';box.innerHTML='<div class="rTop"><b>Music</b><form id="rf"><input id="rq" placeholder="Hľadať skladbu alebo interpreta"><button>Hľadať</button></form></div><div id="rst">Vyhľadaj hudbu a ťukni na skladbu.</div><div id="rg" class="remoteGrid"></div>';const ses=params.get('s')||'';const esc=s=>String(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));async function rs(){const q=$('rq').value.trim();if(!q)return;$('rst').textContent='Hľadám…';try{let r=await fetch(API+encodeURIComponent(q)+'&limit=60&_='+Date.now(),{cache:'no-store'}),d=await r.json();if(d&&d.success&&typeof d.text==='string')d=JSON.parse(d.text);const a=(d.items||[]).slice(0,30);$('rg').innerHTML=a.map((x,i)=>'<button type="button" class="remoteCard" data-i="'+i+'"><img src="'+esc(x.artwork||'')+'"><span>'+esc(x.title||'')+'</span></button>').join('');document.querySelectorAll('.remoteCard').forEach(c=>c.onclick=async()=>{const x=a[+c.dataset.i];$('rst').textContent='Posielam: '+x.title;await fetch('/api/simple-remote',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'send',session:ses,track:{id:x.youtubeId,title:x.title,uploader:x.artist,duration:x.duration,thumbnail:x.artwork}})});$('rst').textContent='Spustené v Tesle: '+x.title});$('rst').textContent=a.length+' výsledkov'}catch(e){$('rst').textContent='Chyba vyhľadávania'}}$('rf').onsubmit=e=>{e.preventDefault();rs()};return}function silentWavUrl(){const rate=8000,n=rate,b=new ArrayBuffer(44+n),v=new DataView(b),w=(o,x)=>{for(let i=0;i<x.length;i++)v.setUint8(o+i,x.charCodeAt(i))};w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);for(let i=0;i<n;i++)v.setUint8(44+i,128);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}const keepAlive=new Audio(silentWavUrl());keepAlive.loop=true;keepAlive.volume=0;let tvAuxSuspended=false,tvAuxDetached=false;const hold=()=>tvAuxSuspended?Promise.resolve():Promise.resolve(keepAlive.play()).catch(()=>{});document.addEventListener('pointerdown',hold,{once:true,capture:true});document.addEventListener('touchstart',hold,{once:true,capture:true});let player,ready=false,items=[],queue=[],idx=-1,current=null,shuffle=true,repeat=false,lastAuto='',view='home';const STORE={likes:'teslaYT:likes',recent:'teslaYT:recent',last:'teslaYT:last'};const load=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch{return[]}},save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));let likes=load(STORE.likes),recent=load(STORE.recent),filter='music';const fmt=n=>{n=Math.max(0,Math.round(Number(n)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};const esc=s=>String(s||'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));const map=x=>({id:x.youtubeId||String(x.id||'').replace(/^youtube:/,''),title:x.title||'',artist:x.artist||'YouTube',duration:Number(x.duration||0),art:x.artwork||''});function render(){ $('grid').innerHTML=items.map((x,i)=>'<div class="card" data-i="'+i+'"><div class="thumbWrap"><img class="thumb" src="'+esc(x.art)+'"><span class="dur">'+fmt(x.duration)+'</span><button class="fav '+(likes.some(l=>l.id===x.id)?'on':'')+'" data-like="'+i+'" aria-label="Obľúbené">'+(likes.some(l=>l.id===x.id)?'♥':'♡')+'</button></div><div class="ct">'+esc(x.title)+'</div><div class="ca">'+esc(x.artist)+'</div></div>').join('');document.querySelectorAll('.card').forEach(c=>c.onclick=e=>{if(e.target.closest('[data-like]'))return;start(items[+c.dataset.i],e.isTrusted===true&&ready,'card')});document.querySelectorAll('[data-like]').forEach(b=>b.onclick=e=>{e.stopPropagation();const x=items[+b.dataset.like],on=likes.some(l=>l.id===x.id);likes=on?likes.filter(l=>l.id!==x.id):[x,...likes];save(STORE.likes,likes);if(view==='likes')items=[...likes];render()});drawQueue()}function drawQueue(){$('queue').innerHTML=queue.map((x,i)=>'<div class="qi '+(i===idx?'on':'')+'">'+esc(x.title)+'</div>').join('')}let searchPage=0,searchQuery='',searchLoading=false,searchHasMore=false,relatedLoading=false,searchGeneration=0,searchPending=[];const playedIds=new Set(recent.slice(0,60).map(x=>x.id));
const SESSION_KEY='teslaYT:session';const safeLoadSession=()=>{try{return JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch{return null}};function persistSession(){try{localStorage.setItem(SESSION_KEY,JSON.stringify({version:2,view,filter,query:$('q').value,searchQuery,items:items.slice(0,110),queue:queue.slice(0,140),idx,current:current||null,shuffle,repeat}))}catch{}}function restoreSession(){const old=safeLoadSession();if(!old)return false;const valid=x=>x&&/^[A-Za-z0-9_-]{11}$/.test(String(x.id||''));view=['home','search','likes','recent'].includes(old.view)?old.view:'search';filter=['music','similar','artist'].includes(old.filter)?old.filter:'music';$('q').value=String(old.query||old.searchQuery||'');searchQuery=String(old.searchQuery||'');items=(Array.isArray(old.items)?old.items:[]).filter(valid).slice(0,110);queue=(Array.isArray(old.queue)?old.queue:[]).filter(valid).slice(0,140);if(!queue.length)queue=[...items];idx=Math.max(0,Math.min(queue.length-1,Number(old.idx)||0));shuffle=old.shuffle!==false;repeat=!!old.repeat;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));$('heading').textContent=view==='search'?'Vyhľadané · '+searchQuery:view==='recent'?'Naposledy prehrané':view==='likes'?'Obľúbené':'Pre teba';render();return true}

const showSearchStatus=message=>{const el=$('searchFeedback');if(el)el.textContent=message;$('status').textContent=message};
async function search(){const q=$('q').value.trim();if(!q)return;const gen=++searchGeneration;searchQuery=q;searchPage=0;persistSession();searchHasMore=false;searchPending=[];items=[];queue=[];view='search';$('heading').textContent='Vyhľadané · '+q;render();showSearchStatus('Hľadám prvé výsledky…');void loadSearchPage(true,gen);void appendNewMusic(q,gen)}
function revealSearchBatch(gen){if(gen!==searchGeneration)return;const count=Math.min(20,100-items.length,searchPending.length);if(count){const batch=searchPending.splice(0,count);items.push(...batch);queue.push(...batch);render();showSearchStatus(items.length+' výsledkov'+(searchPending.length||searchHasMore?' · ďalšie sa načítavajú…':''));}if(searchPending.length&&items.length<100)setTimeout(()=>revealSearchBatch(gen),300)}
async function loadSearchPage(reset=false,gen=searchGeneration){if((!reset&&!searchHasMore)||gen!==searchGeneration)return;let next=false;try{const q=searchQuery,p=searchPage;const r=await fetch(API+encodeURIComponent(q)+'&page='+p,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(gen!==searchGeneration)return;const incoming=(d.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id));const seen=new Set([...items,...searchPending].map(x=>x.id));searchPending.push(...incoming.filter(x=>!seen.has(x.id)));searchPage++;searchHasMore=!!d.hasMore&&searchPage<12&&items.length+searchPending.length<100;revealSearchBatch(gen);persistSession();next=searchHasMore;if(!items.length&&!searchPending.length&&!searchHasMore)showSearchStatus('Žiadne výsledky. Skús iný výraz.');}catch(e){if(gen===searchGeneration)showSearchStatus('Vyhľadávanie zlyhalo ('+e.message+'). Skús znova.')}finally{if(next&&gen===searchGeneration)setTimeout(()=>{void loadSearchPage(false,gen)},450)}}
async function appendNewMusic(q,gen){try{const r=await fetch('/api/youtube-new-results?q='+encodeURIComponent(q),{cache:'no-store'});if(!r.ok||gen!==searchGeneration)return;const data=await r.json();if(gen!==searchGeneration||searchQuery!==q)return;const seen=new Set([...items,...searchPending].map(x=>x.id));const fresh=(data.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)&&!seen.has(x.id)).slice(0,Math.max(0,100-items.length-searchPending.length));if(!fresh.length)return;searchPending.push(...fresh);revealSearchBatch(gen);persistSession()}catch(e){console.warn('supplemental_new_music_failed',e?.message||'unknown')}}
async function expandQueue(){if(relatedLoading||!current||queue.length>idx+6)return;relatedLoading=true;try{const excluded=new Set([...queue.map(x=>x.id),...playedIds]);const r=await fetch('/api/youtube-related?id='+encodeURIComponent(current.id)+'&exclude='+encodeURIComponent([...excluded].slice(0,80).join(',')),{cache:'no-store'});if(!r.ok)return;const d=await r.json();const fresh=(d.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)&&!excluded.has(x.id));queue.push(...fresh);if(view==='search'){items.push(...fresh);render()}}catch(e){console.warn('related_failed',e.message)}finally{relatedLoading=false}}
function claimTeslaMedia(){if(tvAuxSuspended)return;try{keepAlive.muted=false;keepAlive.volume=0.01;keepAlive.loop=true;void keepAlive.play();if('mediaSession'in navigator){navigator.mediaSession.playbackState='playing';try{navigator.mediaSession.setActionHandler('play',()=>{if(tvAuxSuspended&&!ready)return;tvResumeIntent('media-play');if(!tvAuxSuspended)void keepAlive.play();player?.playVideo()})}catch{}try{navigator.mediaSession.setActionHandler('pause',()=>{tvPause();if(!tvAuxSuspended)keepAlive.pause()})}catch{}try{navigator.mediaSession.setActionHandler('nexttrack',()=>next())}catch{}try{navigator.mediaSession.setActionHandler('previoustrack',()=>prev())}catch{}}}catch{}}function start(t,explicit=false,source='automatic',bootToken=null){if(!t)return;if(tvEligible){if(bootToken!==null&&bootToken!==tvStartEpoch)return;if(bootToken===null)bootToken=++tvStartEpoch}if(tvFrameWaiting){tvCancel();if(document.visibilityState==='visible'&&!document.hidden&&navigator.onLine!==false)tvPendingSelection={t,explicit,source,generation:tvGeneration};return}if(tvFrameTimedOut&&!ready)return;if(current?.id!==t.id)tvResumeAuxForNextTrack();document.body.classList.add('musicPlaying');if(!document.body.classList.contains('miniPlayer')&&window.innerWidth<=850)window.scrollTo({top:0,behavior:'smooth'});claimTeslaMedia();if(!ready){$('status').textContent='Player sa inicializuje…';if(tvEligible){tvBootHadIntent=true;tvBootPending={t,source,bootToken}}initYT();setTimeout(()=>start(t,false,source,bootToken),500);return}tvArm(t,explicit,source);hold();recent=[t,...recent.filter(x=>x.id!==t.id)].slice(0,60);playedIds.add(t.id);save(STORE.recent,recent);localStorage.setItem(STORE.last,JSON.stringify(t));current=t;persistSession();idx=Math.max(0,queue.findIndex(x=>x.id===t.id));try{player.loadVideoById({videoId:t.id,startSeconds:0})}catch(e){tvCancel('load-failed');$('status').textContent='Prehrávač odmietol spustenie: '+(e?.message||'neznáma chyba')};$('now').textContent=t.title;$('artist').textContent=t.artist;lastAuto='';drawQueue();media()}function next(){if(!queue.length)return;if(repeat&&current){start(current,false,'repeat');return}if(shuffle){const choices=queue.map((x,i)=>({x,i})).filter(({x,i})=>i!==idx&&!playedIds.has(x.id));if(!choices.length){void expandQueue();return}const pick=choices[Math.floor(Math.random()*choices.length)];idx=pick.i;start(pick.x,false,'next');void expandQueue();return}if(idx+1>=queue.length){void expandQueue();return}idx++;start(queue[idx],false,'next');void expandQueue()}function prev(){if(!queue.length)return;idx=(idx<=0?queue.length:idx)-1;start(queue[idx],false,'prev')}function tick(){if(!ready)return;try{let c=player.getCurrentTime()||0,d=player.getDuration()||0,s=player.getPlayerState();tvSample(c,d,s);$('seek').value=d?Math.round(c/d*1000):0;$('elapsed').textContent=fmt(c);$('remaining').textContent='-'+fmt(Math.max(0,d-c));$('play').classList.toggle('paused',s===1);if(current&&d>1&&c>0&&d-c<.8&&lastAuto!==current.id){lastAuto=current.id;setTimeout(next,80)}if(current)teslaPanelBridge();if(s===1&&current)media()}catch{}}/* Keep Tesla Media Session fresh across browser focus changes; browser may still suspend video in background. */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&current){teslaPanelBridge();if(player?.getPlayerState?.()===1)claimTeslaMedia()}});window.addEventListener('focus',()=>{if(current)teslaPanelBridge()});
function teslaPanelBridge(){if(tvAuxSuspended||!current||!('mediaSession'in navigator))return;try{const ms=navigator.mediaSession;const playing=player?.getPlayerState?.()===1;ms.metadata=new MediaMetadata({title:String(current.title||'Music'),artist:String(current.artist||'YouTube'),album:'Music',artwork:current.art?[{src:current.art,sizes:'512x512'}]:[]});ms.playbackState=playing?'playing':'paused';try{const d=Number(player?.getDuration?.()||0),p=Number(player?.getCurrentTime?.()||0);if(d>0&&ms.setPositionState)ms.setPositionState({duration:d,position:Math.max(0,Math.min(d,p)),playbackRate:1})}catch{}for(const [action,handler] of [['play',()=>{if(tvAuxSuspended&&!ready)return;tvResumeIntent('media-play');claimTeslaMedia();player?.playVideo()}],['pause',()=>tvPause()],['nexttrack',next],['previoustrack',prev]])try{ms.setActionHandler(action,handler)}catch{}}catch(e){console.warn('tesla_media_sync_failed',e?.message||'unknown')}}function media(){if(tvAuxSuspended)return;teslaPanelBridge();try{if('mediaSession'in navigator&&current){navigator.mediaSession.metadata=new MediaMetadata({title:current.title,artist:current.artist,album:'Music',artwork:current.art?[{src:current.art,sizes:'512x512'}]:[]});navigator.mediaSession.playbackState=player?.getPlayerState?.()===1?'playing':'paused';for(const [a,h] of [['play',()=>{if(tvAuxSuspended&&!ready)return;tvResumeIntent('media-play');claimTeslaMedia();player?.playVideo()}],['pause',()=>tvPause()],['nexttrack',next],['previoustrack',prev]]){try{navigator.mediaSession.setActionHandler(a,h)}catch{}}}}catch{}}let tvRecovery=null;
const tvUa=navigator.userAgent||'';
const tvRebuildFlags=params.getAll('tvRebuild'),tvRebuildFlag=tvRebuildFlags.length===0?null:tvRebuildFlags.length===1?tvRebuildFlags[0]:'invalid';
const tvEligible=!/(?:Tesla|iPhone|iPad|iPod|Macintosh.*Mobile\/)/i.test(tvUa)&&(tvRebuildFlag==='1'||(tvRebuildFlag===null&&Boolean(tvUa.trim())));
let tvGeneration=0,tvFrameDeadline=null,tvFrameWaiting=false,tvFrameTimedOut=false,tvPendingSelection=null;
let tvRestoreReason=null,tvPlaybackSource=null,tvStartEpoch=0,tvAttemptSpent=false,tvAwaitingReset=false,tvLoadCheckpoint=null,tvBootPending=null,tvBootHadIntent=false;
function tvCancel(reason='cancelled'){
  if(tvEligible)tvStartEpoch++;
  if(tvAwaitingReset&&reason!=='cancelled')tvLoadCheckpoint=null;
  const r=tvRecovery;
  if(r)tvRestoreReason=reason;
  const wasPending=r&&(r.timer||tvFrameWaiting);
  if(r?.timer)clearTimeout(r.timer);
  tvRecovery=null;tvPendingSelection=null;tvBootPending=null;
  if(wasPending&&reason!=='cancelled'&&current?.id===r.id)tvStatus('TV režim: obnova zrušená.','cancelled-'+reason);
}
function tvArm(t,explicit,source){
  tvCancel();tvRestoreReason=null;tvPlaybackSource=null;if(!tvEligible)return;tvAwaitingReset=true;tvLoadCheckpoint=tvCaptureLoadCheckpoint(t);
  $('status').removeAttribute('data-tv-code5');
  const link=$('openYouTube');if(link){link.hidden=true;link.removeAttribute('href')}
  tvArmContinuation(t,source||'automatic');
}
function tvCaptureLoadCheckpoint(t){
  let pos=null,same=!!(current?.id===t.id);
  try{same=same||tvIdIs(t.id);const at=player.getCurrentTime();if(Number.isFinite(at)&&at>=0)pos=at}catch{}
  return {id:t.id,same,pos,spent:tvAttemptSpent};
}
function tvArmRestored(t){if(tvEligible){tvAwaitingReset=true;tvLoadCheckpoint=tvCaptureLoadCheckpoint(t)}tvArmContinuation(t,'restore')}
function tvArmContinuation(t,source,resumePos=null){
  const newLoad=resumePos===null;
  if(!tvEligible||(!newLoad&&tvAttemptSpent)||newLoad&&(!tvLoadCheckpoint||tvLoadCheckpoint.id!==t.id))return;
  tvPlaybackSource=source;
  tvRestoreReason=source+'-not-visible';
  if(!tvRestoreForeground()||!/^[A-Za-z0-9_-]{11}$/.test(t.id))return;
  tvRestoreReason=source+'-not-playing';
  tvRecovery={id:t.id,source,prev:null,last:null,failed:false,spent:false,timer:null,fromRestore:true,restorePending:true,first:null,count:0,newLoad,resumePos,loadCheckpoint:newLoad?tvLoadCheckpoint:null,originAccepted:false,intentAt:Date.now()};
}
function tvResumeIntent(source){
  if(!tvEligible||!ready||!current||!tvRestoreForeground())return;
  let pos;try{if(player.getPlayerState()===YT.PlayerState.PLAYING||!tvIdIs(current.id))return;pos=player.getCurrentTime();if(!Number.isFinite(pos)||pos<0)return}catch{return}
  if(tvAwaitingReset){if(pos>5)return;tvCancel();tvArmContinuation(current,source);return}
  if(tvAttemptSpent)return;
  tvCancel();tvArmContinuation(current,source,pos);
}
function tvRestoreForeground(){return document.visibilityState==='visible'&&!document.hidden&&navigator.onLine!==false&&!$('qrBox')?.classList.contains('show')}
function tvRestoreStopReason(){try{const st=player.getPlayerState();return st===YT.PlayerState.PAUSED?'player-paused':st===YT.PlayerState.ENDED?'ended':null}catch{return 'state-unavailable'}}
function tvVisible(){
  try{
    if(document.visibilityState!=='visible'||document.hidden||navigator.onLine===false||$('qrBox')?.classList.contains('show'))return false;
    const f=player.getIframe(),r=f.getBoundingClientRect(),s=getComputedStyle(f);
    if(!(r.width>=200&&r.height>=200&&s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>0))return false;
    let left=Math.max(0,r.left),right=Math.min(window.innerWidth,r.right),top=Math.max(0,r.top),bottom=Math.min(window.innerHeight,r.bottom),depth=0;
    for(let n=f.parentElement;n;n=n.parentElement){
      if(++depth>64)return false;
      const st=getComputedStyle(n);
      if(st.display==='none'||st.visibility==='hidden'||st.visibility==='collapse'||Number(st.opacity)===0)return false;
      const clipX=/^(?:hidden|clip|auto|scroll)$/.test(st.overflowX),clipY=/^(?:hidden|clip|auto|scroll)$/.test(st.overflowY);
      if(clipX||clipY){
        const p=n.getBoundingClientRect();
        const x=p.left+(Number(n.clientLeft)||0), y=p.top+(Number(n.clientTop)||0);
        const w=Number.isFinite(n.clientWidth)?n.clientWidth:p.right-x, h=Number.isFinite(n.clientHeight)?n.clientHeight:p.bottom-y;
        if(clipX){left=Math.max(left,x);right=Math.min(right,x+w)}
        if(clipY){top=Math.max(top,y);bottom=Math.min(bottom,y+h)}
      }
    }
    const w=right-left,h=bottom-top;
    if(!(w>0&&h>0&&w*h>(r.width*r.height)/2)||typeof document.elementFromPoint!=='function')return false;
    const dx=Math.min(w/4,Math.max(16,w/10)),dy=Math.min(h/4,Math.max(16,h/10));
    return [[left+w/2,top+h/2],[left+dx,top+dy],[right-dx,top+dy],[left+dx,bottom-dy],[right-dx,bottom-dy]].every(([x,y])=>{
      const hit=document.elementFromPoint(x,y);
      return hit===f||(hit&&typeof f.contains==='function'&&f.contains(hit));
    });
  }catch{return false}
}
function tvIdIs(id){try{const u=new URL(player.getVideoUrl());return u.protocol==='https:'&&['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)&&u.pathname==='/watch'&&u.searchParams.get('v')===id}catch{return false}}
function tvSample(pos,duration,state){
  const r=tvRecovery;
  if(!r)return;
  if(r.fromRestore&&!r.spent){
    if(state===YT.PlayerState.ENDED){tvCancel('ended');return}
    if(state===YT.PlayerState.PAUSED&&(r.originAccepted||Date.now()-r.intentAt>12000)){tvCancel('player-paused');return}
    if(!tvRestoreForeground()){tvCancel('restore-continuity-lost');return}
    if(!r.originAccepted&&Date.now()-r.intentAt>12000){tvCancel(r.source+'-origin-unverified');return}
    if(!tvVisible()){
      if(r.observed)tvCancel('restore-continuity-lost');
      else{r.prev=null;r.last=null;r.first=null;r.count=0}
      return;
    }
    const same=tvIdIs(r.id);
    if(r.originAccepted&&!same){tvCancel('restore-continuity-lost');return}
    if(!r.originAccepted){
      const valid=state===YT.PlayerState.PLAYING&&same&&Number.isFinite(pos)&&Number.isFinite(duration)&&duration>0&&pos>=0&&duration-pos>3;
      const cp=r.loadCheckpoint;
      const reset=r.newLoad&&cp===tvLoadCheckpoint&&pos<=5&&(!cp.same||(cp.pos!==null&&(cp.pos>0.5?pos<cp.pos-0.75:!cp.spent)));
      const confirmed=valid&&(r.newLoad?reset:pos>=Math.max(0,r.resumePos-0.75)&&pos<=r.resumePos+3);
      if(!confirmed){if(Date.now()-r.intentAt>12000)tvCancel(r.source+'-origin-unverified');return}
      r.originAccepted=true;if(r.newLoad){tvAwaitingReset=false;tvLoadCheckpoint=null;tvAttemptSpent=false;if(tvAuxSuspended){tvResumeAuxForNextTrack();claimTeslaMedia()}}
    }
    if(state===YT.PlayerState.PLAYING&&same&&Number.isFinite(pos)&&Number.isFinite(duration)&&duration>0){
      const now=Date.now(), prior=r.observed;
      if(prior&&now>=prior.at&&now-prior.at<=2000&&(pos<prior.pos||pos-prior.pos>3)){tvCancel('restore-continuity-lost');return}
      if(pos>0&&duration-pos>3)r.observed={pos,at:now};
    }
  }
  if(r.spent){tvObserveRecovered(r,pos,duration,state);return}
  if(r.failed)return;
  if(state!==YT.PlayerState.PLAYING||!tvVisible()||!tvIdIs(r.id)){
    if(r.restorePending){r.prev=null;r.last=null;r.first=null;r.count=0}
    return;
  }
  if(!Number.isFinite(pos)||!Number.isFinite(duration)||pos<=0||duration-pos<=3){r.prev=null;r.last=null;if(r.restorePending){r.first=null;r.count=0}return}
  const now=Date.now(), prev=r.prev;
  if(r.restorePending){
    const progressed=prev&&now>=prev.at&&now-prev.at<=2000&&pos>prev.pos+0.08&&pos-prev.pos<=3;
    if(!progressed){r.first={pos,at:now};r.count=0;r.last=null}
    else{r.count++;if(r.first&&r.count>=3&&now-r.first.at>=2000&&pos-r.first.pos>=1.5){r.restorePending=false;r.last={pos,at:now}}}
    r.prev={pos,at:now};return;
  }
  if(prev&&now>=prev.at&&now-prev.at<=2000&&pos>prev.pos+0.08&&pos-prev.pos<=3)r.last={pos,at:now};
  else if(prev&&(pos<prev.pos||pos-prev.pos>3||now-prev.at>2000))r.last=null;
  r.prev={pos,at:now};
}
function tvObserveRecovered(r,pos,duration,state){
  if(r.terminal||r.recoveredOriginRejected)return;
  if(r.recoveryGeneration!==tvGeneration||!tvRestoreForeground()||!tvVisible()||!tvIdIs(r.id)||state!==YT.PlayerState.PLAYING||
  !Number.isFinite(pos)||!Number.isFinite(duration)||pos<=0||duration-pos<=3){r.afterFirst=null;r.afterPrev=null;r.afterCount=0;return}
  if(!r.recoveredOriginAccepted){
    if(pos<Math.max(0,r.recoveryPos-5)||pos>r.recoveryPos+5){r.recoveredOriginRejected=true;tvStatus('TV režim: obnovenie pozície nebolo potvrdené.','recovery-position-unverified');return}
    r.recoveredOriginAccepted=true;
  }
  const now=Date.now(),prev=r.afterPrev;
  const progressed=prev&&now>=prev.at&&now-prev.at<=2000&&pos>prev.pos+0.08&&pos-prev.pos<=3;
  if(!progressed){r.afterFirst={pos,at:now};r.afterCount=0}
  else{
    r.afterCount++;
    if(r.afterFirst&&r.afterCount>=3&&now-r.afterFirst.at>=2000&&pos-r.afterFirst.pos>=1.5&&pos>r.recoveryPos+0.5){
      r.last={pos,at:now};
      if(!r.afterAdvanced){r.afterAdvanced=true;tvStatus('TV režim: prehrávanie po obnove potvrdené na '+fmt(pos)+'.','advanced');}
    }
  }
  r.afterPrev={pos,at:now};
}
function tvFallback(r){
  const link=$('openYouTube');if(!link)return;
  const t=r?.last?.pos;
  link.href='https://www.youtube.com/watch?v='+encodeURIComponent(r.id)+(t>=1?'&t='+Math.floor(t)+'s':'');link.hidden=false;
}
function tvStatus(message,phase){
  const el=$('status');el.textContent=message;
  el.setAttribute('data-tv-code5',phase);
  tvDiagnosticLabel(phase);
}
function tvDiagnosticLabel(phase){
  const el=$('status');el.textContent+=(tvPlaybackSource?' [zdroj: '+tvPlaybackSource+']':'')+' [C5-R5: '+phase+']';
}
let tvDiagnosticBlocked=null;
function tvError(e){
  if(e.data!==5){if(tvRecovery){tvCancel('other-error')}return false}
  tvDiagnosticBlocked=null;
  if(!tvEligible){tvDiagnosticBlocked='gate-off';return false}
  if(!tvVisible()){if(tvRecovery?.fromRestore)tvCancel('visibility-blocked');tvDiagnosticBlocked='visibility-blocked';return false}
  const r=tvRecovery;
  const base='TV režim: YouTube odmietol prehratie (kód 5).';
  if(!r||r.id!==current?.id||!tvIdIs(r.id)){
    if(r?.fromRestore)tvCancel('identity-unverified');
    tvStatus(base+' Skús inú skladbu.',r?'identity-unverified':(tvRestoreReason||'not-armed'));return true;
  }
  if(r.fromRestore){const reason=tvRestoreStopReason();if(reason){tvCancel(reason);tvStatus(base+' Skús inú skladbu.',reason);return true}}
  if(r.restorePending){const reason=r.source+(r.originAccepted?'-not-playing':r.newLoad?'-reset-unverified':'-resume-unverified');tvCancel(reason);tvStatus(base+' Skús inú skladbu.',reason);return true;}
  r.failed=true;
  if(r.timer)return true;
  if(r.spent){r.terminal=true;tvFallback(r);tvStatus(base+' Použi Otvoriť v YouTube.','failed');return true}
  if(!r.last||Date.now()-r.last.at>2500){
    r.last=null;tvFallback(r);tvStatus(base+' Čas zastavenia nebol potvrdený.','no-position');return true;
  }
  const pos=r.last.pos;
  tvStatus('TV režim: skúšam obnoviť prehrávanie od '+fmt(pos)+'…','pending');
  r.timer=setTimeout(()=>{
    r.timer=null;
    if(tvRecovery!==r||current?.id!==r.id)return;
    if(!tvVisible()||!tvIdIs(r.id)){tvCancel('restore-continuity-lost');tvStatus('TV režim: obnova zrušená.','cancelled-restore-continuity-lost');return}
    try{
      const latest=player.getCurrentTime();
      if(r.fromRestore){const reason=tvRestoreStopReason();if(reason){tvCancel(reason);tvStatus(base+' Skús inú skladbu.',reason);return}}
      if(player.getPlayerState()===YT.PlayerState.PLAYING&&Number.isFinite(latest)&&Math.abs(latest-pos)>3){tvCancel('restore-continuity-lost');tvStatus('TV režim: obnova zrušená.','cancelled-restore-continuity-lost');return}
      if(player.getPlayerState()===YT.PlayerState.PLAYING&&Number.isFinite(latest)&&latest>pos+0.4){
        r.failed=false;r.restorePending=true;r.prev={pos:latest,at:Date.now()};r.first=r.prev;r.count=0;r.last=null;r.observed=r.prev;
        tvStatus('TV režim: prehrávač znova hlási posun. Obnovu nespúšťam.','continuing');return;
      }
      r.spent=true;tvAttemptSpent=true;
      tvFallback(r);tvStatus('TV režim: obnovenie od '+fmt(pos)+' vyžiadané.','requested');
      tvRebuildFrame(r,pos);
    }catch{r.spent=true;r.terminal=true;tvAttemptSpent=true;tvFallback(r);tvStatus(base+' Použi Otvoriť v YouTube.','failed')}
  },400);
  return true;
}
function tvAutoplayBlocked(){
  const r=tvRecovery;
  if(!r&&!tvPendingSelection)return;
  tvCancel('autoplay-blocked');
  if(!r||!tvVisible()||current?.id!==r.id)return;
  tvFallback(r);tvStatus('TV režim: prehliadač zablokoval spustenie. Stlač Prehrať.','autoplay-blocked');
}
function tvPause(){tvCancel('user-pause');player?.pauseVideo()}
if(tvEligible){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)tvCancel('hidden')});
  window.addEventListener('offline',()=>tvCancel('offline'));
  $('seek').addEventListener('input',()=>tvCancel('seek'));
}
let restoredLast=false;function restoreLastTrack(){if(restoredLast)return;restoredLast=true;let t=null;try{t=JSON.parse(localStorage.getItem(STORE.last)||'null')}catch{}if(!t||!/^[A-Za-z0-9_-]{11}$/.test(t.id))return;current=t;if(!queue.some(x=>x.id===t.id))queue=[t,...queue];idx=Math.max(0,queue.findIndex(x=>x.id===t.id));$('now').textContent=t.title||'';$('artist').textContent=t.artist||'';document.body.classList.add('musicPlaying');if(ready){tvArmRestored(t);try{player.loadVideoById({videoId:t.id,startSeconds:0})}catch(e){tvCancel('restore-load-failed');console.warn('restore_playback_failed',e?.message)}}}function tvSuspendAuxForRecovery(){
  if(tvAuxSuspended)return;
  tvAuxSuspended=true;
  $('status').setAttribute('data-tv-aux','release-requested');
  const src=keepAlive.src;
  try{keepAlive.pause()}catch{}
  try{keepAlive.removeAttribute('src');tvAuxDetached=true}catch{}
  if(tvAuxDetached){
    try{keepAlive.load()}catch{}
    try{if(typeof src==='string'&&src.startsWith('blob:'))URL.revokeObjectURL(src)}catch{}
  }
  try{
    if('mediaSession' in navigator){
      const ms=navigator.mediaSession;
      for(const [action,handler] of [['play',()=>{if(ready){tvResumeIntent('media-play');player?.playVideo()}}],['pause',()=>tvPause()],['nexttrack',()=>next()],['previoustrack',()=>prev()]])try{ms.setActionHandler(action,handler)}catch{}
      try{ms.metadata=null}catch{}
      try{ms.playbackState='none'}catch{}
      try{ms.setPositionState()}catch{}
    }
  }catch{}
}
function tvResumeAuxForNextTrack(){
  if(!tvAuxSuspended)return;
  if(tvAuxDetached){try{keepAlive.src=silentWavUrl();keepAlive.loop=true;keepAlive.volume=0;tvAuxDetached=false}catch{return}}
  tvAuxSuspended=false;
  $('status').removeAttribute('data-tv-aux');
}
function tvRebuildFrame(r,pos){
  const old=player,frame=old?.getIframe?.(),wrapper=frame?.parentNode,before=frame?.nextSibling;
  if(!old||typeof old.destroy!=='function'||!wrapper||!document.createElement||!tvVisible())throw new Error('tv-frame-unavailable');
  const slot=document.createElement('div');slot.id='yt';
  const generation=++tvGeneration;
  try{old.destroy()}catch(e){tvGeneration--;throw e}
  tvSuspendAuxForRecovery();
  player=null;ready=false;
  tvFrameWaiting=true;tvFrameTimedOut=false;
  try{wrapper.insertBefore(slot,before?.parentNode===wrapper?before:null)}
  catch(e){tvFrameWaiting=false;tvFrameTimedOut=true;throw e}
  const plan={r,pos,generation};
  tvFrameDeadline=setTimeout(()=>{
    tvFrameDeadline=null;
    if(generation!==tvGeneration||!tvFrameWaiting)return;
    tvFrameWaiting=false;tvFrameTimedOut=true;
    tvPendingSelection=null;
    if(tvRecovery!==r)return;
    tvCancel();tvFallback(r);
    tvStatus('TV režim: nový prehrávač nenabehol. Použi Otvoriť v YouTube.','ready-timeout');
  },8000);
  try{initYT(plan)}catch(e){
    clearTimeout(tvFrameDeadline);tvFrameDeadline=null;tvFrameWaiting=false;tvFrameTimedOut=true;throw e;
  }
}
function initYT(plan){
  if(ready||player||!window.YT||!YT.Player)return;
  const generation=tvGeneration, own=e=>!tvEligible||(generation===tvGeneration&&e?.target===player);
  player=new YT.Player('yt',{width:'100%',height:'100%',playerVars:{playsinline:1,autoplay:plan?0:1,controls:1,rel:0,origin:location.origin},events:{
    onAutoplayBlocked:e=>{if(own(e))tvAutoplayBlocked()},
    onReady:e=>{
      if(!own(e))return;
      ready=true;
      if(!plan){$('status').textContent='Player pripravený';setInterval(tick,350);if(tvEligible&&tvBootHadIntent){const pending=tvBootPending;tvBootPending=null;tvBootHadIntent=false;restoredLast=true;if(pending?.bootToken===tvStartEpoch)start(pending.t,false,pending.source,pending.bootToken);return}restoreLastTrack();return}
      if(tvFrameDeadline!==null){clearTimeout(tvFrameDeadline);tvFrameDeadline=null}
      const wasWaiting=tvFrameWaiting;tvFrameWaiting=false;tvFrameTimedOut=false;
      const pending=tvPendingSelection;tvPendingSelection=null;
      if(wasWaiting&&pending?.generation===generation&&tvVisible()){start(pending.t,pending.explicit,pending.source);return}
      const {r,pos}=plan;
      if(!wasWaiting||tvRecovery!==r||current?.id!==r.id||!tvVisible()||plan.generation!==generation)return;
      r.recoveryGeneration=generation;r.recoveryPos=pos;r.recoveredOriginAccepted=false;r.recoveredOriginRejected=false;r.afterPrev=null;r.afterFirst=null;r.afterCount=0;r.afterAdvanced=false;
      try{player.loadVideoById({videoId:r.id,startSeconds:pos})}
      catch{r.terminal=true;tvFallback(r);tvStatus('TV režim: obnovu sa nepodarilo spustiť. Použi Otvoriť v YouTube.','failed')}
    },
    onStateChange:e=>{
      if(!own(e)||(tvEligible&&!ready))return;
      if(e.data===YT.PlayerState.PAUSED||e.data===YT.PlayerState.ENDED)tvCancel(e.data===YT.PlayerState.PAUSED?'player-paused':'ended');
      if(e.data===YT.PlayerState.PLAYING){claimTeslaMedia();media()}
      if(e.data===YT.PlayerState.ENDED)next();
      if(e.data===YT.PlayerState.PLAYING)void expandQueue();media();
    },
    onError:e=>{
      if(!own(e))return;
      if(plan&&!ready){
        if(tvFrameDeadline!==null){clearTimeout(tvFrameDeadline);tvFrameDeadline=null}
        tvFrameWaiting=false;tvFrameTimedOut=true;tvCancel();tvFallback(plan.r);
        tvStatus('TV režim: nový prehrávač hlási chybu. Použi Otvoriť v YouTube.','failed');return;
      }
      if(tvError(e))return;
      $('status').textContent='YouTube odmietol prehratie (kód '+e.data+'). Skús inú skladbu.';
      if(e.data===5){$('status').setAttribute('data-tv-code5',tvDiagnosticBlocked||'unverified');tvDiagnosticLabel(tvDiagnosticBlocked||'unverified')}
      console.warn('youtube_player_error',e.data,current?.id);
    }
  }});
}window.onYouTubeIframeAPIReady=initYT;const ytBoot=setInterval(()=>{if(window.YT&&YT.Player){clearInterval(ytBoot);initYT()}},250);const remoteSession=localStorage.getItem('teslaYT:remoteSession')||('t'+Date.now().toString(36)+Math.random().toString(36).slice(2));localStorage.setItem('teslaYT:remoteSession',remoteSession);const qrUrl=location.origin+'/?remote=1&s='+encodeURIComponent(remoteSession);$('qrImg').src='https://api.qrserver.com/v1/create-qr-code/?size=320x320&data='+encodeURIComponent(qrUrl);$('qrBtn').onclick=()=>$('qrBox').classList.toggle('show');let remoteSeq=0;setInterval(async()=>{try{const r=await fetch('/api/simple-remote?session='+encodeURIComponent(remoteSession)+'&last='+remoteSeq,{cache:'no-store'});if(!r.ok)return;let d=await r.json();if(d&&d.success&&typeof d.text==='string')d=JSON.parse(d.text);if(d.seq>remoteSeq&&d.track){remoteSeq=d.seq;const t=map(d.track);if(!queue.some(x=>x.id===t.id))queue.unshift(t);start(t,false,'remote')}}catch{}},900);document.querySelector('.browse')?.addEventListener('scroll',e=>{const el=e.target;if(el.scrollTop+el.clientHeight>=el.scrollHeight-500)void loadSearchPage()},{passive:true});window.addEventListener('pagehide',persistSession);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistSession()});const miniToggle=$('miniToggle');const upperMini=$('minimizePlayer');const toggleMini=()=>{const minimized=document.body.classList.toggle('miniPlayer');miniToggle.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';miniToggle.setAttribute('aria-label',minimized?'Rozbaliť prehrávač':'Minimalizovať prehrávač');if(upperMini){upperMini.textContent=minimized?'Rozbaliť ▴':'Zmenšiť ▾';upperMini.setAttribute('aria-expanded',String(!minimized))}if(!minimized)window.scrollTo({top:0,behavior:'smooth'})};if(miniToggle)miniToggle.onclick=toggleMini;if(upperMini)upperMini.onclick=toggleMini;const main=$('main'),split=$('splitter');let resizing=false;split.onpointerdown=e=>{resizing=true;split.setPointerCapture?.(e.pointerId)};split.onpointermove=e=>{if(!resizing)return;const r=main.getBoundingClientRect(),pct=Math.max(38,Math.min(72,(e.clientX-r.left)/r.width*100));main.style.setProperty('--browse',pct+'%')};split.onpointerup=()=>resizing=false;$('swap').onclick=()=>{main.classList.toggle('playerLeft');const left=main.classList.contains('playerLeft');main.style.gridTemplateColumns=left?'1fr 7px minmax(430px,46%)':'minmax(430px,46%) 7px 1fr';const b=main.querySelector('.browse'),p=main.querySelector('.player'),sp=$('splitter');if(left){main.insertBefore(p,main.firstChild);main.insertBefore(sp,b)}else{main.insertBefore(b,main.firstChild);main.insertBefore(sp,p)}};$('wide').onclick=()=>{const wide=main.dataset.wide==='1';main.dataset.wide=wide?'0':'1';main.style.gridTemplateColumns=wide?'minmax(430px,46%) 7px 1fr':'minmax(330px,34%) 7px 1fr';$('wide').classList.toggle('active',!wide)};const qi=$('q');$('clearSearch').onclick=()=>{qi.value='';qi.focus()};document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;if(filter==='similar'&&current){qi.value=(current.artist||'')+' '+(current.title||'')+' similar music';search()}else if(filter==='artist'&&current){qi.value=current.artist||'';search()}});const sf=$('searchForm');sf.onsubmit=e=>{e.preventDefault();search();return false};$('go').onclick=e=>{e.preventDefault();search()};qi.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};$('next').onclick=next;$('prev').onclick=prev;$('play').onclick=e=>{if(!ready){if(tvFrameWaiting||tvEligible)tvCancel('user-pause');return}if(player.getPlayerState()===1)tvPause();else{if(e?.isTrusted===true)tvResumeIntent('local-play');player.playVideo()}};$('shuffle').classList.add('active');$('shuffle').onclick=()=>{shuffle=!shuffle;$('shuffle').classList.toggle('active',shuffle)};$('repeat').onclick=()=>{repeat=!repeat;$('repeat').classList.toggle('active',repeat)};$('seek').onchange=()=>{tvCancel('seek');let d=player?.getDuration?.()||0;if(d)player.seekTo(+$('seek').value/1000*d,true)};try{if('mediaSession'in navigator){navigator.mediaSession.setActionHandler('nexttrack',next);navigator.mediaSession.setActionHandler('previoustrack',prev);navigator.mediaSession.setActionHandler('play',()=>{tvResumeIntent('media-play');player?.playVideo()});navigator.mediaSession.setActionHandler('pause',()=>tvPause())}}catch{}const DISCOVERY_KEY='teslaYT:forYouSeen';let discoveryRequest=0;async function openForYou(){const request=++discoveryRequest;const saved=(()=>{try{return JSON.parse(localStorage.getItem(DISCOVERY_KEY)||'[]')}catch{return[]}})();const seen=new Set([...saved,...recent.slice(0,60).map(x=>x.id)]);const seed=current||recent[0]||(()=>{try{return JSON.parse(localStorage.getItem(STORE.last)||'null')}catch{return null}})();const genre=seed?(seed.artist||'')+' '+(seed.title||'').split(/[|–—-]/)[0]:(searchQuery||'popular music');const variants=[genre+' similar artists',genre+' new music '+new Date().getFullYear(),genre+' mix live',genre+' remix',genre+' similar music'];const offset=Math.floor(Date.now()/86400000)%variants.length;const queries=[...variants.slice(offset),...variants.slice(0,offset)];view='home';items=[];$('heading').textContent='Pre teba';render();showSearchStatus('Hľadám nové odporúčania…');let selected=[],ids=new Set(),fallback=[];for(let page=0;page<5&&selected.length<100;page++){const results=await Promise.allSettled(queries.map(q=>fetch(API+encodeURIComponent(q)+'&page='+page,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('search '+r.status);return r.json()})));if(request!==discoveryRequest||view!=='home')return;let added=0;const batches=results.filter(r=>r.status==='fulfilled').map(r=>(r.value.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)));for(let n=0;n<20;n++)for(const batch of batches){const item=batch[n];if(item&&!ids.has(item.id)){ids.add(item.id);if(seen.has(item.id))fallback.push(item);else{selected.push(item);added++}}}if(added){items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length+' odporúčaní · načítavam ďalšie…')}if(!batches.length)break}if(selected.length<100)selected.push(...fallback.slice(0,100-selected.length));if(request!==discoveryRequest||view!=='home')return;items=selected.slice(0,100);queue=[...items];render();showSearchStatus(items.length?items.length+' odporúčaní · načítané':'Odporúčania teraz nie sú dostupné');if(items.length)try{localStorage.setItem(DISCOVERY_KEY,JSON.stringify([...items.map(x=>x.id),...saved].slice(0,300)))}catch{}persistSession()}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-view]').forEach(x=>x.classList.remove('active'));b.classList.add('active');view=b.dataset.view;if(view==='search'){ $('heading').textContent='Vyhľadané';render()}else if(view==='likes'){items=[...likes];$('heading').textContent='Obľúbené';render()}else if(view==='recent'){items=[...recent];$('heading').textContent='Naposledy prehrané';render()}else{void openForYou()}});const restored=restoreSession();if(restored&&searchQuery){const warmQuery=searchQuery;const warmPage=0;fetch(API+encodeURIComponent(warmQuery)+'&page='+warmPage,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(!d||searchQuery!==warmQuery)return;const existing=new Set(items.map(x=>x.id));const next=(d.items||[]).map(map).filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)&&!existing.has(x.id));if(next.length){items.push(...next.slice(0,Math.max(0,100-items.length)));if(view==='search')render();persistSession()}searchPage=1;searchHasMore=!!d.hasMore&&items.length<100;if(searchHasMore)setTimeout(()=>{void loadSearchPage(false,searchGeneration)},500)}).catch(e=>console.warn('startup_search_warm_failed',e?.message||'error'))}else{fetch('/api/youtube-search?q='+encodeURIComponent('music')+'&page=0',{cache:'no-store'}).catch(()=>{})} })();