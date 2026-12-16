'use strict';
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const $$=(s,root)=>Array.from((root||document).querySelectorAll(s));
/* [data-act] buttons: every module adds its own handlers with onAct({name:(dataset,el)=>…}); actions.js routes the clicks */
const ACTIONS={};
function onAct(map){ Object.assign(ACTIONS,map); }
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let toastT=null;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>{t.hidden=true;},2300); }
/* a player's avatar as a round icon: a snapshot of their 3D avatar (drawn a moment later by AV3D.hydrate) */
function avatarHTML(av,cls,plus){
  const a=migrateAvatar(av), bg=ABGS[a.bg%ABGS.length]||ABGS[0];
  let inner;
  if(AV3D.ok){ const k=AV3D.register(a,'icon'), src=AV3D.cached(a,'icon'); inner='<img class="avimg" alt="" data-avk="'+esc(k)+'"'+(src?' src="'+src+'"':'')+'>'; }
  else inner='<span class="avfb" style="background:'+(AVD.skin[a.skin]||AVD.skin[2])+'"></span>';
  return '<span class="ava '+(cls||'')+(plus?' plus':'')+'" style="--abg:'+bg+'">'+inner+'</span>'; }
