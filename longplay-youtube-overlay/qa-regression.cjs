'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');

const relative = (...candidates) => candidates.map(x=>path.join(__dirname,x)).find(x=>fs.existsSync(x));
const js = fs.readFileSync(process.env.QA_JS || relative('public/tesla-app.js','tesla-app.js'), 'utf8');
const html = fs.readFileSync(process.env.QA_HTML || relative('public/index.html','index.html','index.html.base'), 'utf8');
const ORIGIN = 'https://music-tesla-bottom8.onrender.com';
const tr = (id,title,artist='QA Artist') => ({youtubeId:id,title,artist,duration:100,artwork:''});
const A = tr('aaaaaaaaaaa','Prvá skladba'), B = tr('bbbbbbbbbbb','Druhá skladba'), C = tr('ccccccccccc','Tretia skladba');
const D = tr('ddddddddddd','Odporúčaná skladba'), E = tr('eeeeeeeeeee','Mobilná skladba');

function harness({remote = false, response, width = 1280, delayedReady = false, nativePlaylist = false, userAgent = '', platform = '', maxTouchPoints = 0, mobile = false, savedStorage = [], writeDenied = false, initialMediaState = 'PLAYING', deferredPlay = false} = {}) {
  const classes = () => {
    const set = new Set();
    return {add:(...args)=>args.forEach(x=>set.add(x)), remove:(...args)=>args.forEach(x=>set.delete(x)),
      contains:x=>set.has(x), toggle:(x,b)=>{if(b===undefined)b=!set.has(x); if(b)set.add(x);else set.delete(x);return b;}};
  };
  const els = new Map(), listeners = new Map(), windowListeners = new Map(), storage = new Map(savedStorage);
  const calls = [], timeouts = new Map(), intervals = new Map(), mediaActions = new Map(), events = [];
  let serial = 0, player;
  const attr = (source,key) => new RegExp('(?:^|\\s)'+key+'="([^"]*)"').exec(source)?.[1];
  const el = (id='') => {
    let markup='';
    const children = new Map();
    const o={id,value:'',textContent:'',src:'',dataset:{},classList:classes(),
      style:{setProperty(k,v){this[k]=v;}},attributes:{},hidden:false, setAttribute(k,v){this.attributes[k]=v;},
      getAttribute(k){return this.attributes[k]??null;}, firstChild:{}, focus(){}, blur(){}, addEventListener(){},
      insertBefore(){}, getBoundingClientRect(){return {width, left:0};},
      querySelector(s){return doc.querySelector(s);}, querySelectorAll(s){return doc.querySelectorAll(s);},
      get innerHTML(){return markup;},
      set innerHTML(v){
        markup=String(v);
        for(const [childId,child] of children)if(els.get(childId)===child)els.delete(childId);
        children.clear();o.generated=[];
        for(const m of markup.matchAll(/<([a-z][a-z0-9-]*)([^>]*)>/gi)){
          const a=m[2], n=attr(a,'id'), c=attr(a,'class'), i=attr(a,'data-i'), like=attr(a,'data-like');
          if(!n&&!c&&i===undefined&&like===undefined)continue;
          const child=el(n); if(c)child.classList.add(...c.split(/\s+/));
          if(i!==undefined)child.dataset.i=i;
          if(like!==undefined)child.dataset.like=like;
          if(n){children.set(n,child);els.set(n,child);}
          o.generated.push(child);
        }
      },generated:[]};
    return o;
  };
  for(const m of html.matchAll(/<([a-z][a-z0-9-]*)([^>]*)>/gi)){
    const a=m[2], id=attr(a,'id');if(!id)continue;
    const o=el(id), c=attr(a,'class');if(c)o.classList.add(...c.split(/\s+/));els.set(id,o);
  }
  if(els.get('heading'))els.get('heading').textContent=/<h2\b[^>]*\bid="heading"[^>]*>([^<]*)/.exec(html)?.[1]||'';
  const choices = {view:['home','search','likes','recent'],filter:['music','similar','artist']};
  const selectors=Object.fromEntries(Object.entries(choices).map(([k,arr])=>['[data-'+k+']',arr.map(x=>{
    const o=el(x);o.dataset[k]=x;return o;
  })]));
  const lookup=s => {
    if(selectors[s])return selectors[s];
    if(s==='.browse'||s==='.player')return [el()];
    if(s[0]==='#')return [els.get(s.slice(1))].filter(Boolean);
    if(s[0]==='.')return [...els.values()].flatMap(x=>x.generated).filter(x=>x.classList.contains(s.slice(1)));
    if(s==='[data-like]')return (els.get('grid')?.generated||[]).filter(x=>x.dataset.like!==undefined);
    return [];
  };
  const add=(m,key,fn)=>{if(!m.has(key))m.set(key,[]);m.get(key).push(fn);};
  const doc = {getElementById:id=>els.get(id)||null, body:el('body'), visibilityState:'visible',hidden:false,
    addEventListener:(k,fn)=>add(listeners,k,fn),querySelectorAll:lookup,
    querySelector:s=>lookup(s)[0]||null};
  const state={UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5};
  class Player {
    constructor(id, opts){
      this.id=id;this.opts=opts;this.time=0;this.length=100;this.status=state.PAUSED;this.videoId='';
      this.loads=[];this.seeks=[];player=this;
      // Browser-created media can already be playing, buffering or blocked before the host receives onReady.
      if(opts.videoId){
        this.videoId=opts.videoId;
        // With a CSV playlist the live iframe starts at its first member; it does not prepend videoId.
        const ids=String(opts.playerVars.playlist||'').split(',').filter(Boolean);
        this.playlist=ids;this.playlistIndex=ids.length?0:-1;
        this.videoId=ids[0]||opts.videoId;
        this.loop=Number(opts.playerVars.loop)===1;
        this.status=Number(opts.playerVars.autoplay)===1?state[initialMediaState]:state.CUED;
        events.push(['embedSource',this.videoId,this.playlist.slice()]);
      }
      if(!delayedReady)queueMicrotask(()=>this.makeReady());
    }
    makeReady(){this.opts.events.onReady?.({target:this});}
    loadVideoById(v,start=0){this.videoId=v.videoId||v;this.time=v.startSeconds??start;this.loads.push(this.videoId);}
    cueVideoById(v,start=0){this.videoId=v.videoId||v;this.time=v.startSeconds??start;events.push(['cue',this.videoId]);}
    getVideoData(){return {video_id:this.videoId};}
    getVideoUrl(){return 'https://www.youtube.com/watch?v='+this.videoId;}
    getCurrentTime(){return this.time;}getDuration(){return this.length;}
    getPlayerState(){return this.status;}
    playVideo(){events.push(['play']);if(!deferredPlay)this.status=state.PLAYING;}
    pauseVideo(){events.push(['pause']);this.status=state.PAUSED;}
    seekTo(t){this.seeks.push(t);this.time=t;}
    emit(status){this.status=status;this.opts.events.onStateChange?.({data:status,target:this});}
    error(code){this.opts.events.onError?.({data:code,target:this});}
  }
  // Model the iframe's own playback clock independently of the host page's events and timers.
  if(nativePlaylist)Object.assign(Player.prototype,{
    loadPlaylist(ids,index=0,startSeconds=0){
      // The IFrame API's positional form accepts an array of individual video IDs.
      assert.ok(Array.isArray(ids),'expected an array of video IDs');
      this.playlist=Array.from(ids);this.loop=false;
      this.playVideoAt(index);this.time=startSeconds;
      events.push(['loadPlaylist',this.playlist.slice(),index,startSeconds]);
    },
    cuePlaylist(ids,index=0,startSeconds=0){
      this.playlist=Array.from(ids);this.playVideoAt(index);this.status=state.CUED;this.time=startSeconds;
      events.push(['cuePlaylist',this.videoId]);
    },
    getPlaylist(){return this.playlist||[];},
    getPlaylistIndex(){return this.playlistIndex??-1;},
    playVideoAt(index){
      assert.ok(this.playlist?.[index],'valid index in the native playlist');
      this.playlistIndex=index;this.videoId=this.playlist[index];this.time=0;this.status=state.PLAYING;
    },
    setLoop(loop){this.loop=loop;},
    nextVideo(){this.playVideoAt((this.playlistIndex+1)%this.playlist.length);},
    previousVideo(){this.playVideoAt(Math.max(0,this.playlistIndex-1));},
    naturalEnd({reportEnded=true,reportPlaying=true}={}){
      assert.equal(this.status,state.PLAYING,'the iframe must actually be playing');
      this.time=this.length;this.status=state.ENDED;
      if(reportEnded)this.opts.events.onStateChange({data:state.ENDED,target:this});
      const index=this.playlistIndex+1;
      if(!this.playlist?.[index]&&!this.loop)return;
      this.playVideoAt(index<this.playlist.length?index:0);
      if(reportPlaying)this.opts.events.onStateChange({data:state.PLAYING,target:this});
    }
  });
  const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : '/',ORIGIN);
  if(mobile)stateUrl.searchParams.set('mobile','1');
  const win = {innerWidth:width, scrollTo(){},matchMedia:()=>({matches:false}),
    addEventListener:(k,fn)=>add(windowListeners,k,fn)};
  const timer = (m,fn,n)=>{const id=++serial;m.set(id,{fn,n});return id;};
  class Audio {
    constructor(src){this.src=src;events.push(['host-audio-created']);}
    play(){events.push(['host-audio-play']);return Promise.resolve();}
    pause(){} addEventListener(){}
  }
  const json=(data,status=200)=>({ok:status<300,status,json:async()=>data});
  const fetch=async (req,opts={})=>{
    const u=new URL(String(req),ORIGIN); const method=opts.method||'GET';calls.push({u,method,opts});
    const overridden=await response?.({u,method,opts,json});
    if(overridden)return overridden;
    if(u.pathname==='/api/youtube-search'){
      const q=u.searchParams.get('q')||'';
      if(q==='fixture search')return json({items:[A,B,C],hasMore:false});
      if(q==='mobile'&&remote)return json({items:[E],hasMore:false});
      if(q==='second search')return json({items:[D,E],hasMore:false});
      if(/similar artists|new music|mix live|remix|similar music/.test(q))return json({items:[D],hasMore:false});
      return json({items:[],hasMore:false});
    }
    if(u.pathname==='/api/youtube-new-results'||u.pathname==='/api/youtube-related')return json({items:[],hasMore:false});
    if(u.pathname==='/api/simple-remote')return json(method==='GET'?{seq:0,track:null}:{ok:true,seq:1});
    throw new Error('Unmocked URL in QA: '+u.href);
  };
  let url=URL;
  let now=Date.now();
  const positions=[];
  const mediaSession={setActionHandler:(k,fn)=>mediaActions.set(k,fn),setPositionState(v){positions.push(v)}};
  const context={window:win, document:doc, URL:url, URLSearchParams, Blob, Audio, AbortController,Date:class extends Date{static now(){return now}},
    location:stateUrl, navigator:{mediaSession,userAgent,platform,maxTouchPoints}, MediaMetadata:class{constructor(v){Object.assign(this,v);}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{
      if(writeDenied)throw new Error('Storage quota exceeded');
      storage.set(k,String(v));
    },removeItem:k=>storage.delete(k)},
    YT:{Player,PlayerState:state}, fetch, console:{...console,warn(){}},
    setTimeout:(fn,n)=>timer(timeouts,fn,n),setInterval:(fn,n)=>timer(intervals,fn,n),
    clearTimeout:x=>timeouts.delete(x),clearInterval:x=>intervals.delete(x),
  };
  Object.assign(win,context);
  vm.runInNewContext(js,context,{filename:'tesla-app.js'});
  const $=doc.getElementById;
  const cleanEvent={preventDefault(){},stopPropagation(){},target:{closest(){return null;}}};
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  async function runTimers(m,pred=()=>true){
    for(const [k,v] of [...m])if(pred(v)){if(m===timeouts)m.delete(k);const r=v.fn();if(r?.then)await r;}
    await flush();
  }
  return {$,lookup,doc,win,calls,events,mediaActions,positions,advance:n=>now+=n,storage,state,player:()=>player,
    visibility(hidden){
      doc.hidden=hidden;doc.visibilityState=hidden?'hidden':'visible';
      for(const fn of listeners.get('visibilitychange')||[])fn();
    },
    pageEvent(type,persisted=true){for(const fn of windowListeners.get(type)||[])fn({type,persisted});},
    async boot(){await flush();if(!remote){win.onYouTubeIframeAPIReady?.();await flush();}},
    async search(q){$('q').value=q;await $('searchForm').onsubmit(cleanEvent);await flush();},
    async click(e){await e.onclick(cleanEvent);await flush();},
    async timers(){await runTimers(timeouts);}, async stall(){await runTimers(timeouts,v=>v.n===14000);}, async recover(){await runTimers(timeouts,v=>v.n===400);},
    async cachePlaybackCheck(){now+=750;await runTimers(timeouts,v=>v.n===750);},
    async poll(){
      await runTimers(intervals,v=>v.n>=800);
      await runTimers(timeouts,v=>/\bpollRemote\s*\(/.test(String(v.fn)));
    },
    async playbackTick(){await runTimers(intervals,v=>v.n>=300&&v.n<800);}};
}

