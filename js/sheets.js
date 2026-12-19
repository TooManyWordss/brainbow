'use strict';
/* ---------- sheets ---------- */
/* openSheet(html, {center, onClose, label}): center = a small dialog in the middle instead of a bottom sheet;
   onClose runs once when this sheet goes away (closed, or replaced by another sheet); label names the dialog for
   screen readers (default: its first heading). Sheets slide up, close with Escape, the backdrop, the close button
   or a swipe down on the handle, keep Tab inside, and hand focus back to whatever opened them. */
let sheetOnClose=null, sheetOpener=null, sheetHideT=null;
const XIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
const sheetFocusables=()=>$$('button:not([disabled]),a[href],input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"])',$('#sheet')).filter(x=>x.getClientRects().length);
function openSheet(html,o){ o=o||{}; const f=sheetOnClose; sheetOnClose=null; if(f) f();
  const w=$('#sheetwrap'), sh=$('#sheet'), fresh=w.hidden||w.classList.contains('closing'), a=document.activeElement;
  clearTimeout(sheetHideT);
  if(fresh) sheetOpener=a;
  /* redrawing the same sheet (a plan or an answer picked) keeps keyboard focus on the same control */
  const same=!fresh&&sh.contains(a)&&a.dataset&&a.dataset.act?'[data-act="'+a.dataset.act+'"]'+(a.dataset.k?'[data-k="'+a.dataset.k+'"]':''):null;
  sh.innerHTML=(o.center?'':'<div class="sgrab" aria-hidden="true"><i></i></div>')+html;
  if(fresh) sh.scrollTop=0;
  const h=sh.querySelector('.shead b,.disp,h1,h2,h3');
  sh.setAttribute('aria-label',o.label||(h&&h.textContent.trim())||'Dialog');
  sh.style.transform=''; w.classList.toggle('center',!!o.center); w.classList.remove('closing','drag');
  w.hidden=false; document.documentElement.classList.add('sheetlock');
  if(fresh){ void w.offsetWidth; w.classList.add('open'); }
  const back=same&&sh.querySelector(same); (back||sh).focus({preventScroll:true});
  sheetOnClose=o.onClose||null; }
function closeSheet(){ const w=$('#sheetwrap'), f=sheetOnClose; sheetOnClose=null;
  if(!w.hidden&&!w.classList.contains('closing')){
    w.classList.remove('open','drag'); w.classList.add('closing'); $('#sheet').style.transform='';
    document.documentElement.classList.remove('sheetlock');
    sheetHideT=setTimeout(hideSheet,matchMedia('(prefers-reduced-motion: reduce)').matches?0:240);
    /* focus goes back to the opener, unless a puzzle has covered it since */
    const op=sheetOpener, ov=$('#gameovl'); sheetOpener=null;
    if(op&&op.isConnected&&op.focus&&(ov.hidden||ov.contains(op))) op.focus({preventScroll:true});
  }
  if(f) f(); }
function hideSheet(){ const w=$('#sheetwrap'); w.hidden=true; w.classList.remove('closing','center'); $('#sheet').innerHTML=''; }
function sheetHead(title){ return '<div class="shead"><b class="disp">'+title+'</b><button class="xbtn" data-act="closesheet" aria-label="Close">'+XIC+'</button></div>'; }
/* Escape closes the top sheet before anything underneath hears it; Tab cycles inside the sheet */
window.addEventListener('keydown',e=>{
  const w=$('#sheetwrap'), sh=$('#sheet'); if(w.hidden||w.classList.contains('closing')) return;
  if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeSheet(); return; }
  if(e.key!=='Tab') return;
  const F=sheetFocusables(), a=document.activeElement;
  if(!F.length){ e.preventDefault(); sh.focus(); return; }
  if(e.shiftKey&&(a===F[0]||a===sh||!sh.contains(a))){ e.preventDefault(); F[F.length-1].focus(); }
  else if(!e.shiftKey&&(a===F[F.length-1]||!sh.contains(a))){ e.preventDefault(); F[0].focus(); }
},true);
/* swipe down to dismiss a bottom sheet: grab the handle or the title row; past 30% of its height, or a quick flick,
   closes it, anything less springs back. Only the grab area blocks scrolling, so long sheets still scroll. */
