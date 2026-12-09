/* Optional policy for PAUSED -> confirmed ENDED; no playback ownership. */
(()=>{
  'use strict';
  const flag=new URLSearchParams(location.search).get('teslaEndFix');
  if(flag!=='1'&&(flag!==null||!/Tesla/i.test(navigator.userAgent||'')))return;
  let terminalPause=null;
  const valid=s=>s&&Number.isSafeInteger(s.epoch)&&s.epoch>0&&
    /^[A-Za-z0-9_-]{11}$/.test(s.id)&&s.active===true&&s.ended!==true&&
    !s.pausePending&&!s.blocked&&
    Number.isFinite(s.position)&&Number.isFinite(s.duration)&&s.duration>1&&
    s.position>=0&&s.position<=s.duration;
  const same=s=>terminalPause?.epoch===s.epoch&&terminalPause.id===s.id;
  const reset=()=>{terminalPause=null};
  window.TeslaTerminalEndAddon=Object.freeze({
    reset,
    paused(s){
      if(!valid(s)||s.actualState!==2||s.duration-s.position>0.8){reset();return false}
      if(!same(s))reset();
      // Repeated PAUSED callbacks preserve the first qualified pause.
      if(s.wanted===true)terminalPause={epoch:s.epoch,id:s.id,position:s.position};
      return false;
    },
    ended(s){
      if(!valid(s)||!same(s)||s.actualState!==0||
         s.position<terminalPause.position||s.duration-s.position>0.25)return false;
      reset();
      return true;
    }
  });
})();
