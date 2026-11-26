'use strict';
/* ---------- boot ---------- */
freshToday();
const h=location.hash.replace('#','');
cur = VIEWS.includes(h)?h:'daily';
renderNav(); renderHeader(); renderView();
initSync();
