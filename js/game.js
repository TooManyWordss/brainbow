'use strict';
/* ---------- game flow ---------- */
let curGame=null, gSession=0;
/* {id,date,intel,at}: the puzzle that was just solved for the first time that day, until Today has shown it lighting up */
let justLit=null;
/* Where the open puzzle is: 'intro' (title screen), 'play', 'done' (results) or 'off' (closed). */
let gStage='off';
/* ---------- the play clock ----------
   Pausing stops the clock, every puzzle timer and every animation on the board. gNow() is a clock
   that does not move while paused, so timed puzzles can use it instead of Date.now(). */
let gPaused=false, gPauseAt=0, gPausedMs=0, gStartAt=0, gClockI=null, gHints=0, gRound=null;
const gNow=()=>Date.now()-gPausedMs-(gPaused?Date.now()-gPauseAt:0);
const gElapsed=()=>Math.max(0,(gNow()-gStartAt)/1000);
const fmtT=s=>{ s=Math.max(0,Math.floor(s)); return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); };
/* Timers tied to the open puzzle: they are dropped when it closes or another one opens,
   and they hold still while the puzzle is paused. */
const gTimers=new Set();
const gCleanups=new Set();
let _clearPendingFocus=null;
function armT(t){ t.due=Date.now()+t.rem; t.h=setTimeout(()=>{ gTimers.delete(t); if(t.s===gSession) t.fn(); },t.rem); }
function gLater(fn,ms){ const t={fn,s:gSession,rem:ms||0,due:0,h:null}; gTimers.add(t); if(!gPaused) armT(t); return t; }
function gCancel(t){ if(!t) return; clearTimeout(t.h); gTimers.delete(t); }
function gClean(fn){ if(typeof fn==='function') gCleanups.add(fn); return fn; }
function gOn(target,type,fn,opts){
  if(!target||!target.addEventListener) return ()=>{};
  target.addEventListener(type,fn,opts);
  const off=()=>{ try{ target.removeEventListener(type,fn,opts); }catch(_){} gCleanups.delete(off); };
  gCleanups.add(off);
  return off;
}
function newSession(){
  cancelGesture();
  gSession++;
  gTimers.forEach(t=>clearTimeout(t.h)); gTimers.clear();
  if(gCleanups.size){ const fns=[...gCleanups]; gCleanups.clear(); fns.forEach(fn=>{ try{ fn(); }catch(_){} }); }
  if(_clearPendingFocus) _clearPendingFocus();
}
/* The clock beside the level: bold while the solve still earns full speed points, quieter once they start to fade.
   Tap Rush and Trail Mix show a timer of their own on the board, so the bar stays without one there. */
const OWN_TIMER=['catch','trail'];
function tickClock(){
  const c=$('#gclock'); if(!c||!curGame) return;
  const s=gElapsed(), t=fmtT(s); if(c.textContent!==t) c.textContent=t;
  c.classList.toggle('late',speedOf(curGame.id,s,diffLv())<1);
}
function startClock(){ clearInterval(gClockI); gClockI=null; if($('#gclock')){ tickClock(); gClockI=setInterval(tickClock,250); } }
function stopClock(){ clearInterval(gClockI); gClockI=null; }
function gPause(withScreen){
  if(gStage!=='play'||gPaused) return false;
  cancelGesture(); gPaused=true; gPauseAt=Date.now();
  stopClock();
  gTimers.forEach(t=>{ clearTimeout(t.h); t.rem=Math.max(0,t.due-Date.now()); });
  $('#gameovl').classList.add('paused'); tickClock();
  if(withScreen) drawPause();
  return true;
}
function gResume(){
  if(!gPaused) return;
  gPausedMs+=Date.now()-gPauseAt; gPaused=false;
  $('#gameovl').classList.remove('paused','pscreen');
  const p=$('#pausescr'); if(p){ p.remove(); const pb=$('#playbar .pbtn'); if(pb) pb.focus({preventScroll:true}); } /* focus was on Resume */
  gTimers.forEach(armT);
  if(gStage==='play') startClock(); else tickClock();
}
/* Puzzles come from a seeded generator, so a given day + game + difficulty is always the same puzzle
   (that is what lets you go back and play an earlier day). */
