'use strict';
/* ---------- global actions ---------- */
onAct({
  nav:d=>setView(d.v),
  open:(d,el)=>{ const at=MOTION.markAt(el); sfx('open'); openGame(d.g); MOTION.markFrom(at); },
  replay:d=>{ sfx('start'); openGame(d.g); startPlay(); },
  play:()=>{ sfx('start'); startPlay(); },
  howto:()=>openHowTo(),
  pause:()=>{ sfx('pause'); gPause(true); },
  resume:()=>{ sfx('resume'); gResume(); },
  usehint:()=>takeHint(),
  closegame:()=>closeGame(),
  /* the play bar's X pauses first (the pause screen has Leave), so a stray tap never throws a run away */
  exitplay:()=>{ if(gStage==='play'&&!gPaused){ sfx('pause'); gPause(true); } else if(gStage!=='play') closeGame(); },
  hint:()=>useHint(),
  greset:()=>askReset(),
  gresetgo:()=>doReset(),
  calm:d=>{ calMonth=addMonths(calMonth+'-01',Number(d.k)).slice(0,7); renderView(); },
  godate:d=>goDate(d.d),
  gold:()=>openGold(),
  paywall:()=>{ closeSheet(); openPaywall(); },
  closesheet:()=>closeSheet(),
  plan:d=>{ payPlan=d.k; openPaywall(); },
  quiz:()=>openQuiz(),
  qans:d=>{ qa[qi]=Number(d.k); qi++; drawQuiz(); },
  flag:d=>{ S.flag=d.k; S.updated=Date.now(); save(); syncUp();
    if(typeof queueSyncEvent==='function') queueSyncEvent('profile_updated',{countryFlag:d.k});
    renderView(); },
  avedit:()=>{ avEdit=true; avCam='full'; sfx('tap'); renderView(); },
  avclose:()=>avCloseStudio(),
  avmode:d=>setAvMode(d.k),
  avfocus:d=>setAvFocus(d.k),
  avtab:d=>{ if(d.k!=='presets'&&!AV_SECT[d.k]) return; avTab=d.k; avCam=AV_TAB_CAM[avTab]||'full'; refreshAv();
    /* the tab strip stays pinned while scrolling a long list: show the new list from its start */
    const ed=$('#aved'); if(ed){ const t=ed.getBoundingClientRect().top; if(t<0) window.scrollBy(0,t); } },
  avset:d=>avSet(d.f,d.v),
  avpreset:d=>avPreset(d.k),
  avstyle:()=>{ const next=avDraft&&avDraft.style==='clay'?'ink':'clay'; avSet('style',next); },
  avwave:()=>{ AV3D.viewer.wave(); sfx('tap'); },
  avbuy:()=>avBuy(),
  avundo:()=>{ avDraft=Object.assign({},S.avatar); refreshAv(); },
  avrand:()=>avRandom()
});
/* These swap the whole puzzle screen. A quick second tap would land on whatever the new screen puts
   under the finger (Next → Play puzzle, skipping the title), so a repeat within a moment is ignored. */
const SWAPS=['open','replay','play','closegame','resume'];
let swapAt=0;
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]'); if(!b||b.disabled) return;
  const fn=ACTIONS[b.dataset.act]; if(!fn) return;
  if(SWAPS.includes(b.dataset.act)){ if(e.timeStamp-swapAt<350) return; swapAt=e.timeStamp; }
  fn(b.dataset,b);
});
$('#sheetwrap').addEventListener('click',e=>{ if(e.target.id==='sheetwrap') closeSheet(); });
/* Escape in a puzzle pauses (or resumes) play and leaves the title and results screens.
   Open sheets handle their own Escape first (sheets.js). */
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented||!$('#sheetwrap').hidden) return;
  /* Escape also closes the Avatar Studio (unless the player is typing somewhere) */
  if($('#gameovl').hidden){
    if(cur==='profile'&&avEdit&&!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||'')){ e.preventDefault(); avCloseStudio(); }
    return;
  }
  e.preventDefault();
  if(gStage==='play'){ if(gPaused) gResume(); else gPause(true); return; }
  closeGame();
});
