'use strict';
// Read-only application-state contract probe, not a physical browser/player test.
// Run: node longplay-youtube-overlay/test/manual/main-transition-causal-probe.cjs
// The provider states below are explicit inputs, never evidence that a provider
// or device actually emits that sequence. App source is pinned and unmodified on
// disk; an observation accessor is appended only inside the VM fixture.
const assert=require('node:assert/strict');
const path=require('node:path');
const Module=require('node:module');
const {execFileSync}=require('node:child_process');
const repository=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:path.resolve(__dirname,'../../..'),encoding:'utf8'}).trim();
const root='longplay-youtube-overlay/';
const read=(sha,file)=>execFileSync('git',['show',sha+':'+root+file],{cwd:repository,encoding:'utf8',maxBuffer:8*1024*1024});
const live='92d676df551ba9d4a13a7443fe3e0874b7493460';
const versions=[
 ['3e2a7655','3e2a7655cbc7ae7fd10dd1d4ed857415e237f562'],
 ['84a95241','84a95241d6ffa16a49c7b170db37981808c0d83d'],
 ['fb8d0762','fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9'],
 ['92d676df',live]
];
let harnessSource=read(live,'qa-regression.cjs');
harnessSource=harnessSource.slice(0,harnessSource.indexOf("test('baseline markup"));
function fixture(sha){
 let source=read(sha,'public/tesla-app.js');
 const exposure='window.__probe=()=>({current:current?.id||null,epoch:typeof playbackEpoch==="undefined"?null:playbackEpoch,playing:typeof playingEpoch==="undefined"?null:playingEpoch,applied:typeof appliedEpoch==="undefined"?null:appliedEpoch,wanted:typeof wantPlayback==="undefined"?null:wantPlayback,pausePending:typeof pausePending==="undefined"?null:pausePending});';
 assert.match(source,/\}\)\(\);\s*$/);
 source=source.replace(/\}\)\(\);\s*$/,exposure+'})();');
 let code=harnessSource
  .replace(/^const js = .+;$/m,()=> 'const js = '+JSON.stringify(source)+';')
  .replace(/^const html = .+;$/m,()=> 'const html = '+JSON.stringify(read(live,'public/index.html'))+';')
  .replace('this.loads.push(this.videoId);','this.loads.push(this.videoId);events.push(["load",this.videoId]);')
  .replace('constructor(v){Object.assign(this,v);}','constructor(v){events.push(["metadata",v.title]);Object.assign(this,v);}')
  .replace('class Audio { constructor(src){this.src=src;} play(){return Promise.resolve();} pause(){} addEventListener(){} }',
   'class Audio { constructor(src){this.src=src;this.paused=true;} play(){events.push(["helper-play"]);this.paused=false;return Promise.resolve();} pause(){events.push(["helper-pause"]);this.paused=true;} addEventListener(){} }')
  .replace('async timers(){await runTimers(timeouts);}',
   'async timers(delay){await runTimers(timeouts,v=>delay===undefined||v.n===delay);}')
  +'\nmodule.exports={harness};';
 const file=path.join(repository,root,'test','__read_only_causal_fixture.cjs');
 const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(code,file);
 return m.exports.harness();
}
async function started(sha){
 const h=fixture(sha);await h.boot();await h.search('fixture search');await h.click(h.$('shuffle'));
 await h.click(h.lookup('.card')[0]);h.player().emit(h.state.PLAYING);h.player().time=40;await h.playbackTick();
 return h;
}
function snap(h){return {...h.win.__probe(),title:h.$('now').textContent,status:h.$('status').textContent,player:h.player().getPlayerState(),loads:[...h.player().loads],pauseCommands:h.events.filter(x=>x[0]==='pause').length,helperPauses:h.events.filter(x=>x[0]==='helper-pause').length};}
async function naturalNext(h){h.player().time=100;h.player().emit(h.state.ENDED);assert.deepEqual(h.player().loads,['aaaaaaaaaaa','bbbbbbbbbbb']);}
(async()=>{
 const reports=[];
 for(const [name,sha]of versions){
  {
   const h=await started(sha);const at=h.events.length;await naturalNext(h);
   const afterLoad=snap(h);h.player().emit(h.state.PAUSED);
   const afterPaused=snap(h);
   if(name!=='3e2a7655'){assert.equal(afterPaused.wanted,true);assert.equal(afterPaused.pauseCommands,0);assert.notEqual(afterPaused.status,'Pozastavené');}
   reports.push({name,scenario:'A ENDED; B loaded; PAUSED B before accepted PLAYING',afterLoad,afterPaused,transitionEvents:h.events.slice(at)});
  }
  {
   const h=await started(sha);await naturalNext(h);h.player().emit(h.state.PLAYING);h.player().emit(h.state.PAUSED);
   const state=snap(h);assert.equal(state.pauseCommands,0);
   if(name!=='3e2a7655'){assert.equal(state.wanted,false);assert.equal(state.status,'Pozastavené');}
   reports.push({name,scenario:'A ENDED; B loaded; PLAYING B then PAUSED B',state});
  }
  {
   const h=await started(sha);await naturalNext(h);h.mediaActions.get('pause')();
   const state=snap(h);assert.equal(state.pauseCommands,1);
   if(name!=='3e2a7655'){assert.equal(state.wanted,false);assert.equal(state.status,'Pozastavené');}
   reports.push({name,scenario:'A ENDED; B loaded; explicit external MediaSession pause action',state});
  }
  if(name!=='3e2a7655'){
   const h=await started(sha);await naturalNext(h);h.player().videoId='aaaaaaaaaaa';h.player().emit(h.state.PAUSED);
   const state=snap(h);assert.equal(state.wanted,true);assert.equal(state.pauseCommands,0);
   reports.push({name,scenario:'A ENDED; B loaded; stale callback with A identity',state});
  }
 }
 const output={limitations:'All callback/action inputs are explicit fixture inputs. This tests app consequences only; it does not prove a real device sends these inputs, autoplay succeeds, or background playback works.',reports};
 console.log(JSON.stringify(output,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
