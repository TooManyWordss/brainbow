'use strict';
/* Slide Safari — one square of an animal picture is missing. Slide tiles into the gap until the picture is whole. */
IMPL.safari=function(el){
  /* n = tiles per side, walk = random legal slides used to mix it up (so it can always be undone) */
  const CFG=byDiff([{n:3,walk:16},{n:3,walk:60},{n:4,walk:70},{n:4,walk:220},{n:5,walk:420}]);
  const n=CFG.n, N=n*n, GAP=N-1;
  const pic=SAFARI_ART.ids[dayNo()%SAFARI_ART.ids.length];
  const url='url("data:image/svg+xml,'+encodeURIComponent(SAFARI_ART.svg(pic))+'")';
  const near=i=>{ const r=(i/n)|0, c=i%n; return [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1].filter(x=>x>=0); };
  /* at[cell] = tile showing there; tile GAP is the hole */
  function mix(){
    for(;;){ const at=[...Array(N).keys()]; let g=GAP, last=-1;
      for(let k=0;k<CFG.walk;k++){ const o=near(g).filter(x=>x!==last), j=pick(o); at[g]=at[j]; at[j]=GAP; last=g; g=j; }
      if(at.filter((t,i)=>t!==i).length>=N*.6) return at; }
  }
  /* Solver: places one or two tiles at a time, searching only over where those tiles and the gap are.
     Returns the stages still to do, each a list of cells whose tile slides into the gap. */
  const STAGES=(()=>{ const s=[];
    for(let r=0;r<n-2;r++){ for(let c=0;c<n-2;c++) s.push([r*n+c]); s.push([r*n+n-2,r*n+n-1]); }
    for(let c=0;c<n-2;c++) s.push([(n-2)*n+c,(n-1)*n+c]);
    s.push([(n-2)*n+n-2,(n-2)*n+n-1,(n-1)*n+n-2]); return s; })();
  function plan(at0){
    const at=at0.slice(), lock=new Set(), out=[];
    for(const goal of STAGES){
      const st=[at.indexOf(GAP),...goal.map(t=>at.indexOf(t))], key=a=>a.reduce((k,x)=>k*N+x,0), end=a=>goal.every((g,i)=>a[i+1]===g);
      const seen=new Map([[key(st),null]]), q=[st]; let hit=end(st)?st:null;
      for(let h=0;h<q.length&&!hit;h++){ const a=q[h];
        for(const j of near(a[0])){ if(lock.has(j)) continue;
          const b=a.map((x,i)=>i?(x===j?a[0]:x):j), k=key(b); if(seen.has(k)) continue; seen.set(k,a); q.push(b); if(end(b)){ hit=b; break; } } }
      if(!hit) return null;
      const path=[]; for(let a=hit;;){ const p=seen.get(key(a)); if(!p) break; path.unshift(a[0]); a=p; }
      let g=at.indexOf(GAP); path.forEach(j=>{ at[g]=at[j]; at[j]=GAP; g=j; });
      goal.forEach(g2=>lock.add(g2)); if(path.length) out.push(path);
    }
    return out;
  }
  let at=mix(), moves=0, hints=0, busy=false;
  const target=Math.max(8,Math.round(plan(at).reduce((a,s)=>a+s.length,0)*1.3));
  pips(0,1);
  el.innerHTML='<div class="gwrap"><div class="ppbar sfbar"><span>Moves <b class="num" id="sfm">0</b></span>'+
    '<i class="sfthumb" role="img" aria-label="Finished picture: '+esc(SAFARI_ART.title(pic))+'"></i><span>Target <b class="num">'+target+'</b></span></div>'+
    '<div class="sfb" role="group" aria-label="Sliding picture, '+n+' by '+n+'">'+
    at.map((_,t)=>t===GAP?'':'<button class="sft" data-t="'+t+'"><b>'+(t+1)+'</b></button>').join('')+'<i class="sft sfgap" aria-hidden="true"></i></div>'+
    gMsg('Tap or slide a tile towards the gap')+'</div>';
  const board=el.querySelector('.sfb'), tiles=[...Array(N)].map((_,t)=>t===GAP?el.querySelector('.sfgap'):el.querySelector('.sft[data-t="'+t+'"]'));
  board.style.setProperty('--n',n); el.querySelector('.sfthumb').style.backgroundImage=url;
  tiles.forEach((b,t)=>{ b.style.backgroundImage=url; b.style.backgroundPosition=(t%n)*100/(n-1)+'% '+((t/n)|0)*100/(n-1)+'%'; });
  const cellOf=t=>at.indexOf(t);
  function place(t,dx,dy){ const i=cellOf(t); tiles[t].style.transform='translate('+((i%n)*100+(dx||0))+'%,'+(((i/n)|0)*100+(dy||0))+'%)'; }
  function layout(){
    const g=at.indexOf(GAP);
    for(let t=0;t<N;t++){ place(t); if(t!==GAP){ const i=cellOf(t); tiles[t].setAttribute('aria-label','Tile '+(t+1)+', row '+(((i/n)|0)+1)+', column '+(i%n+1)+(near(g).includes(i)?', can slide':'')); } }
    const m=$('#sfm'); if(m) m.textContent=moves;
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
    if(!free) moves+=L.length; sfx('tap'); layout(); if(!free) check(); return true;
  }
  function check(){
    if(!at.every((t,i)=>t===i)) return;
    busy=true; board.classList.add('done'); sfx('good');
    const over=Math.max(0,moves-target)/(target*1.5), score=100-40*Math.min(1,over)-hints*8;
    gLater(()=>stageClear('✓ '+SAFARI_ART.title(pic),moves+' moves · target '+target,()=>showResult(Math.max(30,Math.round(score)))),900);
  }
  el.onclick=e=>{ const b=e.target.closest('.sft[data-t]'); if(!b||busy) return;
    if(!slide(cellOf(+b.dataset.t))){ b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); sfx('bad'); } };
  /* tiles follow the finger along the line to the gap and settle on whichever side is closer */
  el.onpointerdown=e=>{
    const b=e.target.closest('.sft[data-t]'); if(!b||busy||gPaused||e.button>0||!e.isPrimary) return;
    const i=cellOf(+b.dataset.t), L=line(i); if(!L) return;
    const g=at.indexOf(GAP), horiz=((i/n)|0)===((g/n)|0), sign=i<g?1:-1, size=board.clientWidth/n, ts=L.map(j=>at[j]), x0=e.clientX, y0=e.clientY, ses=gSession;
    let d=0, on=false, vmax=0;
    const end=commit=>{ untrack(); gestureStop=null; if(!on) return; board.classList.remove('drag'); swallowClick();
      if(commit&&ses===gSession&&(d>size*.4||vmax>size*.25&&d>size*.2)) slide(i); else ts.forEach(t=>place(t)); };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return end(false);
      const raw=(horiz?ev.clientX-x0:ev.clientY-y0)*sign; if(!on){ if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<7) return; on=true; board.classList.add('drag'); holdPointer(el,e.pointerId); }
      ev.preventDefault(); const nd=Math.max(0,Math.min(size,raw)); vmax=nd-d; d=nd; const pc=d/size*100*sign; ts.forEach(t=>place(t,horiz?pc:0,horiz?0:pc)); },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    const g=at.indexOf(GAP), r=(g/n)|0, c=g%n, j={ArrowUp:r<n-1?g+n:-1,ArrowDown:r>0?g-n:-1,ArrowLeft:c<n-1?g+1:-1,ArrowRight:c>0?g-1:-1}[e.key];
    if(j===undefined) return; e.preventDefault(); if(j>=0) slide(j);
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{
    if(busy) return null;
    const path=(plan(at)||[])[0]; if(!path) return null;
    return ()=>{ hints++; busy=true; hintShow(el,'Watch: the next piece goes home.');
      const step=k=>{ if(k===path.length){ busy=false; check(); return; } slide(path[k],true); gLater(()=>step(k+1),path.length>24?70:130); }; gLater(()=>step(0),250); };
  });
  layout();
};