test('baseline markup keeps the search, filters, tabs, responsive layout and player/QR controls',()=>{
  for(const id of ['searchForm','q','searchFeedback','chips','grid','splitter','yt','miniToggle','minimizePlayer','next','prev','play','shuffle','repeat','seek','qrBtn','qrBox','qrImg','remoteApp'])
    assert.match(html,new RegExp('id="'+id+'"'));
  for(const label of ['Pre teba','Vyhľadané','Obľúbené','Naposledy','Podobná hudba','Interpret'])
    assert.ok(html.includes(label),label);
  assert.match(html,/@media\(max-width:850px\)/);
  assert.match(html,/https:\/\/www\.youtube\.com\/iframe_api/);
});

test('search renders results and keeps the selected item, transport, metadata and favorite UI',async()=>{
  const h=harness();await h.boot();await h.search('fixture search');
  assert.match(h.$('grid').innerHTML,/Prvá skladba[\s\S]*Druhá skladba[\s\S]*Tretia skladba/);
  await h.click(h.lookup('.card')[0]);assert.deepEqual(h.player().loads,[A.youtubeId]);
  assert.equal(h.$('now').textContent,A.title);assert.equal(h.$('artist').textContent,A.artist);
  assert.ok(h.doc.body.classList.contains('musicPlaying'));
  h.player().emit(h.state.PLAYING);
  await h.click(h.$('play'));assert.equal(h.player().getPlayerState(),h.state.PAUSED);
  h.player().emit(h.state.PAUSED);
  await h.click(h.$('play'));assert.equal(h.player().getPlayerState(),h.state.PLAYING);
  h.$('seek').value=350;h.$('seek').onchange();assert.deepEqual(h.player().seeks,[35]);
  await h.click(h.lookup('[data-like]')[0]);await h.click(h.lookup('[data-view]')[2]);
  assert.match(h.$('heading').textContent,/Obľúbené/);assert.match(h.$('grid').innerHTML,/Prvá skladba/);
});

test('recommendation view stays reachable and renders fixture results',async()=>{
  const h=harness();await h.boot();await h.click(h.lookup('[data-view]')[0]);
  assert.match(h.$('heading').textContent,/Pre teba/);assert.match(h.$('grid').innerHTML,/Odporúčaná skladba/);
  assert.match(h.$('searchFeedback').textContent,/odporúčaní/);
});

