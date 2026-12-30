'use strict';
/* Pipe Up — tap pipe tiles to turn them until every tile is joined to the pump with no open ends.
   The board is a random tree grown from the pump, so there is always a way; "best" is the fewest taps for the built-in solution. */
(function(){
  const N=1,E=2,S=4,W=8, DIRS=[[N,-1,0,S],[E,0,1,W],[S,1,0,N],[W,0,-1,E]];
  const turn=m=>((m<<1)|(m>>3))&15; /* one quarter turn clockwise */
  const deg=m=>(m&1)+(m>>1&1)+(m>>2&1)+(m>>3&1);
  const turnK=(m,k)=>{ for(let i=0;i<k;i++) m=turn(m); return m; };
  const SIZES=[4,5,6,7,8];

  function checkMasks(n,src,getMask){
    const total=n*n, seen=new Uint8Array(total), q=new Int32Array(total);
    seen[src]=1; q[0]=src;
    let h=0, t=1, open=false;
    while(h<t){
      const i=q[h++], r=(i/n)|0, c=i-r*n, m=getMask(i);
      for(let d=0;d<4;d++){
        const dir=DIRS[d]; if(!(m&dir[0])) continue;
        const rr=r+dir[1], cc=c+dir[2];
        if(rr<0||rr>=n||cc<0||cc>=n){ open=true; continue; }
        const j=rr*n+cc;
        if(!(getMask(j)&dir[3])){ open=true; continue; }
        if(!seen[j]){ seen[j]=1; q[t++]=j; }
      }
    }
    return {seen,solved:!open&&t===total};
  }

  GEN.pipes=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const n=SIZES[lvl];
    const sr=n>>1, sc=(n-1)>>1, src=sr*n+sc, sol=Array(n*n).fill(0), seen=new Set([src]);
    const front=[]; const addF=i=>{ const r=(i/n)|0,c=i%n; for(const [b,dr,dc,o] of DIRS){ const rr=r+dr,cc=c+dc; if(rr>=0&&rr<n&&cc>=0&&cc<n) front.push([i,rr*n+cc,b,o]); } };
    addF(src);
    while(seen.size<n*n){
      let k=rnd(front.length);
      /* tiles with three pipes already are less likely to grow a fourth: keeps the board twisty, not starry */
      if(front.length>1&&deg(sol[front[k][0]])>=3&&rand()<.8) k=rnd(front.length);
      const [a,b,bit,opp]=front[k]; front.splice(k,1);
      if(seen.has(b)) continue;
      sol[a]|=bit; sol[b]|=opp; seen.add(b); addF(b);
    }
    const calcPar=b=>b.reduce((a,m,i)=>{ let k=0; while(turnK(m,k)!==sol[i]) k++; return a+k; },0);
    /* scramble: every tile that can look different gets turned; par = taps to put each one back */
    let start, par=0;
    for(let t=0;t<20;t++){
      start=sol.map(m=>m===15?15:turnK(m,rnd(4)));
      par=calcPar(start);
      if(par>=n*n*.6&&!checkMasks(n,src,i=>start[i]).solved) break;
    }
    /* guarantee the board is never already solved at start and par >= 1 */
    if(par===0||checkMasks(n,src,i=>start[i]).solved){
      const turnable=shuffle(sol.map((m,i)=>m!==15?i:-1).filter(i=>i>=0));
      for(const i of turnable){
        start[i]=turn(start[i]);
        par=calcPar(start);
        if(par>0&&!checkMasks(n,src,j=>start[j]).solved) break;
      }
    }
    return {n,src,sol:sol.slice(),start:start.slice(),par:Math.max(1,par)};
  };

  IMPL.pipes=function(el,preset){
    const raw=preset&&Array.isArray(preset.sol)&&Array.isArray(preset.start||preset.base)
      ? preset
      : GEN.pipes(diffLv());
    const boards=[{
      n:raw.n,
      src:raw.src,
      sol:raw.sol.slice(),
      base:(raw.start||raw.base).slice(),
      par:Math.max(1,raw.par||1)
    }];
    let bi=0, B, turns, moves, hints, total=0, busy=false;
    let cells=[], gridEl=null, movesEl=null, msgEl=null;
    const per=100/boards.length;
    const maskOf=i=>turnK(B.base[i],turns[i]&3);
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
        '<div class="ppgrid'+(B.n>=7?' big':'')+'" style="--n:'+B.n+';touch-action:manipulation">'+B.base.map((m,i)=>{
          const fixed=m===15;
          return '<button class="ppc'+(fixed?' ppfixed':'')+'" data-i="'+i+'"'+(fixed?' disabled':'')+
            ' style="touch-action:manipulation" aria-label="'+(fixed?'Four-way junction, fixed':'Pipe tile')+', row '+(((i/B.n)|0)+1)+', column '+(i%B.n+1)+'">'+svg(m,i)+'</button>';
        }).join('')+'</div>'+
        gMsg('Tap a tile to turn it. Link every pipe to the pump.')+'</div>';
      gridEl=el.querySelector('.ppgrid');
      movesEl=el.querySelector('#ppm');
      msgEl=el.querySelector('.gmsg');
      cells=[...el.querySelectorAll('.ppc')].map(btn=>({btn,svg:btn.querySelector('svg'),on:false}));
      syncFlow();
    }
    function syncFlow(){
      const L=checkMasks(B.n,B.src,maskOf);
      for(let i=0;i<cells.length;i++){
        const c=cells[i], isOn=!!L.seen[i];
        if(c.on!==isOn){ c.on=isOn; c.btn.classList.toggle('on',isOn); }
      }
      return L;
    }
    function tap(i,dir){
      if(busy||gPaused||B.base[i]===15) return;
      turns[i]+=dir||1; moves++; sfx('tap');
      cells[i].svg.style.transform='rotate('+(turns[i]*90)+'deg)';
      if(movesEl) movesEl.textContent=moves;
      check(syncFlow());
    }
    function check(L){
      if(L.solved){
        busy=true;
        const par=Math.max(1,B.par);
        const over=Math.max(0,moves-par);
        const pts=Math.max(per*.35,per*(1-over/(par*1.5))-hints*per*.1); total+=pts;
        sfx('good'); if(gridEl) gridEl.classList.add('ppdone');
        if(msgEl){ msgEl.className='gmsg ok'; msgEl.innerHTML='<span class="a-fade">'+(over?'Flowing! '+moves+' moves (best '+par+')':'Flowing! Best possible moves')+'</span>'; }
        gLater(()=>stageClear('✓ Flowing',gPts(pts),()=>{ bi++; if(bi<boards.length) startBoard(); else showResult(Math.round(total)); }),380);
      }
    }
    el.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||gPaused||busy) return;
      const b=e.target.closest('.ppc'); if(!b||b.disabled) return;
      e.preventDefault();
      tap(+b.dataset.i);
    };
    /* right-click turns a tile back the other way */
    el.oncontextmenu=e=>{
      const b=e.target.closest('.ppc'); if(!b) return;
      e.preventDefault(); if(!gPaused&&!busy&&!b.disabled) tap(+b.dataset.i,-1);
    };
    el.onclick=e=>{
      if(e.detail!==0||gPaused||busy) return;
      const b=e.target.closest('.ppc'); if(b&&!b.disabled) tap(+b.dataset.i);
    };
    /* a hint turns one wrong tile into place (it doesn't count as moves) */
    gSolve(()=>{ const CH=['','╵','╶','└','╷','│','┌','├','╴','┘','─','┴','┐','┤','┬','┼'], n=B.n, turns4=m=>((m<<1)|(m>>3))&15;
      const todo=[]; B.base.forEach((m,i)=>{ let k=0; while(m!==B.sol[i]&&k<4){ m=turns4(m); k++; } if(k) todo.push('Row '+(((i/n)|0)+1)+', column '+(i%n+1)+': tap '+(k===1?'once':k+' times')); });
      return {a:[{g:Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>[CH[B.sol[r*n+c]],r*n+c===B.src?'#2F7CF6':'']))}],s:['Start at the pump and work outwards, edges first.'].concat(todo)}; });
    gHint(()=>{
      if(busy||gPaused) return null;
      const bad=B.sol.map((s,i)=>i).filter(i=>B.base[i]!==15&&maskOf(i)!==B.sol[i]);
      if(!bad.length) return null;
      return ()=>{
        if(busy) return;
        hints++; const i=pick(bad); let k=0; while(turnK(B.base[i],(turns[i]+k)&3)!==B.sol[i]) k++;
        turns[i]+=k;
        cells[i].svg.style.transform='rotate('+(turns[i]*90)+'deg)';
        const L=syncFlow();
        hintShow(el,'This tile is turned the right way now.','.ppc[data-i="'+i+'"]');
        check(L);
      };
    });
    startBoard();
  };
})();
