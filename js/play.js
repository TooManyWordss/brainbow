'use strict';
/* ---------- the screens around a puzzle: title, pause, hint check, results ---------- */
/* a game's logo: its glyph on a tilted badge beside the name, stacked in two lines */
function logoHTML(g,cls){
  const w=g.name.split(' '), top=w[0], rest=w.slice(1).join(' ');
  return '<span class="logo'+(cls?' '+cls:'')+'" style="--c:'+g.c+'" role="img" aria-label="'+esc(g.name)+'">'+
    '<span class="lgic">'+glyphSVG(g.id)+'</span>'+
    '<span class="lgtx" aria-hidden="true"><b>'+esc(top)+'</b>'+(rest?'<b>'+esc(rest)+'</b>':'')+'</span></span>';
}
/* five rising bars, filled up to the day's difficulty */
function diffBars(lv){ return '<span class="dbars" aria-hidden="true">'+[0,1,2,3,4].map(i=>'<i class="'+(i<=lv?'on':'')+'"></i>').join('')+'</span>'; }
const ICO={
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  star:'<svg class="star-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2c.45 0 .85.24 1.05.64l2.45 4.96 5.48.8c.9.13 1.26 1.24.6 1.88l-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38l-4.96 2.58c-.8.42-1.75-.26-1.6-1.16l.94-5.46-3.96-3.86c-.66-.64-.3-1.75.6-1.88l5.48-.8 2.45-4.96c.2-.4.6-.64 1.05-.64z"/><path class="star-sh" d="M12 12.6l5.62-2.96-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38V12.6z" fill="#D97700" opacity=".38"/><path class="star-hi" d="M12 3.3l-2.1 4.28-4.72.69 3.4 3.31L12 10.6l.95-5.75L12 3.3z" fill="#FFFDE0" opacity=".78"/><path class="star-glint" d="M11.6 4.7c-.25 0-.48.14-.6.38l-1.32 2.68c-.1.2-.28.34-.5.38l-1.95.29c-.38.05-.46.57-.12.74l2.14 1.08c.46.23.98-.12.96-.63l.04-1.52 1.72-2.66c.16-.25-.02-.74-.37-.74z" fill="#FFFFFF" opacity=".9"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/></svg>'
};
const whenLabel=()=>isToday()?'Today':fmtDay(playDate,{month:'short',day:'numeric'});
const avgTime=id=>{ const h=S.hist[id]; return h&&h.n?h.t/h.n:null; };

if(typeof onAct==='function'){
  onAct({
    unmuteplay:()=>{
      S.prefs=S.prefs||{};
      S.prefs.sound=true;
      save();
      if(typeof unlockAudio==='function') unlockAudio();
      sfx('tap');
      drawIntro();
      toast('Sound turned on');
    }
  });
}

function drawIntro(){
  const g=curGame, lv=diffLv(), sc=dayDone(playDate)[g.id], best=S.best[g.id], avg=avgTime(g.id);
  $('#gbody').innerHTML='<div class="intro">'+
    '<div class="itop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.back+'</button>'+
      '<span class="ichip">'+esc(whenLabel())+'</span></div>'+
    '<div class="ihero"><div class="imark" role="img" aria-label="'+esc(g.name)+'">'+wordmarkSVG(g.id,g.name)+'</div>'+
      '<div class="imeta"><span class="idiff">'+diffBars(lv)+DIFFS[lv].n+'</span></div>'+
      '<p class="igoal">'+esc(HOWTO[g.id].goal)+'</p>'+
      (sc!=null?'<div class="isolved"><span>Solved '+(isToday()?'today':'that day')+' · <span class="num">'+sc+'</span> pts</span></div>':'')+'</div>'+
    '<div class="ibtns">'+
      replayButtonHTML(sc)+
      (sc!=null?solButtonHTML(g.id):'')+
      '<button class="btn block iline" data-act="howto">How to play</button>'+
      practiceRowHTML(g.id)+
      (best!=null?'<div class="ibest">Your best <b class="num">'+best+'</b>'+(avg!=null?' · average time <b class="num">'+fmtT(avg)+'</b>':'')+'</div>':'')+
    '</div></div>';
  focusMain();
}
/* the title screen's main button: one try a day, more with Plus */
function replayButtonHTML(sc){
  const play=label=>'<button class="btn primary block ibig" data-act="play">'+ICO.play+label+'</button>';
  if(sc==null) return play('Play puzzle');
  if(S.premium) return play('Play again · score stays '+sc);
  return shopMode()!=='none'?'<button class="btn primary block ibig" data-act="paywall">Play again with Plus</button>'
    :'<p class="iplus">Playing again is part of Brainbow Plus</p>';
}
/* keyboard focus moves onto the new screen's main button (it stays behind the overlay otherwise) */
function focusMain(){ const b=$('#gbody .ibig'); if(b) b.focus({preventScroll:true}); }

