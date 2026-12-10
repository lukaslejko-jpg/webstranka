'use strict';
// Executes only the public provider's small normalizers and their exact object
// predicates. This is source-level behavior, not an actual iframe/car/phone test.
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const assert=require('node:assert/strict');
if(!process.argv[2])throw Error('Usage: node youtube-playlist-normalization.cjs PATH_TO_PINNED_PROVIDER_FILES');
const base=path.resolve(process.argv[2]);
const cases=[
 {name:'desktop-es5',shell:'embed-shell.js',shellName:'Q2',shellPredicate:'_.lb',player:'player-base.js',playerName:'XKa',playerPredicate:'g.eh'},
 {name:'iphone-tesla-es6',shell:'iphone-embed-shell.js',shellName:'t_',shellPredicate:'_.Ia',player:'iphone-player-base.js',playerName:'DBa',playerPredicate:'g.Gf'}
];
function extractFunction(source,name){
 const marker=name+'=function';
 const start=source.indexOf(marker);
 if(start<0)throw Error('Missing '+name);
 const bodyStart=source.indexOf('{',start);
 let depth=0,quote=null,escape=false;
 for(let i=bodyStart;i<source.length;i++){
  const ch=source[i];
  if(quote){if(escape)escape=false;else if(ch==='\\')escape=true;else if(ch===quote)quote=null;continue;}
  if(ch==='"'||ch==="'"){quote=ch;continue;}
  if(ch==='{')depth++;
  if(ch==='}'&&--depth===0)return {offset:start,code:source.slice(start,i+1)+';'};
  if(ch!=='}')depth+=0;
 }
 throw Error('Unclosed '+name);
}
function normalizer(file,name,predicate){
 const source=fs.readFileSync(path.join(base,file),'utf8');
 const fn=extractFunction(source,name),test=extractFunction(source,predicate);
 const ctx={_:{},g:{}};
 vm.runInNewContext(test.code+'\n'+fn.code,ctx,{timeout:1000});
 return {call:(...args)=>ctx[name](...args),source:fn};
}
const rows=[];
for(const variant of cases){
 const shell=normalizer(variant.shell,variant.shellName,variant.shellPredicate);
 const player=normalizer(variant.player,variant.playerName,variant.playerPredicate);
 for(const [index,startSeconds] of [[0,0],[1,0],[2,12.5]]){
  const ids=['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc'];
  const request={playlist:ids,index,startSeconds,suggestedQuality:'default'};
  // Object messages bypass shell normalization in the standard widget bridge.
  const objectResult=player.call(request);
  const positional4Result=player.call(shell.call(ids,index,startSeconds,'default'));
  const positional3Result=player.call(shell.call(ids,index,startSeconds));
  const serial=x=>JSON.parse(JSON.stringify(x));
  assert.deepEqual(serial(objectResult),serial(positional4Result));
  assert.deepEqual(serial(objectResult.playlist),ids);
  assert.equal(objectResult.index||0,index);
  assert.equal(objectResult.startSeconds||0,startSeconds);
  const withoutQuality=serial(objectResult);delete withoutQuality.suggestedQuality;
  assert.deepEqual(withoutQuality,serial(positional3Result));
  rows.push({variant:variant.name,input:request,objectResult,positional4Result,positional3Result,equalIncludingLegacyQuality:true,equalDocumentedFields:true});
 }
}
console.log(JSON.stringify({kind:'Exact retrieved provider normalizer experiment; no media playback',conclusion:'playlist object property is retained. Positional forms converge on the same playlist/index/startSeconds. Fourth legacy quality argument retains the field; documentation says quality hint is ignored.',rows},null,2));