test('a late response for the previous search cannot overwrite the newest query',async()=>{
  let release;
  const first=new Promise(r=>{release=r;});
  const h=harness({response:({u,json})=>u.pathname==='/api/youtube-search'&&u.searchParams.get('q')==='old search'?
    first.then(()=>json({items:[A],hasMore:false})):null});
  await h.boot();
  await h.search('old search');await h.search('second search');
  assert.match(h.$('grid').innerHTML,/Odporúčaná skladba/);
  release();await new Promise(r=>setImmediate(r));
  assert.doesNotMatch(h.$('grid').innerHTML,/Prvá skladba/);
  assert.match(h.$('heading').textContent,/second search/);
});

test('delayed player readiness honors only the latest user selection',async()=>{
  const h=harness({delayedReady:true});await h.boot();await h.search('fixture search');
  await h.click(h.lookup('.card')[0]);await h.click(h.lookup('.card')[1]);
  assert.deepEqual(h.player().loads,[]);
  h.player().makeReady();await h.timers();await h.timers();
  assert.deepEqual(h.player().loads,[B.youtubeId]);
  assert.equal(h.$('now').textContent,B.title);
});

test('browsing a different search does not replace the active track queue',async()=>{
  const h=harness();await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
  await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);
  await h.search('second search');assert.match(h.$('grid').innerHTML,/Odporúčaná skladba/);
  assert.equal(h.$('now').textContent,A.title);
  await h.click(h.$('next'));assert.deepEqual(h.player().loads,[A.youtubeId,B.youtubeId]);
});

test('a normal ENDED event advances once; a stale duplicate for the previous song never skips the new one',async()=>{
  const h=harness();await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
  await h.click(h.lookup('.card')[0]);
  h.player().emit(h.state.PLAYING);h.player().time=100;h.player().emit(h.state.ENDED);
  await h.timers();
  assert.deepEqual(h.player().loads,[A.youtubeId,B.youtubeId]);
  // Engine can deliver a duplicate ended event before the next video has actually started.
  h.player().emit(h.state.ENDED);await h.timers();
  assert.deepEqual(h.player().loads,[A.youtubeId,B.youtubeId]);
});

test('a near-end tick while paused does not silently advance the queue',async()=>{
  const h=harness();await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
  await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);
  h.player().time=99.5;h.player().emit(h.state.PAUSED);
  await h.playbackTick();await h.timers();assert.deepEqual(h.player().loads,[A.youtubeId]);
});

test('QR display points to the same app; repeated remote poll does not start twice',async()=>{
  const h=harness({response:({u,method,json})=>u.pathname==='/api/simple-remote'&&method==='GET'?
    json({seq:1,track:{id:E.youtubeId,title:E.title,uploader:E.artist,duration:E.duration,thumbnail:''}}):null});
  await h.boot();
  await h.click(h.$('qrBtn'));assert.ok(h.$('qrBox').classList.contains('show')||!h.$('qrBox').hidden);
  const imageURL=new URL(h.$('qrImg').src);const qr=new URL(imageURL.searchParams.get('data'));
  assert.equal(qr.origin,ORIGIN);assert.equal(qr.searchParams.get('remote'),'1');
  assert.ok(qr.searchParams.get('s'));
  await h.poll();await h.poll();assert.deepEqual(h.player().loads,[E.youtubeId]);
  assert.equal(h.$('now').textContent,E.title);
});

test('QR subscription recognizes a replacement server stream at sequence 1', {skip: process.env.QA_EPOCH === '0'}, async()=>{
  const messages=[
    {epoch:'96af6950-abc5-4def-bcbe-87da94b0547c',seq:7,track:{id:A.youtubeId,title:A.title,uploader:A.artist}},
    {epoch:'34bb29d9-95dd-4924-8e89-4f566400daed',seq:1,track:{id:E.youtubeId,title:E.title,uploader:E.artist}}
  ];let n=0;
  const h=harness({response:({u,method,json})=>u.pathname==='/api/simple-remote'&&method==='GET'?
    json({ok:true,...messages[Math.min(n++,messages.length-1)]}):null});
  await h.boot();await h.poll();await h.poll();await h.poll();
  assert.deepEqual(h.player().loads,[A.youtubeId,E.youtubeId]);
});

test('mobile QR search sends one matching track/session and exposes errors honestly',async()=>{
  const h=harness({remote:true,response:({u,method,json})=>
    u.pathname==='/api/simple-remote'&&method==='POST'?json({ok:false,error:'fixture rejection'},503):null});
  assert.ok(h.doc.body.classList.contains('remoteMode'));
  h.$('rq').value='mobile';h.$('rf').onsubmit({preventDefault(){}});await new Promise(r=>setImmediate(r));
  const result=h.lookup('.remoteCard')[0];assert.ok(result);
  try{await h.click(result);}catch{}
  const requests=h.calls.filter(c=>c.method==='POST'&&c.u.pathname==='/api/simple-remote');
  assert.equal(requests.length,1);
  const body=JSON.parse(requests[0].opts.body);assert.equal(body.session,'fixture-session');
  assert.equal(body.track.id,E.youtubeId);
  assert.doesNotMatch(h.$('rst').textContent,/Spustené v Tesle/i);
});

test('lock-screen absolute and relative seeks target the actual iframe, not the queue',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=22;
 h.mediaActions.get('seekforward')({seekOffset:10});assert.deepEqual(p.seeks,[32]);
 h.mediaActions.get('seekbackward')({seekOffset:5});assert.equal(p.seeks.at(-1),27);
 h.mediaActions.get('seekto')({seekTime:54,fastSeek:true});assert.equal(p.seeks.at(-1),54);
 h.mediaActions.get('seekforward')({});assert.equal(p.seeks.at(-1),64);
 assert.equal(h.positions.at(-1).position,64);assert.deepEqual(p.loads,[A.youtubeId]);
});
test('stale iframe time does not rewind OS or site controls; failed seek reanchors after timeout',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=22;
 p.seekTo=function(t){this.seeks.push(t)}; // emulate an asynchronous request with a stale reading
 h.mediaActions.get('seekforward')({});h.mediaActions.get('seekforward')({});
 assert.deepEqual(p.seeks,[32,42]);
 h.advance(1100);await h.playbackTick();
 assert.equal(h.positions.at(-1).position,42);assert.equal(Number(h.$('seek').value),420);
 h.advance(1200);await h.playbackTick();
 assert.equal(h.positions.at(-1).position,22);assert.equal(Number(h.$('seek').value),220);
 assert.deepEqual(p.seeks,[32,42]);
});
test('seeking while paused stays paused, clamps bounds and ignores invalid and cued positions',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=5;
 h.mediaActions.get('pause')();p.emit(h.state.PAUSED);
 h.mediaActions.get('seekbackward')({});assert.equal(p.seeks.at(-1),0);
 h.mediaActions.get('seekto')({seekTime:200});assert.equal(p.seeks.at(-1),99.75);
 assert.equal(h.positions.at(-1).position,99.75);assert.equal(p.status,h.state.PAUSED);
 assert.ok(!h.events.some(x=>x[0]==='play'));
 const n=p.seeks.length;
 h.mediaActions.get('seekto')({seekTime:NaN});p.length=Infinity;
 h.mediaActions.get('seekto')({seekTime:25});p.length=100;p.status=h.state.CUED;
 h.mediaActions.get('seekto')({seekTime:10});assert.equal(p.seeks.length,n);
});
test('page range stays under the user finger, then uses the shared seek and clears on song change',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=5;
 const slider=h.$('seek');slider.value='330';slider.oninput();
 await h.playbackTick();assert.equal(Number(slider.value),330);assert.equal(p.seeks.length,0);
 slider.onchange();assert.equal(p.seeks.at(-1),33);
 await h.click(h.lookup('.card')[1]);await h.playbackTick();
 assert.deepEqual(p.loads,[A.youtubeId,B.youtubeId]);assert.notEqual(h.positions.at(-1)?.position,33);
});