/* the board is hidden while paused, so a pause can't be used to think for free */
function drawPause(){
  const ov=$('#gameovl'); let p=$('#pausescr'); if(p) p.remove();
  p=document.createElement('div'); p.id='pausescr'; p.className='pausescr'; p.setAttribute('role','dialog'); p.setAttribute('aria-label','Puzzle paused');
  p.innerHTML='<div class="pzin">'+
    '<h2 class="ptitle">Paused</h2><div class="ptime num">'+ICO.clock+fmtT(gElapsed())+'</div>'+
    '<div class="ibtns" style="margin-top:32px">'+
      '<button class="btn primary block ibig" data-act="resume">'+ICO.play+'Resume</button>'+
      '<button class="btn block iline" data-act="howto">How to play</button>'+
      '<button class="btn block iline quiet" data-act="closegame">Leave</button></div>'+
    '</div>';
  ov.appendChild(p); ov.classList.add('pscreen');
  const r=p.querySelector('[data-act="resume"]'); if(r) r.focus({preventScroll:true});
}

function openHintAsk(){
  const can=S.coins>=HINT_COST;
  openSheet('<div class="hask" style="--c:'+curGame.c+'">'+
    '<div class="hbulb" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg></div>'+
    '<b>'+(can?'Use a hint?':'Not enough gold')+'</b>'+
    '<p class="muted">'+(can?'You have ':'A hint costs '+HINT_COST+'. You have ')+'<b class="num">'+S.coins.toLocaleString()+'</b> gold.</p>'+
    (can?'<button class="btn primary block" data-act="usehint" aria-label="Use a hint for '+HINT_COST+' gold">Use hint<span class="hcost2" aria-hidden="true"><span class="coinic"></span>'+HINT_COST+'</span></button>'
        :'<button class="btn primary block" data-act="usehint">'+(shopMode()==='none'?'How to earn gold':'Get gold')+'</button>')+
    '<button class="btn ghost block" data-act="closesheet">Keep playing</button></div>',
    {center:true,onClose:()=>{ pendingHint=null; gResume(); }});
}

/* asks before a reset: it cannot be undone, so the sheet says what goes and offers a clear way out */
function openResetAsk(board){
  openSheet('<div class="hask" style="--c:'+curGame.c+'">'+
    '<div class="hbulb" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/></svg></div>'+
    '<b>Reset this puzzle?</b>'+
    '<p class="muted">'+(board?'This board goes back to how it started.':'The puzzle starts again from the beginning.')+' The clock keeps running.</p>'+
    '<button class="btn primary block" data-act="gresetgo">Reset puzzle</button>'+
    '<button class="btn ghost block" data-act="closesheet">Keep playing</button></div>',
    {center:true,onClose:()=>gResume()});
}

