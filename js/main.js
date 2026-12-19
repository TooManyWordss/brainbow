'use strict';
/* ---------- boot ---------- */
freshToday();
const h=location.hash.replace('#','');
cur = VIEWS.includes(h)?h:'daily';
renderNav(); renderHeader(); renderView(true);
initSync();
if(typeof WORD_DICT!=='undefined'&&WORD_DICT.syncLearned) WORD_DICT.syncLearned().catch(()=>{});
/* first launch: the "Introducing Brainbow" scroll story (js/views/intro.js), skippable, replayable from the header and Profile */
if(!S.prefs.seenIntro && typeof openIntro==='function') openIntro({first:true});
else if(!S.prefs.seenAuth && !(typeof REST_CLOUD!=='undefined'&&REST_CLOUD.getToken()) && typeof openAuth==='function') openAuth({mode:'signup',afterIntro:true});
