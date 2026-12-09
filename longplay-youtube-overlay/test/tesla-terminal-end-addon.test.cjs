'use strict';
/* Full-code regression tests in a mocked DOM/YT harness. These do not replace
 * a physical parked Tesla trial. The guarded legacy handoff may finish A early.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Module=require('node:module');
const {execFileSync}=require('node:child_process');
const {test}=require('node:test');
const appRoot=path.resolve(__dirname,'..');
const repo=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:appRoot,encoding:'utf8'}).trim();
const live='fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9';
const readAt=(ref,file)=>execFileSync('git',['show',ref+':longplay-youtube-overlay/'+file],{cwd:repo,encoding:'utf8',maxBuffer:8*1024*1024});
const original=readAt(live,'public/tesla-app.js');
const originalHTML=readAt(live,'public/index.html');
const source=fs.readFileSync(path.join(appRoot,'public/tesla-app.js'),'utf8');
const html=fs.readFileSync(path.join(appRoot,'public/index.html'),'utf8');
const addon=fs.readFileSync(path.join(appRoot,'public/tesla-terminal-end-addon.js'),'utf8');
const qa=readAt(live,'qa-regression.cjs');
const boundary=qa.indexOf("test('baseline markup");assert.ok(boundary>0);
const harnessSource=qa.slice(0,boundary);
const tracks=['a','b','c'].map((c,i)=>({id:c.repeat(11),title:['Prvá skladba','Druhá skladba','Tretia skladba'][i],artist:'QA Artist',duration:100,art:''}));

function fixture({enabled=false,code=source,install=true,storage={},query,userAgent=''}={}){
  const search=query===undefined?(enabled?'/?teslaEndFix=1':'/'):'/'+query;
  const combined=(install?addon+'\n':'')+code;
  const compiled=harnessSource
    .replace(/^const js = .+;$/m,()=> 'const js = '+JSON.stringify(combined)+';')
    .replace(/^const html = .+;$/m,()=> 'const html = '+JSON.stringify(originalHTML)+';')
    .replace('storage = new Map();',()=> 'storage = new Map('+JSON.stringify(Object.entries({'teslaYT:remoteSession':'fixture-session',...storage}))+');')
    .replace("const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : '/',ORIGIN);",()=>
      "const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : "+JSON.stringify(search)+",ORIGIN);")
    .replace('location:stateUrl, navigator:',"Math:Object.assign(Object.create(Math),{random:()=>0}),location:stateUrl, navigator:")
    .replace('navigator:{mediaSession}',()=> 'navigator:{mediaSession,userAgent:'+JSON.stringify(userAgent)+'}')
    .replace('async timers(){await runTimers(timeouts);}',
      'async timers(delay){await runTimers(timeouts,v=>delay===undefined||v.n===delay);}')
    .replace('return {$,lookup,doc,win,calls,events,',
      'return {timeouts,intervals,listeners,windowListeners,$,lookup,doc,win,calls,events,')
    +'\nmodule.exports={harness};';
  const filename=path.join(__dirname,'__terminal-end-harness.cjs');
  const mod=new Module(filename,module);mod.filename=filename;mod.paths=module.paths;mod._compile(compiled,filename);
  return mod.exports.harness();
}
async function started(options={}){
  const h=fixture(options);await h.boot();await h.search('fixture search');
  await h.click(h.$('shuffle')); // deterministic sequential queue
  await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);await h.playbackTick();return h;
}
function terminalPause(h,position=99.5){h.player().time=position;h.player().emit(h.state.PAUSED)}
function ended(h,position=100){h.player().time=position;h.player().emit(h.state.ENDED)}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function trace(h){return JSON.parse(JSON.stringify({loads:h.player().loads,seeks:h.player().seeks,events:h.events,
  calls:h.calls.map(c=>[c.method,c.u.pathname+c.u.search]),positions:h.positions,
  status:h.$('status').textContent,now:h.$('now').textContent,seek:h.$('seek').value,
  session:h.storage.get('teslaYT:session'),last:h.storage.get('teslaYT:last'),recent:h.storage.get('teslaYT:recent'),
  mediaActions:[...h.mediaActions.keys()],intervals:[...h.intervals.values()].map(x=>x.n),
  timeouts:[...h.timeouts.values()].map(x=>x.n)}))}

const deviceCases=[
  ['Tesla','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36 Tesla/2026.44',true],
  ['Tesla lowercase','Mozilla/5.0 tesla/2026.44',true],
  ['desktop','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',false],
  ['iPhone','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',false],
  ['Hisense','Mozilla/5.0 (Linux; U; Hisense TV) AppleWebKit/537.36 Safari/537.36 VIDAA/6.0',false],
  ['unknown','',false]
]; // Synthetic classification fixtures, not a capture of the owner's car UA.
const timer80=h=>[...h.timeouts.values()].filter(x=>x.n===80);
async function arm(h,position=99.5,state=h.state.PLAYING){
  h.player().time=position;h.player().status=state;await h.playbackTick();
}
async function dispatch(h){h.advance(80);await h.timers(80)}

test('loader defaults only Tesla ON, honors explicit flags, and leaves all other markup intact',()=>{
  const block=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([tag])=>tag.includes('/tesla-terminal-end-addon.js'))?.[0];
  assert.ok(block);assert.equal(html.replace(block,'').replace('legacy-handoff-20261209-3','stable-tv-d5a48f530ccc'),originalHTML);
  for(const [name,userAgent,byDefault] of deviceCases)for(const [search,enabled] of [['',byDefault],['?teslaEndFix=0',false],['?teslaEndFix=1',true],['?teslaEndFix=invalid',false]]){
    const calls=[],doc={createElement(type){calls.push(['create',type]);return {}},head:{appendChild(node){calls.push(['append',node])}}};
    vm.runInNewContext(block.slice(8,-9),{URLSearchParams,location:{search},navigator:{userAgent},document:doc});
    assert.equal(calls.filter(x=>x[0]==='append').length,Number(enabled),name+search);
    if(enabled){assert.equal(calls[1][1].src,'/tesla-terminal-end-addon.js?v=20261209-3');assert.equal(calls[1][1].async,true)}
  }
});

for(const [name,userAgent,byDefault] of deviceCases)test(name+' loader selection agrees with the actual policy and player adapter',async()=>{
  for(const [query,enabled] of [['',byDefault],['?teslaEndFix=0',false],['?teslaEndFix=1',true],['?teslaEndFix=invalid',false]]){
    const h=await started({query,userAgent});
    assert.equal(!!h.win.TeslaLegacyHandoffAddon,enabled);assert.equal(h.win.TeslaTerminalEndAddon,undefined,'V2 is not layered underneath');
    await arm(h);await dispatch(h);assert.equal(h.player().loads.length,enabled?2:1,query||'no parameter');
  }
});

for(const [label,code,expected] of [
  ['legacy 3e2a7655',readAt('3e2a7655','public/tesla-app.js'),2],
  ['removed in 84a95241',readAt('84a95241','public/tesla-app.js'),1],
  ['previous live fb8d0762',original,1],
  ['failed V2 11c230d',readAt('11c230d','public/tesla-app.js'),1],
  ['guarded legacy candidate',source,2]
])for(const actual of ['PLAYING','ENDED'])test(label+': missing END callback with running ticks and getter '+actual,async()=>{
  const h=await started({enabled:true,code});await arm(h,99.5,h.state[actual]);
  assert.equal(h.player().loads.length,1,'no synchronous pre-end advance');await dispatch(h);
  assert.equal(h.player().loads.length,expected);
});

test('legacy handoff really calls load B while A is PLAYING and can cut its last fraction',async()=>{
  const h=await started({enabled:true}),p=h.player(),calls=[],load=p.loadVideoById.bind(p);
  p.loadVideoById=request=>{calls.push({state:p.status,time:p.time,request});return load(request)};
  await arm(h,99.21);p.time=99.29;await dispatch(h);
  assert.equal(calls.length,1);assert.equal(calls[0].state,h.state.PLAYING);assert.equal(calls[0].time,99.29);
  assert.equal(calls[0].request.videoId,tracks[1].id,'historical timing, not proof of natural completion');
});

test('candidate handoff A -> B -> C has one owner and one advance per epoch',async()=>{
  const h=await started({enabled:true}),p=h.player();
  for(let n=1;n<=2;n++){
    await arm(h);await h.playbackTick();assert.equal(timer80(h).length,1);await dispatch(h);
    assert.equal(p.loads.length,n+1);p.emit(h.state.ENDED);assert.equal(p.loads.length,n+1,'old END cannot skip unstarted successor');
    p.emit(h.state.PLAYING);await h.playbackTick();
  }
  assert.deepEqual(p.loads,tracks.map(t=>t.id));
  assert.deepEqual([...h.intervals.values()].map(x=>x.n),[350],'no second periodic timer');
});

test('normal callback END cancels an armed 80ms ticket and owns the only transition',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  ended(h);assert.equal(timer80(h).length,0);assert.equal(h.player().loads.length,2);
  stale();await dispatch(h);assert.equal(h.player().loads.length,2);
});

test('getter END after arming still routes through the normal END handler',async()=>{
  const h=await started({enabled:true});await arm(h);h.player().time=100;h.player().status=h.state.ENDED;
  await dispatch(h);assert.equal(h.player().loads.length,2);ended(h);assert.equal(h.player().loads.length,2);
});

for(const mode of ['app','media'])test('explicit '+mode+' pause cancels a queued task and cannot rearm on a stale ENDED getter',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  if(mode==='app')await h.click(h.$('play'));else h.mediaActions.get('pause')();
  h.player().emit(h.state.PAUSED);stale();h.player().time=100;h.player().status=h.state.ENDED;
  await h.playbackTick();await dispatch(h);ended(h);
  assert.equal(h.player().loads.length,1);assert.equal(timer80(h).length,0);assert.equal(h.$('status').textContent,'Pozastavené');
});

test('explicit pause then user resume preserves normal END playback',async()=>{
  const h=await started({enabled:true});h.mediaActions.get('pause')();h.player().emit(h.state.PAUSED);
  h.mediaActions.get('play')();h.player().emit(h.state.PLAYING);ended(h);assert.equal(h.player().loads.length,2);
});

for(const emit of [true,false])test('native PAUSED '+(emit?'callback':'getter without callback')+' never becomes a handoff',async()=>{
  const h=await started({enabled:true});await arm(h);
  if(emit)h.player().emit(h.state.PAUSED);else h.player().status=h.state.PAUSED;
  await dispatch(h);await h.playbackTick();await dispatch(h);
  assert.equal(h.player().loads.length,1);assert.equal(h.player().status,h.state.PAUSED);
});

test('V2 terminal PAUSED -> END recovery is removed',async()=>{
  const h=await started({enabled:true});terminalPause(h);ended(h);await h.playbackTick();await dispatch(h);
  assert.equal(h.player().loads.length,1);assert.equal(h.$('status').textContent,'Pozastavené');
});

test('already selected B PLAYING0 -> PAUSED0 remains paused without Play spam',async()=>{
  const h=await started({enabled:true});ended(h);h.player().emit(h.state.PLAYING);h.player().emit(h.state.PAUSED);
  await h.playbackTick();await dispatch(h);await h.stall();
  for(const fn of h.windowListeners.get('focus')||[])fn({});
  for(const fn of h.listeners.get('visibilitychange')||[])fn({});
  assert.equal(h.$('now').textContent,tracks[1].title);assert.equal(h.$('status').textContent,'Pozastavené');
  assert.equal(h.player().loads.length,2);assert.equal(h.events.filter(x=>x[0]==='play').length,0);
});

for(const kind of ['error150','error5','autoplay-blocked'])test(kind+' cancels the 80ms task and prevents rearming after failure',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  if(kind==='autoplay-blocked')h.player().opts.events.onAutoplayBlocked();else h.player().error(kind==='error5'?5:150);
  stale();h.player().time=100;h.player().status=h.state.ENDED;await h.playbackTick();await dispatch(h);ended(h);
  assert.equal(h.player().loads.length,1);assert.equal(timer80(h).length,0);
});

for(const control of ['next','prev','card'])test('manual '+control+' cannot be skipped by an old 80ms task',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  await h.click(control==='card'?h.lookup('.card')[1]:h.$(control));
  const expected=h.player().loads.length;stale();await dispatch(h);
  assert.equal(h.player().loads.length,expected);
  h.player().emit(h.state.PLAYING);await h.playbackTick();
  if(control==='next'){await arm(h);await dispatch(h);assert.equal(h.player().loads.length,expected+1,'old ticket must not poison the new epoch')}
});

test('seek into the handoff window stays disarmed after pendingSeek settles',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  h.mediaActions.get('seekto')({seekTime:99.75});h.advance(2300);await h.playbackTick();stale();await dispatch(h);
  assert.equal(h.player().loads.length,1);assert.equal(timer80(h).length,0);
  h.player().status=h.state.ENDED;await h.playbackTick();await dispatch(h);assert.equal(h.player().loads.length,1);
  ended(h);assert.equal(h.player().loads.length,2,'a genuine END callback keeps its original path');
});

test('backward seek must settle and show playing outside the window before a new handoff',async()=>{
  const h=await started({enabled:true});await arm(h);const stale=timer80(h)[0].fn;
  h.mediaActions.get('seekto')({seekTime:10});stale();assert.equal(h.player().loads.length,1);
  h.advance(2300);await h.playbackTick();await arm(h);await dispatch(h);assert.equal(h.player().loads.length,2);
});

test('an addon installed after a completed seek near the end cannot arm',async()=>{
  const h=await started({enabled:true,install:false});h.mediaActions.get('seekto')({seekTime:99.75});
  h.advance(2300);await h.playbackTick();vm.runInNewContext(addon,h.win);
  await h.playbackTick();await dispatch(h);assert.equal(timer80(h).length,0);assert.equal(h.player().loads.length,1);
  h.player().status=h.state.ENDED;await h.playbackTick();await dispatch(h);assert.equal(h.player().loads.length,1);
  ended(h);assert.equal(h.player().loads.length,2);
});

test('late async installation does not delay startup and qualifies only after ordinary playing is observed',async()=>{
  const h=await started({enabled:true,install:false});assert.equal(h.player().loads.length,1);
  vm.runInNewContext(addon,h.win);h.player().time=20;await h.playbackTick();await arm(h);await dispatch(h);
  assert.equal(h.player().loads.length,2);
});

for(const phase of ['arm','confirm'])for(const identity of ['absent','different'])test(identity+' player identity at '+phase+' prevents handoff',async()=>{
  const h=await started({enabled:true}),p=h.player();if(phase==='confirm')await arm(h);
  p.getVideoUrl=()=>identity==='absent'?'':'https://www.youtube.com/watch?v=zzzzzzzzzzz';
  p.getVideoData=()=>identity==='absent'?{}:{video_id:'zzzzzzzzzzz'};
  if(phase==='arm')await arm(h);await dispatch(h);assert.equal(p.loads.length,1);
});

for(const nextState of ['BUFFERING','CUED','UNSTARTED'])test('fresh '+nextState+' after arming is not a valid handoff state',async()=>{
  const h=await started({enabled:true});await arm(h);h.player().status=h.state[nextState];await dispatch(h);
  assert.equal(h.player().loads.length,1);
});

test('fresh backward or invalid timeline cancels the handoff',async()=>{
  for(const position of [10,0,NaN]){
    const h=await started({enabled:true});await arm(h);h.player().time=position;await dispatch(h);assert.equal(h.player().loads.length,1);
  }
});

test('repeat still reloads exactly once through the existing queue owner',async()=>{
  const h=await started({enabled:true});await h.click(h.$('repeat'));await arm(h);await dispatch(h);
  assert.deepEqual(h.player().loads,[tracks[0].id,tracks[0].id]);ended(h);assert.equal(h.player().loads.length,2);
});

test('frozen callbacks and timers cannot produce background progress',async()=>{
  const h=await started({enabled:true});h.doc.hidden=true;h.doc.visibilityState='hidden';h.player().time=100;h.player().status=h.state.ENDED;
  h.advance(120000);assert.equal(h.player().loads.length,1,'no dispatched tick/callback means no advancement');
  // Synthetic hidden flags cannot certify background playback in a physical Tesla.
});

test('unavailable or throwing addon fails closed without changing normal END playback',async()=>{
  for(const broken of [undefined,{arm(){throw Error('policy')},confirm(){throw Error('policy')},reset(){throw Error('policy')},seek(){throw Error('policy')}}]){
    const h=await started({enabled:true,install:false});h.win.TeslaLegacyHandoffAddon=broken;
    await arm(h);await dispatch(h);assert.equal(h.player().loads.length,1);ended(h);assert.equal(h.player().loads.length,2);
  }
});

test('OFF trace is identical to fb8d0762, including near-end ticks and manual controls',async()=>{
  const baseline=await started({code:original}),others=[await started(),await started({query:'?teslaEndFix=0',userAgent:deviceCases[0][1]})];
  for(const h of [baseline,...others]){
    await arm(h);await dispatch(h);terminalPause(h);ended(h);await h.click(h.$('next'));h.player().emit(h.state.PLAYING);
    await h.click(h.$('prev'));h.player().emit(h.state.PLAYING);await h.playbackTick();await settle();await settle();
  }
  for(const h of others){assert.deepEqual(trace(h),trace(baseline));assert.equal(h.win.TeslaLegacyHandoffAddon,undefined)}
});

test('ON preserves normal callback END, Next/Previous, seek and pause/resume traces',async()=>{
  const baseline=await started({code:original}),candidate=await started({enabled:true});
  for(const h of [baseline,candidate]){
    h.player().time=20;h.mediaActions.get('seekto')({seekTime:30});await h.playbackTick();
    await h.click(h.$('play'));h.player().emit(h.state.PAUSED);await h.click(h.$('play'));h.player().emit(h.state.PLAYING);
    ended(h);h.player().emit(h.state.PLAYING);await h.click(h.$('next'));h.player().emit(h.state.PLAYING);
    await h.click(h.$('prev'));h.player().emit(h.state.PLAYING);await settle();await settle();
  }
  assert.deepEqual(trace(candidate),trace(baseline));
});

test('saved last-track first load and queue restore are identical to fb8 OFF, explicit ON and Tesla default',async()=>{
  const [a,b]=tracks;
  const storage={'teslaYT:last':JSON.stringify(a),'teslaYT:session':JSON.stringify({version:2,view:'search',query:'fixture search',searchQuery:'fixture search',items:[a,b],queue:[a,b],current:a,idx:0,shuffle:false})};
  const all=[fixture({code:original,storage}),fixture({storage}),fixture({enabled:true,storage}),fixture({storage,userAgent:deviceCases[0][1]})];
  for(const h of all){await h.boot();assert.deepEqual(h.player().loads,[a.id]);h.player().emit(h.state.PLAYING);ended(h);await settle();await settle()}
  for(const h of all.slice(1))assert.deepEqual(trace(h),trace(all[0]));
});
