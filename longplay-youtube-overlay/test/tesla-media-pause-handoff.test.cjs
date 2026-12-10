'use strict';
// Reproduces a MediaSession pause 27ms after an automatic ENDED handoff.
// Node/YT harness only: neither Tesla hardware nor actual YouTube playback.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const base=path.resolve(__dirname,'..');
const name=path.join(base,'qa-regression.cjs');
const source=fs.readFileSync(path.join(base,'public/tesla-app.js'),'utf8');
let qa=fs.readFileSync(name,'utf8');
qa=qa.slice(0,qa.indexOf("test('baseline markup"));
qa=qa.replace(/^const js = .+;$/m,()=> 'const js = '+JSON.stringify(source)+';');
qa+=' \nmodule.exports={harness};';
const mod=new Module(name,module);mod.filename=name;mod.paths=module.paths;
mod._compile(qa,name);
const {harness}=mod.exports;
const A='aaaaaaaaaaa',B='bbbbbbbbbbb';
async function loaded(){
  const h=harness();await h.boot();await h.search('fixture search');
  await h.click(h.$('shuffle'));  // A, B, C in order.
  await h.click(h.lookup('.card')[0]);
  h.player().emit(h.state.PLAYING);
  h.player().time=100;
  h.player().emit(h.state.ENDED);
  assert.deepEqual(h.player().loads,[A,B]);
  h.player().status=h.state.UNSTARTED; // B iframe not playing yet.
  return h;
}
test('first spurious media pause during handoff does not stop B; second explicit one does',async()=>{
  const h=await loaded();
  const prior=h.events.filter(x=>x[0]==='pause').length;
  h.advance(27);
  h.mediaActions.get('pause')();
  assert.equal(h.events.filter(x=>x[0]==='pause').length,prior);
  assert.notEqual(h.$('status').textContent,'Pozastavené');
  h.mediaActions.get('pause')();
  assert.equal(h.events.filter(x=>x[0]==='pause').length,prior+1);
  assert.equal(h.$('status').textContent,'Pozastavené');
});
test('pause outside the 220ms guard is honored',async()=>{
  const h=await loaded();
  h.advance(221);
  h.mediaActions.get('pause')();
  assert.equal(h.$('status').textContent,'Pozastavené');
  assert.equal(h.player().getPlayerState(),h.state.PAUSED);
});
test('normal user in-page pause is always honored even during handoff',async()=>{
  const h=await loaded();
  h.advance(27);
  await h.click(h.$('play'));
  assert.equal(h.player().getPlayerState(),h.state.PAUSED);
  assert.equal(h.$('status').textContent,'Pozastavené');
});
test('after next PLAYING event all MediaSession pause controls work normally',async()=>{
  const h=await loaded();
  h.player().emit(h.state.PLAYING);
  h.mediaActions.get('pause')();
  assert.equal(h.player().getPlayerState(),h.state.PAUSED);
  assert.equal(h.$('status').textContent,'Pozastavené');
});
test('user initiated Next must never arm the end-of-track guard',async()=>{
  const h=harness();await h.boot();await h.search('fixture search');
  await h.click(h.$('shuffle'));await h.click(h.lookup('.card')[0]);
  h.player().emit(h.state.PLAYING);
  await h.click(h.$('next'));
  assert.deepEqual(h.player().loads,[A,B]);
  h.player().status=h.state.UNSTARTED;
  h.advance(27);
  h.mediaActions.get('pause')();
  assert.equal(h.$('status').textContent,'Pozastavené');
});
