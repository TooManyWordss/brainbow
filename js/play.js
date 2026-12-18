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
const AUDIO_GAMES=new Set(['pitch','echo','beat']);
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
  const g=curGame, I=INTEL[g.intel], lv=diffLv(), sc=dayDone(playDate)[g.id], best=S.best[g.id], avg=avgTime(g.id);
  const mutedAudio=AUDIO_GAMES.has(g.id)&&S.prefs&&S.prefs.sound===false;
  $('#gbody').innerHTML='<div class="intro">'+
    '<div class="itop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.back+'</button>'+
      '<span class="ichip">'+esc(whenLabel())+'</span></div>'+
    '<div class="ihero">'+logoHTML(g,'xl')+
      '<div class="imeta"><span>'+esc(I.n)+'</span><span class="idiff">'+diffBars(lv)+DIFFS[lv].n+'</span></div>'+
      '<p class="igoal">'+esc(HOWTO[g.id].goal)+'</p>'+
      (mutedAudio?'<div class="isolved" role="status" style="flex-wrap:wrap;justify-content:center;gap:8px 10px;border-radius:16px;padding:8px 14px;border-color:rgba(255,255,255,.38);max-width:340px"><span style="white-space:normal">Sound is muted. This puzzle uses audio.</span><button class="btn sm" data-act="unmuteplay" style="background:#fff;color:var(--c);border-color:transparent;box-shadow:0 2px 0 rgba(0,0,0,.22);min-height:32px;padding:4px 12px;font-weight:800">Turn sound on</button></div>':'')+
      (sc!=null?'<div class="isolved"><span class="istars" aria-hidden="true">'+[0,1,2].map(i=>ICO.star.replace('<svg','<svg class="'+(i<(sc>=90?3:sc>=60?2:1)?'on':'')+'"')).join('')+'</span><span>Solved '+(isToday()?'today':'that day')+' · <span class="num">'+sc+'</span> pts</span></div>':'')+'</div>'+
    '<div class="ibtns">'+
      '<button class="btn primary block ibig" data-act="play">'+ICO.play+(sc!=null?'Play again':'Play puzzle')+'</button>'+
      '<button class="btn block iline" data-act="howto">How to play</button>'+
      (best!=null?'<div class="ibest">Your best <b class="num">'+best+'</b>'+(avg!=null?' · average time <b class="num">'+fmtT(avg)+'</b>':'')+'</div>':'')+
    '</div></div>';
  focusMain();
}
/* keyboard focus moves onto the new screen's main button (it stays behind the overlay otherwise) */
function focusMain(){ const b=$('#gbody .ibig'); if(b) b.focus({preventScroll:true}); }

/* the board is hidden while paused, so a pause can't be used to think for free */
function drawPause(){
  const ov=$('#gameovl'); let p=$('#pausescr'); if(p) p.remove();
  p=document.createElement('div'); p.id='pausescr'; p.className='pausescr'; p.setAttribute('role','dialog'); p.setAttribute('aria-label','Puzzle paused');
  p.innerHTML='<div class="pzin">'+
    '<h2 class="ptitle">Paused</h2><div class="ptime num">'+ICO.clock+fmtT(gElapsed())+'</div>'+
    '<div class="pava">'+avatarHTML(S.avatar,'big',S.premium)+'</div>'+
    '<p class="pmsg">The clock has stopped. Your board is waiting right where you left it.</p>'+
    '<div class="ibtns">'+
      '<button class="btn primary block ibig" data-act="resume">'+ICO.play+'Resume</button>'+
      '<button class="btn block iline" data-act="howto">How to play</button>'+
      '<button class="btn block iline quiet" data-act="closegame">Leave puzzle</button></div>'+
    '<p class="pnote">Leaving loses this attempt.</p></div>';
  ov.appendChild(p); ov.classList.add('pscreen'); AV3D.hydrate();
  const r=p.querySelector('[data-act="resume"]'); if(r) r.focus({preventScroll:true});
}