let rngS=null;
function seedRng(str){ let h=1779033703^str.length; for(let i=0;i<str.length;i++){ h=Math.imul(h^str.charCodeAt(i),3432918353); h=h<<13|h>>>19; } rngS=h>>>0; }
function rand(){ if(rngS===null) return Math.random();
  rngS=(rngS+0x6D2B79F5)|0; let t=Math.imul(rngS^rngS>>>15,1|rngS); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
const rnd=n=>Math.floor(rand()*n);
const pick=a=>a[rnd(a.length)];
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
/* a fixed order of a list (the same on every day and device), stepped through n items a day,
   so a word or city doesn't come back until the whole list has been seen */
function daily(arr,n,salt){
  let h=0; for(let i=0;i<salt.length;i++) h=Math.imul(h^salt.charCodeAt(i),2654435761);
  const r=()=>{ h=h+0x6D2B79F5|0; let t=Math.imul(h^h>>>15,1|h); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  if(!a.length) return a;
  const s=((dayNo()*n)%a.length+a.length)%a.length;
  return Array.from({length:Math.min(n,a.length)},(_,i)=>a[(s+i)%a.length]);
}
/* pick a per-difficulty value: byDiff([easy,medium,hard,super,omega]) */
/* whole days since 1970 for the puzzle date: games with a stored set of puzzles step through it one a day */
const dayNo=()=>Math.round(Date.parse(playDate+'T00:00:00Z')/864e5);
const byDiff=arr=>arr[diffLv()];
const _rmMq=(typeof window!=='undefined'&&window.matchMedia)?matchMedia('(prefers-reduced-motion: reduce)'):null;
const reducedMotion=()=>!!(_rmMq&&_rmMq.matches);

/* shared puzzle UI pieces */
/* the round shows cleanly in the play bar ("2 / 5" + compact dots) instead of cluttering the board */
function renderRoundBar(){
  const r=$('#pround'); if(!r) return;
  /* the level always shows while playing, so a tougher day explains itself */
  const tier=gStage==='play'&&curGame&&DIFFS[diffLv()]?'<span class="ptier">'+DIFFS[diffLv()].n+'</span>':'';
  /* one puzzle per difficulty: the bar shows the level only, never a round count */
  /* hidden from screen readers: the pill is a live region and would read out every second */
  r.hidden=!tier; r.innerHTML=tier+(tier&&!OWN_TIMER.includes(curGame.id)?'<span class="gclk num" id="gclock" aria-hidden="true">'+fmtT(gElapsed())+'</span>':'');
}
function pips(cur,n){ gRound=n>1?[Math.min(cur+1,n),n]:null; renderRoundBar(); return ''; }
/* the bar under each board: only the game's own action buttons (Hint lives in the top bar) */
function gBar(left,right){
  const list=[].concat(left||[],right||[]);
  if(!list.length) return '';
  const b=x=>'<button class="abtn" data-r="'+x[0]+'"'+(x[2]?' disabled':'')+'>'+x[1]+'</button>';
  return '<div class="abar">'+list.map(b).join('')+'</div>'; }
function gMsg(msg,kind){ return '<div class="gmsg'+(kind?' '+kind:'')+'" role="status">'+(msg?'<span class="a-fade">'+msg+'</span>':'')+'</div>'; }
function burst(n){
  if(reducedMotion()) return;
  const box=document.createElement('div'); box.className='confetti'; box.setAttribute('aria-hidden','true');
  const cols=['#FF4B4B','#FF922B','#FFD43B','#2FBF71','#0FB9B1','#2D8CFF','#7C5CFF','#F04D98']; let h='';
  for(let i=0;i<(n||48);i++){ const a=Math.random()*Math.PI*2, d=85+Math.random()*165;
    h+='<i style="background:'+cols[i%8]+';--x:'+(Math.cos(a)*d).toFixed(0)+'px;--y:'+(Math.sin(a)*d-95).toFixed(0)+'px;--r:'+(Math.random()*720-360).toFixed(0)+'deg;--d:'+(1+Math.random()*.75).toFixed(2)+'s"></i>'; }
  box.innerHTML=h; document.body.appendChild(box); setTimeout(()=>box.remove(),2100);
}
/* Short "stage cleared" card between rounds — snappy 580ms auto-advance, or tap/Enter/Space after 160ms to continue immediately. */
function stageClear(title,sub,next,ms){
  const c=document.createElement('div'); c.className='clear';
  c.innerHTML='<div class="cbox" role="status"><div class="cbig">'+title+'</div>'+(sub?'<div class="cpts num">'+sub+'</div>':'')+'</div>';
  $('#gameovl').appendChild(c); sfx('good');
  let done=false, canTap=false, t1=null, t2=null, offKey=null;
  const finish=()=>{ if(done) return; done=true; gCancel(t1); gCancel(t2); if(offKey) offKey(); c.remove(); next(); };
  t1=gLater(()=>{ canTap=true; },160);
  c.onpointerdown=e=>{ if(canTap&&e.button===0){ e.preventDefault(); finish(); } };
  c.onclick=()=>{ if(canTap) finish(); };
  offKey=gOn(document,'keydown',e=>{ if(canTap&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); e.stopPropagation(); finish(); } },true);
  t2=gLater(finish,ms||580);
}
function clearFx(){ document.querySelectorAll('.clear,.confetti,.dragghost').forEach(e=>e.remove()); }

/* ---------- drag & drop (mouse + touch) ----------
   Games redraw with innerHTML, so everything is delegated on the game body.
   gDrag(el,{src,drop,onDrop,ghost}) — src/drop are selectors; onDrop(data,target) gets a copy of the
   source's dataset and the drop target under the pointer (or null). Taps still reach el.onclick.
   One gesture at a time: a second finger is ignored, and pausing or leaving the puzzle cancels it. */
let dragSwallow=false, dragSwallowT=null, gestureStop=null;
/* the click a drag ends with must not count as a tap. A touch can deliver it a moment after the
   release, so it stays armed until the next press (whose own click is real) or a short timeout. */
document.addEventListener('click',e=>{ if(dragSwallow){ dragSwallow=false; e.stopPropagation(); e.preventDefault(); } },true);
/* a new press or key also ends a gesture whose release never arrived */
document.addEventListener('pointerdown',e=>{ if(!e.isPrimary) return; cancelGesture(); dragSwallow=false; },true);
document.addEventListener('keydown',()=>{ dragSwallow=false; },true);
function swallowClick(){ dragSwallow=true; clearTimeout(dragSwallowT); dragSwallowT=setTimeout(()=>{ dragSwallow=false; },600); }
function cancelGesture(){ if(gestureStop) gestureStop(); }
/* Pointer listeners for one gesture: only this pointer's events, removed again by the returned stop().
   Attach non-passive touchmove ONLY while a gesture is active so normal scrolling stays on the compositor thread. */
function trackPointer(id,move,up,cancel){
  const mv=ev=>{ if(ev.pointerId===id) move(ev); }, u=ev=>{ if(ev.pointerId===id) up(ev); }, c=ev=>{ if(ev.pointerId===id) cancel(ev); };
  const tm=ev=>{ if(gestureStop&&ev.cancelable) ev.preventDefault(); };
  window.addEventListener('pointermove',mv,{passive:false}); window.addEventListener('pointerup',u); window.addEventListener('pointercancel',c);
  document.addEventListener('touchmove',tm,{passive:false});
  return ()=>{ window.removeEventListener('pointermove',mv,{passive:false}); window.removeEventListener('pointerup',u); window.removeEventListener('pointercancel',c); document.removeEventListener('touchmove',tm,{passive:false}); };
}
/* Hold the pointer on the board itself. Games redraw under the finger, and iOS stops delivering a touch
   whose element was removed — the drag would freeze and never end. */
function holdPointer(el,id){ try{ el.setPointerCapture(id); }catch(_){ /* pointer already gone */ } }
function releasePointer(el,id){ try{ if(el&&el.hasPointerCapture&&el.hasPointerCapture(id)) el.releasePointerCapture(id); }catch(_){} }
/* optional: hover:false skips the .dropover cell highlight; touchLift (px) lifts touch ghost above the thumb;
   threshold (px) overrides drag start distance; onStart(data,s) when drag begins; onMove(data,x,y) on move; onEnd() when stopped before onDrop */
function gDrag(el,o){
  el.onpointerdown=e=>{
    if(e.button>0||!e.isPrimary||gPaused) return;
    const s=e.target.closest(o.src); if(!s||!el.contains(s)||s.disabled) return;
    const x0=e.clientX, y0=e.clientY, ses=gSession, data=Object.assign({},s.dataset), ov=$('#gameovl');
    const isTouch=e.pointerType==='touch';
    const lift=(isTouch && o.touchLift)?o.touchLift:0;
    const thresh=o.threshold!=null?o.threshold:(isTouch?10:6);
    let ghost=null, gx=0, gy=0, over=null, px=x0, py=y0, edgeRaf=0, moveRaf=0, captured=false;
    const hitY=y=>y-lift;
    const target=(x,y)=>{ const t=document.elementFromPoint(x,hitY(y)); const d=t&&t.closest(o.drop); return d&&el.contains(d)?d:null; };
    const hover=()=>{ if(o.hover===false) return; const t=target(px,py); if(t!==over){ if(over) over.classList.remove('dropover'); over=t; if(over) over.classList.add('dropover'); } };
    const begin=()=>{
      if(gPaused||!s.isConnected) return false; /* the board was redrawn or paused before the drag got going */
      const r=s.getBoundingClientRect();
      if(o.ghost){
        const g=o.ghost(s,data,x0,y0,lift);
        if(!g) return false;
        ghost=g.node; gx=g.ox; gy=g.oy;
      } else {
        ghost=s.cloneNode(true); ghost.removeAttribute('id');
        ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; gx=x0-r.left; gy=y0-r.top+lift;
      }
      ghost.classList.add('dragghost'); ghost.classList.remove('a-pop','a-slide','a-flip','shake'); ghost.setAttribute('aria-hidden','true');
      ov.appendChild(ghost); s.classList.add('dragsrc'); el.classList.add('dragging'); sfx('tap');
      if(o.onStart) o.onStart(data,s);
      /* only now: capturing on press would send a plain tap's click to the board instead of the button */
      holdPointer(el,e.pointerId); captured=true;
      return true;
    };
    const paintMove=()=>{
      moveRaf=0; if(!ghost) return;
      /* read hit-test BEFORE writing transform to avoid forced sync layout */
      hover();
      if(o.onMove) o.onMove(data,px,hitY(py));
      ghost.style.transform='translate3d('+(px-gx)+'px,'+(py-gy)+'px,0)';
      if(!edgeRaf) edgeRaf=requestAnimationFrame(edge);
    };
    /* near the top or bottom edge the puzzle scrolls, so a target below the fold can still be reached */
    const edge=()=>{ edgeRaf=0; if(!ghost) return;
      const r=ov.getBoundingClientRect(), E=60, d=py<r.top+E?py-(r.top+E):py>r.bottom-E?py-(r.bottom-E):0; if(!d) return;
      const top=ov.scrollTop; ov.scrollTop=top+Math.sign(d)*Math.max(2,Math.min(16,Math.abs(d)/3));
      if(ov.scrollTop!==top){ hover(); if(o.onMove) o.onMove(data,px,hitY(py)); edgeRaf=requestAnimationFrame(edge); } };
    const stop=drop=>{
      untrack(); gestureStop=null; cancelAnimationFrame(edgeRaf); cancelAnimationFrame(moveRaf); edgeRaf=0; moveRaf=0;
      if(captured){ releasePointer(el,e.pointerId); captured=false; }
      if(!ghost) return;
      ghost.remove(); ghost=null; s.classList.remove('dragsrc'); el.classList.remove('dragging'); if(over) over.classList.remove('dropover');
      swallowClick();
      if(o.onEnd) o.onEnd();
      if(drop && ses===gSession){
        const hit=target(px,py);
        if(!hit && o.onTapFallback && Math.hypot(px-x0,py-y0)<28) o.onTapFallback(data,s);
        else o.onDrop(data,hit,px,hitY(py));
      }
    };
    const untrack=trackPointer(e.pointerId,ev=>{
      if(ses!==gSession) return stop(false);
      px=ev.clientX; py=ev.clientY;
      if(!ghost){ if(Math.hypot(px-x0,py-y0)<thresh) return; if(!begin()) return stop(false); }
      ev.preventDefault();
      if(!moveRaf) moveRaf=requestAnimationFrame(paintMove);
    },ev=>{ px=ev.clientX; py=ev.clientY; stop(true); },()=>stop(false));
    gestureStop=()=>stop(false);
  };
}
/* Trace mode: press on a cell and slide across others; onCell(cellEl,first) fires for each new cell,
   optional onEnd(moved, startCell) fires on release. Only swallows click when the finger actually dragged to another cell. */
function gTrace(el,sel,onCell,onEnd){
  el.onpointerdown=e=>{
    if(e.button>0||!e.isPrimary||gPaused) return;
    const c=e.target.closest(sel); if(!c||!el.contains(c)) return;
    const ses=gSession; let last=c.dataset.rc, moved=false, traceRaf=0, lx=e.clientX, ly=e.clientY;
    holdPointer(el,e.pointerId); /* before onCell, which may update the cell under the finger */
    onCell(c,true);
    const flushHit=()=>{
      traceRaf=0; if(ses!==gSession) return;
      const t=document.elementFromPoint(lx,ly); const d=t&&t.closest(sel);
      if(d&&el.contains(d)&&d.dataset.rc!==last){ moved=true; last=d.dataset.rc; onCell(d,false); }
    };
    const stop=()=>{
      cancelAnimationFrame(traceRaf); traceRaf=0;
      untrack(); gestureStop=null; releasePointer(el,e.pointerId);
      if(moved) swallowClick();
      if(onEnd && ses===gSession) onEnd(moved,c);
    };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return stop();
      ev.preventDefault(); lx=ev.clientX; ly=ev.clientY;
      if(!traceRaf) traceRaf=requestAnimationFrame(flushHit); },stop,stop);
    gestureStop=stop;
  };
}
/* a fresh game body: no handlers left over from the last puzzle (some games also set pointer/input/key handlers) */
function resetBody(body){ ['onclick','onpointerdown','onpointerup','onpointercancel','onpointerleave','onpointermove','onkeydown','oninput','onfocusin','onfocusout','onsubmit'].forEach(k=>{ body[k]=null; }); }

