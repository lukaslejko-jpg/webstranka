/* Optional guarded port of 3e2a7655's final-0.8s / 80ms handoff.
 * This can end a playing track slightly early; it is not natural-end recovery.
 * Scalar policy only: no player, timers, storage or transport ownership.
 */
(()=>{
  'use strict';
  const flag=new URLSearchParams(location.search).get('teslaEndFix');
  if(flag!=='1'&&(flag!==null||!/Tesla/i.test(navigator.userAgent||'')))return;
  let ticket=null,consumedEpoch=0,observedPlayback=null;
  const valid=s=>s&&Number.isSafeInteger(s.epoch)&&s.epoch>0&&
    /^[A-Za-z0-9_-]{11}$/.test(s.id)&&s.active===true&&s.ended!==true&&
    s.wanted===true&&!s.pausePending&&!s.blocked&&
    Number.isFinite(s.position)&&Number.isFinite(s.duration)&&s.duration>1&&
    s.position>=0&&s.position<=s.duration;
  const nearEnd=s=>s.position>0&&s.duration-s.position<0.8;
  const reset=()=>{ticket=null};
  window.TeslaLegacyHandoffAddon=Object.freeze({
    reset,
    seek(){reset();observedPlayback=null},
    arm(s){
      if(!valid(s)){reset();return false}
      // Also fails closed if this module was installed after a seek near the end.
      if(s.actualState===1&&!nearEnd(s))observedPlayback={epoch:s.epoch,id:s.id};
      if(observedPlayback?.epoch!==s.epoch||observedPlayback.id!==s.id||
         ticket||consumedEpoch===s.epoch||!nearEnd(s)||
         (s.actualState!==1&&s.actualState!==0))return false;
      ticket={epoch:s.epoch,id:s.id,position:s.position};
      return true;
    },
    confirm(s){
      const request=ticket;reset();
      if(!request||!valid(s)||observedPlayback?.epoch!==s.epoch||observedPlayback.id!==s.id||consumedEpoch===s.epoch||
         request.epoch!==s.epoch||request.id!==s.id||s.position<request.position||
         !nearEnd(s)||(s.actualState!==1&&s.actualState!==0))return false;
      consumedEpoch=s.epoch;
      return true;
    }
  });
})();
