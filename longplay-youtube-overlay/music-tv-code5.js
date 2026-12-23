/** Temporary, anonymous aggregate-only Code 5 observation. */
const OPENS_AT=Date.parse('2026-12-23T16:19:00.000Z'),CLOSED_AT=Date.parse('2026-12-23T16:49:00.000Z');
const WINDOW_MS=30*60*1000, PULSE_MS=5*60*1000, MAX_REPORTS=64;
const ALLOWED_ORIGIN='https://music-tesla-bottom8.onrender.com';
const BUCKETS=['0-29','30-59','60-119','120+','unknown'];
const STATES=[-1,0,1,2,3,5,null];
const zero=()=>Array(BUCKETS.length*2*2*STATES.length*2).fill(0);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

export function createMusicTvCode5({now=Date.now,start=OPENS_AT,until=CLOSED_AT,origin=ALLOWED_ORIGIN,log=console.log,setTimer=setTimeout,clearTimer=clearTimeout}={}){
  const opens=start,valid=Number.isFinite(opens)&&Number.isFinite(until)&&until>opens&&until-opens<=WINDOW_MS;
  let matrix=zero(),total=0,saturated=false,closed=false,started=false,timer=null;
  const on=at=>valid&&at>=opens&&at<until&&!closed;
  function summary(phase){
    const rows=[];
    for(const [b,bucket] of BUCKETS.entries())for(let v=0;v<2;v++)for(let g=0;g<2;g++)for(const [s,state] of STATES.entries())for(let a=0;a<2;a++){
      const n=matrix[((((b*2+v)*2+g)*STATES.length+s)*2)+a];
      if(n)rows.push({b:bucket,v:!!v,g:!!g,s:state,a:!!a,n});
    }
    try{log('NEXUS_TV_DIAG_AGGREGATE_V1',JSON.stringify({phase,total,saturated,rows}))}catch{}
  }
  function finish(){
    if(closed)return;
    closed=true;
    if(timer!==null)clearTimer(timer);
    timer=null;
    summary('final');
    matrix=zero();total=0;saturated=false;
  }
  function schedule(){
    const at=now();
    if(!valid||at>=until||at<opens)return;
    const delay=Math.min(PULSE_MS,until-at);
    timer=setTimer(()=>{
      timer=null;
      if(now()>=until){finish();return}
      summary('checkpoint');
      schedule();
    },delay);
    timer?.unref?.();
  }
  function begin(){if(started||!on(now()))return;started=true;summary('start');schedule()}
  const atBoot=now();
  if(on(atBoot))begin();
  else if(valid&&atBoot<opens&&opens-atBoot<=WINDOW_MS){
    timer=setTimer(begin,opens-atBoot);timer?.unref?.();
  }
  function read(raw){
    if(typeof raw!=='string'||raw.length>160)return null;
    const row=JSON.parse(raw);
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==5||!['b','v','g','s','a'].every(k=>own(row,k)))return null;
    const b=BUCKETS.indexOf(row.b),s=STATES.indexOf(row.s);
    if(b<0||s<0||typeof row.v!=='boolean'||typeof row.g!=='boolean'||typeof row.a!=='boolean')return null;
    if(JSON.stringify({b:row.b,v:row.v,g:row.g,s:row.s,a:row.a})!==raw)return null;
    return ((((b*2+Number(row.v))*2+Number(row.g))*STATES.length+s)*2)+Number(row.a);
  }
  function accept(raw){
    if(!on(now()))return;
    begin();
    if(total>=MAX_REPORTS){saturated=true;return}
    try{const idx=read(raw);if(idx===null)return;++matrix[idx];++total}catch{}
  }
  return {on,accept,origin};
}

export function installMusicTvCode5(app,express,options){
  const diag=createMusicTvCode5(options);
  const parse=express.text({type:'text/plain',limit:160,inflate:false});
  app.post('/api/music-tv-code5',(req,res)=>{
    const done=()=>res.set('Cache-Control','no-store').status(204).end();
    if(!diag.on(Date.now())||req.get('Origin')!==diag.origin||
       (req.get('Sec-Fetch-Site')&&req.get('Sec-Fetch-Site')!=='same-origin')||
       req.originalUrl!=='/api/music-tv-code5'||!/^text\/plain(?:\s*;|$)/i.test(req.get('Content-Type')||''))return done();
    try{parse(req,res,error=>{if(!error)diag.accept(req.body);done()})}catch{done()}
  });
}
