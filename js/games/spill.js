'use strict';
/* Color Spill — the paint starts in the top-left corner. Tap any square to pick its colour and the spill takes it, soaking up every
   touching square of that colour. Cover the whole board; there is no move limit, but fewer moves score more. */
(function(){
  const PAL=[['#E5484D','●'],['#F5A524','▲'],['#2FA84F','■'],['#2F7CF6','◆'],['#8E4EC6','★'],['#0FB5AE','✚']];
  /* n = board size, k = colours, slack = spare moves over the target */
  const CFGS=[{n:8,k:4,slack:5},{n:10,k:5,slack:4},{n:11,k:5,slack:3},{n:12,k:6,slack:2},{n:14,k:6,slack:1}];

  function makeSolver(n,K){
    const N=n*n;
    const stackA=new Int32Array(N);
    const seenA=new Uint8Array(N), seen1=new Uint8Array(N), seen2=new Uint8Array(N);
    const work1=new Uint8Array(N), work2=new Uint8Array(N), solveBuf=new Uint8Array(N);

    function flood(g,seen,stack){
      seen.fill(0);
      const c=g[0];
      seen[0]=1; stack[0]=0;
      let top=1, count=0;
      while(top>0){
        const i=stack[--top];
        count++;
        const r=(i/n)|0, cc=i-r*n;
        if(r>0){ const j=i-n; if(!seen[j]&&g[j]===c){ seen[j]=1; stack[top++]=j; } }
        if(r<n-1){ const j=i+n; if(!seen[j]&&g[j]===c){ seen[j]=1; stack[top++]=j; } }
        if(cc>0){ const j=i-1; if(!seen[j]&&g[j]===c){ seen[j]=1; stack[top++]=j; } }
        if(cc<n-1){ const j=i+1; if(!seen[j]&&g[j]===c){ seen[j]=1; stack[top++]=j; } }
      }
      return count;
    }
    function applyMask(src,dst,seen,col){
      dst.set(src);
      for(let i=0;i<N;i++) if(seen[i]) dst[i]=col;
    }
    /* a good-but-not-perfect solver: looks two moves ahead, prefers whatever grows the spill most */
    function bestMove(g){
      flood(g,seenA,stackA);
      let best=-1, bc=-1;
      const cur=g[0];
      for(let a=0;a<K;a++){
        if(a===cur) continue;
        applyMask(g,work1,seenA,a);
        const s1=flood(work1,seen1,stackA);
        if(s1===N) return a;
        let s2=s1;
        for(let b=0;b<K;b++){
          if(b===a) continue;
          applyMask(work1,work2,seen1,b);
          const c2=flood(work2,seen2,stackA);
          if(c2>s2) s2=c2;
        }
        const sc=s2*1000+s1;
        if(sc>best){ best=sc; bc=a; }
      }
      return bc;
    }
    function solveLen(src){
      solveBuf.set(src);
      let m=0;
      while(flood(solveBuf,seenA,stackA)<N&&m<200){
        const c=bestMove(solveBuf); if(c<0) break;
        flood(solveBuf,seenA,stackA);
        for(let i=0;i<N;i++) if(seenA[i]) solveBuf[i]=c;
        m++;
      }
      return m;
    }
    /* small beam search: finds near-optimal solutions so the target really tightens with the tier */
    function beamPath(src,W){
      let beam=[{g:src.slice(),way:[]}];
      for(let m=1;m<=200;m++){
        const next=[];
        for(const {g,way} of beam){
          flood(g,seenA,stackA); const cur=g[0];
          for(let a=0;a<K;a++){
            if(a===cur) continue;
            const h=new Uint8Array(N); applyMask(g,h,seenA,a);
            const sz=flood(h,seen1,stackA); if(sz===N) return way.concat(a);
            const left=new Uint8Array(K); let lc=0;
            for(let i=0;i<N;i++) if(!seen1[i]&&!left[h[i]]){ left[h[i]]=1; lc++; }
            next.push({h,way:way.concat(a),sc:sz-lc*N/K/2});
          }
        }
        next.sort((x,y)=>y.sc-x.sc); beam=next.slice(0,W).map(x=>({g:x.h,way:x.way}));
      }
      return null;
    }
    const beamLen=(src,W)=>{ const way=beamPath(src,W); return way?way.length:200; };
    return {stackA,flood,bestMove,solveLen,beamLen,beamPath};
  }

  GEN.spill=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const CFG=CFGS[lvl], n=CFG.n, K=CFG.k, N=n*n;
    const start=new Uint8Array(N);
    for(let i=0;i<N;i++) start[i]=rnd(K);
    const solver=makeSolver(n,K);
    let par=Math.min(solver.solveLen(start),solver.beamLen(start,14));
    if(par<1){
      start[N-1]=(start[0]+1)%K;
      par=Math.max(1,Math.min(solver.solveLen(start),solver.beamLen(start,14)));
    }
    return {n,k:K,grid:Array.from(start),par,limit:par+CFG.slack};
  };

  IMPL.spill=function(el,preset){
    const data=preset&&Array.isArray(preset.grid)&&preset.n&&preset.k
      ? preset
      : GEN.spill(diffLv());
    const n=data.n, K=data.k, N=n*n;
    const solver=makeSolver(n,K);
    const stackA=solver.stackA;
    const par=data.par;
    const grid=new Uint8Array(data.grid);
    const inRegion=new Uint8Array(N);
    const regList=new Int32Array(N);
    let regSize=0, moves=0, hints=0, busy=false, hintedMove=-1;
    let cells=[], gridEl=null, movesEl=null, pctEl=null, msgEl=null;

    function initRegion(){
      inRegion.fill(0);
      const c=grid[0];
      inRegion[0]=1; stackA[0]=0;
      let top=1; regSize=0;
      while(top>0){
        const i=stackA[--top];
        regList[regSize++]=i;
        const r=(i/n)|0, cc=i-r*n;
        if(r>0){ const j=i-n; if(!inRegion[j]&&grid[j]===c){ inRegion[j]=1; stackA[top++]=j; } }
        if(r<n-1){ const j=i+n; if(!inRegion[j]&&grid[j]===c){ inRegion[j]=1; stackA[top++]=j; } }
        if(cc>0){ const j=i-1; if(!inRegion[j]&&grid[j]===c){ inRegion[j]=1; stackA[top++]=j; } }
        if(cc<n-1){ const j=i+1; if(!inRegion[j]&&grid[j]===c){ inRegion[j]=1; stackA[top++]=j; } }
      }
    }
    function setMsg(msg,kind){
      if(!msgEl) return;
      msgEl.className='gmsg'+(kind?' '+kind:'');
      msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
    }
    function build(){
      pips(0,1);
      initRegion();
      const pct=Math.round(regSize*100/N);
      let cellsHTML='';
      for(let i=0;i<N;i++){
        cellsHTML+='<i class="spc'+(inRegion[i]?' in':'')+'" data-i="'+i+'" style="background:'+PAL[grid[i]][0]+'">'+PAL[grid[i]][1]+'</i>';
      }
      el.innerHTML='<div class="gwrap">'+
        '<div class="ppbar"><span>Moves <b class="num" id="spm">'+moves+'</b></span><span>Ideal <b class="num">'+par+'</b></span><span>Spill <b class="num" id="spp">'+pct+'%</b></span></div>'+
        '<div class="spgrid" style="--n:'+n+'" tabindex="0" role="application" aria-label="Board, '+pct+' percent covered. Tap a square to spill its colour. With a keyboard, arrows move and Enter picks">'+cellsHTML+'</div>'+
        gMsg('No move limit. Fewer moves score more.')+
        '</div>';
      gridEl=el.querySelector('.spgrid');
      movesEl=el.querySelector('#spm');
      pctEl=el.querySelector('#spp');
      msgEl=el.querySelector('.gmsg');
      cells=[...el.querySelectorAll('.spc')];
    }
    function syncPal(){ cells.forEach(c=>c.classList.remove('hintglow','spcur')); }
    function play(col){
      if(busy||gPaused||col===grid[0]) return;
      const hex=PAL[col][0];
      /* paint existing region in place and expand frontier once with zero extra flood fills */
      let top=0;
      for(let idx=0;idx<regSize;idx++){
        const i=regList[idx];
        grid[i]=col;
        cells[i].style.backgroundColor=hex;
        cells[i].textContent=PAL[col][1];
        stackA[top++]=i;
      }
      while(top>0){
        const i=stackA[--top];
        const r=(i/n)|0, cc=i-r*n;
        if(r>0){ const j=i-n; if(!inRegion[j]&&grid[j]===col){ inRegion[j]=1; regList[regSize++]=j; stackA[top++]=j; const cEl=cells[j]; cEl.classList.add('in'); cEl.style.setProperty('--w',((r-1+cc)*18)+'ms'); cEl.setAttribute('data-w',''); } }
        if(r<n-1){ const j=i+n; if(!inRegion[j]&&grid[j]===col){ inRegion[j]=1; regList[regSize++]=j; stackA[top++]=j; const cEl=cells[j]; cEl.classList.add('in'); cEl.style.setProperty('--w',((r+1+cc)*18)+'ms'); cEl.setAttribute('data-w',''); } }
        if(cc>0){ const j=i-1; if(!inRegion[j]&&grid[j]===col){ inRegion[j]=1; regList[regSize++]=j; stackA[top++]=j; const cEl=cells[j]; cEl.classList.add('in'); cEl.style.setProperty('--w',((r+cc-1)*18)+'ms'); cEl.setAttribute('data-w',''); } }
        if(cc<n-1){ const j=i+1; if(!inRegion[j]&&grid[j]===col){ inRegion[j]=1; regList[regSize++]=j; stackA[top++]=j; const cEl=cells[j]; cEl.classList.add('in'); cEl.style.setProperty('--w',((r+cc+1)*18)+'ms'); cEl.setAttribute('data-w',''); } }
      }
      moves++; sfx('tap');
      const pct=Math.round(regSize*100/N);
      if(movesEl) movesEl.textContent=moves;
      if(pctEl) pctEl.textContent=pct+'%';
      if(gridEl) gridEl.setAttribute('aria-label','Board, '+pct+' percent covered');

      if(regSize===N){
        busy=true; syncPal();
        setMsg(moves<=par?'Perfect spill!':'Covered in '+moves+' moves','ok');
        sfx('good');
        /* every move past the ideal costs, and the score keeps falling to a floor of 10 */
        const baseScore=moves<=par?100:Math.max(10,100-(moves-par)*8);
        const score=Math.max(10,baseScore-hints*8);
        gLater(()=>stageClear('✓ All one colour',moves+' moves · ideal '+par,()=>showResult(Math.round(score))),480);
      } else {
        syncPal(); setMsg('');
      }
    }
    /* any square will do: the spill takes that square's colour */
    const pickCell=e=>{ const c=e.target.closest('.spc'); if(c) play(grid[+c.dataset.i]); };
    el.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||gPaused||busy||!e.target.closest('.spc')) return;
      e.preventDefault();
      pickCell(e);
    };
    el.onclick=null;
    let cur=0;
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key>='1'&&e.key<=String(K)){ e.preventDefault(); play(+e.key-1); return; }
      if(!e.target||e.target!==gridEl) return;
      const r=(cur/n)|0, c=cur%n, j={ArrowUp:r?cur-n:cur,ArrowDown:r<n-1?cur+n:cur,ArrowLeft:c?cur-1:cur,ArrowRight:c<n-1?cur+1:cur}[e.key];
      if(j!==undefined){ e.preventDefault(); cells[cur].classList.remove('spcur'); cur=j; cells[cur].classList.add('spcur'); }
      else if(e.key==='Enter'||e.key===' '){ e.preventDefault(); play(grid[cur]); }
    }
    gOn(document,'keydown',onKey);
    /* the shorter of the two ways the target was taken from: two moves ahead, or the wider search */
    gSolve(()=>{ const g=new Uint8Array(data.grid);
      const board={g:Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>[PAL[g[r*n+c]][1],PAL[g[r*n+c]][0]]))};
      const near=[]; for(let t=0;t<200&&g.some(v=>v!==g[0]);t++){ const col=solver.bestMove(g); if(col<0) break;
        const old=g[0], q=[0]; g[0]=col; while(q.length){ const i=q.pop(), r=(i/n)|0, c=i%n; for(const j of [r?i-n:-1,r<n-1?i+n:-1,c?i-1:-1,c<n-1?i+1:-1]) if(j>=0&&g[j]===old){ g[j]=col; q.push(j); } } near.push(col); }
      const wide=solver.beamPath(new Uint8Array(data.grid),14), way=wide&&wide.length<near.length?wide:near;
      return {a:['The starting board. It can be covered in '+way.length+' moves.',board],s:way.map(c=>({g:[[[PAL[c][1],PAL[c][0]]]]}))}; });
    gHint(()=>{
      if(busy||gPaused) return null;
      if(hintedMove===moves) return 'Hint already shown for this move';
      const c=solver.bestMove(grid);
      if(c<0) return null;
      return ()=>{
        if(busy) return;
        hints++; hintedMove=moves;
        /* point at a square of that colour on the edge of the spill */
        const near=j=>{ const r=(j/n)|0, q=j%n; return (r&&inRegion[j-n])||(r<n-1&&inRegion[j+n])||(q&&inRegion[j-1])||(q<n-1&&inRegion[j+1]); };
        let at=grid.findIndex((v,j)=>v===c&&!inRegion[j]&&near(j)); if(at<0) at=grid.findIndex((v,j)=>v===c&&!inRegion[j]);
        hintShow(el,'Tap this square next.','.spc[data-i="'+at+'"]');
      };
    });
    build();
  };
})();
