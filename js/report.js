'use strict';
/* ---------- crash reports and usage counts ----------
   Loaded first, so a crash anywhere in the app is caught. Reports go to our own API (POST /v1/telemetry) and show up
   in /admin. They carry the error text, where it happened and the app version: no name, email, account or address.
   Usage is plain counting (app opened, puzzle left early, sign-up opened, share), never tied to a player.
   Local development (http://localhost) sends nothing unless localStorage 'brainbow_report' is '1'. */
const REPORT=(()=>{
  const MAX_ERRORS=10, seen=new Set();
  let events=[], errors=[], timer=0, sentErrors=0;
  const off=()=>{
    if(location.protocol!=='http:'||!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return false;
    try{ return localStorage.getItem('brainbow_report')!=='1'; }catch(e){ return true; }
  };
  /* noise that is not ours: browser extensions, and errors a browser hides the details of */
  const ignore=(msg,stack)=>!msg||/^Script error\.?$|ResizeObserver loop/i.test(msg)||/(chrome|moz|safari(-web)?)-extension:/i.test(stack||'');
  function place(){
    try{
      const v=typeof cur!=='undefined'?cur:'boot', g=typeof curGame!=='undefined'&&curGame?curGame.id:'';
      return g?v+' > '+g+' ('+gStage+', '+playDate+', level '+curDiff+')':v;
    }catch(e){ return 'boot'; }
  }
  function flush(leaving){
    clearTimeout(timer); timer=0;
    if(!events.length&&!errors.length) return;
    if(off()||typeof apiBase!=='function'||!apiBase()){ events=[]; errors=[]; return; }
    if(navigator.onLine===false) return;
    const body={}; if(events.length) body.events=events.splice(0,20); if(errors.length) body.errors=errors.splice(0,5);
    try{ REST_CLOUD.req('/v1/telemetry',{method:'POST',noAuth:true,keepalive:!!leaving,body}).catch(()=>{}); }catch(e){}
  }
  function soon(ms){ if(!timer) timer=setTimeout(flush,ms); }
  function count(name,detail){
    if(events.length>=20) return;
    events.push(detail?{name,detail}:{name}); soon(5000);
  }
  function error(err,where){
    const msg=String((err&&err.message)||err||'').slice(0,500), stack=String((err&&err.stack)||'').slice(0,4000);
    if(ignore(msg,stack)) return;
    const key=msg+'|'+stack.slice(0,300);
    if(seen.has(key)||sentErrors>=MAX_ERRORS) return;
    seen.add(key); sentErrors++;
    errors.push({message:msg,stack,place:((where?where+' ':'')+place()).slice(0,200)}); soon(1500);
  }
  window.addEventListener('error',e=>{
    if(e.target&&e.target!==window){ const u=e.target.src||e.target.href; if(u&&e.target.tagName==='SCRIPT'&&u.indexOf(location.origin)===0) error({message:'Could not load '+u},'load'); return; }
    error(e.error||{message:e.message,stack:(e.filename||'')+':'+e.lineno+':'+e.colno});
  },true);
  window.addEventListener('unhandledrejection',e=>{
    const r=e.reason;
    /* our own network refusals ({code,message}) are handled where they matter; being offline is not a crash */
    if(r&&typeof r==='object'&&!(r instanceof Error)&&r.code) return;
    if(r&&r.name==='AbortError') return;
    error(r,'promise');
  });
  window.addEventListener('pagehide',()=>flush(true));
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) flush(true); });
  window.addEventListener('online',()=>soon(2000));
  return {count,error,flush};
})();
