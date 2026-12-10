'use strict';
// Logical probes: the integrated fixture executes the actual HTML Storage
// bridge before mobile JS. No iframe, browser, or physical device is tested.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const appPath=path.resolve(__dirname,'../../public/stabilna/tesla-app.js');
const htmlPath=path.resolve(__dirname,'../../public/stabilna/index.html');
const source=fs.readFileSync(appPath,'utf8');
const html=fs.readFileSync(htmlPath,'utf8');
const bridges=Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi))
 .filter(match=>!/\bsrc\s*=/i.test(match[1])&&match[2].includes('Storage.prototype')&&match[2].includes('teslaYT:session:20261004-6'));
assert.equal(bridges.length,1,'Expected the actual inline mobile Storage bridge');
const bridge=bridges[0][2];
assert.ok(bridges[0].index<html.indexOf('src="/stabilna/tesla-app.js'));
assert.match(source,/\}\)\(\);\s*$/);
const instrumented=source.replace(/\}\)\(\);\s*$/,
 'window.probeHooks={setup(p){player=p;ready=true},start,handlePlayerState,tick,syncMobileTrack,cycle(){return mobileCycle},queue(){return queue},current(){return current}};})();');
const A={id:'aaaaaaaaaaa',title:'A'},B={id:'bbbbbbbbbbb',title:'B'},C={id:'ccccccccccc',title:'C'};
const state={PLAYING:1,ENDED:0,PAUSED:2,BUFFERING:3};
const SESSION='teslaYT:session',ARCHIVE='teslaYT:session:20261004-6';
const storagePrototypes=new Set();
const json=value=>JSON.parse(JSON.stringify(value));
const ids=tracks=>Array.from(tracks,track=>track.id);

function fixture({saved,last=A,recent=[A],withBridge=true}){
 const data=new Map(Object.entries({[SESSION]:JSON.stringify(saved),'teslaYT:last':JSON.stringify(last),'teslaYT:recent':JSON.stringify(recent)}));
 const originalSession=data.get(SESSION),otherData=new Map();
 // A fresh class per fixture: the real HTML patches this prototype.
 class Storage {
  constructor(values){this.values=values;}
  getItem(key){return this.values.has(String(key))?this.values.get(String(key)):null;}
  setItem(key,value){this.values.set(String(key),String(value));}
  removeItem(key){this.values.delete(String(key));}
  clear(){this.values.clear();}
 }
 storagePrototypes.add(Storage.prototype);
 const localStorage=new Storage(data),sessionStorage=new Storage(otherData);
 const nodes=new Map(),timeouts=new Map(),loads=[];
 let timerId=0,position=0,playState=-1,playlist=[],index=0;
 const element=()=>({value:'',classList:{add(){},toggle(){}},style:{},dataset:{},setAttribute(){},removeAttribute(){},getAttribute(){return null;},addEventListener(){}});
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},querySelectorAll(){return[];},querySelector(){return null;},addEventListener(){},visibilityState:'visible',body:element()};
 const player={
  getCurrentTime:()=>position,getDuration:()=>60,getPlayerState:()=>playState,setLoop(){},
  loadPlaylist(request){playlist=Array.from(request.playlist);index=request.index;position=request.startSeconds;loads.push({ids:[...playlist],position});},
  getPlaylistIndex:()=>index,getPlaylist:()=>playlist,getVideoData:()=>({video_id:playlist[index]}),
  loadVideoById(id){playlist=[id];index=0;},playVideo(){playState=1;},pauseVideo(){playState=2;}
 };
 const ctx={document,Storage,localStorage,sessionStorage,navigator:{userAgent:'iPhone'},location:{search:'',origin:'https://test.invalid'},URLSearchParams,URL,Blob,
  Audio:function(){this.play=()=>Promise.resolve();this.pause=()=>{};},
  setTimeout(fn,delay){const id=++timerId;timeouts.set(id,{fn,delay});return id;},clearTimeout:id=>timeouts.delete(id),setInterval(){},
  fetch:()=>new Promise(()=>{}),YT:{PlayerState:state},addEventListener(){},console};
 ctx.window=ctx;
 vm.createContext(ctx);
 if(withBridge)vm.runInContext(bridge,ctx,{filename:htmlPath+'#inline-storage-bridge'});
 vm.runInContext(instrumented,ctx,{filename:appPath});
 ctx.probeHooks.setup(player);
 // The HTML bridge only redirects writes to this localStorage instance.
 sessionStorage.setItem(SESSION,'separate-storage-instance');
 assert.equal(otherData.get(SESSION),'separate-storage-instance');
 assert.equal(otherData.has(ARCHIVE),false);
 function summary(raw){
  if(raw==null)return null;
  const value=JSON.parse(raw);
  return {version:value.version,current:value.current?.id||null,queue:ids(value.queue||[])};
 }
 function storage(){return {physicalMain:summary(data.get(SESSION)),physicalArchive:summary(data.get(ARCHIVE)),effectiveSessionRead:summary(localStorage.getItem(SESSION)),physicalMainUnchanged:data.get(SESSION)===originalSession};}
 return {hooks:ctx.probeHooks,loads,player,storage,set(nextState,nextIndex=index,nextPosition=position){playState=nextState;index=nextIndex;position=nextPosition;},
  emit(nextState){ctx.probeHooks.handlePlayerState({data:nextState});},
  fire(delay){for(const [id,timer] of Array.from(timeouts))if(timer.delay===delay){timeouts.delete(id);timer.fn();}},
  pendingDelays:()=>Array.from(timeouts.values(),timer=>timer.delay)};
}