/* ---------- hints (cost gold) ----------
   Each game registers gHint(fn). fn() returns a function that reveals the hint, or a string / null
   when no hint applies right now (nothing is charged then). */
const HINT_COST=5;
let hintFn=null, pendingHint=null;
/* ---------- Reset: every game has one, in the same place (top bar, next to Hint) ----------
   A game with its own board reset (Reset / Restart / Clear / Start over) has that one pressed, so earlier rounds are kept;
   any other game starts the same puzzle again from the beginning. The clock keeps running and paid hints stay spent. */
function gResetTarget(){ return $('#gbody').querySelector('.abtn[data-r="reset"],.abtn[data-r="clear"]'); }
function askReset(){
  if(!curGame||gStage!=='play'||gPaused) return;
  const t=gResetTarget();
  if(t&&t.disabled){ toast('Nothing to reset yet'); return; }
  gPause(false); openResetAsk(!!t);
}
function doReset(){
  const g=curGame; closeSheet(); /* closing resumes the clock */
  if(!g||gStage!=='play') return;
  const t=gResetTarget();
  if(t){ if(!t.disabled) t.click(); }
  else {
    const body=$('#gbody'); newSession(); clearFx();
    seedRng(curPuzzleSeed||(playDate+'|'+g.id+'|'+diffLv()));
    gRound=null; renderRoundBar(); resetBody(body); body.innerHTML=''; gHint(null);
    IMPL[g.id](body, curPuzzleData||undefined); startClock(); $('#gameovl').scrollTop=0; MOTION.board();
  }
  MOTION.icon('reset');
  sfx('tap'); toast('Puzzle reset');
}
function gHint(fn){ hintFn=fn; const b=$('#phint'); if(b) b.hidden=!fn; }
/* asking for a hint pauses the clock and asks first; the gold is only taken on "Use hint" */
function useHint(){
  if(!hintFn||!curGame||gStage!=='play'||gPaused) return;
  const r=hintFn();
  if(typeof r!=='function'){ toast(r||'No hint needed right now'); return; }
  if(practice){ gHints++; r(); return; } /* free while practising */
  pendingHint=r; gPause(false);
  openHintAsk();
}
let hintToasted=false;
function takeHint(){
  const r=pendingHint; pendingHint=null; if(!r||!curGame) return closeSheet();
  if(S.coins<HINT_COST){ closeSheet(); gPause(false); openGold({onClose:gResume}); return; }
  S.coins-=HINT_COST; gHints++; S.updated=Date.now();
  if(typeof ensureFreezeRefill==='function') ensureFreezeRefill();
  if(typeof queueSyncEvent==='function') queueSyncEvent('hint_spent',{playDate,gameId:curGame.id,cost:HINT_COST}); else save();
  renderHeader();
  hintToasted=false;
  closeSheet(); r(); MOTION.icon('hint');
  if(!hintToasted) toast('Hint used · −'+HINT_COST+' gold');
}
/* show a hint message in the game's status line and make matching elements glow */
function hintShow(el,msg,sel){
  const m=el.querySelector('.gmsg');
  if(m){ m.className='gmsg hint'; m.innerHTML='<span class="a-fade"><svg class="hbulbi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>'+msg+'</span>'; }
  else if(msg){ hintToasted=true; toast(msg); }
  if(sel) el.querySelectorAll(sel).forEach(x=>x.classList.add('hintglow'));
}