test('a late end event cannot skip the track during a backward seek',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=99.6;
 p.seekTo=function(t){this.seeks.push(t)};
 h.mediaActions.get('seekto')({seekTime:12});p.emit(h.state.ENDED);
 assert.deepEqual(p.loads,[A.youtubeId]);assert.deepEqual(p.seeks,[12]);
 p.time=12;p.emit(h.state.PLAYING);h.advance(500);await h.playbackTick();
 assert.equal(h.positions.at(-1).position,12);
});

test('official YouTube fallback stays on approved origin and carries confirmed time without autoplay side effects',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=27.8;
 const a=h.$('openYouTube');assert.equal(a.hidden,false);
 await h.click(a);
 const url=new URL(a.href);
 assert.equal(url.origin,'https://www.youtube.com');assert.equal(url.pathname,'/watch');
 assert.equal(url.searchParams.get('v'),A.youtubeId);assert.equal(url.searchParams.get('t'),'27s');
 assert.equal(p.loads.length,1);assert.deepEqual(p.seeks,[]);
});

test('related service 502 falls back once in advance and plays the next distinct result',async()=>{
 const h=harness({response:({u,json})=>{
  if(u.pathname==='/api/simple-remote')return json({seq:1,track:{id:A.youtubeId,title:A.title,artist:A.artist}});
  if(u.pathname==='/api/youtube-related')return json({items:[]},502);
  if(u.pathname==='/api/youtube-search'&&(u.searchParams.get('q')||'').includes(A.title))return json({items:[A,B,B]});
 }});
 await h.boot();await h.search('empty');await h.poll();const p=h.player();assert.deepEqual(p.loads,[A.youtubeId]);
 p.emit(h.state.PLAYING);await new Promise(r=>setImmediate(r));
 assert.equal(h.calls.filter(c=>c.u.pathname==='/api/youtube-search'&&(c.u.searchParams.get('q')||'').includes(A.title)).length,1);
 p.time=100;p.emit(h.state.ENDED);await new Promise(r=>setImmediate(r));
 assert.deepEqual(p.loads,[A.youtubeId,B.youtubeId]);
});
test('buffering mid-track reports a stall without pausing, replacing or seeking the track',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=38;p.emit(h.state.BUFFERING);
 await h.stall();
 assert.match(h.$('status').textContent,/čaká na dáta/);
 assert.equal(p.status,h.state.BUFFERING);assert.equal(p.time,38);assert.deepEqual(p.loads,[A.youtubeId]);assert.deepEqual(p.seeks,[]);
 assert.ok(!h.events.some(x=>x[0]==='pause'));
 p.emit(h.state.PLAYING);assert.equal(h.$('status').textContent,'Prehráva sa');
});

test('hidden HTML5 error 5 retains time and offers one manual retry without background restart',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();
 h.doc.hidden=true;h.doc.visibilityState='hidden';p.time=0;p.status=h.state.UNSTARTED;p.error(5);await h.recover();
 assert.equal(h.$('elapsed').textContent,'0:43');assert.match(h.$('status').textContent,/kód 5/);
 assert.equal(new URL(h.$('openYouTube').href).searchParams.get('t'),'43s');
 await h.playbackTick();assert.equal(h.$('elapsed').textContent,'0:43');assert.deepEqual(p.loads,[A.youtubeId]);
 h.doc.hidden=false;h.doc.visibilityState='visible';await h.click(h.$('play'));assert.equal(p.time,43);assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId]);
 p.time=0;p.error(5);await h.click(h.$('play'));assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId]);
 assert.match(h.$('status').textContent,/Otvoriť v YouTube/);
 await h.click(h.lookup('.card')[1]);await h.click(h.$('openYouTube'));
 assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId,B.youtubeId]);
 assert.equal(new URL(h.$('openYouTube').href).searchParams.get('t'),null);
});
test('embedding restriction does not trigger an HTML5 recovery load',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.error(150);
 assert.match(h.$('status').textContent,/150/);assert.deepEqual(p.loads,[A.youtubeId]);
 assert.doesNotMatch(h.$('status').textContent,/pokračovať od/);
});

test('visible in-track code 5 auto-recovers once at 0:43 and duplicate errors do not refill retry budget',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();
 p.status=h.state.UNSTARTED;p.time=0;p.error(5);p.error(5);p.emit(h.state.ENDED);
 assert.match(h.$('status').textContent,/Skúšam pokračovať/);
 assert.deepEqual(p.loads,[A.youtubeId]);await h.recover();
 assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId]);assert.equal(p.time,43);
 p.emit(h.state.PLAYING);p.time=46;await h.playbackTick();p.status=h.state.UNSTARTED;p.time=0;p.error(5);
 await h.recover();assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId]);
 assert.match(h.$('status').textContent,/Otvoriť v YouTube/);
 assert.equal(new URL(h.$('openYouTube').href).searchParams.get('t'),'46s');
});
test('queued HTML5 recovery never starts after user pause, hidden page or switching tracks',async()=>{
 for(const mode of ['pause','hidden','switch']){
  const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
  const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();
  p.status=h.state.UNSTARTED;p.time=0;p.error(5);
  if(mode==='pause')await h.click(h.$('play'));
  if(mode==='hidden'){h.doc.hidden=true;h.doc.visibilityState='hidden';}
  if(mode==='switch')await h.click(h.lookup('.card')[1]);
  await h.recover();
  assert.deepEqual(p.loads,mode==='switch'?[A.youtubeId,B.youtubeId]:[A.youtubeId],mode);
 }
});
test('initial errors and errors on a paused track do not auto-start',async()=>{
 for(const mode of ['initial','paused']){
  const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
  const p=h.player();
  if(mode==='paused'){p.emit(h.state.PLAYING);p.time=40;await h.playbackTick();await h.click(h.$('play'));p.emit(h.state.PAUSED)}
  p.error(5);await h.recover();assert.deepEqual(p.loads,[A.youtubeId],mode);
 }
});
test('browser-denied automatic resume leaves the manual Play path available once',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();p.error(5);await h.recover();
 p.opts.events.onAutoplayBlocked();assert.match(h.$('status').textContent,/Stlač Prehrať/);
 await h.click(h.$('play'));assert.equal(p.time,43);assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId,A.youtubeId]);
});

test('a late PLAYING event without forward progress does not cancel the scheduled HTML5 recovery',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();
 p.error(5);p.emit(h.state.PLAYING);await h.recover();
 assert.deepEqual(p.loads,[A.youtubeId,A.youtubeId]);assert.equal(p.time,43);
});
test('if the same iframe recovers with actual forward progress, do not reload it',async()=>{
 const h=harness();await h.boot();await h.search('fixture search');await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=43;await h.playbackTick();
 p.error(5);p.time=44;await h.recover();
 assert.deepEqual(p.loads,[A.youtubeId]);assert.equal(h.$('status').textContent,'Prehráva sa');
 p.time=46;await h.playbackTick();p.error(5);await h.recover();assert.deepEqual(p.loads,[A.youtubeId]);
});

