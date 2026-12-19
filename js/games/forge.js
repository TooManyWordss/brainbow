'use strict';
/* Shape Forge — drag pieces onto the board to cover the dashed silhouette exactly */
IMPL.forge=function(el){
  const PCOL=['var(--c)','var(--w4)','var(--w3)','var(--w5)','var(--w2)','var(--w1)'];
  const SHAPES={
    '2-bar':[[0,0],[1,0]], '3-bar':[[0,0],[1,0],[2,0]], 'Corner':[[0,0],[1,0],[1,1]],
    'T piece':[[0,0],[0,1],[0,2],[1,1]], 'L piece':[[0,0],[1,0],[2,0],[2,1]], 'S piece':[[0,1],[0,2],[1,0],[1,1]],
    'Square':[[0,0],[0,1],[1,0],[1,1]], '4-bar':[[0,0],[1,0],[2,0],[3,0]]
  };
  /* board size, pieces per level, which shapes can appear */
  const CFG=byDiff([{N:5,k:2,s:['2-bar','Corner','3-bar']},{N:5,k:3,s:['2-bar','Corner','3-bar','T piece']},
    {N:6,k:4,s:['Corner','3-bar','T piece','L piece','Square']},{N:6,k:5,s:['Corner','T piece','L piece','S piece','Square','3-bar']},
    {N:7,k:6,s:['T piece','L piece','S piece','Square','4-bar','Corner']}]);
  const N=CFG.N;
  function rotCells(cells,r){ let c=cells.map(x=>[x[0],x[1]]);
    for(let k=0;k<r;k++){ c=c.map(x=>[x[1],-x[0]]); const mr=Math.min(...c.map(x=>x[0])), mc=Math.min(...c.map(x=>x[1])); c=c.map(x=>[x[0]-mr,x[1]-mc]); }
    if(!r){ const mr=Math.min(...c.map(x=>x[0])), mc=Math.min(...c.map(x=>x[1])); c=c.map(x=>[x[0]-mr,x[1]-mc]); }
    return c.sort((a,b)=>a[0]-b[0]||a[1]-b[1]); }
  /* grow a connected silhouette out of k random pieces; hand the pieces over in a random rotation */
  function makeLevel(){
    for(let tries=0;tries<500;tries++){
      const used=new Set(), pieces=[], key=(r,c)=>r+','+c;
      for(let i=0;i<CFG.k;i++){ const name=pick(CFG.s); let done=false;
        for(let t=0;t<200&&!done;t++){ const cs=rotCells(SHAPES[name],rnd(4)), r0=rnd(N), c0=rnd(N);
          const cells=cs.map(x=>[x[0]+r0,x[1]+c0]);
          if(cells.some(x=>x[0]>=N||x[1]>=N||used.has(key(...x)))) continue;
          if(used.size&&!cells.some(x=>[[1,0],[-1,0],[0,1],[0,-1]].some(d=>used.has(key(x[0]+d[0],x[1]+d[1]))))) continue;
          cells.forEach(x=>used.add(key(...x))); pieces.push({name,cells:rotCells(SHAPES[name],rnd(4))}); done=true; }
        if(!done) break; }
      if(pieces.length===CFG.k) return {guides:[...used].map(k=>k.split(',').map(Number)),pieces};
    }
    const barName=CFG.s.includes('2-bar')?'2-bar':CFG.s.includes('3-bar')?'3-bar':'4-bar';
    const base=SHAPES[barName], h=Math.max(...base.map(x=>x[0]))+1;
    const r0=Math.floor((N-h)/2), c0=Math.floor((N-CFG.k)/2);
    const guides=[], pieces=[];
    for(let i=0;i<CFG.k;i++){
      base.forEach(x=>guides.push([x[0]+r0,x[1]+c0+i]));
      pieces.push({name:barName,cells:rotCells(base,i%2)});
    }
    return {guides,pieces};
  }
  const levels=[makeLevel(),makeLevel()];
  let li=0,placed,pi=0,rot,hist=[],miss,total=0,freshP=-1,busy=false,shakeG=false,dragging=false,dragLi=-1,dragCells=[];
  /* the block you "hold" a piece by from the tray: its top row's leftmost block */
  const anchorOf=cs=>cs[0];
  function uniqueRots(p){
    const cs=levels[li].pieces[p].cells, seen=new Set();
    for(let r=0;r<4;r++) seen.add(rotCells(cs,r).map(x=>x[0]+','+x[1]).join(' '));
    return seen.size;
  }
  function pushHist(){
    hist.push({placed:placed.map(x=>x?x.map(c=>c.slice()):null),rot:rot.slice(),pi});
  }
  function start(){ placed=levels[li].pieces.map(()=>null); pi=0; rot=levels[li].pieces.map(()=>0); hist=[]; miss=0; busy=false; draw(); }
  function occ(){ const m={}; placed.forEach((p,idx)=>{ if(p) p.forEach(c=>m[c[0]+','+c[1]]=idx); }); return m; }
  function draw(msg,kind){
    const L=levels[li], o=occ();
    clearPre();
    pips(li,levels.length);
    const anyPlaced=placed.some(Boolean);
    const canRot=!placed[pi]&&uniqueRots(pi)>1;
    const mini=p=>{ const cs=rotCells(L.pieces[p].cells,rot[p]);
      const mr=Math.max(...cs.map(c=>c[0]))+1, mc=Math.max(...cs.map(c=>c[1]))+1;
      let s='<span style="display:inline-grid;grid-template-columns:repeat('+mc+',9px);gap:2px;color:'+PCOL[p]+'">';
      for(let r=0;r<mr;r++)for(let c=0;c<mc;c++){ const on=cs.some(x=>x[0]===r&&x[1]===c);
        s+='<span style="width:9px;height:9px;border-radius:2px;background:'+(on?'currentColor':'transparent')+'"></span>'; }
      return s+'</span>'; };
    el.innerHTML='<div class="gwrap">'+
      '<div class="pieces">'+L.pieces.map((p,idx)=>'<button class="tac piece'+(placed[idx]?' placed':' drg')+(pi===idx?' sel':'')+'" data-p="'+idx+'" aria-label="'+p.name+(placed[idx]?', placed, tap to lift':pi===idx?', selected, tap again to rotate':', select or drag onto board')+'">'+mini(idx)+'</button>').join('')+
      '</div>'+
      '<div class="grid5'+(shakeG?' shake':'')+'" style="grid-template-columns:repeat('+N+',1fr)">'+Array.from({length:N*N},(_,n)=>{ const r=Math.floor(n/N),c=n%N;
        const g=L.guides.some(x=>x[0]===r&&x[1]===c); const f=o[r+','+c];
        if(f!=null){ const k=placed[f].findIndex(x=>x[0]===r&&x[1]===c);
          return '<button class="gcell fill drg'+(f===freshP?' a-pop':'')+'" data-rc="'+r+','+c+'" style="--pc:'+PCOL[f]+';animation-delay:'+(k*45)+'ms" aria-label="Placed piece, tap to lift"></button>'; }
        return '<button class="gcell'+(g?' guide':'')+'" data-rc="'+r+','+c+'" aria-label="'+(g?'Target cell':'Empty cell')+'"></button>'; }).join('')+'</div>'+
      gMsg(msg,kind)+gBar([['undo','Undo',!hist.length||busy],['clear','Clear',!anyPlaced||busy]],[['rot','↻ Rotate',!canRot||busy]])+'</div>';
    freshP=-1; shakeG=false;
  }
  function checkWin(){ const o=occ(); return levels[li].guides.every(g=>o[g[0]+','+g[1]]!=null); }
  /* every spot piece p could take near where it was dropped, best first. (fr,fc) = board coords (may be fractional)
     under the held block `grab`. Tries all 4 turns (current first) at every shift onto free target cells (p's own count
     as free: it may be moving), keeps spots that overlap the dropped piece, scores closeness + overlap - turning.
     Overlap is the real area shared with the dropped blocks, so a drop on a gap or half past an edge counts the
     cells on both sides the same way (rounding would favour one side) */
  function fits(p,fr,fc,grab){
    const L=levels[li], key=x=>x[0]+','+x[1], o=occ(), GS=new Set(L.guides.map(key));
    const free=x=>GS.has(key(x))&&(o[key(x)]==null||o[key(x)]===p);
    const mid=cs=>[cs.reduce((s,x)=>s+x[0],0)/cs.length,cs.reduce((s,x)=>s+x[1],0)/cs.length];
    const ghost=rotCells(L.pieces[p].cells,rot[p]).map(x=>[x[0]-grab[0]+fr,x[1]-grab[1]+fc]), gm=mid(ghost);
    const area=cs=>cs.reduce((s,x)=>s+ghost.reduce((t,g)=>t+Math.max(0,1-Math.abs(g[0]-x[0]))*Math.max(0,1-Math.abs(g[1]-x[1])),0),0);
    const seen=new Set(), out=[];
    for(let i=0;i<4;i++){ const r=(rot[p]+i)%4, base=rotCells(L.pieces[p].cells,r);
      for(let dr=0;dr<N;dr++) for(let dc=0;dc<N;dc++){ const cs=base.map(x=>[x[0]+dr,x[1]+dc]), id=cs.map(key).join(' ');
        if(seen.has(id)||!cs.every(free)) continue; seen.add(id); /* bars/squares repeat under turning: keep the first */
        const hit=area(cs); if(hit<1e-6) continue;
        const m=mid(cs); out.push({r,cells:cs,score:Math.hypot(m[0]-gm[0],m[1]-gm[1])-.75*hit+(r===rot[p]?0:.6)}); } }
    return out.sort((a,b)=>a.score-b.score);
  }
  /* the spots choose() weighs: all of them (they all overlap the drop, and the solver is quick), capped for safety */
  const near=list=>list.slice(0,24);
  /* look ahead: best spot first, take the first that leaves the board solvable ('unknown' = too deep to tell, allow it).
     The whole list, not just the closest few: a turned piece right on target can score below an unturned dead end.
     An exact drop on a dead end too: it moves to the best solvable spot it overlaps; with none, it stays (warned) */
  function choose(p,list){
    for(const c of near(list)){
      const keep=placed.slice(); keep[p]=c.cells; if(solve(keep,4000)) return {c,ok:true}; }
    return {c:list[0],ok:false}; /* still placed (legal), just warned */
  }
  /* drop piece p with its block `grab` at (fr,fc): snaps to the best nearby spot, turning it if needed */
  function place(p,fr,fc,grab){
    const L=levels[li], list=fits(p,fr,fc,grab);
    if(!list.length){ pi=p; miss++; shakeG=true; sfx('bad'); draw('Doesn’t fit there','bad'); return; }
    const {c,ok}=choose(p,list), turned=c.r!==rot[p];
    pushHist();
    placed[p]=c.cells; rot[p]=c.r; freshP=p; tone(392+p*130,.08); /* rot follows, so the tray mini shows the turned shape */
    const nxt=placed.findIndex(x=>!x); pi=nxt>=0?nxt:p;
    if(checkWin()){
      const pts=Math.max(25,50-5*miss); busy=true; draw('Every cell covered!','ok');
      gLater(()=>stageClear(miss===0?'Flawless forge!':'Shape forged','+'+pts+' pts',()=>{
        total+=pts; li++; if(li<levels.length) start(); else showResult(Math.min(100,total)); }),450);
      return;
    }
    if(!ok) draw('That leaves a gap no piece can fill — try moving it','bad');
    else if(turned) draw('Turned the '+L.pieces[p].name+' to fit','ok');
    else draw();
  }
  function lift(p){ if(!placed[p]) return; pushHist(); placed[p]=null; pi=p; sfx('tap'); draw(); }
  function undo(){ const h=hist.pop(); if(!h) return; placed=h.placed; rot=h.rot; pi=h.pi; sfx('tap'); draw(); }
  function rotateCur(){
    if(placed[pi]||uniqueRots(pi)<=1) return;
    rot[pi]=(rot[pi]+1)%4; sfx('tap'); draw();
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||busy||dragging) return;
    const L=levels[li];
    if(b.dataset.p!=null){
      const p=+b.dataset.p;
      if(placed[p]){ lift(p); return; }
      if(pi===p){
        if(uniqueRots(p)>1){ rot[p]=(rot[p]+1)%4; sfx('tap'); draw(); }
        else sfx('tap');
        return;
      }
      pi=p; sfx('tap'); draw(); return;
    }
    if(b.dataset.r==='undo'){ undo(); return; }
    if(b.dataset.r==='rot'){ rotateCur(); return; }
    if(b.dataset.r==='clear'){ if(placed.some(Boolean)){ pushHist(); placed=L.pieces.map(()=>null); pi=0; sfx('tap'); draw(); } return; }
    if(b.dataset.rc){
      const [r,c]=b.dataset.rc.split(',').map(Number); const at=occ()[r+','+c];
      if(at!=null){ lift(at); return; }
      if(placed[pi]){ sfx('bad'); draw('That piece is already placed — drag it to move it','bad'); return; }
      place(pi,r,c,anchorOf(rotCells(L.pieces[pi].cells,rot[pi])));
    }
  };
  /* which piece and which of its blocks the drag is holding */
  function grabOf(d){
    const L=levels[li];
    if(d.p!=null){ const p=+d.p; return {p,grab:anchorOf(rotCells(L.pieces[p].cells,rot[p]))}; }
    const [r,c]=d.rc.split(',').map(Number), p=occ()[r+','+c];
    const mr=Math.min(...placed[p].map(x=>x[0])), mc=Math.min(...placed[p].map(x=>x[1]));
    return {p,grab:[r-mr,c-mc]};
  }
  /* the board as it sits on screen right now (it can scroll mid-drag): centre of cell 0,0 and the step from one
     cell centre to the next, gap included. Centres, so a popping (scaled) cell doesn't skew it */
  function gridGeo(){
    const cs=el.querySelectorAll('.grid5 .gcell'); if(cs.length!==N*N) return null;
    const a=cs[0].getBoundingClientRect(), b=cs[N*N-1].getBoundingClientRect();
    const g={x:a.left+a.width/2,y:a.top+a.height/2,sx:(b.left-a.left+(b.width-a.width)/2)/(N-1),sy:(b.top-a.top+(b.height-a.height)/2)/(N-1)};
    return g.sx>0&&g.sy>0?g:null;
  }
  /* screen point -> fractional [row,col] (a gap between cells rounds to the nearer one); null once it is more than
     ~0.65 of a cell beyond the board's edge */
  function ptToRC(x,y){ const g=gridGeo(); if(!g) return null;
    const r=(y-g.y)/g.sy, c=(x-g.x)/g.sx, M=.5+.65;
    return r<-M||c<-M||r>N-1+M||c>N-1+M?null:[r,c]; }
  /* the piece and grab a drag holds, or null when its placed cell is gone (e.g. lifted under the finger) */
  const held=d=>d.p!=null||(d.rc&&occ()[d.rc]!=null)?grabOf(d):null;
  /* live drop preview: tint the cells the piece would land on. choose() runs the solver, so it only re-runs when
     the spots it picks from change (near(), shared with choose) */
  let preKey='', preEls=[];
  function clearPre(){ preEls.forEach(n=>{ n.classList.remove('fpre'); if(!n.classList.contains('fill')) n.style.removeProperty('--pc'); }); preEls=[]; preKey=''; }
  function showPre(p,fr,fc,grab){
    const list=fits(p,fr,fc,grab); if(!list.length) return clearPre();
    const key=p+'|'+near(list).map(c=>c.cells.join(' ')).join('/');
    if(key===preKey&&preEls.every(n=>n.isConnected)) return; /* a redraw wipes the classes: then paint again */
    const {c}=choose(p,list); clearPre(); preKey=key;
    c.cells.forEach(q=>{ const n=el.querySelector('.gcell[data-rc="'+q[0]+','+q[1]+'"]'); if(!n) return;
      n.classList.add('fpre'); n.style.setProperty('--pc',PCOL[p]); preEls.push(n); });
  }
  function preview(d,x,y){
    if(busy||li!==dragLi) return clearPre(); /* the round changed under a held drag */
    const at=ptToRC(x,y), h=at&&held(d); if(!h) return clearPre();
    showPre(h.p,at[0],at[1],h.grab);
  }
  /* desktop hover preview for selected unplaced piece */
  el.onpointermove=e=>{
    if(e.pointerType==='touch'||dragging||busy||gPaused) return;
    if(placed[pi]) return clearPre();
    const cell=e.target.closest('.gcell');
    if(!cell||!el.contains(cell)||cell.classList.contains('fill')) return clearPre();
    const [r,c]=cell.dataset.rc.split(',').map(Number);
    showPre(pi,r,c,anchorOf(rotCells(levels[li].pieces[pi].cells,rot[pi])));
  };
  el.onpointerleave=()=>{ if(!dragging) clearPre(); };
  gDrag(el,{src:'.drg',drop:'.gcell',hover:false,touchLift:38,
    onStart:d=>{
      dragCells=[];
      if(d.rc){
        const p=occ()[d.rc];
        if(p!=null&&placed[p]){
          placed[p].forEach(([r,c])=>{
            const n=el.querySelector('.gcell[data-rc="'+r+','+c+'"]');
            if(n){ n.classList.add('dragsrc'); dragCells.push(n); }
          });
        }
      }
    },
    onMove:preview,
    onEnd:()=>{ dragging=false; dragCells.forEach(n=>n.classList.remove('dragsrc')); dragCells=[]; clearPre(); },
    ghost:(s,d,x,y,lift)=>{ /* a full-size copy of the piece, held by the grabbed block */
      dragging=true; dragLi=li;
      const {p,grab}=grabOf(d), cell=el.querySelector('.gcell'), g=gridGeo();
      /* cell size and gap from the live board, not a fixed 6px: offsetWidth and the CSS gap are layout px, the step is
         on screen, so their ratio also holds if the board is scaled */
      const gap=parseFloat(getComputedStyle(cell.parentNode).columnGap)||0, w=cell.offsetWidth||1;
      const sx=g?g.sx:cell.getBoundingClientRect().width+gap, sy=g?g.sy:sx, size=sx*w/(w+gap);
      const cs=rotCells(levels[li].pieces[p].cells,rot[p]);
      const R=Math.max(...cs.map(c=>c[0]))+1, C=Math.max(...cs.map(c=>c[1]))+1;
      const n=document.createElement('div'); n.className='fghost';
      n.style.cssText='grid-template-columns:repeat('+C+','+size+'px);grid-auto-rows:'+size+'px;gap:'+Math.max(0,sy-size)+'px '+Math.max(0,sx-size)+'px;--pc:'+PCOL[p];
      for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const i=document.createElement('i');
        if(!cs.some(q=>q[0]===r&&q[1]===c)) i.style.visibility='hidden'; n.appendChild(i); }
      return {node:n,ox:grab[1]*sx+size/2,oy:grab[0]*sy+size/2+(lift||0)}; },
    /* the release point, not the cell under it: a drop on a gap or just past the edge still lands. Well off the
       board lifts a placed piece and does nothing for a tray piece (never a miss) */
    onDrop:(d,t,x,y)=>{ if(busy||li!==dragLi) return; const h=held(d); if(!h) return;
      const at=ptToRC(x,y);
      if(!at){ if(placed[h.p]) lift(h.p); return; }
      place(h.p,at[0],at[1],h.grab); }});
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||dragging||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='r'||e.key==='R'||(e.key===' '&&!(e.target&&e.target.closest&&e.target.closest('.abtn:not([data-r="rot"])')))){
      e.preventDefault(); rotateCur(); return;
    }
    if(/^[1-6]$/.test(e.key)){
      const idx=+e.key-1;
      if(idx<levels[li].pieces.length){
        e.preventDefault();
        if(placed[idx]) lift(idx);
        else { pi=idx; sfx('tap'); draw(); }
      }
      return;
    }
    if(e.key==='Backspace'||e.key==='z'||e.key==='Z'){
      if(hist.length){ e.preventDefault(); undo(); }
    }
  }
  document.addEventListener('keydown',onKey);
  /* full solution (piece -> rotation + cells) holding the pieces in `keep` (an array like placed, or null) fixed.
     null = no solution; 'unknown' = gave up after `budget` steps */
  function solve(keep,budget=Infinity){ /* exact cover: always fill the first uncovered target cell */
    const L=levels[li], key=x=>x[0]+','+x[1], G=L.guides.map(key).sort((a,b)=>{ const [ar,ac]=a.split(',').map(Number),[br,bc]=b.split(',').map(Number); return ar-br||ac-bc; });
    const GS=new Set(G), used=new Set(), sol=[], free=L.pieces.map(()=>true), OUT={}; let steps=0;
    if(keep) for(let p=0;p<keep.length;p++) if(keep[p]){
      if(keep[p].some(x=>!GS.has(key(x))||used.has(key(x)))) return null;
      keep[p].forEach(x=>used.add(key(x))); sol[p]={r:rot[p],cells:keep[p]}; free[p]=false; }
    const rec=()=>{ if(++steps>budget) throw OUT;
      const tgt=G.find(k=>!used.has(k)); if(!tgt) return free.every(f=>!f);
      const [tr,tc]=tgt.split(',').map(Number), tried=new Set();
      for(let p=0;p<free.length;p++){ if(!free[p]) continue;
        const nm=L.pieces[p].name; if(tried.has(nm)) continue; tried.add(nm); /* same shape here = same subtree */
        const seen=new Set();
        for(let rr=0;rr<4;rr++){ const base=rotCells(L.pieces[p].cells,rr);
          /* the target is the first free cell, so only the piece's own first (row-major) block can sit on it */
          const cs=base.map(x=>[x[0]-base[0][0]+tr,x[1]-base[0][1]+tc]), id=cs.map(key).join(' ');
          if(seen.has(id)) continue; seen.add(id);
          if(cs.some(x=>!GS.has(key(x))||used.has(key(x)))) continue;
          cs.forEach(x=>used.add(key(x))); free[p]=false; sol[p]={r:rr,cells:cs};
          if(rec()) return true;
          cs.forEach(x=>used.delete(key(x))); free[p]=true; } }
      return false; };
    try{ return rec()?sol:null; }catch(e){ if(e===OUT) return 'unknown'; throw e; }
  }
  gHint(()=>{
    if(busy) return null;
    const s=solve(placed)||solve(null); if(!s) return null;
    const same=(a,b)=>a&&b&&a.length===b.length&&a.every(x=>b.some(y=>y[0]===x[0]&&y[1]===x[1]));
    const p=s.findIndex((x,i)=>!same(placed[i],x.cells)); if(p<0) return null;
    const L=levels[li];
    return ()=>{ /* lift pieces in the way, set the right rotation, light up the target cells */
      pushHist();
      placed=placed.map((x,i)=>x&&i!==p&&x.some(q=>s[p].cells.some(y=>y[0]===q[0]&&y[1]===q[1]))?null:x);
      placed[p]=null; rot[p]=s[p].r; pi=p; draw();
      hintShow(el,'The '+L.pieces[p].name+' goes on the glowing cells (already rotated for you)','.piece[data-p="'+p+'"]');
      s[p].cells.forEach(x=>{ const c=el.querySelector('.gcell[data-rc="'+x[0]+','+x[1]+'"]'); if(c){ c.classList.add('ghintc'); c.style.setProperty('--hc',PCOL[p]); } }); };
  });
  start();
};