/* time spent playing counts towards the day it happens on (for the activity calendar) */
let playT0=null;
function flushTime(){ if(playT0===null||playT0<0){ playT0=null; return; } const s=Math.min(1800,(Date.now()-playT0)/1000); playT0=null;
  if(s>1){ const d=todayStr(); S.time[d]=Math.round((S.time[d]!=null?S.time[d]:Object.keys(dayDone(d)).length*120)+s);
    if(typeof queueSyncEvent==='function') queueSyncEvent('time_logged',{playDate:d,seconds:Math.round(s)}); else save(); } }
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(playT0!==null){ flushTime(); playT0=-1; } } else if(playT0===-1) playT0=Date.now(); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden) gPause(false); else if(gStage==='play'&&gPaused&&!pendingHint&&$('#sheetwrap').hidden&&!$('#pausescr')) gResume(); });
/* Opening a puzzle shows its intro screen first (How to play / Play puzzle); "Play puzzle" starts the clock. */
function openGame(id){
  if(id==='?'){ const b=dayBoard(playDate); id=b[Math.floor(Math.random()*b.length)].id; }
  /* Globe Drop builds its world map once: do it while the intro screen is up, not on Play */
  if(id==='globe'&&typeof globeGL==='function'&&typeof requestIdleCallback==='function') requestIdleCallback(()=>{ try{ globeGL()||globeMap(); }catch(_){} },{timeout:1200});
  const g=GAMES.find(x=>x.id===id); if(!g) return;
  if(typeof onLeaveLeaderboard==='function') onLeaveLeaderboard();
  closeSheet(); toastOff(); newSession(); stopClock(); clearFx(); curGame=g; practice=null;
  flushTime();
  const dailyEntry=(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.get)?DAILY_FEED.get(playDate,id):null;
  curDiff=(dailyEntry&&Number.isInteger(dailyEntry.level))?dailyEntry.level:dayDiff(playDate,id);
  curPuzzleId=(dailyEntry&&dailyEntry.puzzleId)||null;
  curPuzzleSeed=(dailyEntry&&dailyEntry.seed)||null;
  curPuzzleData=(dailyEntry&&dailyEntry.puzzle)||null;
  gStage='intro'; gPaused=false; gRound=null;
  const ov=$('#gameovl'); ov.classList.remove('paused','pscreen'); ov.style.setProperty('--c',g.c);
  ov.hidden=false; ov.setAttribute('aria-label',g.name); document.body.style.overflow='hidden';
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=true; }); /* keyboard and screen readers stay inside the puzzle */
  $('#playbar').hidden=true; renderRoundBar(); gHint(null);
  resetBody($('#gbody'));
  drawIntro(); ov.scrollTop=0;
}
function startPlay(){
  const g=curGame; if(!g) return;
  closeSheet(); newSession(); clearFx();
  const dailyEntry=(!practice&&typeof DAILY_FEED!=='undefined'&&DAILY_FEED.get)?DAILY_FEED.get(playDate,g.id):null;
  if(dailyEntry){
    if(Number.isInteger(dailyEntry.level)) curDiff=dailyEntry.level;
    curPuzzleId=dailyEntry.puzzleId||null;
    curPuzzleSeed=dailyEntry.seed||null;
    curPuzzleData=dailyEntry.puzzle||null;
  }
  gStage='play'; gPaused=false; gPausedMs=0; gHints=0; gRound=null; gStartAt=gNow(); renderRoundBar();
  seedRng(curPuzzleSeed||(playDate+'|'+g.id+'|'+diffLv()));
  playT0=Date.now();
  if(!practice&&typeof openPlayTicket==='function') openPlayTicket(g.id,playDate);
  $('#playbar').hidden=false;
  const body=$('#gbody'); resetBody(body); body.innerHTML='';
  gHint(null);
  IMPL[g.id](body, curPuzzleData||undefined);
  startClock(); $('#gameovl').scrollTop=0; MOTION.board();
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function closeGame(){ const id=curGame&&curGame.id; if(gStage==='play'&&id) REPORT.count('game_quit',id); if(typeof takePlayTicket==='function') takePlayTicket(); flushTime(); newSession(); stopClock(); clearFx(); closeSheet(); gStage='off'; gPaused=false;
  practice=null;
  const ov=$('#gameovl'); ov.hidden=true; ov.classList.remove('paused','pscreen'); const p=$('#pausescr'); if(p) p.remove();
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=false; });
  document.body.style.overflow=''; $('#gbody').innerHTML=''; resetBody($('#gbody')); gRound=null; renderRoundBar(); gHint(null); curGame=null;
  if(typeof applyPendingDayRollover==='function') applyPendingDayRollover();
  renderView();
  if(typeof cur!=='undefined'&&cur==='live'&&typeof onEnterLeaderboard==='function') onEnterLeaderboard();
  /* keyboard focus lands on this puzzle's tile instead of falling back to the top of the page */
  const t=id&&$('#view [data-act="open"][data-g="'+id+'"]'); if(t) t.focus({preventScroll:true}); }
