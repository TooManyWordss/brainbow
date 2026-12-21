'use strict';
/* Color Spill — the paint starts in the top-left corner. Pick a colour and the spill takes it, soaking up every
   touching square of that colour. Cover the whole board within the move limit. */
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
    function beamLen(src,W){
      let beam=[src.slice()];
      for(let m=1;m<=200;m++){
        const next=[];
        for(const g of beam){
          flood(g,seenA,stackA); const cur=g[0];
          for(let a=0;a<K;a++){
            if(a===cur) continue;
            const h=new Uint8Array(N); applyMask(g,h,seenA,a);
            const sz=flood(h,seen1,stackA); if(sz===N) return m;
            const left=new Uint8Array(K); let lc=0;
            for(let i=0;i<N;i++) if(!seen1[i]&&!left[h[i]]){ left[h[i]]=1; lc++; }
            next.push({h,sc:sz-lc*N/K/2});
          }
        }
        next.sort((x,y)=>y.sc-x.sc); beam=next.slice(0,W).map(x=>x.h);
      }
      return 200;
    }
    return {stackA,flood,bestMove,solveLen,beamLen};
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
    const par=data.par, limit=data.limit;
    const grid=new Uint8Array(data.grid);
    const inRegion=new Uint8Array(N);
    const regList=new Int32Array(N);
    let regSize=0, moves=0, hints=0, busy=false, hintedMove=-1;
    let cells=[], palBtns=[], gridEl=null, movesEl=null, pctEl=null, msgEl=null;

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
        cellsHTML+='<i class="spc'+(inRegion[i]?' in':'')+'" style="background:'+PAL[grid[i]][0]+'"></i>';
      }
      el.innerHTML='<div class="gwrap">'+
        '<div class="ppbar"><span>Moves <b class="num" id="spm">'+moves+'</b> / '+limit+'</span><span>Spill <b class="num" id="spp">'+pct+'%</b></span></div>'+
        '<div class="spgrid" style="--n:'+n+'" role="img" aria-label="Board, '+pct+' percent covered">'+cellsHTML+'</div>'+
        gMsg('Target: '+par+' moves. You have '+limit+'.')+
        '<div class="sppal" style="touch-action:manipulation">'+PAL.slice(0,K).map(([c,s],k)=>'<button class="spk" data-c="'+k+'" style="--pc:'+c+';touch-action:manipulation"'+(k===grid[0]?' disabled':'')+' aria-label="Colour '+(k+1)+'"><span>'+s+'</span></button>').join('')+'</div></div>';
      gridEl=el.querySelector('.spgrid');
      movesEl=el.querySelector('#spm');
      pctEl=el.querySelector('#spp');
      msgEl=el.querySelector('.gmsg');
      cells=[...el.querySelectorAll('.spc')];
      palBtns=[...el.querySelectorAll('.spk')];
    }
    function syncPal(){
      const cur=grid[0];
      for(let k=0;k<K;k++){
        const b=palBtns[k];
        b.disabled=busy||k===cur;
        b.classList.remove('hintglow');
      }
    }
    function play(col){
      if(busy||gPaused||col===grid[0]) return;
      const hex=PAL[col][0];
      /* paint existing region in place and expand frontier once with zero extra flood fills */
      let top=0;
      for(let idx=0;idx<regSize;idx++){
        const i=regList[idx];
        grid[i]=col;
        cells[i].style.backgroundColor=hex;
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
        const baseScore=moves<=par?100:Math.max(40,100-(moves-par)*12);
        const score=Math.max(10,baseScore-hints*8);
        gLater(()=>stageClear('✓ All one colour',moves+' moves · target '+par,()=>showResult(Math.round(score))),480);
      } else if(moves>=limit){
        busy=true; syncPal();
        setMsg('Out of moves','bad'); sfx('bad');
        const ratio=regSize/N;
        gLater(()=>showResult(Math.round(35*ratio),'Out of moves at '+Math.round(ratio*100)+'%'),550);
      } else {
        syncPal();
        const left=limit-moves;
        setMsg(left<=3?(left===1?'Last move':left+' moves left'):'',left<=3?'bad':'');
      }
    }
    el.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||gPaused||busy) return;
      const b=e.target.closest('[data-c]'); if(!b||b.disabled) return;
      e.preventDefault();
      play(+b.dataset.c);
    };
    el.onclick=e=>{
      if(e.detail!==0||gPaused||busy) return;
      const b=e.target.closest('[data-c]'); if(b&&!b.disabled) play(+b.dataset.c);
    };
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key>='1'&&e.key<=String(K)){ e.preventDefault(); play(+e.key-1); }
    }
    gOn(document,'keydown',onKey);
    gHint(()=>{
      if(busy||gPaused) return null;
      if(hintedMove===moves) return 'Hint already shown for this move';
      const c=solver.bestMove(grid);
      if(c<0) return null;
      return ()=>{
        if(busy) return;
        hints++; hintedMove=moves;
        hintShow(el,'Try this colour next.','.spk[data-c="'+c+'"]');
      };
    });
    build();
  };
})();
