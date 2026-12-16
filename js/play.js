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
  star:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5-4.8-4.5 6.5-.8z"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>'
};
const whenLabel=()=>isToday()?'Today':fmtDay(playDate,{month:'short',day:'numeric'});
const avgTime=id=>{ const h=S.hist[id]; return h&&h.n?h.t/h.n:null; };

function drawIntro(){
  const g=curGame, I=INTEL[g.intel], lv=diffLv(), sc=dayDone(playDate)[g.id], best=S.best[g.id], avg=avgTime(g.id);
  $('#gbody').innerHTML='<div class="intro">'+
    '<div class="itop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.back+'</button>'+
      '<span class="ichip">'+esc(whenLabel())+'</span></div>'+
    '<div class="ihero">'+logoHTML(g,'xl a-pop')+
      '<div class="imeta"><span>'+esc(I.n)+'</span><span class="idiff">'+diffBars(lv)+DIFFS[lv].n+'</span></div>'+
      '<p class="igoal">'+esc(HOWTO[g.id].goal)+'</p>'+
      (sc!=null?'<div class="isolved">✓ Solved '+(isToday()?'today':'that day')+' · '+sc+' pts</div>':'')+'</div>'+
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
    '<div class="ptitle">Paused</div><div class="ptime num">'+fmtT(gElapsed())+'</div>'+
    '<div class="pava">'+avatarHTML(S.avatar,'big',S.premium)+'</div>'+
    '<p class="pmsg">The clock has stopped. Your board is waiting right where you left it.</p>'+
    '<button class="btn primary block ibig" data-act="resume">'+ICO.play+'Resume</button>'+
    '<button class="btn block iline" data-act="howto">How to play</button>'+
    '<button class="btn block iline quiet" data-act="closegame">Leave puzzle</button>'+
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
    '<button class="btn primary block" data-act="usehint">'+(can?'Use hint · <span class="coinic"></span>'+HINT_COST:'Get gold')+'</button>'+
    '<button class="btn ghost block" data-act="closesheet">Keep trying</button>'+
    '<p class="muted small">You have <b class="num">'+S.coins+'</b> gold</p></div>',
    {center:true,onClose:()=>{ pendingHint=null; gResume(); }});
}

/* results: stars, three stat cards, the intelligence bar, and the day's board */
function drawResult(R){
  const g=curGame, st=R.score>=90?3:R.score>=60?2:1, done=dayDone(playDate);
  const idx=GAMES.indexOf(g), next=GAMES.slice(idx+1).concat(GAMES.slice(0,idx)).find(x=>done[x.id]==null);
  const nSolved=GAMES.filter(x=>done[x.id]!=null).length, avg=avgTime(g.id);
  const head=st===3?'Brilliant!':st===2?'Puzzle complete!':'Solved — keep going!';
  const body=$('#gbody'); resetBody(body); gHint(null);
  body.innerHTML='<div class="result">'+
    '<div class="itop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.close+'</button>'+
      '<span class="ichip">'+esc(whenLabel())+' · '+DIFFS[diffLv()].n+'</span></div>'+
    '<div class="rhero">'+logoHTML(g,'sm')+
      '<h2 class="rhead a-pop">'+head+'</h2>'+
      '<div class="stars" aria-label="'+st+' of 3 stars">'+[0,1,2].map(i=>'<span class="'+(i<st?'on':'')+'" style="animation-delay:'+(0.25+i*0.15)+'s">'+ICO.star+'</span>').join('')+'</div>'+
      (R.sub?'<div class="rsub">'+esc(R.sub)+'</div>':'')+'</div>'+
    '<div class="rstats">'+
      '<div class="rst pts"><span>Points</span><b class="num" id="rscore">'+R.score+'</b><small>'+(R.prevBest>0&&R.score>R.prevBest?'New best!':'best '+Math.max(R.prevBest,R.score))+'</small></div>'+
      '<div class="rst"><span>Time</span><b class="num">'+fmtT(R.secs)+'</b><small>'+(R.prevAvg!=null?'avg '+fmtT(R.prevAvg):'first solve')+'</small></div>'+
      '<div class="rst"><span>Gold</span><b class="num">+'+R.reward+'</b><small>'+(R.hints?R.hints+' hint'+(R.hints>1?'s':'')+' used':S.premium?'2× Plus':'no hints')+'</small></div>'+
    '</div>'+
    '<div class="rgain">'+Object.keys(R.gains||{}).map(k=>{ const G=R.gains[k];
        return '<div class="lbl"><span>'+esc(INTEL[k].n)+' <span class="plus num">+'+G.add+'</span></span><span class="num">'+(G.after!==G.before?G.before+' → ':'')+G.after+'</span></div>'+
          '<div class="bar"><i style="width:'+G.before+'%" data-to="'+G.after+'"></i></div>'; }).join('')+
      '<div class="rnote">Mind score '+S.iq+'</div></div>'+
    '<div class="rboard"><div class="rbhead"><span>'+(isToday()?'Today’s board':'That day’s board')+'</span><span class="num">'+nSolved+'/'+GAMES.length+'</span></div>'+
      '<div class="rbgrid">'+GAMES.map(x=>{ const s=done[x.id];
        return '<span class="rbc'+(s!=null?' on':'')+(x===g?' me a-pop':'')+'" style="--gc:'+x.c+'" title="'+esc(x.name)+'"><span class="rbi">'+glyphSVG(x.id)+'</span><b class="num">'+(s!=null?s:'–')+'</b></span>'; }).join('')+'</div></div>'+
    '<div class="ibtns">'+
      (next?'<button class="btn primary block ibig" data-act="open" data-g="'+next.id+'">Next: '+esc(next.name)+' →</button>'
           :'<button class="btn primary block ibig" data-act="closegame">All solved — back to puzzles</button>')+
      '<button class="btn block iline" data-act="replay" data-g="'+g.id+'">Play again</button></div>'+
  '</div>';
  $('#gameovl').scrollTop=0; focusMain();
  countUp($('#rscore'),R.score,750);
  gLater(()=>{ body.querySelectorAll('.rgain .bar i').forEach(b=>{ b.style.width=b.dataset.to+'%'; }); },60);
  if(st>=2) burst(st===3?64:36);
  sfx('win');
}