(function(){
  const w=$('#sheetwrap'), sh=$('#sheet'); let id=null, y0=0, t0=0, dy=0, vy=0, ly=0, lt=0;
  sh.addEventListener('pointerdown',e=>{
    if(id!==null||e.button>0||w.classList.contains('center')||w.classList.contains('closing')) return;
    if(!e.target.closest('.sgrab,.shead')||e.target.closest('button,a,input')) return;
    id=e.pointerId; y0=ly=e.clientY; t0=lt=e.timeStamp; dy=vy=0;
    try{ sh.setPointerCapture(id); }catch(err){}
    w.classList.add('drag');
  });
  sh.addEventListener('pointermove',e=>{ if(e.pointerId!==id) return;
    const dt=e.timeStamp-lt; if(dt>0) vy=vy*.4+((e.clientY-ly)/dt)*.6; ly=e.clientY; lt=e.timeStamp;
    dy=Math.max(0,e.clientY-y0);
    sh.style.transform='translateY('+dy+'px)';
    w.style.setProperty('--dim',String(1-Math.min(1,dy/sh.offsetHeight)));
  });
  const end=e=>{ if(e.pointerId!==id) return; id=null;
    w.classList.remove('drag'); w.style.removeProperty('--dim');
    /* a flick is fast at the moment of release (a pause before letting go cancels it), or one short quick stroke */
    const flick=(e.timeStamp-lt<100&&vy>.5)||(e.timeStamp-t0<250&&dy/Math.max(1,e.timeStamp-t0)>.5);
    if(e.type==='pointerup'&&(dy>sh.offsetHeight*.3||(flick&&dy>12))) closeSheet();
    else sh.style.transform='';
  };
  sh.addEventListener('pointerup',end); sh.addEventListener('pointercancel',end);
})();

