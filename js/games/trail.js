'use strict';
/* Tap Trail — tap the sequence in order, against the clock */
IMPL.trail=function(el){
  /* grid columns, items, and whether to alternate numbers and letters (1 → A → 2 → B …) */
  const CFG=byDiff([{c:3,n:9,alt:false,k:1},{c:4,n:16,alt:false,k:1},{c:5,n:25,alt:false,k:1},{c:4,n:16,alt:true,k:1.5},{c:5,n:25,alt:true,k:1.6}]);
  const LBL=Array.from({length:CFG.n},(_,i)=>CFG.alt?(i%2?String.fromCharCode(65+(i>>1)):String((i>>1)+1)):String(i+1));
  const RULE=CFG.alt?'1 → A → 2 → B …':'1 → '+CFG.n;
  let order=[],next=0,t0=0,penal=0,timerI=null;
  function draw(state,n){
    let main;
    if(state==='count') main='<div class="countdown"><span class="a-pop">'+n+'</span></div>';
    else if(state==='run') main='<div class="clock num" id="trailclock">0.0s</div><div class="prog"><i id="trailprog" style="width:0%"></i></div>'+
      '<div class="trailgrid" style="grid-template-columns:repeat('+CFG.c+',1fr)">'+order.map(k=>'<button class="tac" data-n="'+k+'">'+LBL[k]+'</button>').join('')+'</div>';
    else main='<div class="countdown" style="height:auto;padding:30px 0"><button class="btn primary" data-r="go" style="font-size:17px;padding:14px 26px">Start the clock</button></div>';
    el.innerHTML='<div class="gwrap"><div class="gstatus"><span class="gstat">Tap '+RULE+'</span><span class="gstat">Wrong tap +1s</span></div>'+
      '<div class="ghint">As fast as you can, in order.'+(CFG.alt?' Alternate numbers and letters.':'')+'</div>'+main+(state==='run'?gBar():'')+'</div>';
  }
  function tick(){ const t=(gNow()-t0)/1000+penal; const c=$('#trailclock'); if(c) c.textContent=t.toFixed(1)+'s'; }
  function run(){
    order=shuffle(Array.from({length:CFG.n},(_,i)=>i));
    next=0; penal=0; t0=gNow(); draw('run');
    const s=gSession; clearInterval(timerI);
    timerI=setInterval(()=>{ if(s!==gSession){ clearInterval(timerI); return; } tick(); },100);
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.r==='go'){
      [3,2,1].forEach((n,i)=>gLater(()=>{ draw('count',n); tone(440,.08); },i*600));
      gLater(()=>{ tone(880,.12); run(); },1800); draw('count',3); return; }
    if(b.dataset.n && !b.disabled){ const n=+b.dataset.n;
      if(n===next){ b.classList.add('done'); b.disabled=true; next++; tone(380+n*18,.05);
        const p=$('#trailprog'); if(p) p.style.width=(next/CFG.n*100)+'%';
        if(next>=CFG.n){ clearInterval(timerI); const t=(gNow()-t0)/1000+penal;
          /* about 0.5 s per item is a top score; scaled for harder rules */
          showResult(Math.max(40,Math.min(100,Math.round(135-(t/CFG.n)/CFG.k*72))), t.toFixed(1)+' seconds'); }
      } else { penal+=1; sfx('bad'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        const c=$('#trailclock'); if(c){ c.classList.add('bad'); gLater(()=>c.classList.remove('bad'),350); } } }
  };
  gHint(()=>{ if(!document.querySelector('#trailclock')||next>=CFG.n) return 'Start the clock first';
    return ()=>{ const b=el.querySelector('[data-n="'+next+'"]'); if(b) b.classList.add('hintglow'); }; });
  draw('idle');
};
