'use strict';
/* Pipe Up — tap pipe tiles to turn them until every tile is joined to the pump with no open ends.
   The board is a random tree grown from the pump, so there is always a way; "best" is the fewest taps for the built-in solution. */
IMPL.pipes=function(el){
  const N=1,E=2,S=4,W=8, DIRS=[[N,-1,0,S],[E,0,1,W],[S,1,0,N],[W,0,-1,E]];
  const turn=m=>((m<<1)|(m>>3))&15; /* one quarter turn clockwise */
  const deg=m=>(m&1)+(m>>1&1)+(m>>2&1)+(m>>3&1);
  const turnK=(m,k)=>{ for(let i=0;i<k;i++) m=turn(m); return m; };
  const CFG=byDiff([{s:[4,5]},{s:[5,6]},{s:[6]},{s:[7]},{s:[8]}]);
  function make(n){
    const sr=n>>1, sc=(n-1)>>1, sol=Array(n*n).fill(0), seen=new Set([sr*n+sc]);
    const front=[]; const addF=i=>{ const r=(i/n)|0,c=i%n; for(const [b,dr,dc,o] of DIRS){ const rr=r+dr,cc=c+dc; if(rr>=0&&rr<n&&cc>=0&&cc<n) front.push([i,rr*n+cc,b,o]); } };
    addF(sr*n+sc);
    while(seen.size<n*n){
      let k=rnd(front.length);
      /* tiles with three pipes already are less likely to grow a fourth: keeps the board twisty, not starry */
      if(front.length>1&&deg(sol[front[k][0]])>=3&&rand()<.8) k=rnd(front.length);
      const [a,b,bit,opp]=front[k]; front.splice(k,1);
      if(seen.has(b)) continue;
      sol[a]|=bit; sol[b]|=opp; seen.add(b); addF(b);
    }
    /* scramble: every tile that can look different gets turned; par = taps to put each one back */
    let base, par;
    for(let t=0;t<20;t++){
      base=sol.map(m=>turnK(m,rnd(4)));
      par=base.reduce((a,m,i)=>{ let k=0; while(turnK(m,k)!==sol[i]) k++; return a+k; },0);
      if(par>=n*n*.6) break;
    }
    return {n,src:sr*n+sc,sol,base,par};
  }
  const boards=CFG.s.map(make);
  let bi=0, B, turns, moves, hints, total=0, busy=false;
  const per=100/boards.length;
  const maskOf=i=>turnK(B.base[i],turns[i]%4);
  function lit(){
    const n=B.n, on=new Set([B.src]), q=[B.src]; let open=false;
    while(q.length){ const i=q.shift(), r=(i/n)|0, c=i%n, m=maskOf(i);
      for(const [b,dr,dc,o] of DIRS){ if(!(m&b)) continue; const rr=r+dr,cc=c+dc;
        if(rr<0||rr>=n||cc<0||cc>=n||!(maskOf(rr*n+cc)&o)){ open=true; continue; }
        const j=rr*n+cc; if(!on.has(j)){ on.add(j); q.push(j); } } }
    return {on,solved:!open&&on.size===n*n};
  }
  /* pipes are soft tubes: bends sweep round in a curve, ends finish in a round cap, and there is no box behind them */
  const BEND={3:'M50 4Q50 50 96 50',6:'M96 50Q50 50 50 96',12:'M50 96Q50 50 4 50',9:'M4 50Q50 50 50 4'}, ARM={1:'M50 50V4',2:'M50 50H96',4:'M50 50V96',8:'M50 50H4'};
  const arms=m=>[1,2,4,8].filter(b=>m&b).map(b=>ARM[b]).join('');
  function svg(m,i){
    const src=i===B.src, d=!src&&BEND[m]||arms(m);
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="pp" d="'+d+'"/>'+
      (src?'<circle class="ppsrc" cx="50" cy="50" r="30"/><path class="ppdrop" d="M50 31c8 10 13 16 13 23a13 13 0 0 1-26 0c0-7 5-13 13-23z"/>'
        :deg(m)===1?'<circle class="ppend" cx="50" cy="50" r="22"/>':'<path class="ppshine" d="'+d+'"/>')+'</svg>';
  }
  function head(){ return '<div class="ppbar"><span>Moves <b class="num" id="ppm">'+moves+'</b></span><span>Best <b class="num">'+B.par+'</b></span></div>'; }
  function startBoard(){
    B=boards[bi]; turns=B.base.map(()=>0); moves=0; hints=0; busy=false;
    pips(bi,boards.length);
    el.innerHTML='<div class="gwrap">'+head()+
      '<div class="ppgrid" style="--n:'+B.n+'">'+B.base.map((m,i)=>'<button class="ppc" data-i="'+i+'" aria-label="Pipe tile, row '+(((i/B.n)|0)+1)+', column '+(i%B.n+1)+'">'+svg(m,i)+'</button>').join('')+'</div>'+
      gMsg('Tap a tile to turn it. Link every pipe to the pump.')+'</div>';
    paint();
  }
  function paint(){
    const L=lit();
    el.querySelectorAll('.ppc').forEach(b=>{ const i=+b.dataset.i;
      b.classList.toggle('on',L.on.has(i));
      b.querySelector('svg').style.transform='rotate('+(turns[i]*90)+'deg)'; });
    const m=el.querySelector('#ppm'); if(m) m.textContent=moves;
    return L;
  }
  function tap(i){
    if(busy) return;
    turns[i]++; moves++; sfx('tap');
    check(paint());
  }
  function check(L){
    if(L.solved){
      busy=true;
      const over=Math.max(0,moves-B.par);
      const pts=Math.max(per*.35,per*(1-over/(B.par*1.5))-hints*per*.1); total+=pts;
      sfx('good'); el.querySelector('.ppgrid').classList.add('ppdone');
      const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg ok'; m.innerHTML='<span class="a-fade">'+(over?'Flowing! '+moves+' moves (best '+B.par+')':'Flowing! Best possible moves')+'</span>'; }
      gLater(()=>stageClear('✓ Flowing','+'+Math.round(pts)+' pts',()=>{ bi++; if(bi<boards.length) startBoard(); else showResult(Math.round(total)); }),700);
    }
  }
  el.onclick=e=>{ const b=e.target.closest('.ppc'); if(b) tap(+b.dataset.i); };
  /* a hint turns one wrong tile into place (it doesn't count as moves) */
  gHint(()=>{
    if(busy) return null;
    const bad=B.sol.map((s,i)=>i).filter(i=>maskOf(i)!==B.sol[i]);
    if(!bad.length) return null;
    return ()=>{ hints++; const i=pick(bad); let k=0; while(turnK(B.base[i],(turns[i]+k)%4)!==B.sol[i]) k++; turns[i]+=k;
      const L=paint(); hintShow(el,'This tile is turned the right way now.','.ppc[data-i="'+i+'"]'); check(L); };
  });
  startBoard();
};
