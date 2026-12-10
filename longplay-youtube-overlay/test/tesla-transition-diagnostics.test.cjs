'use strict';
// Passive diagnostics equivalence tests; no physical Tesla assertion is made.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Module=require('node:module');
const {execFileSync}=require('node:child_process');
const {test}=require('node:test');
const appRoot=path.resolve(__dirname,'..');
const repo=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:appRoot,encoding:'utf8'}).trim();
const prior='88a67b61990e3b321aa4786bbe8ac2d139e249dc';
const readAt=file=>execFileSync('git',['show',prior+':longplay-youtube-overlay/'+file],{cwd:repo,encoding:'utf8'});
const source=fs.readFileSync(path.join(appRoot,'public/tesla-app.js'),'utf8');
const html=fs.readFileSync(path.join(appRoot,'public/index.html'),'utf8');
const original=readAt('public/tesla-app.js'),legacy=readAt('public/tesla-terminal-end-addon.js');
const qa=readAt('qa-regression.cjs'),harnessSource=qa.slice(0,qa.indexOf("test('baseline markup"));
const marker='/* TESLA_TRANSITION_DIAGNOSTICS_END */';
assert.ok(source.includes(marker));
const moduleSource=source.slice(0,source.indexOf(marker)+marker.length);
const NOW=Date.UTC(2026,11,10,9,0,0),EXPIRY=Date.UTC(2026,11,11,0,0,0);
const cryptoSource='{getRandomValues(a){for(let i=0;i<a.length;i++)a[i]=i+1;return a}}';
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function collector({search='',userAgent='Chrome/120 Secret-UA-Not-To-Transmit',born=NOW,crypto=true}={}){
  let wall=born,mono=0;
  const context={URLSearchParams,Uint8Array,Date:class extends Date{static now(){return wall}},performance:{now:()=>mono},
    location:{search},navigator:{userAgent},crypto:crypto?{getRandomValues(a){a.forEach((_,i)=>a[i]=i+1);return a}}:undefined};
  context.window=context;
  for(const name of ['setTimeout','setInterval','fetch','Audio'])context[name]=()=>{throw Error('Forbidden diagnostic capability '+name)};
  Object.defineProperty(context,'localStorage',{get(){throw Error('Storage must not be used')}});
  vm.runInNewContext(moduleSource,context);
  return {context,get api(){return context.TeslaTransitionDiagnostics},advance(ms){wall+=ms;mono+=ms},wall(ms){wall=ms},mono(ms){mono=ms}};
}
const decode=encoded=>JSON.parse(decodeURIComponent(encoded));
function fixture({code=source,diag='1',feature='1',userAgent='Tesla/diagnostic-fixture',crypto=true,throwDiagFlag=false,response}={}){
  const query='/?teslaEndFix='+feature+(diag===null?'':'&teslaDiag='+diag);
  let compiled=harnessSource
    .replace(/^const js = .+;$/m,()=> 'const js = '+JSON.stringify(legacy+'\n'+code)+';')
    .replace(/^const html = .+;$/m,()=> 'const html = '+JSON.stringify(html)+';')
    .replace('storage = new Map();',"storage = new Map([['teslaYT:remoteSession','fixture-session']]);")
    .replace('const calls = [],',"const readCounts={state:0,time:0,duration:0,id:0}; const calls = [],")
    .replace('getCurrentTime(){return this.time;}getDuration(){return this.length;}', 'getCurrentTime(){readCounts.time++;return this.time;}getDuration(){readCounts.duration++;return this.length;}')
    .replace('getPlayerState(){return this.status;}', 'getPlayerState(){readCounts.state++;return this.status;}')
    .replace("getVideoUrl(){return 'https://www.youtube.com/watch?v='+this.videoId;}","getVideoUrl(){readCounts.id++;return 'https://www.youtube.com/watch?v='+this.videoId;}")
    .replace('let now=Date.now();','let now='+NOW+';')
    .replace("const stateUrl = new URL(remote ? '/?remote=1&s=fixture-session' : '/',ORIGIN);",()=>"const stateUrl = new URL("+JSON.stringify(query)+",ORIGIN);")
    .replace('location:stateUrl, navigator:{mediaSession}',()=>"Math:Object.assign(Object.create(Math),{random:()=>0}),crypto:"+(crypto?cryptoSource:'undefined')+",performance:{now:()=>now-"+NOW+"},location:stateUrl, navigator:{mediaSession,userAgent:"+JSON.stringify(userAgent)+'}')
    .replace('async timers(){await runTimers(timeouts);}','async timers(delay){await runTimers(timeouts,v=>delay===undefined||v.n===delay);}')
    .replace('return {$,lookup,doc,win,calls,events,','return {readCounts,timeouts,intervals,listeners,windowListeners,$,lookup,doc,win,calls,events,');
  if(throwDiagFlag)compiled=compiled.replace('URL:url, URLSearchParams,','URL:url, URLSearchParams:class extends URLSearchParams{get(k){if(k==="teslaDiag")throw Error("diagnostic flag");return super.get(k)}},');
  compiled+='\nmodule.exports={harness};';
  const filename=path.join(__dirname,'__diagnostic-harness.cjs');
  const mod=new Module(filename,module);mod.filename=filename;mod.paths=module.paths;mod._compile(compiled,filename);
  return mod.exports.harness({response});
}
async function started(options={}){
  const h=fixture(options);await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
  await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);await h.playbackTick();return h;
}
function snapshot(h,{stripTd=false,reads=false}={}){
  return JSON.parse(JSON.stringify({loads:h.player().loads,seeks:h.player().seeks,events:h.events,positions:h.positions,
    calls:h.calls.map(c=>[c.method,c.u.pathname+(stripTd?c.u.search.replace(/&td=[^&]*/g,''):c.u.search),c.opts.cache,c.opts.body]),
    store:[...h.storage],status:h.$('status').textContent,now:h.$('now').textContent,grid:h.$('grid').innerHTML,
    queue:h.$('queue').innerHTML,seek:h.$('seek').value,playAria:h.$('play').getAttribute('aria-label'),
    actions:[...h.mediaActions.keys()],intervals:[...h.intervals.values()].map(x=>x.n),timeouts:[...h.timeouts.values()].map(x=>x.n),
    ...(reads?{reads:h.readCounts}:{})}));
}
function events(h){return h.calls.flatMap(c=>{const td=c.u.searchParams.get('td');return td?JSON.parse(td).e:[]})}
async function drain(h){for(let i=0;i<8;i++){h.advance(10000);await h.poll()}}
async function normalRecipe(h){
  h.player().time=20;h.mediaActions.get('seekto')({seekTime:30});h.advance(2300);await h.playbackTick();
  await h.click(h.$('play'));h.player().emit(h.state.PAUSED);await h.click(h.$('play'));h.player().emit(h.state.PLAYING);
  h.player().time=100;h.player().emit(h.state.ENDED);h.player().emit(h.state.PLAYING);
  await h.click(h.$('next'));h.player().emit(h.state.PLAYING);await h.click(h.$('prev'));h.player().emit(h.state.PLAYING);
  await h.poll();h.advance(10000);await h.playbackTick();await h.poll();await settle();await settle();
}