test('a hidden player advances ten tracks in the native playlist with no host timer or network handoff',async()=>{
 const tracks=Array.from({length:26},(_,i)=>tr('track'+String(i).padStart(6,'0'),'Song '+i));
 const h=harness({nativePlaylist:true,response:({u,json})=>
   u.searchParams.get('q')==='long fixture'?json({items:tracks,hasMore:false}):null});
 await h.boot();await h.search('long fixture');await h.click(h.$('shuffle'));
 await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);h.visibility(true);
 assert.ok(p.getPlaylist().length>20);
 const requests=h.calls.length;
 for(let i=1;i<=10;i++){
   // Three transitions occur while the parent receives no callbacks at all.
   p.naturalEnd({reportEnded:i>3,reportPlaying:i>3});
   assert.equal(p.videoId,tracks[i].youtubeId);
   if(i>3)assert.equal(h.$('now').textContent,tracks[i].title);
 }
 assert.equal(h.calls.length,requests);
 assert.deepEqual(p.loads,[]);
 assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
 // A delayed ENDED message carries no useful identity after the new item starts.
 p.opts.events.onStateChange({data:h.state.ENDED,target:p});
 h.visibility(false);await h.playbackTick();
 assert.equal(h.$('now').textContent,tracks[10].title);
 assert.equal(h.win.navigator.mediaSession.metadata.title,tracks[10].title);
 assert.equal(p.videoId,tracks[10].youtubeId);
});

test('returning from a suspended page reconciles the actual native track without rewinding it',async()=>{
 const h=harness({nativePlaylist:true});await h.boot();await h.search('fixture search');
 await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);h.visibility(true);
 p.naturalEnd({reportEnded:false,reportPlaying:false});
 p.naturalEnd({reportEnded:false,reportPlaying:false});
 p.time=17;h.visibility(false);await h.playbackTick();
 assert.equal(h.$('now').textContent,C.title);
 assert.equal(h.win.navigator.mediaSession.metadata.title,C.title);
 assert.equal(p.time,17);assert.equal(p.videoId,C.youtubeId);
 assert.deepEqual(p.loads,[]);
});

test('lock-screen pause, seek and explicit next still operate on the active native track',async()=>{
 const h=harness({nativePlaylist:true});await h.boot();await h.search('fixture search');
 await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);h.visibility(true);
 h.mediaActions.get('seekto')({seekTime:47});assert.equal(p.time,47);
 h.mediaActions.get('pause')();p.emit(h.state.PAUSED);
 p.opts.events.onStateChange({data:h.state.ENDED,target:p});
 await h.playbackTick();await h.timers();
 assert.equal(p.status,h.state.PAUSED);assert.equal(p.videoId,A.youtubeId);
 h.mediaActions.get('play')();p.emit(h.state.PLAYING);
 h.mediaActions.get('nexttrack')();p.emit(h.state.PLAYING);
 assert.equal(p.videoId,B.youtubeId);assert.equal(h.$('now').textContent,B.title);
 h.mediaActions.get('previoustrack')();p.emit(h.state.PLAYING);
 assert.equal(p.videoId,A.youtubeId);assert.equal(h.$('now').textContent,A.title);
});

test('a single search result stages its asynchronously fetched successors before its end',async()=>{
 let resolveRelated;
 const related=new Promise(resolve=>{resolveRelated=resolve;});
 const h=harness({nativePlaylist:true,response:async({u,json})=>{
   if(u.searchParams.get('q')==='one fixture')return json({items:[A],hasMore:false});
   if(u.pathname==='/api/youtube-related')return json({items:await related});
 }});
 await h.boot();await h.search('one fixture');await h.click(h.$('shuffle'));
 await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=19;
 resolveRelated([B,C]);await new Promise(resolve=>setImmediate(resolve));await h.playbackTick();
 assert.equal(p.videoId,A.youtubeId);assert.equal(p.time,19);
 assert.deepEqual(p.getPlaylist().slice(0,3),[A.youtubeId,B.youtubeId,C.youtubeId]);
 h.visibility(true);p.naturalEnd({reportEnded:false});
 assert.equal(h.$('now').textContent,B.title);
});

test('waking after the entire native queue ended reconciles its last item and stops without another lookup',async()=>{
 const h=harness({nativePlaylist:true});await h.boot();await h.search('fixture search');
 await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);
 await new Promise(resolve=>setImmediate(resolve));
 h.visibility(true);
 for(let i=0;i<3;i++)p.naturalEnd({reportEnded:false,reportPlaying:false});
 assert.equal(p.status,h.state.ENDED);
 const requests=h.calls.filter(({u})=>u.pathname.startsWith('/api/youtube-')).length;
 h.visibility(false);await h.playbackTick();
 // The delayed terminal message, if delivered later, must be idempotent.
 p.opts.events.onStateChange({data:h.state.ENDED,target:p});
 await h.playbackTick();
 assert.equal(h.$('now').textContent,C.title);assert.equal(p.videoId,C.youtubeId);
 assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
 assert.equal(h.win.navigator.mediaSession.playbackState,'paused');
 assert.equal(h.calls.filter(({u})=>u.pathname.startsWith('/api/youtube-')).length,requests);
 assert.equal(h.events.filter(([action])=>action==='loadPlaylist').length,1);
});

test('a verified native successor that fails before PLAYING displays its own embedding error',async()=>{
 const h=harness({nativePlaylist:true});await h.boot();await h.search('fixture search');
 await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);h.visibility(true);
 p.playVideoAt(1);p.status=h.state.UNSTARTED;p.error(150);
 assert.equal(h.$('now').textContent,B.title);
 assert.match(h.$('status').textContent,/150/);
 assert.equal(new URL(h.$('openYouTube').href).searchParams.get('v'),B.youtubeId);
 assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
 assert.equal(h.events.filter(([action])=>action==='loadPlaylist').length,1);
});

test('changing repeat or shuffle mid-track preserves the playhead and uses the new native order',async()=>{
 const h=harness({nativePlaylist:true});await h.boot();await h.search('fixture search');
 await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
 const p=h.player();p.emit(h.state.PLAYING);p.time=44;
 await h.click(h.$('repeat'));
 assert.equal(p.time,44);assert.deepEqual(p.getPlaylist(),[A.youtubeId]);
 h.visibility(true);p.naturalEnd();assert.equal(p.videoId,A.youtubeId);
 assert.equal(p.status,h.state.PLAYING);h.visibility(false);
 p.time=18;await h.click(h.$('repeat'));assert.equal(p.time,18);
 assert.deepEqual(p.getPlaylist(),[A.youtubeId,B.youtubeId,C.youtubeId]);
 await h.click(h.$('shuffle'));
 assert.equal(p.time,18);assert.equal(p.getPlaylist()[0],A.youtubeId);
 assert.deepEqual(new Set(p.getPlaylist().slice(1)),new Set([B.youtubeId,C.youtubeId]));
 const nextId=p.getPlaylist()[1];p.naturalEnd();assert.equal(p.videoId,nextId);
 assert.equal(h.$('now').textContent,nextId===B.youtubeId?B.title:C.title);
});

async function startOrderedPlayer(options={}) {
 const h=harness({nativePlaylist:true,...options});
 await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
 await h.click(h.lookup('.card')[0]);
 h.player().emit(h.state.PLAYING);
 return h;
}

for(const [action,details,expected] of [
 ['seekforward',{seekOffset:10},36],['seekbackward',{seekOffset:10},16],['seekto',{seekTime:54},54]
]){
 test('lock-screen '+action+' acts on the song already playing before the host wakes',async()=>{
   const h=await startOrderedPlayer(),p=h.player();
   h.visibility(true);
   p.naturalEnd({reportEnded:false,reportPlaying:false});
   p.time=26;
   h.mediaActions.get(action)(details);
   assert.equal(p.videoId,B.youtubeId);assert.deepEqual(p.seeks,[expected]);
   assert.equal(h.win.navigator.mediaSession.metadata.title,B.title);
   assert.equal(h.positions.at(-1).position,expected);
   assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
 });
}

for(const [action,expected] of [['nexttrack',C],['previoustrack',A]]){
 test('lock-screen '+action+' steps once from the actual native item with host callbacks suspended',async()=>{
   const h=await startOrderedPlayer(),p=h.player();
   h.visibility(true);p.naturalEnd({reportEnded:false,reportPlaying:false});
   h.mediaActions.get(action)();
   assert.equal(p.videoId,expected.youtubeId);
   assert.equal(h.win.navigator.mediaSession.metadata.title,expected.title);
 });
}

