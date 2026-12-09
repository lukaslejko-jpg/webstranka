'use strict';
/* Full-code regression tests in a mocked DOM/YT harness. These do not replace
 * natural transitions in a physical parked Tesla or other hardware acceptance.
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
  await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);return h;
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
  ['Tesla','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Tesla/2026.44',true],
  ['Tesla lowercase','Mozilla/5.0 tesla/2026.44',true],
  ['desktop','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',false],
  ['iPhone','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',false],
  ['Hisense','Mozilla/5.0 (Linux; U; Hisense TV) AppleWebKit/537.36 Safari/537.36 VIDAA/6.0',false],
  ['unknown','',false]
]; // Synthetic classification fixtures, not a capture of the owner's car UA.

test('default loader enables only Tesla UA; explicit flags override without waiting for the addon',()=>{
  const block=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([tag])=>tag.includes('/tesla-terminal-end-addon.js'))?.[0];
  assert.ok(block);assert.equal(html.replace(block,'').replace('terminal-end-addon-20261209-2','stable-tv-d5a48f530ccc'),originalHTML,'markup stays byte-identical apart from addon loader and cache version');
  for(const [name,userAgent,byDefault] of deviceCases)for(const [search,enabled] of [['',byDefault],['?teslaEndFix=0',false],['?teslaEndFix=1',true],['?teslaEndFix=invalid',false]]){
    const calls=[];
    const doc={createElement(type){calls.push(['create',type]);return {}},head:{appendChild(node){calls.push(['append',node])}}};
    vm.runInNewContext(block.slice(8,-9),{URLSearchParams,location:{search},navigator:{userAgent},document:doc});
    assert.equal(calls.filter(x=>x[0]==='append').length,Number(enabled),name+search);
    if(enabled){assert.equal(calls[1][1].src,'/tesla-terminal-end-addon.js?v=20261209-2');assert.equal(calls[1][1].async,true)}
  }
});

for(const [name,userAgent,byDefault] of deviceCases)test(name+' default and explicit flags agree in the addon and full player adapter',async()=>{
  for(const [query,enabled] of [['',byDefault],['?teslaEndFix=0',false],['?teslaEndFix=1',true],['?teslaEndFix=invalid',false]]){
    const h=await started({query,userAgent});
    assert.equal(!!h.win.TeslaTerminalEndAddon,enabled);
    terminalPause(h);ended(h);assert.equal(h.player().loads.length,enabled?2:1,query||'no parameter');
  }
});

test('OFF produces the same player, storage, timer and request trace as live',async()=>{
  const a=await started({code:original}),others=[await started(),await started({query:'?teslaEndFix=0',userAgent:deviceCases[0][1]})];
  for(const h of [a,...others]){
    terminalPause(h);ended(h);await h.click(h.$('next'));h.player().emit(h.state.PLAYING);
    await h.click(h.$('prev'));h.player().emit(h.state.PLAYING);await h.playbackTick();
  }
  for(const b of others){assert.deepEqual(trace(b),trace(a));assert.equal(b.win.TeslaTerminalEndAddon,undefined)}
});

test('ON preserves normal END, Next/Previous, seeks and explicit pause/resume traces',async()=>{
  const a=await started({code:original}),b=await started({enabled:true});
  for(const h of [a,b]){
    h.player().time=20;h.mediaActions.get('seekto')({seekTime:30});await h.playbackTick();
    await h.click(h.$('play'));h.player().emit(h.state.PAUSED);
    await h.click(h.$('play'));h.player().emit(h.state.PLAYING);
    ended(h);h.player().emit(h.state.PLAYING);await h.click(h.$('next'));
    h.player().emit(h.state.PLAYING);await h.click(h.$('prev'));h.player().emit(h.state.PLAYING);
    await settle();await settle();
  }
  assert.deepEqual(trace(b),trace(a));
});

test('ON advances A -> B -> C only after each confirmed END following terminal PAUSED',async()=>{
  const h=await started({enabled:true}),p=h.player();
  terminalPause(h);assert.deepEqual(p.loads,[tracks[0].id]);
  ended(h);assert.deepEqual(p.loads,[tracks[0].id,tracks[1].id]);
  p.emit(h.state.ENDED);assert.equal(p.loads.length,2,'late duplicate does not skip unstarted B');
  p.emit(h.state.PLAYING);terminalPause(h);ended(h);
  assert.deepEqual(p.loads,tracks.map(t=>t.id));
  p.emit(h.state.ENDED);assert.equal(p.loads.length,3);
});

test('repeated PAUSED callbacks do not erase the qualified terminal pause',async()=>{
  const h=await started({enabled:true});terminalPause(h);terminalPause(h);ended(h);
  assert.equal(h.player().loads.length,2);
});

test('terminal PAUSED without END remains paused despite ticks, timers, focus and visibility events',async()=>{
  const h=await started({enabled:true});terminalPause(h);
  await h.playbackTick();await h.timers(80);await h.timers(90);await h.stall();
  for(const fn of h.windowListeners.get('focus')||[])fn({});
  for(const fn of h.listeners.get('visibilitychange')||[])fn({});
  assert.equal(h.player().loads.length,1);assert.equal(h.player().status,h.state.PAUSED);
  assert.equal(h.events.filter(x=>x[0]==='play').length,0);
});

for(const mode of ['app','media','media-after-terminal'])test('explicit '+mode+' pause cannot be overridden by END',async()=>{
  const h=await started({enabled:true});h.player().time=99.5;
  if(mode==='media-after-terminal')terminalPause(h);
  if(mode==='app')await h.click(h.$('play'));else h.mediaActions.get('pause')();
  h.player().emit(h.state.PAUSED);ended(h);
  assert.equal(h.player().loads.length,1);assert.equal(h.$('status').textContent,'Pozastavené');
});

test('explicit pause then user resume permits the following normal automatic END',async()=>{
  const h=await started({enabled:true});h.mediaActions.get('pause')();h.player().emit(h.state.PAUSED);
  h.mediaActions.get('play')();h.player().emit(h.state.PLAYING);ended(h);
  assert.equal(h.player().loads.length,2);
});

test('mid-track PAUSED followed by END is not treated as a terminal pause',async()=>{
  const h=await started({enabled:true});terminalPause(h,40);ended(h);
  assert.equal(h.player().loads.length,1);
});

test('END with a still-PAUSED getter is not enough',async()=>{
  const h=await started({enabled:true});terminalPause(h);h.player().time=100;
  h.player().opts.events.onStateChange({data:h.state.ENDED,target:h.player()});await h.timers(90);
  assert.equal(h.player().loads.length,1);
});

for(const position of [0,99.5])test('END whose timeline has not confirmed completion stays stopped: '+position,async()=>{
  const h=await started({enabled:true});terminalPause(h);ended(h,position);
  assert.equal(h.player().loads.length,1);
});

for(const phase of ['before-pause','after-pause'])test('pending seek '+phase+' prevents terminal-END recovery',async()=>{
  const h=await started({enabled:true}),p=h.player();p.time=99.5;
  p.seekTo=function(t){this.seeks.push(t)};
  if(phase==='before-pause')h.mediaActions.get('seekto')({seekTime:12});
  terminalPause(h);
  if(phase==='after-pause')h.mediaActions.get('seekto')({seekTime:12});
  ended(h);assert.equal(p.loads.length,1);
});

test('error clears pending terminal continuation',async()=>{
  const h=await started({enabled:true});terminalPause(h);h.player().error(150);ended(h);
  assert.equal(h.player().loads.length,1);
});

test('a completed explicit seek invalidates the preceding terminal pause',async()=>{
  const h=await started({enabled:true}),p=h.player();terminalPause(h);
  h.mediaActions.get('seekto')({seekTime:12});
  h.advance(2300);await h.playbackTick(); // seek settled; pendingSeek no longer protects END
  ended(h);assert.equal(p.loads.length,1);assert.equal(h.$('status').textContent,'Pozastavené');
});

test('HTML5 recovery remains owned by existing code',async()=>{
  const h=await started({enabled:true}),p=h.player();p.time=43;await h.playbackTick();
  p.status=h.state.UNSTARTED;p.time=0;p.error(5);p.emit(h.state.ENDED);
  assert.equal(p.loads.length,1);await h.recover();assert.deepEqual(p.loads,[tracks[0].id,tracks[0].id]);
});

test('new track and identity changes cannot reuse an old terminal pause',async()=>{
  const h=await started({enabled:true});terminalPause(h);
  await h.click(h.lookup('.card')[1]);ended(h);
  assert.deepEqual(h.player().loads,[tracks[0].id,tracks[1].id]);
});

for(const phase of ['before-pause','before-end'])test('missing player identity '+phase+' prevents terminal-END recovery',async()=>{
  const h=await started({enabled:true}),p=h.player();
  const videoUrl=p.getVideoUrl,videoData=p.getVideoData;
  if(phase==='before-end')terminalPause(h);
  p.getVideoUrl=()=>'';p.getVideoData=()=>({});
  if(phase==='before-pause'){terminalPause(h);p.getVideoUrl=videoUrl;p.getVideoData=videoData}
  ended(h);assert.equal(p.loads.length,1);
});

test('explicit repeat still produces exactly one reload of the same track',async()=>{
  const h=await started({enabled:true});await h.click(h.$('repeat'));terminalPause(h);ended(h);
  assert.deepEqual(h.player().loads,[tracks[0].id,tracks[0].id]);
});

test('a late addon install never delays initial startup and can observe the later pause',async()=>{
  const h=await started({enabled:true,install:false});assert.equal(h.player().loads.length,1);
  vm.runInNewContext(addon,h.win);terminalPause(h);ended(h);assert.equal(h.player().loads.length,2);
});

test('unavailable or throwing addon fails closed without changing normal playback',async()=>{
  for(const broken of [undefined,{paused(){throw Error('probe')},ended(){throw Error('probe')},reset(){throw Error('probe')}}]){
    const h=await started({enabled:true,install:false});h.win.TeslaTerminalEndAddon=broken;
    terminalPause(h);ended(h);assert.equal(h.player().loads.length,1);
    await h.click(h.$('next'));h.player().emit(h.state.PLAYING);ended(h);assert.equal(h.player().loads.length,3);
  }
});

test('visibility alone triggers no transition; a delivered confirmed END uses the same policy',async()=>{
  const h=await started({enabled:true});h.doc.hidden=true;h.doc.visibilityState='hidden';
  for(const fn of h.listeners.get('visibilitychange')||[])fn({});
  terminalPause(h);await h.playbackTick();assert.equal(h.player().loads.length,1);
  ended(h);assert.equal(h.player().loads.length,2);
  // Synthetic hidden flags are not evidence of physical-car background playback.
});

test('first load with saved last track and queue is identical OFF/ON/live',async()=>{
  const [a,b]=tracks;
  const storage={'teslaYT:last':JSON.stringify(a),'teslaYT:session':JSON.stringify({version:2,view:'search',query:'fixture search',searchQuery:'fixture search',items:[a,b],queue:[a,b],current:a,idx:0,shuffle:false})};
  const all=[fixture({code:original,storage}),fixture({storage}),fixture({enabled:true,storage}),fixture({storage,userAgent:deviceCases[0][1]})];
  for(const h of all){await h.boot();assert.deepEqual(h.player().loads,[a.id]);h.player().emit(h.state.PLAYING);ended(h);await settle();await settle()}
  for(const h of all.slice(1))assert.deepEqual(trace(h),trace(all[0]));
});

const deployed=['734beb4863742524c850a1be82b9f02e9a0ffeff','2c66980c895e4b1eacb31dad2bf94fa08f5385f1','83d9d37ab6ad84f193feeda07e51526744450e02','ef52c9ba83df11a00e697798f29fcca61b63c8b7','ede61fc2dec3ad3fe3cee95fc2a45caf4019eb24','fda9aace163cd214a20bb80d2cc3ea201b708412','d220147bb5457771ac3ec96cbe3c89ca71129d85','6d8c6f0ffa6dcb9bde854ca3a3223e44b00f0e97','c02589c7b4810e58e41c222b19e3abd681be9b09','5cb659019c169cc48871506eb007e93c22b42493','98901b3265a0527808a94e48a995c791327fe34f','5a1b7b5042392e4953374fa75d4cbe5a679587f7','0e9c2a460e3fd364eb1750f729493f6c9a02128f','84aaaabe36a8f24ee09da7162339b0d7c1bf126f','35f0042301cea896023c9f3db682e27a39a75f99','249bca0054171845300fa9fbb860665a406eed14',live];
for(const ref of deployed)test('deployed week source '+ref.slice(0,8)+': PAUSED -> END previously stays stopped',async()=>{
  const h=await started({code:readAt(ref,'public/tesla-app.js'),install:false});terminalPause(h);ended(h);await settle();
  assert.equal(h.player().loads.length,1);assert.equal(h.$('status').textContent,'Pozastavené');
});
