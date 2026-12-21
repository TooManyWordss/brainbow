'use strict';
/* Slide Safari — one square of an animal picture is missing. Slide tiles into the gap until the picture is whole. */
(function(){
  /* n = tiles per side, walk = random legal slides used to mix it up (so it can always be undone) */
  const CFGS=[{n:3,walk:16},{n:4,walk:30},{n:4,walk:120},{n:5,walk:120},{n:5,walk:420}];

  function makeHelpers(n){
    const N=n*n, GAP=N-1;
    const near=i=>{ const r=(i/n)|0, c=i%n; return [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1].filter(x=>x>=0); };
    const NEAR=Array.from({length:N},(_,i)=>near(i));
    const STAGES=(()=>{ const s=[];
      for(let r=0;r<n-2;r++){ for(let c=0;c<n-2;c++) s.push([r*n+c]); s.push([r*n+n-2,r*n+n-1]); }
      for(let c=0;c<n-2;c++) s.push([(n-2)*n+c,(n-1)*n+c]);
      s.push([(n-2)*n+n-2,(n-2)*n+n-1,(n-1)*n+n-2]); return s; })();
    /* Solver: places one or two tiles at a time, searching only over where those tiles and the gap are.
       Returns the stages still to do (or just the first non-empty stage when firstOnly is true). */
    function plan(at0,firstOnly){
      const at=at0.slice(), lock=new Uint8Array(N), out=[];
      for(const goal of STAGES){
        const m=goal.length;
        let already=true;
        for(let i=0;i<m;i++) if(at[goal[i]]!==goal[i]){ already=false; break; }
        if(already){ for(let i=0;i<m;i++) lock[goal[i]]=1; continue; }
        const L=m+1, st=new Array(L);
        st[0]=at.indexOf(GAP);
        let k0=st[0];
        for(let i=0;i<m;i++){ const p=at.indexOf(goal[i]); st[i+1]=p; k0=k0*N+p; }
        const seen=new Set([k0]), q=[st], par=[-1];
        let hitIdx=-1;
        for(let h=0;h<q.length&&hitIdx<0;h++){
          const a=q[h], g0=a[0], nbrs=NEAR[g0];
          for(let u=0;u<nbrs.length;u++){
            const j=nbrs[u]; if(lock[j]) continue;
            const b=new Array(L); b[0]=j; let bk=j, done=true;
            for(let i=1;i<L;i++){ const v=a[i]===j?g0:a[i]; b[i]=v; bk=bk*N+v; if(v!==goal[i-1]) done=false; }
            if(seen.has(bk)) continue;
            seen.add(bk); const idx=q.length; q.push(b); par.push(h);
            if(done){ hitIdx=idx; break; }
          }
        }
        if(hitIdx<0) return null;
        const path=[];
        for(let c=hitIdx;c>0;c=par[c]) path.push(q[c][0]);
        path.reverse();
        if(firstOnly){ if(path.length) return path; }
        let g=at.indexOf(GAP);
        for(let i=0;i<path.length;i++){ const j=path[i]; at[g]=at[j]; at[j]=GAP; g=j; }
        for(let i=0;i<m;i++) lock[goal[i]]=1;
        if(path.length) out.push(path);
      }
      return firstOnly?null:out;
    }
    /* exact shortest solve (IDA* with Manhattan distance) — cheap on 3x3 */
    function optimal(at0){
      const a=at0.slice(), md=(t,i)=>Math.abs(((t/n)|0)-((i/n)|0))+Math.abs(t%n-i%n);
      let h0=0; for(let i=0;i<N;i++) if(a[i]!==GAP) h0+=md(a[i],i);
      let g=a.indexOf(GAP), bound=h0;
      const dfs=(d,h,prev)=>{
        if(h===0) return d; if(d+h>bound) return -(d+h);
        let mn=1e9;
        for(const j of NEAR[g]){ if(j===prev) continue;
          const t=a[j], nh=h-md(t,j)+md(t,g), gg=g;
          a[g]=t; a[j]=GAP; g=j;
          const r=dfs(d+1,nh,gg);
          g=gg; a[j]=t; a[g]=GAP;
          if(r>=0) return r; if(-r<mn) mn=-r; }
        return -mn; };
      for(let it=0;it<60;it++){ const r=dfs(0,h0,-1); if(r>=0) return r; bound=-r; }
      return null;
    }
    return {N,GAP,NEAR,plan,optimal};
  }

  GEN.safari=function(lv,opts){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const CFG=CFGS[lvl], n=CFG.n;
    const {N,GAP,NEAR,plan,optimal}=makeHelpers(n);
    const ids=(typeof SAFARI_ART!=='undefined'&&SAFARI_ART.ids&&SAFARI_ART.ids.length)?SAFARI_ART.ids:['fox'];
    const pic=(opts&&opts.pickRandom)?ids[rnd(ids.length)]:ids[((dayNo()%ids.length)+ids.length)%ids.length];
    /* at[cell] = tile showing there; tile GAP is the hole */
    let at;
    for(;;){
      at=[...Array(N).keys()]; let g=GAP, last=-1;
      for(let k=0;k<CFG.walk;k++){ const o=NEAR[g].filter(x=>x!==last), j=pick(o); at[g]=at[j]; at[j]=GAP; last=g; g=j; }
      if(at.filter((t,i)=>t!==i).length>=N*.6) break;
    }
    const stages=plan(at)||[];
    const planLen=stages.reduce((a,s)=>a+s.length,0), opt=n===3?optimal(at):null;
    /* target sits about 40% above the best possible solve, so it actually means something */
    const par=Math.max(8,opt!=null?Math.round(opt*1.4)+2:Math.round(planLen*0.7));
    return {n,pic,at:at.slice(),par,nums:true};
  };

  IMPL.safari=function(el,preset){
    const data=preset&&Array.isArray(preset.at)&&preset.n
      ? preset
      : GEN.safari(diffLv());
    const n=data.n;
    const {N,GAP,NEAR,plan}=makeHelpers(n);
    const pic=data.pic||SAFARI_ART.ids[0];
    const url='url("data:image/svg+xml,'+encodeURIComponent(SAFARI_ART.svg(pic))+'")';
    let at=data.at.slice(), moves=0, hints=0, busy=false;
    const target=Math.max(1,data.par||16);
    const showNums=data.nums!==false;
    const shakeT=new Array(N).fill(null);
    pips(0,1);
    el.innerHTML='<div class="gwrap"><div class="ppbar sfbar"><span>Moves <b class="num" id="sfm">0</b></span>'+
      '<i class="sfthumb" role="img" aria-label="Finished picture: '+esc(SAFARI_ART.title(pic))+'"></i><span>Target <b class="num">'+target+'</b></span></div>'+
      '<div class="sfb" role="group" aria-label="Sliding picture, '+n+' by '+n+'">'+
      at.map((_,t)=>t===GAP?'':'<button class="sft" data-t="'+t+'">'+(showNums?'<b>'+(t+1)+'</b>':'')+'</button>').join('')+'<i class="sft sfgap" aria-hidden="true"></i></div>'+
      gMsg('Tap or slide a tile towards the gap')+'</div>';
    const board=el.querySelector('.sfb'), movesEl=$('#sfm'), msgEl=el.querySelector('.gmsg');
    const tiles=[...Array(N)].map((_,t)=>t===GAP?el.querySelector('.sfgap'):el.querySelector('.sft[data-t="'+t+'"]'));
    board.style.setProperty('--n',n); el.querySelector('.sfthumb').style.backgroundImage=url;
    tiles.forEach((b,t)=>{ b.style.backgroundImage=url; b.style.backgroundPosition=(t%n)*100/(n-1)+'% '+((t/n)|0)*100/(n-1)+'%'; });
    const cellOf=t=>at.indexOf(t);
    function place(t,dx,dy){ const i=cellOf(t); tiles[t].style.transform='translate('+((i%n)*100+(dx||0))+'%,'+(((i/n)|0)*100+(dy||0))+'%)'; }
    function clearMsg(){ if(msgEl&&(msgEl.textContent||msgEl.className!=='gmsg')){ msgEl.className='gmsg'; msgEl.textContent=''; } }
    function layout(){
      const g=at.indexOf(GAP), nbrs=NEAR[g];
      for(let t=0;t<N;t++){ place(t); if(t!==GAP){ const i=cellOf(t); tiles[t].setAttribute('aria-label','Tile '+(t+1)+', row '+(((i/n)|0)+1)+', column '+(i%n+1)+(nbrs.includes(i)?', can slide':'')); } }
      if(movesEl) movesEl.textContent=moves;
    }
    /* the tiles between cell i and the gap, nearest the gap first; null when they are not in line */
    function line(i){
      const g=at.indexOf(GAP); if(i===g) return null;
      const sr=((i/n)|0)===((g/n)|0), sc=i%n===g%n; if(!sr&&!sc) return null;
      const step=(sr?1:n)*(i<g?-1:1), out=[]; for(let j=g+step;;j+=step){ out.push(j); if(j===i) break; } return out;
    }
    function slide(i,free){
      const L=line(i); if(!L||busy&&!free) return false;
      let g=at.indexOf(GAP); L.forEach(j=>{ at[g]=at[j]; at[j]=GAP; g=j; });
      if(!free){ moves+=L.length; clearMsg(); }
      sfx('tap'); layout(); if(!free) check(); return true;
    }
    function check(){
      if(!at.every((t,i)=>t===i)) return;
      busy=true; board.classList.add('done'); sfx('good');
      const over=Math.max(0,moves-target)/(target*1.5), score=100-40*Math.min(1,over)-hints*8;
      gLater(()=>stageClear('✓ '+SAFARI_ART.title(pic),moves+' moves · target '+target,()=>showResult(Math.max(30,Math.round(score)))),900);
    }
    el.onclick=e=>{ const b=e.target.closest('.sft[data-t]'); if(!b||busy||gPaused) return;
      const t=+b.dataset.t;
      if(!slide(cellOf(t))){
        gCancel(shakeT[t]);
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        shakeT[t]=gLater(()=>{ b.classList.remove('shake'); shakeT[t]=null; },180);
        sfx('bad');
      } };
    /* tiles follow the finger along the line to the gap and settle on whichever side is closer */
    el.onpointerdown=e=>{
      const b=e.target.closest('.sft[data-t]'); if(!b||busy||gPaused||e.button>0||!e.isPrimary) return;
      const i=cellOf(+b.dataset.t), L=line(i); if(!L) return;
      const size=board.clientWidth/n; if(!(size>0)) return;
      const g=at.indexOf(GAP), horiz=((i/n)|0)===((g/n)|0), sign=i<g?1:-1, ts=L.map(j=>at[j]), x0=e.clientX, y0=e.clientY, ses=gSession;
      let d=0, on=false, captured=false, vel=0, lastT=performance.now();
      const end=commit=>{
        untrack(); gestureStop=null;
        if(captured){ releasePointer(el,e.pointerId); captured=false; }
        if(!on) return;
        board.classList.remove('drag'); swallowClick();
        if(commit&&ses===gSession&&!gPaused&&(d>size*.38||(vel>.35&&d>size*.12))) slide(i);
        else ts.forEach(t=>place(t));
      };
      const untrack=trackPointer(e.pointerId,ev=>{
        if(ses!==gSession||gPaused) return end(false);
        const dx=ev.clientX-x0, dy=ev.clientY-y0;
        const raw=(horiz?dx:dy)*sign, perp=Math.abs(horiz?dy:dx);
        if(!on){
          if(Math.hypot(dx,dy)<7) return;
          if(raw<=4||raw<perp*.75) return;
          on=true; board.classList.add('drag'); holdPointer(el,e.pointerId); captured=true; lastT=performance.now();
        }
        ev.preventDefault();
        const now=performance.now(), dt=now-lastT, nd=Math.max(0,Math.min(size,raw));
        if(dt>0){ vel=(nd-d)/dt; lastT=now; }
        d=nd; const pc=d/size*100*sign; ts.forEach(t=>place(t,horiz?pc:0,horiz?0:pc));
      },()=>end(true),()=>end(false));
      gestureStop=()=>end(false);
    };
    function onKey(e){
      if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
      const g=at.indexOf(GAP), r=(g/n)|0, c=g%n, j={ArrowUp:r<n-1?g+n:-1,ArrowDown:r>0?g-n:-1,ArrowLeft:c<n-1?g+1:-1,ArrowRight:c>0?g-1:-1}[e.key];
      if(j===undefined) return; e.preventDefault(); if(j>=0) slide(j);
    }
    gOn(document,'keydown',onKey);
    gClean(()=>{ board.classList.remove('drag'); for(let t=0;t<N;t++){ gCancel(shakeT[t]); shakeT[t]=null; } });
    gHint(()=>{
      if(busy) return null;
      const path=plan(at,true); if(!path||!path.length) return null;
      return ()=>{ hints++; busy=true; hintShow(el,'Watch: the next piece goes home.');
        const delay=Math.max(45,Math.min(95,Math.round(900/path.length)));
        const step=k=>{ if(k===path.length){ busy=false; check(); return; } slide(path[k],true); gLater(()=>step(k+1),delay); }; gLater(()=>step(0),140); };
    });
    layout();
  };
})();