function finishGame(score,secs){
  score=Math.max(0,Math.min(100,Math.round(score)));
  const g=curGame; if(!g) return {reward:0,gains:{},isFirstSolve:false,pointsDelta:0,justCompletedSpectrum:false,usedStreakFreeze:false};
  const ticket=typeof takePlayTicket==='function'?takePlayTicket():null, offline=!!ticket&&!ticket.ok;
  flushTime();
  const h=S.hist[g.id]=S.hist[g.id]||{n:0,t:0}; h.n++; h.t+=Math.round(secs||0);
  S.best[g.id]=Math.max(S.best[g.id]||0,score);
  const dd=S.days[playDate]=S.days[playDate]||{};
  const prevDayScore=dd[g.id];
  const isFirstSolve=prevDayScore==null;
  const specBefore=dailySpectrumCount(playDate);
  /* the first solve of a puzzle on a day lights it: Today plays the "spectrum ignition" for it on return (js/motion.js) */
  if(isFirstSolve){ S.solved++; justLit={id:g.id,date:playDate,intel:g.intel,at:Date.now()}; }
  dd[g.id]=Math.max(dd[g.id]||0,score);
  const justCompletedSpectrum=isFirstSolve&&specBefore===PLAYABLE.length-1&&dailySpectrumCount(playDate)===PLAYABLE.length;
  const today=todayStr();
  let usedStreakFreeze=false;
  /* only today's puzzles count towards today's list and the streak */
  if(playDate===today){
    const t=freshToday(); if(!t.ids.includes(g.id)) t.ids.push(g.id);
    if(S.streakLast!==today){
      if(S.streakLast===addDays(today,-1)){
        S.streakN+=1;
      } else if(S.streakLast===addDays(today,-2) && (S.streakFreezes||0)>0){
        S.streakFreezes-=1;
        if(!Array.isArray(S.frozenDates)) S.frozenDates=[];
        const missed=addDays(today,-1);
        if(!S.frozenDates.includes(missed)) S.frozenDates.push(missed);
        S.streakN+=1;
        usedStreakFreeze=true;
      } else {
        S.streakN=1;
      }
      S.streakLast=today;
    }
  }
  const dlv=diffLv();
  const baseGold=sc=>Math.round((Math.round(sc/10)+3)*DIFFS[dlv].gold)*(S.premium?2:1);
  const pointsDelta=isFirstSolve?score:Math.max(0,score-prevDayScore);
  S.replays=S.replays||{};
  const dayReplays=S.replays[playDate]=S.replays[playDate]||{};
  const paidReplays=dayReplays[g.id]||0;
  let reward=0;
  if(isFirstSolve){
    reward=baseGold(score);
  } else if(paidReplays<2&&score>0){
    const deltaGold=score>prevDayScore?Math.max(0,baseGold(score)-baseGold(prevDayScore)):0;
    const practiceGold=Math.max(1,Math.round(baseGold(score)*0.25));
    reward=Math.max(deltaGold,practiceGold);
    dayReplays[g.id]=paidReplays+1;
  } else {
    reward=score>prevDayScore?Math.max(0,baseGold(score)-baseGold(prevDayScore)):0;
  }
  /* intelligence points and skill mastery for every intelligence this game trains */
  S.intelPerf=S.intelPerf||{};
  const w=gameIntels(g), gains={};
  Object.keys(w).forEach(k=>{
    const weight=w[k], dw=weight*(1+dlv*0.1);
    const p=S.intelPerf[k]=S.intelPerf[k]||{sum:0,count:0};
    const before=intelLevel(S.xp[k],p);
    let add=0;
    if(isFirstSolve){
      add=xpGain(score,dlv,weight);
      S.xp[k]=(S.xp[k]||0)+add;
      p.sum+=score*dw;
      p.count+=dw;
    } else if(score>prevDayScore){
      add=Math.max(0,xpGain(score,dlv,weight)-xpGain(prevDayScore,dlv,weight));
      S.xp[k]=(S.xp[k]||0)+add;
      p.sum+=(score-prevDayScore)*dw;
    }
    gains[k]={add,before,after:intelLevel(S.xp[k],p)};
  });
  S.coins+=reward; S.points+=pointsDelta; S.updated=Date.now();
  recomputeIQ();
  if(typeof ensureFreezeRefill==='function') ensureFreezeRefill();
  if(typeof queueSyncEvent==='function'){
    const evPayload={playDate,gameId:g.id,score,durationSec:Math.round(secs||0),hintsUsed:gHints};
    if(curPuzzleId) evPayload.puzzleId=curPuzzleId;
    if(ticket) evPayload.playId=ticket.id;
    queueSyncEvent('run_completed',evPayload);
    /* what this solve should add to Ranks: shown there until the server has confirmed it (never sent) */
    const ev=S.syncQueue[S.syncQueue.length-1];
    if(ticket&&ticket.ok&&ev&&ev.type==='run_completed'){ ev.rank=isRanked(playDate,g.id)?pointsDelta:0; storeLocal(); }
  } else {
    save();
  }
  renderHeader();
  return {reward,gains,isFirstSolve,pointsDelta,justCompletedSpectrum,usedStreakFreeze,offline};
}

