'use strict';
/* ---------- global actions ---------- */
const ACTIONS={
  nav:d=>setView(d.v),
  open:d=>openGame(d.g),
  replay:d=>{ openGame(d.g); startPlay(); },
  play:()=>startPlay(),
  howto:()=>openHowTo(),
  pause:()=>gPause(true),
  resume:()=>gResume(),
  usehint:()=>takeHint(),
  closegame:()=>closeGame(),
  hint:()=>useHint(),
  calm:d=>{ calMonth=addMonths(calMonth+'-01',Number(d.k)).slice(0,7); renderView(); },
  godate:d=>goDate(d.d),
  gold:()=>openGold(),
  paywall:()=>{ closeSheet(); openPaywall(); },
  closesheet:()=>closeSheet(),
  plan:d=>{ payPlan=d.k; openPaywall(); },
  startprem:()=>{ S.premium=true; S.premiumPlan=payPlan; S.updated=Date.now(); save(); syncUp(); closeSheet(); toast('Brainbow Plus is on (demo — nothing charged)'); renderView(); renderHeader(); },
  cancelprem:()=>{ S.premium=false; S.updated=Date.now(); save(); syncUp(); toast('Brainbow Plus ended'); renderView(); },
  demopack:d=>{ S.coins+=Number(d.k); S.updated=Date.now(); save(); syncUp(); renderHeader(); toast('+'+d.k+' gold added (demo purchase)'); if(cur==='profile')renderView(); },
  quiz:()=>openQuiz(),
  qans:d=>{ qa[qi]=Number(d.k); qi++; drawQuiz(); },
  flag:d=>{ S.flag=d.k; S.updated=Date.now(); save(); syncUp(); renderView(); },
  avtab:d=>{ avTab=d.k; refreshAv(); },
  avset:d=>avSet(d.f,d.v),
  avbuy:()=>avBuy(),
  avundo:()=>{ avDraft=Object.assign({},S.avatar); refreshAv(); },
  avrand:()=>avRandom()
};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'); if(!b) return;
  const fn=ACTIONS[b.dataset.act]; if(fn) fn(b.dataset,b);
});
$('#sheetwrap').addEventListener('click',e=>{ if(e.target.id==='sheetwrap') closeSheet(); });