const reports=[];
let fixtureCount=0;
for(const withBridge of [false,true])for(const version of [1,2]){
 const saved={version,current:A,view:'search',items:[A,B,C],queue:[A,B,C],shuffle:false,repeat:false};
 const f=fixture({saved,withBridge});fixtureCount++;
 const restoredQueue=ids(f.hooks.queue()),storageImmediately=f.storage();
 const expected=!withBridge&&version===2?[A.id]:[A.id,B.id,C.id];
 assert.deepEqual(restoredQueue,expected);
 f.hooks.start(A,undefined,true);
 assert.deepEqual(f.loads[0].ids,expected);
 const storageAfterStart=f.storage();
 if(withBridge){
  for(const snapshot of [storageImmediately,storageAfterStart]){
   assert.equal(snapshot.physicalMainUnchanged,true);
   assert.equal(snapshot.physicalMain.version,version);
   assert.deepEqual(snapshot.physicalMain.queue,[A.id,B.id,C.id]);
   assert.equal(snapshot.physicalArchive.version,1);
   assert.deepEqual(snapshot.physicalArchive.queue,expected);
   assert.equal(snapshot.effectiveSessionRead.version,1);
   assert.deepEqual(snapshot.effectiveSessionRead.queue,expected);
  }
 }else{
  assert.equal(storageAfterStart.physicalArchive,null);
  assert.equal(storageAfterStart.physicalMain.version,1);
  assert.deepEqual(storageAfterStart.physicalMain.queue,expected);
 }
 reports.push({case:'saved full queue with schema '+version,mode:withBridge?'integrated HTML bridge + mobile JS':'JS-only negative control; not production behavior',
  input:{sessionVersion:version,queue:[A.id,B.id,C.id],last:A.id,recent:[A.id],initialArchive:null},
  restoredQueue,storageImmediately,loadPlaylist:json(f.loads[0]),storageAfterStart,cycle:json(f.hooks.cycle())});
}

for(const reportedList of [[],[A.id]]){
 const f=fixture({saved:{version:2,current:A,view:'search',items:[A,B,C],queue:[A,B,C],shuffle:false},withBridge:true});fixtureCount++;
 f.hooks.start(A,undefined,true);f.player.getPlaylist=()=>reportedList;
 assert.deepEqual(f.loads[0].ids,[A.id,B.id,C.id]);
 f.set(state.PLAYING,0,59.5);f.emit(state.PLAYING);f.hooks.tick();
 const before=f.loads.length;
 f.set(state.PAUSED,0,60);f.emit(state.PAUSED);f.hooks.tick();f.fire(1200);
 assert.equal(f.loads.length,before);
 assert.equal(f.hooks.current().id,A.id);
 reports.push({case:'injected native list '+JSON.stringify(reportedList)+' then PAUSED',mode:'integrated HTML bridge + mobile JS',
  submittedPlaylist:f.loads[0].ids,observedNativePlaylist:f.player.getPlaylist(),cycleRetained:!!f.hooks.cycle(),totalLoads:f.loads.length,
  extraLoadsAfterPaused:f.loads.length-before,current:f.hooks.current().id,pendingDelays:f.pendingDelays(),storage:f.storage()});
 f.set(state.ENDED,0,60);f.emit(state.ENDED);f.fire(1200);
 assert.equal(f.loads.length,2);
 assert.equal(f.hooks.current().id,B.id);
 assert.equal(f.storage().physicalMainUnchanged,true);
 reports.push({case:'same injected list then ENDED',mode:'integrated HTML bridge + mobile JS',
  totalLoads:f.loads.length,current:f.hooks.current().id,nextLoad:f.loads[1],storage:f.storage()});
}
assert.equal(storagePrototypes.size,fixtureCount,'Storage prototypes must not leak between fixtures');
console.log(JSON.stringify({kind:'VM simulation, not physical-device evidence',
 sources:[['longplay-youtube-overlay/public/stabilna/index.html',html],['longplay-youtube-overlay/public/stabilna/tesla-app.js',source]].map(([file,text])=>({file,sha256:crypto.createHash('sha256').update(text).digest('hex')})),
 conclusion:'The actual inline HTML bridge preserves the saved A/B/C queue for both v1 and v2 inputs and redirects mobile session writes to the archive. Queue loss in the JS-only negative control does not establish a production bug.',
 probeLimitations:['No browser, actual YouTube iframe, audio, mobile suspension, or physical iPhone/Tesla was tested.','Provider state and getPlaylist results are injected; fetch responses remain pending.','The harness accepts the existing playlist object form; it does not test the provider API contract.'],
 assertions:{isolatedStoragePrototypes:storagePrototypes.size,fixtures:fixtureCount,integratedSourceSessionPreserved:true,integratedArchiveWritesObserved:true,otherStorageInstanceNotRedirected:true},reports},null,2));
