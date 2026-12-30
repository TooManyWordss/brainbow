'use strict';
/* ---------- "View solved puzzle" ----------
   Each game calls gSolve(fn) with a function returning {a, s}: the finished answer (everyone) and one good way there, step by
   step (Plus). An item is a line of text or a board {g:rows of [text, colour], hex:offset odd rows}. It is worked out when the
   puzzle is solved and kept on this device, so it can be opened again from the puzzle's title screen. */
let solveFn=null;
function gSolve(fn){ solveFn=fn; }
const SOL_STORE='brainbow_solutions', SOL_KEEP=60;
const solHeld=new Map(); /* this visit's copies, for when storage is off */
const solKey=id=>(practice?'practice':playDate)+' '+id;
function solAll(){ try{ return JSON.parse(localStorage.getItem(SOL_STORE))||{}; }catch(e){ return {}; } }
function solGet(id){ const k=solKey(id); return solHeld.get(k)||solAll()[k]||null; }
/* called once a puzzle is solved */
function keepSolution(){
  if(!curGame||!solveFn) return;
  let out=null; try{ out=solveFn(); }catch(e){ if(typeof console!=='undefined') console.warn('no solution for '+curGame.id,e); }
  if(!out) return;
  const k=solKey(curGame.id); solHeld.set(k,out);
  try{ const all=solAll(); delete all[k]; all[k]=out; const ks=Object.keys(all); ks.slice(0,Math.max(0,ks.length-SOL_KEEP)).forEach(x=>delete all[x]); localStorage.setItem(SOL_STORE,JSON.stringify(all)); }catch(e){}
}
function solButtonHTML(id){ return solGet(id)?'<button class="btn block iline" data-act="solution" data-g="'+id+'">View solved puzzle</button>':''; }
function solItemHTML(x){
  if(typeof x==='string') return '<p>'+esc(x)+'</p>';
  const cols=Math.max(...x.g.map(r=>r.length));
  return '<div class="solgrid'+(x.hex?' hex':'')+'" style="--n:'+cols+'">'+x.g.map(r=>'<div>'+r.map(c=>'<i'+(c?(c[1]?' style="background:'+esc(c[1])+';color:#fff"':''):' class="no"')+'>'+esc(c?c[0]:'')+'</i>').join('')+'</div>').join('')+'</div>';
}
function openSolution(id){
  const sol=solGet(id); if(!sol) return;
  const steps=sol.s&&sol.s.length?'<h3>Step by step</h3>'+(S.premium?'<ol>'+sol.s.map(x=>'<li>'+solItemHTML(x)+'</li>').join('')+'</ol>'
    :'<p class="muted">The step-by-step way is part of Brainbow Plus.</p>'+(shopMode()!=='none'?'<button class="btn primary block" data-act="paywall">See Plus</button>':'')):'';
  openSheet(sheetHead('Solved puzzle')+'<div class="sol">'+sol.a.map(solItemHTML).join('')+steps+'</div>');
}
onAct({ solution:d=>openSolution(d.g) });