/* counting score on the results screen */
function countUp(el,to,ms){
  if(!el) return; if(reducedMotion()||!(ms>0)){ el.textContent=to; return; }
  let t0=null, done=false, last=-1, rafId=0; const s=gSession;
  let guard=null;
  const f=t=>{
    if(s!==gSession||done) return;
    if(t0===null) t0=t;
    const k=Math.max(0,Math.min(1,(t-t0)/ms));
    const v=Math.round(to*(1-Math.pow(1-k,3)));
    if(v!==last){ last=v; el.textContent=v; }
    if(k<1) rafId=requestAnimationFrame(f);
    else { done=true; gCancel(guard); }
  };
  rafId=requestAnimationFrame(f);
  guard=gLater(()=>{ done=true; cancelAnimationFrame(rafId); el.textContent=to; },ms+150); /* guarantees the final value even if frames are throttled */
}
/* the results screen itself is drawn in play.js (drawResult) */
/* Solving well earns up to 70 points and speed up to 30 more, shared out by how well it was solved, so rushing a bad answer gains nothing.
   Seconds for full speed points, Easy to Omega; they fade to none at three times that. */
const SKILL_MAX=70, SPEED_MAX=30;
const SPEED_SECS={
  ripple:[25,50,100,130,170], link:[10,15,20,28,32], anagram:[45,65,90,120,150], tumble:[15,25,40,50,60], locks:[15,20,30,45,65],
  forge:[20,35,55,75,100], path:[15,25,40,60,85], pairs:[80,90,105,120,135], rotate:[35,45,60,66,70], odd:[45,60,70,85,95],
  pipes:[15,30,50,70,95], globe:[150,170,190,210,240], chain:[40,50,65,80,100], stack:[40,60,80,100,130], spill:[30,40,50,60,75],
  safari:[45,90,150,220,300], slip:[30,60,100,160,240], plots:[70,95,120,150,210], catnap:[20,40,70,120,180], loop:[30,60,100,150,210],
  bee:[10,20,35,60,90]
};
const gPts=p=>'+'+Math.round(p*SKILL_MAX/100)+' pts';
/* 1 = full speed points, 0 = none */
function speedOf(id,secs,lv){ const t=(SPEED_SECS[id]||[])[lv]; return t?Math.max(0,Math.min(1,(3*t-secs)/(2*t))):1; }
/* score: how well it was solved, 0-100. speed: only for games that time themselves (0-1), the rest use the clock */
function showResult(score,sub,speed){
  const g=curGame; if(!g||gStage!=='play') return;
  const secs=gElapsed();
  const well=Math.max(0,Math.min(100,score))/100, skillPts=Math.round(well*SKILL_MAX), speedPts=Math.round(well*SPEED_MAX*(speed!=null?Math.max(0,Math.min(1,speed)):speedOf(g.id,secs,diffLv())));
  score=skillPts+speedPts; stopClock(); gResume();
  newSession(); /* the puzzle's own timers must not draw over the results */
  if(practice){ flushTime(); gStage='done'; $('#playbar').hidden=true; drawPracticeResult(well>0?score:0,sub,secs); return; }
  const before=perfByType()[g.intel], prevBest=S.best[g.id]||0, prevAvg=S.hist[g.id]&&S.hist[g.id].n?S.hist[g.id].t/S.hist[g.id].n:null;
  /* nothing solved at all: no gold, no lit day, no streak — the player just gets to try again */
  const failed=well<=0;
  if(failed) flushTime();
  const {reward,gains,isFirstSolve,pointsDelta,justCompletedSpectrum,usedStreakFreeze,offline}=failed?{reward:0,gains:{},isFirstSolve:false,pointsDelta:0,justCompletedSpectrum:false,usedStreakFreeze:false}:finishGame(score,secs);
  gStage='done'; $('#playbar').hidden=true;
  const resultData={score:Math.max(0,Math.min(100,Math.round(score))),sub,secs,skillPts,speedPts,reward,before,after:perfByType()[g.intel],prevBest,prevAvg,hints:gHints,gains,isFirstSolve,pointsDelta,justCompletedSpectrum,usedStreakFreeze,offline:!!offline,gameId:g.id,date:playDate,diff:diffLv(),failed};
  if(typeof window!=='undefined') window._lastResult=resultData;
  drawResult(resultData);
}