test('delayed background seek retains the slider and relative base while the iframe is buffering',async()=>{
 const h=await startOrderedPlayer(),p=h.player();
 p.time=24;await h.playbackTick();h.visibility(true);
 p.seekTo=function(t){this.seeks.push(t)};
 h.mediaActions.get('seekforward')({});
 p.emit(h.state.BUFFERING);h.advance(3400);await h.playbackTick();
 assert.equal(Number(h.$('seek').value),340);
 assert.equal(h.positions.at(-1).position,34);
 h.mediaActions.get('seekforward')({});
 h.mediaActions.get('seekbackward')({seekOffset:5});
 assert.deepEqual(p.seeks,[34,44,39]);
 p.time=39;p.emit(h.state.PLAYING);h.advance(500);h.visibility(false);await h.playbackTick();
 assert.equal(Number(h.$('seek').value),390);
 assert.equal(p.videoId,A.youtubeId);
});

for(const [action,target] of [['seekforward',42],['seekbackward',22]]){
 test('site and OS playheads reject a delayed pre-seek sample after '+action+' was acknowledged',async()=>{
   const h=await startOrderedPlayer(),p=h.player();
   p.time=32;await h.playbackTick();
   p.seekTo=function(t){this.seeks.push(t)};
   h.mediaActions.get(action)({});
   p.time=target+0.2;h.advance(400);await h.playbackTick();
   // The iframe sends an out-of-order sample from the same video after acknowledging the seek.
   p.time=32.3;h.advance(1050);await h.playbackTick();
   const displayed=Number(h.$('seek').value)/10;
   assert.ok(Math.abs(displayed-target)<3,'the site rewound to '+displayed);
   assert.ok(Math.abs(h.positions.at(-1).position-target)<3,'the lock screen received the old time');
   h.mediaActions.get('seekforward')({});
   assert.ok(Math.abs(p.seeks.at(-1)-(target+10))<3,'relative seek reused the stale report');
   assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
 });
}

test('unchanged hidden iframe samples do not repeatedly rewind the running OS scrubber',async()=>{
 const h=await startOrderedPlayer(),p=h.player();
 p.time=24;h.advance(1100);await h.playbackTick();h.visibility(true);
 const before=h.positions.length;
 for(let i=0;i<3;i++){h.advance(1100);await h.playbackTick()}
 const anchors=h.positions.slice(before).filter(v=>v&&v.playbackRate!==0);
 const stale=anchors.filter(v=>Math.abs(v.position-24)<0.01);
 assert.ok(stale.length<=1,'the OS was sent '+stale.length+' identical playing positions while replaying its clock');
});

