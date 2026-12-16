'use strict';
/* ---------- boot ---------- */
freshToday();
const h=location.hash.replace('#','');
cur = VIEWS.includes(h)?h:'daily';
renderNav(); renderHeader(); renderView(true);
initSync();
/* first launch: the "Introducing Brainbow" scroll story (js/views/intro.js), skippable, replayable from the header and Profile */
if(!S.prefs.seenIntro && typeof openIntro==='function') openIntro({first:true});