test('temporary default is active for a non-Tesla UA and sends only a category',()=>{
  const h=collector();assert.equal(h.api.active,true);const batch=decode(h.api.batch());
  assert.match(batch.p,/^[a-f0-9]{24}$/);assert.equal(batch.p,'0102030405060708090a0b0c');
  assert.equal(batch.e[0].u,'desktop');assert.equal(batch.e[0].j,false);assert.equal(batch.e[0].n,false);
  assert.doesNotMatch(JSON.stringify(batch),/Secret-UA|Chrome\/120|fixture-session/);
});

test('OFF, invalid flag, expired page, remote UI and missing crypto install no collector',()=>{
  for(const options of [{search:'?teslaDiag=0'},{search:'?teslaDiag=invalid'},{born:EXPIRY},{search:'?remote=1'},{crypto:false}])assert.equal(collector(options).api,undefined);
});

test('sanitizer permits only bounded fields, fixed enums and event-specific build/error fields',()=>{
  const h=collector();h.api.batch();h.advance(10000);
  h.api.record('yt-error',{ec:5,b:'main-diag-20261210-1',title:'Private Title',videoId:'aaaaaaaaaaa',remoteSession:'control-secret',u:'raw-secret-UA',s:7,y:2,p:NaN,d:100000,x:2,w:true});
  h.api.record('pause-call',{ec:150,b:'main-diag-20261210-1',r:'not-allowed',o:false});
  h.api.record('arbitrary-secret',{});
  const e=decode(h.api.batch()).e;assert.equal(e.length,2);assert.equal(e[0].ec,5);assert.equal(e[0].y,2);
  assert.equal(e[0].s,undefined);assert.equal(e[0].b,undefined);assert.equal(e[1].ec,undefined);assert.equal(e[1].b,undefined);
  assert.doesNotMatch(JSON.stringify(e),/Private|aaaaaaaaaaa|control-secret|raw-secret|not-allowed|arbitrary/);
});

test('queue and encoded batches are bounded without a timer, network or storage owner',()=>{
  const h=collector();h.api.batch();
  for(let i=0;i<800;i++)h.api.record('state-in',{x:i,a:i,g:i,z:i,s:1,y:1,i:'match',w:true,o:false,v:'visible',m:true,n:true,h:false,c:false,p:99999,d:100000});
  const retained=[];
  for(let i=0;i<24;i++){h.advance(10000);const encoded=h.api.batch();if(!encoded)break;assert.ok(encoded.length<=2000);const e=decode(encoded).e;assert.ok(e.length>=1&&e.length<=6);retained.push(...e)}
  assert.ok(retained.length>0&&retained.length<=24);assert.ok(retained.reduce((n,e)=>n+JSON.stringify(e).length,0)<=3072);
  assert.ok(retained[0].q>1,'old records are dropped rather than growing memory');
});

