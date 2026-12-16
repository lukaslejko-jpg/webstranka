'use strict';
// Replaying the exact Oct-30 playback JS against the CURRENT root HTML and
// controlled YouTube mock. No actual Tesla or YouTube browser acceptance.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const name=path.join(root,'qa-regression.cjs');
const js=fs.readFileSync(path.join(root,'public/tesla-app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
const qatest=fs.readFileSync(name,'utf8');
const marker="test('baseline markup";
assert.ok(qatest.includes(marker));
let qa=qatest.slice(0,qatest.indexOf(marker));
qa+='\nmodule.exports={harness};';
const mod=new Module(name,module);
mod.filename=name;mod.paths=module.paths;mod._compile(qa,name);
const {harness}=mod.exports;
const A='aaaaaaaaaaa',B='bbbbbbbbbbb',C='ccccccccccc';

async function loaded(){
 const h=harness();await h.boot();await h.search('fixture search');
 // Legacy search fills its results asynchronously.
 for(let i=0;i<6 && h.lookup('.card').length<3;i++)await h.timers();
 assert.ok(h.lookup('.card').length>=3,'legacy search compatible with current API and UI');
 await h.click(h.$('shuffle'));
 await h.click(h.lookup('.card')[0]);
 assert.deepEqual(h.player().loads,[A]);
 h.player().emit(h.state.PLAYING);
 return h;
}
test('legacy Oct-30 player executes in current QR-top HTML unchanged',()=>{
 assert.ok(html.includes('<button id="qrBtn" class="qrBtn" type="button">QR</button>'));
 assert.ok(html.indexOf('id="qrBtn"')<html.indexOf('<div id="main"'));
 for(const id of ['searchForm','q','searchFeedback','chips','grid','splitter','yt','miniToggle','minimizePlayer','next','prev','play','shuffle','repeat','seek','qrBtn','qrBox','qrImg','remoteApp'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(js,/d-c<\.8&&lastAuto!==current\.id/);
 assert.doesNotMatch(js,/nativePlaylist|autoMediaHandoff|Tes[a-z]+TransitionDiagnostics/);
});
test('legacy search and primary playback load first song in the current layout',async()=>{
 const h=await loaded();
 assert.equal(h.$('now').textContent,'Prvá skladba');
 assert.equal(h.player().getPlayerState(),h.state.PLAYING);
 await h.click(h.$('qrBtn'));
 assert.equal(h.$('qrBox').classList.contains('show'),true);
});
test('historical near-end fallback A → B → C when player keeps ticking',async()=>{
 const h=await loaded(),p=h.player();
 p.time=99.5;await h.playbackTick();await h.timers();
 assert.deepEqual(p.loads,[A,B]);
 p.emit(h.state.PLAYING);
 p.time=99.5;await h.playbackTick();await h.timers();
 assert.deepEqual(p.loads,[A,B,C]);
});
test('historical ENDED callback advances playlist while UI stays intact',async()=>{
 const h=await loaded(),p=h.player();
 p.time=100;p.emit(h.state.ENDED);
 assert.deepEqual(p.loads,[A,B]);
 assert.equal(h.$('now').textContent,'Druhá skladba');
});
test('manual Pause, Play and Next use original player and preserve controls',async()=>{
 const h=await loaded(),p=h.player();
 await h.click(h.$('play'));assert.equal(p.getPlayerState(),h.state.PAUSED);
 await h.click(h.$('play'));assert.equal(p.getPlayerState(),h.state.PLAYING);
 await h.click(h.$('next'));assert.equal(p.loads.at(-1),B);
});
test('legacy near-end callback still works with a hidden DOM in a VM',async()=>{
 const h=await loaded(),p=h.player();
 h.doc.hidden=true;h.doc.visibilityState='hidden';
 p.time=99.5;await h.playbackTick();await h.timers();
 assert.equal(p.loads.at(-1),B);
 // This simulated timer is NOT proof that Tesla schedules JS in background.
});

test('historical API bootstrap restores synchronous script ordering and fresh cache key',()=>{
 const api='<script src="https://www.youtube.com/iframe_api"></script>';
 const player='<script src="/tesla-app.js?v=20261216-oct30-playback-restored-1"></script>';
 assert.ok(html.endsWith(api+player+'</body></html>'));
 assert.doesNotMatch(html,/tesla-terminal-end-addon|diagnostic-20261210-1/);
 assert.equal((html.match(/<script src="https:\/\/www.youtube.com\/iframe_api"><\/script>/g)||[]).length,1);
});