let payPlan='annual';
const PERK_ICONS={
  archive:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  freeze:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.3-7.5 9.5-4.4-1.2-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M9.5 12l1.8 1.8 3.5-3.8"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="9" r="4.5"/><path d="M4.5 20c1.6-3 4.3-4.5 7.5-4.5s5.9 1.5 7.5 4.5"/></svg>',
  gold:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M7 4h10l5 8-5 8H7l-5-8z"/><path d="M10 12h4M12 10v4" stroke-linecap="round"/></svg>',
  ring:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4" stroke-dasharray="2 2.4"/></svg>'
};
function planPriceText(k){
  return (typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.billing&&typeof NATIVE.billing.getPlanPrice==='function'&&NATIVE.billing.getPlanPrice(k))||(PLANS[k]&&PLANS[k].price)||'';
}
function packPriceText(p){
  return (typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.billing&&typeof NATIVE.billing.getPackPrice==='function'&&NATIVE.billing.getPackPrice(p.gold))||p.price;
}
function shopPacksHTML(){
  return '<div class="packs">'+GOLD_PACKS.map(p=>'<button class="pack" data-act="demopack" data-k="'+p.gold+'"><span><span class="amt num"><span class="coinic"></span>'+p.gold.toLocaleString()+'</span>'+
    (p.tag?'<span class="tag">'+p.tag+'</span>':'')+'</span><span class="cost num">'+esc(packPriceText(p))+'</span></button>').join('')+'</div>';
}
function openPaywall(){
  const p=PLANS[payPlan], hasStore=!!(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.isNative&&NATIVE.billing&&NATIVE.billing.hasStore);
  openSheet('<div class="stripe"></div>'+
    '<div style="display:flex;justify-content:space-between;align-items:flex-start"><div class="plusmark">brainbow<span class="ptag">Plus</span></div><button class="xbtn" style="margin-top:var(--s3)" data-act="closesheet" aria-label="Close">'+XIC+'</button></div>'+
    '<p class="muted" style="margin:var(--s1) 0 0">For players who want the whole spectrum.</p>'+
    '<ul class="perks">'+
      '<li><span class="pi" style="--c:var(--w4)">'+PERK_ICONS.archive+'</span><span><b>Full 12-month puzzle archive</b><span class="muted small">Replay any past day beyond the 7-day free window.</span></span></li>'+
      '<li><span class="pi" style="--c:var(--w3)">'+PERK_ICONS.freeze+'</span><span><b>2 monthly Streak Freezes</b><span class="muted small">Automatically protect your streak if you miss a day.</span></span></li>'+
      '<li><span class="pi" style="--c:var(--w6)">'+PERK_ICONS.ring+'</span><span><b>All 3D avatar items, 2× gold and spectrum ring</b><span class="muted small">Dress up freely and earn double gold from puzzles.</span></span></li>'+
    '</ul>'+
    '<div class="seg" role="radiogroup" aria-label="Billing">'+
      Object.keys(PLANS).map(k=>'<button role="radio" aria-checked="'+(k===payPlan)+'" class="'+(k===payPlan?'on':'')+'" data-act="plan" data-k="'+k+'">'+PLANS[k].label+(PLANS[k].note?' <span class="off">'+PLANS[k].note+'</span>':'')+'</button>').join('')+
    '</div>'+
    '<div class="priceline"><b class="num">'+esc(planPriceText(payPlan))+'</b> <span class="muted">'+p.per+'</span><div class="muted small">'+p.sub+'</div></div>'+
    '<button class="btn primary block lg" data-act="startprem">Join Brainbow Plus</button>'+
    '<button class="btn ghost block" style="margin-top:var(--s1)" data-act="closesheet">Maybe later</button>'+
    '<button class="btn ghost block" style="margin-top:var(--s1)" data-act="restorepurchases">Restore purchases</button>'+
    '<p class="shnote">'+(hasStore?'Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period.':'Demo membership. No payment is collected and nothing is charged.')+'</p>',{label:'Brainbow Plus'});
}
/* o: openSheet options, e.g. {onClose} so a puzzle can keep its clock stopped while the shop is open */
function openGold(o){
  const hasStore=!!(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.isNative&&NATIVE.billing&&NATIVE.billing.hasStore);
  openSheet(sheetHead('Get gold')+shopPacksHTML()+
  '<p class="shnote" style="text-align:left">'+(hasStore?'Purchases are billed to your app store account. The usual way to earn gold is solving the daily puzzles.':'Demo shop. Tapping a pack adds gold without charging anything. The usual way to earn gold is solving the daily puzzles.')+'</p>'+
  (S.premium?'':'<button class="btn block" style="margin-top:var(--s4)" data-act="paywall">Or earn 2× gold with Brainbow Plus</button>')+
  '<button class="btn ghost block" style="margin-top:var(--s2)" data-act="restorepurchases">Restore purchases</button>',o);
}
onAct({
  restorepurchases:(_,el)=>{
    if(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.billing&&typeof NATIVE.billing.restorePurchases==='function'){
      if(el) el.disabled=true;
      Promise.resolve(NATIVE.billing.restorePurchases()).finally(()=>{ if(el&&el.isConnected) el.disabled=false; });
      return;
    }
    toast(S.premium?'Brainbow Plus is already active on this device':'No previous purchases found on this device');
  }
});
/* quiz */
let qi=0, qa=null;
function openQuiz(){ qi=0; qa={}; drawQuiz(); }
const QLBL=['Strongly disagree','Disagree','Neutral','Agree','Strongly agree'];
function drawQuiz(){
  if(qi>=QS.length){
    const out={}; IORDER.forEach(k=>out[k]=0);
    QS.forEach((q,i)=>{ out[q[0]] += (qa[i]||3); });
    IORDER.forEach(k=>{ out[k]=Math.round((out[k]/10)*100); });
    S.selfEval=out; S.updated=Date.now(); save();
    if(typeof queueSyncEvent==='function') queueSyncEvent('self_eval',{scores:out});
    closeSheet(); setView('daily'); toast('Self-evaluation saved'); return;
  }
  const q=QS[qi];
  openSheet(sheetHead('Self-evaluation')+
    '<div class="prog qprog" role="progressbar" aria-valuemin="0" aria-valuemax="'+QS.length+'" aria-valuenow="'+qi+'" aria-label="Question progress"><i style="width:'+Math.round(qi/QS.length*100)+'%"></i></div>'+
    '<div class="muted small">'+(qi+1)+' of '+QS.length+' · '+INTEL[q[0]].n+'</div>'+
    '<div class="qq">'+q[1]+'</div>'+
    '<div class="qscale">'+[1,2,3,4,5].map(v=>'<button data-act="qans" data-k="'+v+'"><span class="qn" aria-hidden="true">'+v+'</span>'+QLBL[v-1]+'</button>').join('')+'</div>');
}
