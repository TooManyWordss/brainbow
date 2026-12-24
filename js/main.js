'use strict';
/* ---------- boot ---------- */
freshToday();
const h=location.hash.replace('#','');
cur = VIEWS.includes(h)?h:'daily';
renderNav(); renderHeader(); renderView(true);
initSync();
REPORT.count('app_open');
if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.boot) DAILY_FEED.boot();
if(typeof WORD_DICT!=='undefined'&&WORD_DICT.syncLearned) WORD_DICT.syncLearned().catch(()=>{});
/* Stage 0: local midnight day rollover checks (foreground resume, window focus, pageshow, 1-min tick) */
if(typeof checkDayRollover==='function'){
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) checkDayRollover(); });
  window.addEventListener('focus',()=>{ checkDayRollover(); });
  window.addEventListener('pageshow',()=>{ checkDayRollover(); });
  setInterval(()=>{ if(!document.hidden) checkDayRollover(); },60000);
}
/* first launch: the "Introducing Brainbow" scroll story (js/views/intro.js), skippable, replayable from the header and Profile */
if(!S.prefs.seenIntro && typeof openIntro==='function') openIntro({first:true});
else if(!S.prefs.seenAuth && !(typeof REST_CLOUD!=='undefined'&&REST_CLOUD.getToken()) && typeof openAuth==='function') openAuth({mode:'signup',afterIntro:true});