for(const [name,device] of [
 ['iPhone Safari',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',platform:'iPhone',maxTouchPoints:5}],
 ['iPad requesting a desktop site',{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',platform:'MacIntel',maxTouchPoints:5}],
 ['explicit mobile player',{mobile:true}]
]){
 test(name+' leaves lock-screen ownership to the iframe and keeps the in-page slider functional',async()=>{
   const h=await startOrderedPlayer(device),p=h.player();
   p.time=22;await h.playbackTick();
   const seek=h.$('seek');seek.value='570';seek.oninput();seek.onchange();
   assert.equal(p.seeks.length,1);assert.ok(Math.abs(p.seeks[0]-57)<0.001);
   assert.deepEqual(p.getPlaylist(),[A.youtubeId,B.youtubeId,C.youtubeId]);
   h.visibility(true);p.naturalEnd();h.visibility(false);await h.playbackTick();
   assert.equal(p.videoId,B.youtubeId);
   assert.equal(h.$('now').textContent,B.title);
   assert.deepEqual(h.events.filter(([event])=>event.startsWith('host-audio')),[]);
   assert.equal(h.mediaActions.size,0);
   assert.equal(h.win.navigator.mediaSession.metadata,undefined);
   assert.equal(h.win.navigator.mediaSession.playbackState,undefined);
   assert.deepEqual(h.positions,[]);
 });
}

test('mobile shows the actual song and playhead after native lock-screen Previous while the host slept',async()=>{
 const h=await startOrderedPlayer({mobile:true}),p=h.player();
 p.naturalEnd();p.time=54;await h.playbackTick();
 assert.equal(h.$('now').textContent,B.title);
 h.visibility(true);p.previousVideo();p.time=13;
 h.visibility(false);await h.playbackTick();
 assert.equal(h.$('now').textContent,A.title);
 assert.equal(Number(h.$('seek').value),130);
 const seek=h.$('seek');seek.value=390;seek.oninput();seek.onchange();
 assert.deepEqual(p.seeks,[39]);assert.equal(p.videoId,A.youtubeId);
 assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
});

test('mobile reflects deliberate native forward and backward seeks on one song when the screen returns',async()=>{
 const h=await startOrderedPlayer({mobile:true}),p=h.player();
 p.time=35;await h.playbackTick();
 for(const target of [65,20]){
   h.visibility(true);p.seekTo(target,true);h.advance(4000);
   h.visibility(false);await h.playbackTick();
   // Another sample from the same video confirms that the native player really sought.
   p.time=target+0.4;h.advance(400);await h.playbackTick();
   assert.ok(Math.abs(Number(h.$('seek').value)/10-target)<=1);
   assert.equal(h.$('now').textContent,A.title);assert.equal(p.videoId,A.youtubeId);
 }
 assert.deepEqual(p.seeks,[65,20]);
 assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
});

test('TV playback recovery resumes at the confirmed seek instead of a discarded old sample',async()=>{
 const h=await startOrderedPlayer(),p=h.player();
 p.time=32;await h.playbackTick();
 p.seekTo=function(t){this.seeks.push(t)};
 h.mediaActions.get('seekforward')({});
 p.time=42.2;h.advance(400);await h.playbackTick();
 p.time=32.3;h.advance(500);await h.playbackTick();
 p.status=h.state.UNSTARTED;p.error(5);await h.recover();
 assert.equal(p.videoId,A.youtubeId);assert.ok(Math.abs(p.time-42.2)<0.5);
});

test('a later background seek starts from confirmed progress after a suspended seek acknowledgement',async()=>{
 const h=await startOrderedPlayer(),p=h.player();
 h.visibility(true);p.time=32;
 h.mediaActions.get('seekforward')({});
 assert.equal(p.time,42);
 // The first iframe update after sleeping arrives 15 seconds past the requested position.
 h.advance(15000);p.time=57;
 h.mediaActions.get('seekforward')({});
 assert.deepEqual(p.seeks,[42,67]);assert.equal(p.videoId,A.youtubeId);
});

function storedTrack(row){
  return {id:row.youtubeId,title:row.title,artist:row.artist,duration:row.duration,art:row.artwork};
}

function savedPlayback({last,current,recent,version=2}={}){
  const records=new Map();
  if(current!==undefined){
    const rows=[A,B,C].map(storedTrack);
    records.set('teslaYT:session',JSON.stringify({
      version,view:'search',query:'fixture search',searchQuery:'fixture search',
      queue:rows,items:rows,idx:1,current,shuffle:false,repeat:false
    }));
  }
  if(last!==undefined)records.set('teslaYT:last',JSON.stringify(last));
  if(recent!==undefined)records.set('teslaYT:recent',JSON.stringify(recent));
  return records;
}

for(const [label,storage,expected] of [
  ['session-only v2',savedPlayback({current:storedTrack(B)}),B],
  ['older v1 snapshot',savedPlayback({version:1,current:storedTrack(B)}),B],
  ['newest session ahead of stale last key',savedPlayback({current:storedTrack(B),last:storedTrack(A),recent:[storedTrack(C)]}),B],
  ['valid last key ahead of history',savedPlayback({current:null,last:storedTrack(B),recent:[storedTrack(A)]}),B],
  ['malformed last and a valid recent item',savedPlayback({current:null,last:{id:'bad'},recent:[storedTrack(B)]}),B],
  ['older YouTube-prefixed last ID',savedPlayback({last:{...storedTrack(B),id:'youtube:'+B.youtubeId}}),B],
  ['older youtubeId track representation',savedPlayback({last:B}),B]
]){
 test('opening automatically requests the previously played track from '+label,async()=>{
   const h=harness({nativePlaylist:true,mobile:true,savedStorage:storage});
   await h.boot();
   const p=h.player();
   assert.equal(p.videoId,expected.youtubeId);
   assert.equal(p.opts.playerVars.autoplay,1);
   assert.equal(h.$('now').textContent,expected.title);
   assert.equal(p.getPlaylist()[0],expected.youtubeId);
   assert.equal(p.status,h.state.PLAYING);
   p.emit(h.state.PLAYING);
   assert.equal(h.$('status').textContent,'Prehráva sa');
   p.makeReady();await h.boot();
   assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist'||cmd==='embedSource').length,1);
 });
}

test('same-origin reload restarts the last selection, keeps the displayed results and continues while hidden',async()=>{
 const first=harness({nativePlaylist:true,mobile:true});
 await first.boot();await first.search('fixture search');await first.click(first.$('shuffle'));
 await first.click(first.lookup('.card')[1]);first.player().emit(first.state.PLAYING);
 const reopened=harness({nativePlaylist:true,mobile:true,savedStorage:first.storage});
 await reopened.boot();
 const p=reopened.player();assert.equal(p.status,reopened.state.PLAYING);assert.equal(p.videoId,B.youtubeId);
 assert.equal(reopened.$('q').value,'fixture search');assert.match(reopened.$('grid').innerHTML,/Prvá skladba.*Tretia skladba/);
 p.emit(reopened.state.PLAYING);reopened.visibility(true);
 p.naturalEnd({reportEnded:false,reportPlaying:false});
 assert.equal(p.videoId,C.youtubeId);assert.equal(p.status,reopened.state.PLAYING);
 reopened.visibility(false);await reopened.playbackTick();
 assert.equal(reopened.$('now').textContent,C.title);assert.equal(reopened.mediaActions.size,0);
});

test('visibility saves before player readiness do not erase the session-only startup track',async()=>{
 const h=harness({nativePlaylist:true,delayedReady:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();h.visibility(true);h.visibility(false);h.player().makeReady();await h.boot();
 assert.equal(h.player().videoId,B.youtubeId);
});

test('a newer selection before readiness supersedes the saved startup track',async()=>{
 const h=harness({nativePlaylist:true,delayedReady:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();await h.click(h.lookup('.card')[2]);h.player().makeReady();await h.boot();
 assert.equal(h.player().videoId,C.youtubeId);
 assert.equal(h.events.filter(([cmd])=>cmd==='loadPlaylist').length,1);
});

test('a fresh origin with only favorites never invents a last-played item',async()=>{
 const h=harness({nativePlaylist:true,mobile:true,savedStorage:new Map([
   ['teslaYT:likes',JSON.stringify([storedTrack(B)])]
 ])});
 await h.boot();
 assert.equal(h.player().videoId,'');
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='loadPlaylist'),[]);
});

test('an explicitly denied startup stays stopped until the normal Play action and retains its queue',async()=>{
 const h=harness({nativePlaylist:true,mobile:true,savedStorage:savedPlayback({current:storedTrack(B),last:storedTrack(B)})});
 await h.boot();const p=h.player();
 // Simulate a browser which accepted the command but withheld audible playback.
 p.status=h.state.UNSTARTED;p.opts.events.onAutoplayBlocked();
 await h.playbackTick();
 assert.match(h.$('status').textContent,/blokované|Prehrať/);
 assert.equal(p.videoId,B.youtubeId);assert.equal(p.status,h.state.UNSTARTED);
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'),[]);
 await h.click(h.$('play'));p.emit(h.state.PLAYING);
 assert.equal(p.status,h.state.PLAYING);assert.equal(p.videoId,B.youtubeId);
 assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);
});

test('a saved song still starts when the browser allows reading storage but refuses writes',async()=>{
 const storage=savedPlayback({current:storedTrack(B),last:storedTrack(B)});
 const h=harness({nativePlaylist:true,mobile:true,savedStorage:storage,writeDenied:true});
 await h.boot();
 assert.equal(h.player().videoId,B.youtubeId);assert.equal(h.player().status,h.state.PLAYING);
 assert.deepEqual(h.player().getPlaylist(),[B.youtubeId,C.youtubeId]);
});

for(const [badKey,badValue] of [
 ['teslaYT:recent','{"unexpected":"object"}'],
 ['teslaYT:likes','null'],
 ['teslaYT:recent','[null]']
]){
 test('invalid history collections do not prevent startup with an independent valid session: '+badKey+'='+badValue,async()=>{
   const storage=savedPlayback({current:storedTrack(B),last:storedTrack(B)});
   storage.set(badKey,badValue);
   const h=harness({nativePlaylist:true,mobile:true,savedStorage:storage});
   await h.boot();
   assert.equal(h.player().videoId,B.youtubeId);assert.equal(h.player().status,h.state.PLAYING);
   assert.equal(h.player().getPlaylist()[0],B.youtubeId);assert.equal(h.$('now').textContent,B.title);
 });
}


for(const mode of ['PLAYING','BUFFERING']){
 test('saved media boots directly in the iframe and keeps its '+mode+' playhead at readiness',async()=>{
   const h=harness({mobile:true,nativePlaylist:true,delayedReady:true,initialMediaState:mode,
     savedStorage:savedPlayback({current:storedTrack(B)})});
   const p=h.player();
   assert.equal(p.opts.videoId,B.youtubeId,'the first iframe navigation requests the saved song');
   assert.equal(Number(p.opts.playerVars.autoplay),1);assert.notEqual(Number(p.opts.playerVars.mute),1);
   assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);
   p.time=7.25;
   p.makeReady();p.makeReady();await h.boot();
   assert.equal(h.$('now').textContent,B.title);
   assert.equal(p.time,7.25);
   assert.equal(p.getPlayerState(),h.state[mode]);
   if(mode==='PLAYING')assert.equal(h.$('status').textContent,'Prehráva sa');
   else assert.notEqual(h.$('status').textContent,'Prehráva sa');
   assert.deepEqual(h.events.filter(([cmd])=>['play','loadPlaylist','cuePlaylist'].includes(cmd)),[]);
   assert.deepEqual(p.loads,[]);
   p.emit(h.state.PLAYING);h.visibility(true);
   p.naturalEnd({reportEnded:false,reportPlaying:false});
   assert.equal(p.videoId,C.youtubeId);
   h.visibility(false);await h.playbackTick();
   assert.equal(h.$('now').textContent,C.title);
 });
}

test('a denied native autoplay reported before onReady remains stopped until manual Play',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,delayedReady:true,initialMediaState:'UNSTARTED',
   savedStorage:savedPlayback({current:storedTrack(B)})});
 const p=h.player();
 p.opts.events.onAutoplayBlocked({target:p});p.makeReady();await h.boot();await h.playbackTick();await h.stall();
 assert.equal(p.videoId,B.youtubeId);
 assert.equal(p.getPlayerState(),h.state.UNSTARTED);
 assert.match(h.$('status').textContent,/blokované|Prehrať/);
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='loadPlaylist'||cmd==='play'),[]);
 await h.click(h.$('play'));p.emit(h.state.PLAYING);
 assert.equal(p.getPlayerState(),h.state.PLAYING);assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);
});