/* ---------- game implementations, shared generators & graders ---------- */
let curPuzzleId=null, curPuzzleSeed=null, curPuzzleData=null;
let practice=null; /* {lv} while a practice puzzle is up (js/practice.js) */
const IMPL={}, GEN={}, GRADE={};

/* Games redraw their board after each move, which drops keyboard focus to <body>.
   After a key press inside a puzzle, put focus back on the same control (matched by its data-* attributes),
   or on the control that now sits in the same place. */
(function(){
  let pending=null;
  _clearPendingFocus=()=>{ pending=null; };
  const ok=n=>n&&!n.disabled&&n.tabIndex>=0&&!n.closest('[hidden]');
  const sig=n=>n.tagName.toLowerCase()+[...n.attributes].filter(a=>a.name.startsWith('data-')).map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('');
  function restore(){
    const p=pending; pending=null;
    const body=$('#gbody'), a=document.activeElement; if(!p||!body||$('#gameovl').hidden) return;
    if(a&&a!==document.body&&document.contains(a)) return;
    let n=null; try{ n=[...body.querySelectorAll(p.sel)].find(ok); }catch(e){}
    if(!n){ const all=[...body.querySelectorAll('button,[tabindex="0"]')].filter(ok); n=all[Math.min(p.idx,all.length-1)]; }
    if(n) n.focus({preventScroll:true});
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ') return;
    const t=e.target, body=$('#gbody'); if(!body||!t||!t.closest||!body.contains(t)||t.tagName==='INPUT'||t.tagName==='TEXTAREA') return;
    const all=[...body.querySelectorAll('button,[tabindex="0"]')].filter(ok);
    pending={sel:sig(t),idx:Math.max(0,all.indexOf(t))};
    setTimeout(restore,0);
  },true);
  document.addEventListener('keyup',e=>{ if(pending&&(e.key===' '||e.key==='Enter')) setTimeout(restore,0); },true);
})();