test('sample is at most once per 5s and batch at most once per 10s',()=>{
  const h=collector();for(let i=0;i<50;i++)h.api.sample({x:1});
  const first=decode(h.api.batch());assert.equal(first.e.filter(e=>e.k==='sample').length,1);
  h.advance(4999);h.api.sample({x:2});assert.equal(h.api.batch(),'');h.advance(1);h.api.sample({x:3});assert.equal(h.api.batch(),'');
  h.advance(5000);const second=decode(h.api.batch());assert.deepEqual(second.e.filter(e=>e.k==='sample').map(e=>e.x),[3]);
});

test('wall-clock 15min cap also expires a suspended monotonic clock and clears queued data',()=>{
  const h=collector();h.wall(NOW+900001);assert.equal(h.api.active,false);assert.equal(h.api.batch(),'');h.api.record('pause-call');assert.equal(h.api.batch(),'');
});

test('monotonic duration, fixed expiry and backwards wall clock all fail closed',()=>{
  for(const change of [h=>h.mono(900001),h=>h.wall(EXPIRY),h=>h.wall(NOW-1)]){
    const h=collector();change(h);assert.equal(h.api.active,false);assert.equal(h.api.batch(),'');
  }
});

test('bad snapshot getters cannot throw out of record',()=>{
  const h=collector();assert.doesNotThrow(()=>h.api.record('state-in',{get x(){throw Error('bad getter')}}));assert.equal(h.api.active,true);
});

test('OFF is exactly 88a67b6 including getter counts and complete request URLs',async()=>{
  const base=await started({code:original,diag:'0'}),off=await started({diag:'0'});
  await normalRecipe(base);await normalRecipe(off);assert.equal(off.win.TeslaTransitionDiagnostics,undefined);
  assert.deepEqual(snapshot(off,{reads:true}),snapshot(base,{reads:true}));
});

test('ON preserves playback, UI, storage, timer and request counts; only td is added',async()=>{
  const base=await started({code:original}),on=await started();assert.equal(on.win.TeslaTransitionDiagnostics.active,true);
  await normalRecipe(base);await normalRecipe(on);
  assert.deepEqual(snapshot(on,{stripTd:true}),snapshot(base));assert.equal(on.calls.length,base.calls.length);
  const batches=on.calls.filter(c=>c.u.searchParams.has('td'));assert.ok(batches.length>0);
  assert.ok(batches.every(c=>c.u.pathname==='/api/simple-remote'&&c.method==='GET'));
  for(const c of batches){assert.ok(c.u.search.match(/&td=([^&]*)/)[1].length<=2000);assert.ok(JSON.parse(c.u.searchParams.get('td')).e.length<=6)}
  const boots=events(on).filter(e=>e.k==='boot');assert.ok(boots.some(e=>e.b==='diag-20261210-1'));assert.ok(boots.some(e=>e.b==='main-diag-20261210-1'));
});

test('B PLAYING0 -> PAUSED0 is observed without changing the failed playback trace',async()=>{
  const base=await started({code:original}),on=await started();
  for(const h of [base,on]){h.player().time=100;h.player().emit(h.state.ENDED);h.player().emit(h.state.PLAYING);h.player().emit(h.state.PAUSED);await drain(h)}
  assert.deepEqual(snapshot(on,{stripTd:true}),snapshot(base));assert.equal(on.$('status').textContent,'Pozastavené');
  const e=events(on);assert.ok(e.some(e=>e.k==='load-request'&&e.x===2));assert.ok(e.some(e=>e.k==='state-in'&&e.x===2&&e.y===2&&e.s===2&&e.p===0));
  assert.ok(e.some(e=>e.k==='state-accept'&&e.x===2&&e.y===2));assert.equal(on.events.filter(e=>e[0]==='play').length,0);
});

for(const control of ['app','media'])test(control+' Pause records its source and calls the existing transport exactly once',async()=>{
  const h=await started();await drain(h);const before=h.events.filter(e=>e[0]==='pause').length;
  if(control==='app')await h.click(h.$('play'));else h.mediaActions.get('pause')();h.player().emit(h.state.PAUSED);await drain(h);
  assert.equal(h.events.filter(e=>e[0]==='pause').length,before+1);
  const e=events(h).filter(e=>[control+'-pause','pause-call'].includes(e.k));assert.deepEqual(e.map(e=>e.k),[control+'-pause','pause-call']);
});

