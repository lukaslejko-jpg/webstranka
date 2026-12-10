'use strict';
// Mock documented YouTube IFrame playlist behavior; not Tesla hardware.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const root=path.resolve(__dirname,'..');
const name=path.join(root,'qa-regression.cjs');
const source=fs.readFileSync(path.join(root,'public/tesla-app.js'),'utf8');
let qa=fs.readFileSync(name,'utf8');
qa=qa.slice(0,qa.indexOf("test('baseline markup"));
qa=qa.replace(/^const js = .+;$/m,()=> 'const js = '+JSON.stringify(source)+';');
const before='    loadVideoById(v,start=0){';
assert.equal(qa.split(before).length,2,'QA mock player shape changed unexpectedly');
qa=qa.replace(before,[
'    loadPlaylist(ids,index=0,startSeconds=0){',
"      this.nativeIds=[...ids];this.nativeIndex=index;this.videoId=ids[index];",
"      this.time=startSeconds;this.loads.push('native:'+ids.join(','));",
'    }',
'    getPlaylist(){return this.nativeIds?[...this.nativeIds]:[];}',
'    getPlaylistIndex(){return this.nativeIndex??-1;}',
'    setLoop(v){this.nativeLoop=v;}',
before].join('\n'));
qa=qa.replace("navigator:{mediaSession}", "navigator:{mediaSession,userAgent:'Mozilla/5.0 Tesla/2026.44'}");
qa+='\nmodule.exports={harness};';
const mod=new Module(name,module);mod.filename=name;mod.paths=module.paths;mod._compile(qa,name);
const {harness}=mod.exports;
const A='aaaaaaaaaaa',B='bbbbbbbbbbb',C='ccccccccccc';

async function start(){
  const h=harness();await h.boot();await h.search('fixture search');
  await h.click(h.$('shuffle')); // deterministic A, B, C
  await h.click(h.lookup('.card')[0]);
  assert.equal(h.player().loads.length,1);
  assert.equal(h.player().loads[0],'native:'+A+','+B+','+C);
  assert.equal(h.player().nativeLoop,false);
  h.player().emit(h.state.PLAYING);
  return h;
}
function natural(h, index, id, final=false){
  const p=h.player();
  p.time=100;p.emit(h.state.ENDED);
  assert.equal(p.loads.length,1,'ENDED must not call loadVideoById on next song');
  if(!final){
    p.nativeIndex=index;p.videoId=id;p.time=0;
    p.emit(h.state.BUFFERING);
    p.emit(h.state.PLAYING);
    assert.equal(h.$('now').textContent,index===1?'Druhá skladba':'Tretia skladba');
    assert.equal(h.$('status').textContent,'Prehráva sa');
    assert.equal(p.loads.length,1);
    assert.equal(JSON.parse(h.storage.get('teslaYT:last')).id,id);
  }
}
test('native player owns A → B → C without second loadVideoById',async()=>{
 const h=await start();natural(h,1,B);natural(h,2,C);
 assert.deepEqual(h.player().loads,['native:'+A+','+B+','+C]);
});
test('native buffering of B does not invoke redundant player reloads',async()=>{
 const h=await start();const p=h.player();
 p.time=100;p.emit(h.state.ENDED);p.nativeIndex=1;p.videoId=B;p.time=0;
 p.emit(h.state.BUFFERING);assert.equal(p.loads.length,1);
 assert.equal(h.$('now').textContent,'Druhá skladba');
 p.emit(h.state.PLAYING);assert.equal(p.loads.length,1);
});
test('one system PAUSE while native B is unstarted is ignored; next PAUSE works',async()=>{
 const h=await start();const p=h.player();
 p.time=100;p.emit(h.state.ENDED);p.nativeIndex=1;p.videoId=B;p.time=0;
 p.emit(h.state.BUFFERING);h.advance(27);
 h.mediaActions.get('pause')();
 assert.notEqual(h.$('status').textContent,'Pozastavené');
 h.mediaActions.get('pause')();
 assert.equal(h.$('status').textContent,'Pozastavené');
});
test('manual Next remains one deliberate reload and follows original queue logic',async()=>{
 const h=await start();await h.click(h.$('next'));
 assert.equal(h.player().loads.length,2);
 assert.equal(h.$('now').textContent,'Druhá skladba');
});
test('manual app Pause works during native handoff',async()=>{
 const h=await start();const p=h.player();
 p.time=100;p.emit(h.state.ENDED);p.nativeIndex=1;p.videoId=B;p.time=0;
 p.emit(h.state.BUFFERING);await h.click(h.$('play'));
 assert.equal(h.$('status').textContent,'Pozastavené');
});
test('first load with no saved last remains unchanged',async()=>{
 const h=harness();await h.boot();
 assert.equal(h.player().loads.length,0);
});
