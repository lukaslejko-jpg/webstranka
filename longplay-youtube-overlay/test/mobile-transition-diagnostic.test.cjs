'use strict';
// Passive-observation guarantees only. Provider and physical-device behavior are not tested here.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const source=fs.readFileSync(path.resolve(__dirname,'../public/stabilna/tesla-app.js'),'utf8');
const marker='/* MOBILE_TRANSITION_DIAGNOSTICS_END */';
assert.ok(source.includes(marker));
const moduleSource=source.slice(0,source.indexOf(marker)+marker.length);
const snapshotSource=source.slice(source.indexOf('function mobileDiagnosticSnapshot('),source.indexOf('function mobileDiagnostic(kind,'));
const querySource=source.slice(source.indexOf('function mobileDiagnosticQuery('),source.indexOf("mobileDiagnostic('boot'"));
const NOW=Date.UTC(2026,11,10,12,0,0),EXPIRY=Date.UTC(2026,11,11,0,0,0);
const decode=encoded=>JSON.parse(decodeURIComponent(encoded));
function collector({search='',born=NOW,crypto=true,enabled=true,performance=true}={}){
  let wall=born,mono=0;
  const context={URLSearchParams,Uint8Array,Date:class extends Date{static now(){return wall}},
    location:{search},performance:performance?{now:()=>mono}:undefined,
    crypto:crypto?{getRandomValues(a){a.forEach((_,i)=>a[i]=i+1);return a}}:undefined};
  context.window=context;
  for(const name of ['setTimeout','setInterval','fetch','Audio','addEventListener'])context[name]=()=>{throw Error('Forbidden capability '+name)};
  for(const name of ['localStorage','sessionStorage','document','navigator'])Object.defineProperty(context,name,{get(){throw Error('Forbidden capability '+name)}});
  vm.createContext(context);
  vm.runInContext(enabled?moduleSource:moduleSource.replace('const ENABLED=true;','const ENABLED=false;'),context);
  vm.runInContext(querySource,context);
  return {context,get api(){return context.MobileTransitionDiagnostics},advance(ms){wall+=ms;mono+=ms},setWall(ms){wall=ms},setMono(ms){mono=ms}};
}
function boot(h){h.api.record('boot',{b:'mobile-diag-20261210-1',mm:true,u:'apple',ql:0,cl:0,ci:-1,x:0,v:'visible'});}
function drain(h){
  const events=[];
  for(let n=0;n<24;n++){
    const encoded=h.api.batch();
    if(encoded){assert.ok(encoded.length<=2000);const data=decode(encoded);assert.ok(data.e.length>=1&&data.e.length<=6);events.push(...data.e);}
    h.advance(10000);
  }
  return events;
}
function snapshot({native=['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc'],expected=['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc'],ni=1,throwGetters=false,withoutHasOwn=false}={}){
  const reads=[];
  const getter=(name,value)=>()=>{reads.push(name);if(throwGetters)throw Error('Provider getter');return value;};
  const ctx={document:{visibilityState:'hidden'},mobileMode:true,queue:new Array(expected.length),
    mobileCycle:{ids:expected,index:1},mobileDiagnosticEpoch:3,ready:true,current:{id:'bbbbbbbbbbb'},
    player:{getPlaylist:getter('list',native),getPlaylistIndex:getter('index',ni),getVideoData:getter('id',{video_id:'bbbbbbbbbbb'}),
      getPlayerState:getter('state',2),getCurrentTime:getter('time',0),getDuration:getter('duration',197)}};
  vm.createContext(ctx);
  if(withoutHasOwn)vm.runInContext('Object.hasOwn=undefined;',ctx);
  vm.runInContext(snapshotSource,ctx);
  return {reads,take:(known,inspect)=>JSON.parse(JSON.stringify(ctx.mobileDiagnosticSnapshot(known,inspect)))};
}

test('default collector needs no player, DOM, storage, timer, listener or network capability',()=>{
  const h=collector();assert.equal(h.api.active,true);boot(h);
  const data=decode(h.api.batch());assert.equal(data.p,'0102030405060708090a0b0c');
  assert.equal(data.e[0].b,'mobile-diag-20261210-1');assert.equal(data.e[0].mm,true);
});

test('deploy flag, explicit OFF, invalid flag, remote, missing crypto and fixed expiry install no collector',()=>{
  for(const options of [{enabled:false},{search:'?teslaDiag=0'},{search:'?teslaDiag=oops'},
    {search:'?remote=1'},{crypto:false},{born:EXPIRY},{born:NaN}]){
    const h=collector(options);assert.equal(h.api,undefined);assert.equal(h.context.mobileDiagnosticQuery(),'');
  }
  assert.equal(collector({search:'?teslaDiag=1'}).api.active,true);
});