test('autoplay block, error code and rejected stale state are passive ordered evidence',async()=>{
  const h=await started();await drain(h);h.player().status=h.state.PAUSED;
  h.player().opts.events.onStateChange({data:h.state.PLAYING,target:h.player()});
  h.player().opts.events.onAutoplayBlocked();h.player().error(5);await drain(h);
  const e=events(h);assert.ok(e.some(e=>e.k==='state-reject'&&e.r==='state-mismatch'&&e.y===1&&e.s===2));
  assert.ok(e.some(e=>e.k==='autoplay-blocked'));assert.ok(e.some(e=>e.k==='yt-error'&&e.ec===5));
});

test('legacy arm and fire evidence does not take ownership of the transition',async()=>{
  const base=await started({code:original}),on=await started();
  for(const h of [base,on]){await drain(h);h.player().time=99.5;await h.playbackTick();h.advance(80);await h.timers(80);await drain(h)}
  assert.deepEqual(snapshot(on,{stripTd:true}),snapshot(base));
  const e=events(on);assert.ok(e.some(e=>e.k==='handoff-arm'));assert.ok(e.some(e=>e.k==='handoff-fire'&&e.r==='playing'));assert.equal(on.player().loads.length,2);
});

test('legacy cancellation remains cancellation while diagnostics only records it',async()=>{
  const h=await started();await drain(h);h.player().time=99.5;await h.playbackTick();h.player().emit(h.state.PAUSED);await h.timers(80);await drain(h);
  assert.equal(h.player().loads.length,1);const e=events(h);assert.ok(e.some(e=>e.k==='handoff-arm'));assert.ok(e.some(e=>e.k==='handoff-cancel'&&e.r==='reset'));assert.ok(!e.some(e=>e.k==='handoff-fire'));
});

for(const mode of ['active-getter','record','batch','malformed','oversized'])test('broken collector '+mode+' cannot interrupt Pause or the existing GET/backoff',async()=>{
  const h=await started();
  const fake={active:true,record(){},sample(){},batch(){return ''}};
  if(mode==='active-getter')Object.defineProperty(fake,'active',{get(){throw Error('bad active')}});
  if(mode==='record')fake.record=()=>{throw Error('bad record')};
  if(mode==='batch')fake.batch=()=>{throw Error('bad batch')};
  if(mode==='malformed')fake.batch=()=>'%7Bbroken%26action%3Dsend';
  if(mode==='oversized')fake.batch=()=>'x'.repeat(2001);
  h.win.TeslaTransitionDiagnostics=fake;const before=h.calls.length;
  h.mediaActions.get('pause')();h.player().emit(h.state.PAUSED);await h.poll();
  assert.equal(h.events.filter(e=>e[0]==='pause').length,1);assert.equal(h.calls.length,before+1);
  const request=h.calls.at(-1);assert.equal(request.u.pathname,'/api/simple-remote');assert.equal(request.u.searchParams.has('td'),false);
  assert.ok([...h.timeouts.values()].some(t=>t.n===1500));assert.ok(![...h.timeouts.values()].some(t=>t.n===4200));
});

test('throwing diagnostic flag getter cannot prevent the original pause or poll',async()=>{
  const base=await started({code:original,throwDiagFlag:true}),h=await started({throwDiagFlag:true});
  for(const x of [base,h]){x.mediaActions.get('pause')();x.player().emit(x.state.PAUSED);await x.poll();await settle()}
  assert.deepEqual(snapshot(h,{reads:true}),snapshot(base,{reads:true}));
});

test('5s adapter gate prevents extra YT snapshot getter reads on intervening ticks',async()=>{
  const base=await started({code:original,feature:'0'}),on=await started({feature:'0'});
  let samples=0;on.win.TeslaTransitionDiagnostics={active:true,record(){},sample(){samples++},batch(){return ''}};
  for(const h of [base,on]){h.advance(5000);await h.playbackTick()}
  const beforeBase={...base.readCounts},beforeOn={...on.readCounts};assert.equal(samples,1);
  for(let i=0;i<10;i++)for(const h of [base,on]){h.advance(350);await h.playbackTick()}
  assert.equal(samples,1);
  const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));
  assert.deepEqual(delta(on.readCounts,beforeOn),delta(base.readCounts,beforeBase));
});

test('expired collector is checked before any YT snapshot getter',async()=>{
  const base=await started({code:original,feature:'0'}),on=await started({feature:'0'});
  for(const h of [base,on])h.advance(900001);
  const beforeBase={...base.readCounts},beforeOn={...on.readCounts};
  for(const h of [base,on]){await h.playbackTick();await h.poll()}
  const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));
  assert.deepEqual(delta(on.readCounts,beforeOn),delta(base.readCounts,beforeBase));assert.equal(on.calls.at(-1).u.searchParams.has('td'),false);
});
