'use strict';
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let toastT=null;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{t.hidden=true;},2300); }
function avatarHTML(av,cls,plus){ av=av||{bg:0,face:'🙂',acc:'—'};
  const bg=ABGS[av.bg%ABGS.length]||ABGS[0];
  return '<span class="ava '+(cls||'')+(plus?' plus':'')+'" style="--abg:'+bg+'"><span class="af">'+esc(av.face||'🙂')+'</span>'+(av.acc&&av.acc!=='—'?'<span class="aa">'+esc(av.acc)+'</span>':'')+'</span>'; }
