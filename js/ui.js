'use strict';
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const $$=(s,root)=>Array.from((root||document).querySelectorAll(s));
/* [data-act] buttons: every module adds its own handlers with onAct({name:(dataset,el)=>…}); actions.js routes the clicks */
const ACTIONS={};
function onAct(map){ Object.assign(ACTIONS,map); }
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let toastT=null;
/* one short message at a time. It sits above the tab bar, or at the top while a puzzle, a sheet, sign-in or player set-up is open,
   so it never covers the buttons at the bottom. Longer messages stay a little longer. */
function toast(msg){ const t=$('#toast'); clearTimeout(toastT); t.hidden=true; t.className=!$('#gameovl').hidden||$('#sheetwrap').classList.contains('open')||$('#auth')||$('#setup')?'top':'';
  t.textContent=msg; void t.offsetWidth; t.hidden=false; toastT=setTimeout(toastOff,Math.min(4200,1700+String(msg).length*32)); }
function toastOff(){ const t=$('#toast'); clearTimeout(toastT); if(t.hidden) return; t.classList.add('out'); toastT=setTimeout(()=>{ t.hidden=true; },180); }
/* a player's avatar as a round icon: a snapshot of their 3D avatar (drawn a moment later by AV3D.hydrate) */
function avatarHTML(av,cls,plus){
  const a=migrateAvatar(av), bg=ABGS[a.bg%ABGS.length]||ABGS[0];
  let inner;
  if(AV3D.ok){ const k=AV3D.register(a,'icon'), src=AV3D.cached(a,'icon'); inner='<img class="avimg" alt="" data-avk="'+esc(k)+'"'+(src?' src="'+src+'"':'')+'>'; }
  else inner='<span class="avfb" style="background:'+(AVD.skin[a.skin]||AVD.skin[2])+'"></span>';
  return '<span class="ava '+(cls||'')+(plus?' plus':'')+'" style="--abg:'+bg+'">'+inner+'</span>'; }
