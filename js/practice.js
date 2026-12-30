'use strict';
/* ---------- practice engine: a new puzzle on demand, at any level ----------
   Each game's GEN makes a fresh puzzle and its GRADE checks it. Practice is part of Plus. Runs stay off the record:
   no score, gold, streak or Ranks, and hints are free. The daily puzzle is left as it was. */
const PRACTICE_TRIES=20, PRACTICE_MS=1200;
const practiceSeen=new Map(); /* "game level" -> puzzles already dealt while the app is open */

function makePuzzle(id,lv){
  curDiff=lv;
  const key=id+' '+lv, seen=practiceSeen.get(key)||new Set(), t0=Date.now();
  let best=null;
  for(let t=0;t<PRACTICE_TRIES&&(!best||(best.rank<0&&Date.now()-t0<PRACTICE_MS));t++){
    const seed='practice|'+key+'|'+Date.now()+'|'+Math.random();
    let puzzle, grade=null;
    try{ seedRng(seed); puzzle=JSON.parse(JSON.stringify(GEN[id](lv,{pickRandom:true}))); }catch(e){ continue; }
    try{ grade=GRADE[id]?GRADE[id](puzzle,lv):null; }catch(e){}
    const json=JSON.stringify(puzzle);
    /* 0 = ideal; each fault counts against it, an unsolvable board most of all and a repeat next */
    const rank=(grade&&!grade.solvable?-1000:0)+(seen.has(json)?-100:0)+(grade&&grade.unique===false?-10:0)+(grade&&grade.inBand===false?-1:0);
    if(!best||rank>best.rank) best={puzzle,seed,json,rank};
  }
  if(!best||best.rank<=-1000) return null;
  practiceSeen.set(key,seen.add(best.json));
  return best;
}

function startPractice(id,lv){
  if(!S.premium){ openPaywall(); return; }
  lv=Math.max(0,Math.min(DIFFS.length-1,lv|0));
  openGame(id);
  const made=makePuzzle(id,lv);
  if(!made){ closeGame(); toast('Couldn’t make a puzzle, try again'); return; }
  practice={lv};
  curPuzzleData=made.puzzle; curPuzzleSeed=made.seed; curPuzzleId=null;
  startPlay();
}

/* the five level buttons on a puzzle's title screen */
function practiceRowHTML(id){
  if(!S.premium) return '<div class="iprac">'+(shopMode()!=='none'?'<button class="btn iline" data-act="paywall">Practice puzzles with Plus</button>':'<span>Practice puzzles are part of Brainbow Plus</span>')+'</div>';
  return '<div class="iprac"><span>Practice: a new puzzle every time</span><div class="ipracrow">'+
    DIFFS.map((d,i)=>'<button class="btn iline" data-act="practice" data-g="'+id+'" data-l="'+i+'">'+d.n+'</button>').join('')+'</div></div>';
}

/* results of a practice run: the next one is a level up, until the top */
function drawPracticeResult(score,sub,secs){
  closeSheet();
  const g=curGame, lv=practice.lv, top=DIFFS.length-1, solved=score>0, next=solved?Math.min(top,lv+1):lv;
  const body=$('#gbody'); resetBody(body); gHint(null);
  const btn=(cls,l,text)=>'<button class="btn block '+cls+'" data-act="practice" data-g="'+g.id+'" data-l="'+l+'">'+text+'</button>';
  body.innerHTML='<div class="result">'+
    '<div class="itop rtop"><button class="pbtn" data-act="closegame" aria-label="Back to puzzles">'+ICO.close+'</button>'+
      '<div class="rname"><b>'+esc(g.name)+'</b><span>Practice · '+DIFFS[lv].n+'</span></div></div>'+
    '<div class="rhero"><h2 class="rhead">'+(solved?'Solved!':'Round over')+'</h2>'+
      (sub?'<div class="rsub">'+esc(sub)+'</div>':'')+
      '<div class="rpts">'+fmtT(secs)+' · practice doesn’t change your score</div></div>'+
    '<div class="ibtns">'+
      btn('primary ibig',next,next>lv?'Next: '+DIFFS[next].n:'New puzzle')+
      (next>lv?btn('iline',lv,'Another '+DIFFS[lv].n):'')+
      (solved?solButtonHTML(g.id):'')+
      '<button class="btn block iline" data-act="closegame">Done</button>'+
    '</div></div>';
  $('#gameovl').scrollTop=0; focusMain();
  sfx(solved?'win':'over'); if(solved) burst(34);
}

onAct({ practice:d=>{ sfx('start'); startPractice(d.g,Number(d.l)); } });