/* results: the score leads, a bar shows how much came from solving and from speed, then time, gold and a streak that moved */
function drawResult(R){
  closeSheet(); /* a hint or how-to sheet left open never sits on top of the results */
  const g=curGame, st=R.score>=90?3:R.score>=60?2:1;
  const isFirst=R.isFirstSolve!==false;
  const head=R.failed||R.score<20?'Round over':st===3?'Brilliant!':st===2?'Nicely done!':'Solved!';
  const newBest=R.prevBest>0&&R.score>R.prevBest;
  const ptsSub=R.failed?'Not counted':!isFirst?'Replay · your first score stays'
    :newBest?'points · <b>New best</b>':R.prevBest>R.score?'points · Best <b class="num">'+R.prevBest+'</b>':'points';
  /* beating your own average is worth saying; being slower just shows the average */
  const under=R.prevAvg!=null&&!R.failed?Math.floor(R.prevAvg-R.secs):0;
  const timeSub=R.prevAvg==null?'First solve':under>=1?(under<100?under+'s':fmtT(under))+' under avg':'Avg '+fmtT(R.prevAvg);
  /* the day's first solve is the one that moves the streak */
  const streakUp=isFirst&&!R.failed&&isToday()&&S.streakLast===todayStr()&&S.today.ids.length===1;
  const goldSub=R.failed?'Needs a solve':!isFirst?'None on replays'
    :(R.hints?R.hints+' hint'+(R.hints>1?'s':'')+' used':S.premium?'2× with Plus':'No hints');
  const body=$('#gbody'); resetBody(body); gHint(null);
  body.innerHTML='<div class="result">'+
    '<div class="itop rtop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.close+'</button>'+
      '<div class="rname"><b>'+esc(g.name)+'</b><span>'+(isToday()?'':esc(whenLabel())+' · ')+DIFFS[diffLv()].n+'</span></div></div>'+
    '<div class="rhero">'+
      '<h2 class="rhead">'+head+'</h2>'+
      (R.sub?'<div class="rsub">'+esc(R.sub)+'</div>':'')+
      '<b class="rscore num" id="rscore">'+R.score+'</b>'+
      '<div class="rpts">'+ptsSub+'</div></div>'+
    '<div class="rbar">'+
      '<i style="--v:'+(R.skillPts/SKILL_MAX).toFixed(3)+'"></i><i style="--v:'+(R.speedPts/SPEED_MAX).toFixed(3)+'"></i>'+
      '<span>Solving <b class="num">'+R.skillPts+'</b>/'+SKILL_MAX+'</span><span>Speed <b class="num">'+R.speedPts+'</b>/'+SPEED_MAX+'</span></div>'+
    '<div class="rstats">'+
        '<div class="rst"><span>Time</span><b class="num">'+fmtT(R.secs)+'</b><small>'+timeSub+'</small></div>'+
        '<div class="rst"><span>Gold</span><b class="num"><span class="coinic" aria-hidden="true"></span><i class="sn plus" id="rgold">'+R.reward+'</i></b><small>'+goldSub+'</small></div>'+
        (streakUp?'<div class="rst streak"><span>Streak</span><b class="num">'+FLAME.svg()+'<i class="sn">'+S.streakN+'</i></b><small>'+(R.usedStreakFreeze?'Freeze used':S.streakN>1?'days in a row':'Day one')+'</small></div>':'')+
    '</div>'+
      (R.offline&&R.pointsDelta>0?'<div class="rnote">Played offline, so it does not count for Ranks</div>':'')+
    '<div class="ibtns">'+
      '<button class="btn primary block ibig" data-act="closegame">Continue</button>'+
      (R.failed?'':solButtonHTML(g.id))+
      (S.premium?'<button class="btn block iline" data-act="replay" data-g="'+g.id+'">Play again</button>':'')+
    '</div>'+
  '</div>';
  $('#gameovl').scrollTop=0; focusMain();
  countUp($('#rscore'),R.score,750);
  if(streakUp) streakMoment(body.querySelector('.result'),S.streakN,!!R.usedStreakFreeze);
  if(st>=2||R.justCompletedSpectrum) burst(st===3||R.justCompletedSpectrum?60:34);
  const tune=R.failed||R.score<20?'over':st===3?'win':'solved';
  if(reducedMotion()){
    sfx(tune);
  } else {
    gLater(()=>sfx(tune),260);
    /* gold pays out: the coin spins while the amount counts up */
    if(R.reward>0){ const n=$('#rgold'); n.textContent=0;
      gLater(()=>{ sfx('coin'); MOTION.coin(n.parentNode.querySelector('.coinic')); countUp(n,R.reward,500); },780); }
  }
}