test('a user pause before native startup readiness is honored when the iframe becomes ready',async()=>{
 const h=harness({nativePlaylist:true,delayedReady:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 const p=h.player();h.mediaActions.get('pause')();
 p.makeReady();await h.boot();await h.playbackTick();
 assert.equal(p.videoId,B.youtubeId);assert.ok([h.state.PAUSED,h.state.CUED].includes(p.getPlayerState()));
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[]);
});

test('a blocked initial embed cannot override a later selection pending readiness',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,delayedReady:true,initialMediaState:'UNSTARTED',
   savedStorage:savedPlayback({current:storedTrack(B)})});
 const p=h.player();
 assert.equal(p.opts.videoId,B.youtubeId);
 await h.click(h.lookup('.card')[2]);
 p.opts.events.onAutoplayBlocked({target:p});
 p.makeReady();await h.boot();p.emit(h.state.PLAYING);
 assert.equal(p.videoId,C.youtubeId);assert.equal(h.$('now').textContent,C.title);
 assert.equal(h.$('status').textContent,'Prehráva sa');
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='loadPlaylist').map(e=>e[1][0]),[C.youtubeId]);
});

for(const mode of ['CUED','PAUSED']){
 test('native '+mode+' with no denial gets one normal Play request without a false success',async()=>{
   const h=harness({mobile:true,nativePlaylist:true,delayedReady:true,initialMediaState:mode,deferredPlay:true,
     savedStorage:savedPlayback({current:storedTrack(B)})});
   const p=h.player();
   assert.equal(p.videoId,B.youtubeId);p.makeReady();p.makeReady();await h.boot();await h.playbackTick();
   assert.equal(p.videoId,B.youtubeId);assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);
   assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'),[['play']]);
   assert.deepEqual(h.events.filter(([cmd])=>cmd==='loadPlaylist'),[]);
   assert.notEqual(h.$('status').textContent,'Prehráva sa');
   assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
   p.opts.events.onAutoplayBlocked({target:p});await h.playbackTick();await h.stall();
   assert.match(h.$('status').textContent,/blokované|Prehrať/);
   assert.equal(h.events.filter(([cmd])=>cmd==='play').length,1);
 });
}

test('a buffering native startup that later becomes cued gets exactly one Play',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,initialMediaState:'BUFFERING',deferredPlay:true,
   savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();const p=h.player();await h.playbackTick();
 assert.equal(p.getPlayerState(),h.state.BUFFERING);
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'),[]);
 assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
 p.emit(h.state.CUED);p.emit(h.state.CUED);await h.playbackTick();
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[['play']]);
 assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);assert.equal(p.videoId,B.youtubeId);
 assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');assert.notEqual(h.$('status').textContent,'Prehráva sa');
 p.emit(h.state.PLAYING);
 assert.equal(h.$('play').getAttribute('aria-label'),'Pozastaviť');assert.equal(h.$('status').textContent,'Prehráva sa');
});

test('a pre-ready user pause remains effective when an unstarted iframe later starts on its own',async()=>{
 const h=harness({nativePlaylist:true,delayedReady:true,initialMediaState:'UNSTARTED',
   savedStorage:savedPlayback({current:storedTrack(B)})});
 const p=h.player();h.mediaActions.get('pause')();
 p.makeReady();await h.boot();await h.playbackTick();
 assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
 p.emit(h.state.PLAYING);await h.playbackTick();
 assert.ok([h.state.PAUSED,h.state.CUED].includes(p.getPlayerState()),'the late iframe playback must actually stop');
 assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[]);
 assert.notEqual(h.$('status').textContent,'Prehráva sa');assert.equal(h.$('play').getAttribute('aria-label'),'Prehrať');
 await h.click(h.$('play'));p.emit(h.state.PLAYING);
 assert.equal(p.getPlayerState(),h.state.PLAYING);assert.equal(h.$('play').getAttribute('aria-label'),'Pozastaviť');
 assert.equal(p.videoId,B.youtubeId);assert.deepEqual(p.getPlaylist(),[B.youtubeId,C.youtubeId]);
});

test('returning to a cached page preserves an explicit user pause',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();const p=h.player();
 p.emit(h.state.PLAYING);await h.click(h.$('play'));p.emit(h.state.PAUSED);
 h.pageEvent('pagehide');const commands=h.events.length;
 h.pageEvent('pageshow');await h.playbackTick();
 assert.equal(p.status,h.state.PAUSED);assert.equal(p.videoId,B.youtubeId);
 assert.deepEqual(h.events.slice(commands).filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[]);
});

test('returning to a cached page leaves the current playing item and position intact',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();const p=h.player();p.emit(h.state.PLAYING);p.time=38;
 h.pageEvent('pagehide');const commands=h.events.length;
 h.pageEvent('pageshow');await h.playbackTick();
 assert.equal(p.status,h.state.PLAYING);assert.equal(p.videoId,B.youtubeId);assert.equal(p.time,38);
 assert.deepEqual(h.events.slice(commands).filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[]);
});


test('a BFCache-suspended playing track gets one resume at the same position on return',async()=>{
 const h=harness({mobile:true,nativePlaylist:true,deferredPlay:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();const p=h.player();p.emit(h.state.PLAYING);p.time=38;await h.playbackTick();
 h.pageEvent('pagehide');const commands=h.events.length;
 // Safari can park the actual media while the page is suspended, with no JS PAUSED callback.
 p.status=h.state.PAUSED;
 h.pageEvent('pageshow');h.pageEvent('pageshow');await h.playbackTick();
 assert.equal(p.videoId,B.youtubeId);assert.equal(p.time,38);assert.deepEqual(p.seeks,[]);
 assert.deepEqual(h.events.slice(commands).filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[['play']]);
 p.emit(h.state.PLAYING);assert.equal(h.$('status').textContent,'Prehráva sa');
});

test('an explicit pause between pagehide and pageshow cancels a BFCache resume',async()=>{
 const h=harness({nativePlaylist:true,savedStorage:savedPlayback({current:storedTrack(B)})});
 await h.boot();const p=h.player();p.emit(h.state.PLAYING);p.time=38;
 h.pageEvent('pagehide');h.mediaActions.get('pause')();p.emit(h.state.PAUSED);
 const commands=h.events.length;
 h.pageEvent('pageshow');await h.playbackTick();
 assert.equal(p.status,h.state.PAUSED);assert.equal(p.time,38);
 assert.deepEqual(h.events.slice(commands).filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[]);
});

for(const change of ['frozen','progressing','paused','switched','hidden']){
 test('a cached iframe that reports PLAYING on return is '+change+' during the progress check',async()=>{
   const h=harness({mobile:true,nativePlaylist:true,deferredPlay:true,savedStorage:savedPlayback({current:storedTrack(B)})});
   await h.boot();const p=h.player();p.emit(h.state.PLAYING);p.time=38;await h.playbackTick();
   h.pageEvent('pagehide');h.pageEvent('pageshow');
   assert.equal(p.getPlayerState(),h.state.PLAYING);
   assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),[],'a playing iframe has time to advance');
   if(change==='progressing')p.time+=0.65;
   if(change==='paused'){await h.click(h.$('play'));p.emit(h.state.PAUSED);}
   if(change==='switched')p.nextVideo();
   if(change==='hidden')h.visibility(true);
   await h.cachePlaybackCheck();await h.cachePlaybackCheck();
   assert.deepEqual(h.events.filter(([cmd])=>cmd==='play'||cmd==='loadPlaylist'),change==='frozen'?[['play']]:[]);
   assert.equal(p.videoId,change==='switched'?C.youtubeId:B.youtubeId);
   assert.deepEqual(p.seeks,[]);assert.deepEqual(p.loads,[]);
   assert.equal(p.time,change==='progressing'?38.65:change==='switched'?0:38);
   if(change==='paused')assert.equal(p.getPlayerState(),h.state.PAUSED);
 });
}