function openHintAsk(){
  const can=S.coins>=HINT_COST;
  openSheet('<div class="hask" style="--c:'+curGame.c+'">'+
    '<div class="hbulb" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg></div>'+
    '<b class="disp">Need a nudge?</b>'+
    '<p class="muted">A hint shows you the next step. The clock is stopped while you decide.</p>'+
    (can?'<button class="btn primary block" data-act="usehint" aria-label="Use a hint for '+HINT_COST+' gold">Use hint<span class="hcost2" aria-hidden="true"><span class="coinic"></span>'+HINT_COST+'</span></button>'
        :'<button class="btn primary block" data-act="usehint">Get gold</button>')+
    '<button class="btn ghost block" data-act="closesheet">Keep trying</button>'+
    '<p class="muted small">You have <b class="num">'+S.coins+'</b> gold</p></div>',
    {center:true,onClose:()=>{ pendingHint=null; gResume(); }});
}

/* results: stars, one stat bar with the intelligence gain, and the day's prism with this puzzle lighting up */
function drawResult(R){
  closeSheet(); /* a hint or how-to sheet left open never sits on top of the results */
  const g=curGame, st=R.score>=90?3:R.score>=60?2:1, done=dayDone(playDate);
  const idx=GAMES.indexOf(g), next=GAMES.slice(idx+1).concat(GAMES.slice(0,idx)).find(x=>done[x.id]==null);
  const N=GAMES.length, nLit=GAMES.filter(x=>done[x.id]!=null).length, today=isToday();
  /* finishGame sets justLit on the first solve of this puzzle that day: then its segment ignites here */
  const fresh=typeof justLit!=='undefined'&&!!justLit&&justLit.id===g.id&&justLit.date===playDate;
  const isFirst=R.isFirstSolve!==false;
  const specCount=typeof dailySpectrumCount==='function'?dailySpectrumCount(playDate):0;
  const head=st===3?'Brilliant!':st===2?'Nicely done!':'Solved!';
  const newBest=R.prevBest>0&&R.score>R.prevBest;
  const ptsSub=isFirst?(newBest?'<span class="rbest">New best</span>':'Best '+Math.max(R.prevBest,R.score))
    :(R.pointsDelta>0?'+'+R.pointsDelta+' rank pts':'Practice replay');
  const goldSub=R.reward===0?'Daily replay cap'
    :(R.hints?R.hints+' hint'+(R.hints>1?'s':'')+' used':S.premium?'2× with Plus':'No hints');
  const segs=SPECTRUM.flatMap(k=>GAMES.filter(x=>x.intel===k).map((x,j)=>{
    const c=[j?'':'gs',done[x.id]!=null?'on':'',x===g?'me'+(fresh?' lit':''):''].filter(Boolean).join(' ');
    return '<i'+(c?' class="'+c+'"':'')+' style="--gc:'+x.c+'"></i>'; })).join('');
  const cap=nLit===N?'<b>Full rainbow complete!</b> All '+N+' puzzles solved '+(today?'today':'that day')+'.'
    :R.justCompletedSpectrum?'<b>Daily Spectrum complete!</b> All 8 intelligences trained'+(today?' today':'')+'! '+nLit+' of '+N+' solved.'
    :fresh?'<b>'+esc(g.name)+'</b> earned '+st+' gold '+(st===1?'star':'stars')+' · '+specCount+'/8 intelligences trained'
    :R.pointsDelta>0?'<b>'+esc(g.name)+'</b> raised your daily best by +'+R.pointsDelta+' rank pts.'
    :'Practice replay. Beat your daily best to raise your rank.';
  const body=$('#gbody'); resetBody(body); gHint(null);
  body.innerHTML='<div class="result">'+
    '<div class="itop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.close+'</button>'+
      '<span class="ichip">'+esc(whenLabel())+' · '+DIFFS[diffLv()].n+'</span></div>'+
    '<div class="rhero">'+logoHTML(g,'sm')+
      '<div class="stars" role="img" aria-label="'+st+' of 3 stars">'+[0,1,2].map(i=>'<span class="'+(i<st?'on':'')+'" style="--sd:'+(0.28+i*0.16)+'s;animation-delay:'+(0.28+i*0.16)+'s">'+ICO.star+(i<st?'<i class="sp sp1" aria-hidden="true"></i><i class="sp sp2" aria-hidden="true"></i>':'')+'</span>').join('')+'</div>'+
      '<h2 class="rhead">'+head+'</h2>'+
      (R.sub?'<div class="rsub">'+esc(R.sub)+'</div>':'')+'</div>'+
    '<div class="rpanel">'+
      '<div class="rstats">'+
        '<div class="rst pts"><span>Points</span><b class="num" id="rscore">'+R.score+'</b><small>'+ptsSub+'</small></div>'+
        '<div class="rst"><span>Time</span><b class="num">'+fmtT(R.secs)+'</b><small>'+(R.prevAvg!=null?'Avg '+fmtT(R.prevAvg):'First solve')+'</small></div>'+
        '<div class="rst"><span>Gold</span><b class="num"><span class="coinic" aria-hidden="true"></span>+'+R.reward+'</b><small>'+goldSub+'</small></div>'+
      '</div>'+
      '<div class="rgain">'+Object.keys(R.gains||{}).map(k=>{ const G=R.gains[k];
          return '<div class="lbl"><span>'+esc(INTEL[k].n)+(G.add>0?'<span class="plus num">+'+G.add+'</span>':'')+'</span><span class="num">'+(G.after!==G.before?G.before+' → ':'')+G.after+'</span></div>'+
            '<div class="bar"><i style="width:'+G.before+'%" data-to="'+G.after+'"></i>'+(G.after>G.before?'<span class="was" style="width:'+G.before+'%"></span>':'')+'</div>'; }).join('')+
        '<div class="rnote">Mind score <b class="num">'+S.iq+'</b>'+(R.usedStreakFreeze?'<div style="margin-top:4px;font-weight:700;color:#fff">Streak Freeze used · Streak saved at '+S.streakN+' '+(S.streakN===1?'day':'days')+'</div>':'')+'</div></div>'+
    '</div>'+
    '<div class="rprism'+(nLit===N?' full':'')+'">'+
      '<div class="rph"><b>'+(today?'Today’s rainbow':'That day’s rainbow')+'</b><span><b class="num">'+nLit+'</b> of '+N+' solved</span></div>'+
      '<div class="rpbar" role="img" aria-label="'+nLit+' of '+N+' puzzles lit'+(today?' today':'')+'">'+segs+'</div>'+
      '<p class="rpcap"><span class="rpg" style="--gc:'+g.c+'" aria-hidden="true">'+glyphSVG(g.id)+'</span><span>'+cap+'</span></p>'+
    '</div>'+
    '<div class="ibtns">'+
      (next?'<button class="btn primary block ibig" data-act="open" data-g="'+next.id+'" aria-label="Next puzzle: '+esc(next.name)+'">'+
              '<span class="nxg" style="--gc:'+next.c+'" aria-hidden="true">'+glyphSVG(next.id)+'</span><span class="nxn">Next: '+esc(next.name)+'</span>'+ICO.arrow+'</button>'
           :'<button class="btn primary block ibig" data-act="closegame">All solved. Back to puzzles</button>')+
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
        '<button class="btn block iline" style="padding-inline:12px" data-act="shareresult">Share result</button>'+
        '<button class="btn block iline" style="padding-inline:12px" data-act="replay" data-g="'+g.id+'">Play again</button>'+
      '</div></div>'+
  '</div>';
  $('#gameovl').scrollTop=0; focusMain();
  countUp($('#rscore'),R.score,750);
  gLater(()=>{ body.querySelectorAll('.rgain .bar i').forEach(b=>{ b.style.width=b.dataset.to+'%'; }); },60);
  if(st>=2||R.justCompletedSpectrum) burst(st===3||R.justCompletedSpectrum?60:34);
  if(reducedMotion()){
    sfx('win');
  } else {
    gLater(()=>sfx('star1'),280);
    if(st>=2) gLater(()=>sfx('star2'),440);
    if(st>=3) gLater(()=>sfx('star3'),600);
    gLater(()=>sfx('win'),st*160+260);
    if(R.reward>0) gLater(()=>sfx('coin'),780);
  }
}
