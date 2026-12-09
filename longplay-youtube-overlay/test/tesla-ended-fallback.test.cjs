const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/tesla-app.js'), 'utf8');
const read = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
const handler = read('function onPlayerState(', 'function clearBoot(');
const lifecycle = read('function recoverMissedEndOnReturn(', 'function teslaPanelBridge(');
const rect = {width:400,height:225,top:0,bottom:225,left:0,right:400};
const states = {PLAYING:1,ENDED:0,PAUSED:2,BUFFERING:3};
function fixture({flags={},state=0,position=99.5,frameRect=rect,css={visibility:'visible',display:'block',opacity:'1'}}={}) {
  let advances=0;
  const listeners={};
  const c={ready:true,current:{id:'abcdefghijk'},document:{visibilityState:'visible',addEventListener:(name,fn)=>listeners[name]=fn},
    wantPlayback:true,pausePending:false,pendingSeek:null,sliderPreview:false,
    playingEpoch:1,playbackEpoch:1,appliedEpoch:1,endedEpoch:0,seekSettled:false,html5Recovery:null,
    YT:{PlayerState:states},matchesCurrentVideo:()=>true,
    player:{getPlayerState:()=>state,getIframe:()=>({getBoundingClientRect:()=>frameRect})},
    window:{getComputedStyle:()=>css,innerWidth:1000,innerHeight:900,addEventListener:(name,fn)=>listeners[name]=fn},
    readCurrentTimeline:()=>({position,duration:100}),
    cancelStateCheck(){},clearStall(){},$:()=>({}),next(){advances++},media(){},
    displayTimeline:x=>x,drawTimeline(){},teslaPanelBridge(){},...flags};
  c.document.addEventListener=(name,fn)=>listeners[name]=fn;
  vm.createContext(c);vm.runInContext(lifecycle+handler,c); c.signal=name=>listeners[name]?.();
  return {c,run:expr=>vm.runInContext(expr,c),result:()=>advances};
}
test('missing callback: one advance; late callback and lifecycle events cannot duplicate',()=>{
  const f=fixture();f.run('signal("focus"); signal("visibilitychange"); onPlayerState({data:0});');assert.equal(f.result(),1);
});
test('existing callback still advances exactly once',()=>{
  const f=fixture();f.run('onPlayerState({data:0}); signal("focus")');assert.equal(f.result(),1);
});
for (const [label,opts] of [
  ['playing near the end is not cut short',{state:1}],
  ['paused',{state:2}],
  ['buffering',{state:3}],
  ['pause pending',{flags:{pausePending:true}}],
  ['seek pending',{flags:{pendingSeek:{epoch:1}}}],
  ['seek preview',{flags:{sliderPreview:true}}],
  ['recovery active',{flags:{html5Recovery:{epoch:1}}}],
  ['stale playback epoch',{flags:{playingEpoch:0}}],
  ['playback cancelled',{flags:{wantPlayback:false}}],
  ['time not near end',{position:93}],
  ['hidden document',{flags:{document:{visibilityState:'hidden'}}}],
  ['offscreen iframe',{frameRect:{...rect,top:1000,bottom:1225}}],
  ['hidden iframe',{css:{visibility:'hidden',display:'block',opacity:'1'}}],
  ['transparent iframe',{css:{visibility:'visible',display:'block',opacity:'0'}}],
]) test('no fallback: '+label,()=>{const f=fixture(opts);f.run('signal("focus")');assert.equal(f.result(),0)});
