const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(process.env.APP||require('node:path').join(__dirname,'../public/stabilna/tesla-app.js'),'utf8');
const A={id:'aaaaaaaaaaa',title:'A'}, B={id:'bbbbbbbbbbb',title:'B'}, C={id:'ccccccccccc',title:'C'}, D={id:'ddddddddddd',title:'D'};
const state={PLAYING:1,ENDED:0,PAUSED:2,BUFFERING:3};
function fixture({saved=null,last=A,recent=[],mobile=true}={}){
 const data=new Map(Object.entries({'teslaYT:last':JSON.stringify(last),'teslaYT:session':JSON.stringify(saved),'teslaYT:recent':JSON.stringify(recent)}));
 const nodes=new Map(), listeners={}, timeouts=[],loads=[]; let position=0,playState=-1,playlist=[],idx=0,success;
 const element=()=>({value:'',classList:{add(){},toggle(){}},style:{},dataset:{},setAttribute(){},removeAttribute(){},getAttribute(){return null;},addEventListener(){}});
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},querySelectorAll(){return[]},querySelector(){return null},addEventListener(n,f){listeners[n]=f},visibilityState:'visible'};
 doc.body=element();
 const player={getCurrentTime:()=>position,getDuration:()=>60,getPlayerState:()=>playState,setLoop(){},
  loadPlaylist(x){playlist=Array.from(x.playlist);idx=x.index;position=x.startSeconds;loads.push({ids:playlist,position});},
  getPlaylistIndex:()=>idx,getPlaylist:()=>playlist,getVideoData:()=>({video_id:playlist[idx]}),loadVideoById(id){playlist=[id];idx=0;},playVideo(){playState=1},pauseVideo(){playState=2}};
 const ctx={document:doc,navigator:{userAgent:mobile?'iPhone':'Desktop'},location:{search:'',origin:'https://test.invalid'},URLSearchParams,URL,Blob,Audio:function(){this.play=()=>Promise.resolve();this.pause=()=>{};},localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},setTimeout:(fn,delay)=>{timeouts.push({fn,delay});return timeouts.length;},clearTimeout(){},setInterval(){},console,
 fetch:()=>new Promise(resolve=>{success ||= [];success.push(resolve)}),YT:{PlayerState:state},addEventListener(){}};ctx.window=ctx;
 vm.runInNewContext(source.replace(/\}\)\(\);\s*$/,'window.hooks={setup(p){player=p;ready=true},start,handlePlayerState,refreshMobileCycle,restoreSession,queue(){return queue},setRepeat(x){repeat=x},current(){return current}};})();'),ctx);
 ctx.hooks.setup(player);
 return {hooks:ctx.hooks,loads,player,doc,sendResult(tracks){for(const f of success||[])f({ok:true,json:async()=>({items:tracks.map(x=>({...x,youtubeId:x.id}))})});},set(n,i=idx,p=position){playState=n;idx=i;position=p;},emit(n){ctx.hooks.handlePlayerState({data:n})},fire(){for(const t of timeouts.splice(0))if(t.delay===1200)t.fn();},flush:()=>new Promise(setImmediate)};
}
test('restored music keeps its own queue, not the last tab’s results',()=>{
 const f=fixture({saved:{version:1,current:A,view:'likes',items:[C,D],queue:[A,B],shuffle:false}});
 f.hooks.start(A,undefined,true);assert.deepEqual(f.loads[0].ids,[A.id,B.id]);
});
test('cold restored singleton adds cached recommendations before backgrounding',()=>{
 const f=fixture({saved:{version:1,current:A,view:'recent',items:[A],queue:[A],feeds:{home:{items:[A,B]}},shuffle:false}});
 f.hooks.start(A,undefined,true);assert.deepEqual(f.loads[0].ids,[A.id,B.id]);
});
test('late recommendations extend singleton at current play position',async()=>{
 const f=fixture();f.hooks.start(A,undefined,true);f.set(state.PLAYING,0,9);f.sendResult([A,B]);await f.flush();
 assert.deepEqual(f.loads.at(-1),{ids:[A.id,B.id],position:9});
});
test('late recommendations preserve manual pause',async()=>{
 const f=fixture();f.hooks.start(A,undefined,true);f.set(state.PAUSED,0,9);f.sendResult([B]);await f.flush();
 assert.equal(f.loads.length,1);f.set(state.PLAYING,0,9);f.emit(state.PLAYING);
 assert.deepEqual(f.loads.at(-1),{ids:[A.id,B.id],position:9});
});
test('a selected multitrack queue is not replaced by discovery',async()=>{
 const f=fixture();f.hooks.start(A,[A,B]);f.sendResult([C,D]);await f.flush();assert.deepEqual(f.loads[0].ids,[A.id,B.id]);assert.equal(f.loads.length,1);
});
test('stalled ended track advances once even when YouTube claimed looping',()=>{
 const f=fixture();f.hooks.start(A,[A,B]);f.set(state.ENDED);f.emit(state.ENDED);f.emit(state.ENDED);f.fire();
 assert.equal(f.loads.length,2);assert.equal(f.loads[1].ids[0],B.id);
});
test('native advance suppresses fallback and never skips the next track',()=>{
 const f=fixture();f.hooks.start(A,[A,B,C]);f.set(state.ENDED);f.emit(state.ENDED);f.set(state.PLAYING,1);f.emit(state.PLAYING);f.fire();
 assert.equal(f.loads.length,1);assert.equal(f.hooks.current().id,f.loads[0].ids[1]);
});
test('manual track change invalidates already queued fallback',()=>{
 const f=fixture();f.hooks.start(A,[A,B,C]);f.set(state.ENDED);f.emit(state.ENDED);f.hooks.start(C,[A,B,C]);f.fire();assert.equal(f.loads.length,2);
});
test('repeat intentionally stays on the current track',()=>{
 const f=fixture({recent:[B]});f.hooks.setRepeat(true);f.hooks.start(A,[A,B]);assert.deepEqual(f.loads[0].ids,[A.id]);
});
test('desktop playlist remains unchanged',()=>{
 const f=fixture({mobile:false});f.hooks.start(A,[A,B]);assert.deepEqual(f.loads[0].ids,[A.id,B.id]);
});