test('sample providers run after the five-second gate and never after expiry',()=>{
  const h=collector();let calls=0;
  const supply=()=>{calls++;return {s:2,p:0,d:60000};};
  for(let i=0;i<100;i++)h.api.sample(supply);
  assert.equal(calls,1);h.advance(4999);h.api.sample(supply);assert.equal(calls,1);
  h.advance(1);h.api.sample(supply);assert.equal(calls,2);
  h.setMono(900000);h.api.sample(supply);h.api.record('state-in',supply);assert.equal(calls,2);
});

test('both wall and monotonic 15-minute limits, backwards clocks and fixed expiry fail closed',()=>{
  for(const change of [h=>h.setMono(900000),h=>h.setWall(NOW+900000),h=>h.setMono(-1),
    h=>h.setWall(NOW-1),h=>h.setWall(EXPIRY),h=>h.setMono(NaN),h=>h.setWall(NaN)]){
    const h=collector();boot(h);change(h);assert.equal(h.api.active,false);assert.equal(h.api.batch(),'');
    h.setMono(0);h.setWall(NOW);assert.equal(h.api.active,false,'expiry cannot reactivate without a new page');
  }
});

test('Date fallback also expires when performance is unavailable',()=>{
  const h=collector({performance:false});boot(h);h.advance(900000);assert.equal(h.api.active,false);assert.equal(h.api.batch(),'');
});

test('only bounded scalar metadata is emitted; IDs, titles, arrays, raw UA and secret fields cannot pass',()=>{
  const h=collector();h.api.record('yt-error',{ec:5,mm:true,pm:false,ql:3,cl:3,ci:1,nl:3,ni:1,s:2,y:2,p:0,d:197000,x:2,i:'match',v:'hidden',
    title:'Private title',videoId:'aaaaaaaaaaa',nativeIds:['aaaaaaaaaaa'],session:'private-session',rawUA:'private-UA',u:'private-UA',b:'mobile-diag-20261210-1'});
  h.api.record('sample',{ec:100,mm:1,pm:'yes',ql:2001,cl:-1,nl:NaN,ci:-2,ni:2000,s:4,y:'2',p:-1,d:86400001,x:1000001,i:'aaaaaaaaaaa'});
  h.api.record('private-event',{});
  const data=decode(h.api.batch());assert.equal(data.e.length,2);
  assert.deepEqual(data.e[0],{t:0,q:1,k:'yt-error',i:'match',v:'hidden',mm:true,pm:false,ql:3,cl:3,nl:3,ci:1,ni:1,s:2,y:2,p:0,d:197000,x:2,ec:5});
  assert.deepEqual(data.e[1],{t:0,q:2,k:'sample'});
  assert.doesNotMatch(JSON.stringify(data),/Private|private|aaaaaaaaaaa|videoId|nativeIds|session|rawUA/);
});

test('memory and transport remain bounded with boot retained under event pressure',()=>{
  const h=collector();boot(h);
  for(let i=0;i<800;i++)h.api.record('state-in',{x:i,s:2,y:2,p:0,d:197000,mm:true,pm:true,ql:3,cl:3,ci:1,nl:3,ni:1,i:'match',v:'hidden'});
  const retained=drain(h);assert.equal(retained[0].k,'boot');assert.ok(retained.length>0&&retained.length<=24);
  assert.ok(retained.reduce((n,event)=>n+JSON.stringify(event).length,0)<=3072);
  assert.ok(retained[1].q>2,'old non-boot events can be dropped, not stored without bound');
});

test('stable PAUSED samples do not evict the transition or autoplay block during suspended GETs',()=>{
  const h=collector();boot(h);h.api.record('state-in',{y:2,s:2,ci:1,ni:1,p:0});h.api.record('autoplay-blocked',{s:2,p:0});
  for(let i=0;i<120;i++){h.api.sample({s:2,p:0,d:197000,ci:1,ni:1,v:'hidden'});h.advance(5000);}
  const events=drain(h);assert.equal(events.filter(e=>e.k==='sample').length,1);
  assert.ok(events.some(e=>e.k==='state-in'&&e.y===2));assert.ok(events.some(e=>e.k==='autoplay-blocked'));
});

test('changing samples cannot evict non-sample events under buffer pressure',()=>{
  const h=collector();boot(h);h.api.record('autoplay-blocked',{s:2});
  for(let i=0;i<100;i++){h.api.sample({s:1,p:i*5000,d:600000,ci:1,ni:1,mm:true,pm:true,ql:3,cl:3,nl:3,v:'hidden'});h.advance(5000);}
  const events=drain(h);assert.ok(events.some(e=>e.k==='autoplay-blocked'));assert.ok(events.length<=24);
});

test('batch piggybacks at most once in ten seconds and exceptions are fail-closed',()=>{
  const h=collector();boot(h);assert.ok(h.context.mobileDiagnosticQuery().startsWith('&td='));
  h.api.record('app-play',{s:2});assert.equal(h.context.mobileDiagnosticQuery(),'');h.advance(9999);assert.equal(h.api.batch(),'');
  h.advance(1);assert.equal(decode(h.api.batch()).e[0].k,'app-play');
  assert.doesNotThrow(()=>h.api.record('state-in',()=>{throw Error('snapshot');}));
  assert.doesNotThrow(()=>h.api.record('state-in',{get x(){throw Error('property');}}));
  h.context.MobileTransitionDiagnostics={get active(){throw Error('diagnostic access');}};
  assert.equal(h.context.mobileDiagnosticQuery(),'');
});

test('snapshot compares the entire native playlist, not only its first and current entries',()=>{
  const matching=snapshot();assert.deepEqual(matching.take(),{mm:true,ql:3,cl:3,ci:1,x:3,v:'hidden',s:2,p:0,d:197000,i:'match',ni:1,nl:3,pm:true});
  const different=snapshot({native:['aaaaaaaaaaa','bbbbbbbbbbb','ddddddddddd']});assert.equal(different.take().pm,false);
  const short=snapshot({native:['aaaaaaaaaaa']});assert.equal(short.take().pm,false);
});

test('oversized playlists never produce a truncated true comparison and missing getters are omitted',()=>{
  for(const options of [{native:new Array(2001).fill('a')},{expected:new Array(2001).fill('a'),native:new Array(2001).fill('a')},
    {expected:new Array(2001).fill('a'),native:[]}])assert.equal(snapshot(options).take().pm,undefined);
  assert.equal(snapshot({native:new Array(2001).fill('a')}).take().nl,undefined);
  const failed=snapshot({throwGetters:true});const value=failed.take();
  assert.equal(value.nl,undefined);assert.equal(value.ni,undefined);assert.equal(value.s,undefined);assert.equal(value.pm,undefined);assert.equal(value.i,'missing');
});

test('snapshot reuses state/time/duration from tick, and scalar-only events read no provider getters',()=>{
  const h=snapshot();h.take({s:2,p:0,d:197000});assert.deepEqual(h.reads,['id','index','list']);
  h.reads.length=0;h.take({y:2},false);assert.deepEqual(h.reads,[]);
});

test('snapshot works when Object.hasOwn is unavailable in an older browser',()=>{
  const h=snapshot({withoutHasOwn:true});const value=h.take({s:2,p:0,d:197000});
  assert.equal(value.pm,true);assert.equal(value.nl,3);assert.equal(value.i,'match');assert.deepEqual(h.reads,['id','index','list']);
});

test('event-count exhaustion stops lazy provider reads as well as payload growth',()=>{
  const h=collector();let calls=0;
  for(let i=0;i<4200;i++)h.api.record('state-in',()=>{calls++;return {s:2};});
  assert.equal(calls,4095);
  const events=drain(h);assert.ok(events.every(e=>e.q<=4095));assert.ok(events.length<=24);
});

test('actual client batch is accepted unchanged by the production server schema',async()=>{
  const {createTeslaTransitionDiagnosticMiddleware}=await import('../tesla-transition-diagnostic-server.js');
  const h=collector();boot(h);
  h.api.record('sample',snapshot().take());h.api.record('autoplay-blocked',{s:2,p:0,mm:true});
  h.api.record('app-play',{s:2});h.api.record('visibility',{v:'hidden'});
  const query=h.context.mobileDiagnosticQuery();assert.ok(query.length>4&&query.length<=2004);
  const raw=new URLSearchParams(query.slice(1)).get('td'),data=JSON.parse(raw),logs=[];let passed=0;
  const middleware=createTeslaTransitionDiagnosticMiddleware({now:()=>NOW,log:(...args)=>logs.push(args)});
  middleware({method:'GET',query:{td:raw,session:'private-session'}},new Proxy({},{get(){throw Error('response touched');}}),()=>passed++);
  assert.equal(passed,1);assert.equal(logs.length,1);assert.deepEqual(JSON.parse(logs[0][1]),{source:'client_report',receivedAt:NOW,...data});
  assert.doesNotMatch(JSON.stringify(logs),/private-session|aaaaaaaaaaa|bbbbbbbbbbb|ccccccccccc/);
});
