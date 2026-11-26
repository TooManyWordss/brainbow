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
  }
  function rotCells(cells,r){ let c=cells.map(x=>[x[0],x[1]]);
    for(let k=0;k<r;k++){ c=c.map(x=>[x[1],-x[0]]); const mr=Math.min(...c.map(x=>x[0])), mc=Math.min(...c.map(x=>x[1])); c=c.map(x=>[x[0]-mr,x[1]-mc]); }
    if(!r){ const mr=Math.min(...c.map(x=>x[0])), mc=Math.min(...c.map(x=>x[1])); c=c.map(x=>[x[0]-mr,x[1]-mc]); }
    return c.sort((a,b)=>a[0]-b[0]||a[1]-b[1]); }
  const levels=[makeLevel(),makeLevel()];
  let li=0,placed,pi=0,rot,miss,total=0,freshP=-1,busy=false,shakeG=false;
  /* the block you "hold" a piece by from the tray: its top row's leftmost block */
  const anchorOf=cs=>cs[0];
  function start(){ placed=levels[li].pieces.map(()=>null); pi=0; rot=levels[li].pieces.map(()=>0); miss=0; busy=false; draw(); }
  function occ(){ const m={}; placed.forEach((p,idx)=>{ if(p) p.forEach(c=>m[c[0]+','+c[1]]=idx); }); return m; }
  function draw(msg,kind){
    const L=levels[li], o=occ();
    const covered=L.guides.filter(g=>o[g[0]+','+g[1]]!=null).length;
    const mini=p=>{ const cs=rotCells(L.pieces[p].cells,rot[p]);
      const mr=Math.max(...cs.map(c=>c[0]))+1, mc=Math.max(...cs.map(c=>c[1]))+1;
      let s='<span style="display:inline-grid;grid-template-columns:repeat('+mc+',9px);gap:2px;color:'+PCOL[p]+'">';
      for(let r=0;r<mr;r++)for(let c=0;c<mc;c++){ const on=cs.some(x=>x[0]===r&&x[1]===c);
        s+='<span style="width:9px;height:9px;border-radius:2px;background:'+(on?'currentColor':'transparent')+'"></span>'; }
      return s+'</span>'; };
    if(!msg){ msg=placed.every(Boolean)?'Drag a placed piece to move it, or off the board to lift it':'Drag the '+L.pieces[pi].name+' onto the board'; kind=''; }
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(li,2)+'<span class="gstat num">'+covered+'/'+L.guides.length+' covered · '+miss+' misses</span></div>'+
      '<div class="ghint">Cover every dashed cell exactly. Drag a piece onto the board — tap it to rotate first if needed.</div>'+
      '<div class="pieces">'+L.pieces.map((p,idx)=>'<button class="tac piece'+(placed[idx]?' placed':' drg')+(pi===idx?' sel':'')+'" data-p="'+idx+'" aria-label="'+p.name+(placed[idx]?', placed':', tap again to rotate')+'">'+mini(idx)+p.name+(placed[idx]?' ✓':'')+'</button>').join('')+
      '<button class="btn sm" data-r="rot">↻ Rotate</button><button class="btn sm" data-r="clear">Clear</button></div>'+
      '<div class="grid5'+(shakeG?' shake':'')+'" style="grid-template-columns:repeat('+N+',1fr)">'+Array.from({length:N*N},(_,n)=>{ const r=Math.floor(n/N),c=n%N;
        const g=L.guides.some(x=>x[0]===r&&x[1]===c); const f=o[r+','+c];
        if(f!=null){ const k=placed[f].findIndex(x=>x[0]===r&&x[1]===c);
          return '<button class="gcell fill drg'+(f===freshP?' a-pop':'')+'" data-rc="'+r+','+c+'" style="--pc:'+PCOL[f]+';animation-delay:'+(k*45)+'ms" aria-label="Placed piece, tap to lift"></button>'; }
        return '<button class="gcell'+(g?' guide':'')+'" data-rc="'+r+','+c+'" aria-label="'+(g?'Target cell':'Empty cell')+'"></button>'; }).join('')+'</div>'+
      gMsg(msg,kind)+'</div>';
    freshP=-1; shakeG=false;
  }
  function checkWin(){ const o=occ(); return levels[li].guides.every(g=>o[g[0]+','+g[1]]!=null); }
  /* place piece p so that its block `grab` lands on (r,c) */
  function place(p,r,c,grab){
    const L=levels[li], prev=placed[p]; placed[p]=null; const o=occ();
    const cells=rotCells(L.pieces[p].cells,rot[p]).map(x=>[x[0]-grab[0]+r,x[1]-grab[1]+c]);
    const ok=cells.every(x=>x[0]>=0&&x[0]<N&&x[1]>=0&&x[1]<N&&L.guides.some(g=>g[0]===x[0]&&g[1]===x[1])&&o[x[0]+','+x[1]]==null);
    if(!ok){ placed[p]=prev; pi=p; miss++; shakeG=true; sfx('bad'); draw('Doesn’t fit there','bad'); return; }
    placed[p]=cells; freshP=p; tone(392+p*130,.08);
    const nxt=placed.findIndex(x=>!x); pi=nxt>=0?nxt:p;
    if(checkWin()){
      const pts=Math.max(25,50-5*miss); busy=true; draw('Every cell covered!','ok');
      gLater(()=>stageClear(miss===0?'Flawless forge!':'Shape forged','+'+pts+' pts',()=>{
        total+=pts; li++; if(li<levels.length) start(); else showResult(Math.min(100,total)); }),450);
      return;
    }
    draw();
  }
  function lift(p){ placed[p]=null; pi=p; sfx('tap'); draw(); }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    const L=levels[li];
    if(b.dataset.p!=null){ const p=+b.dataset.p;
      if(pi===p&&!placed[p]) rot[p]=(rot[p]+1)%4; pi=p; sfx('tap'); draw(); return; }
    if(b.dataset.r==='rot'){ if(placed[pi]){ draw('Lift the '+L.pieces[pi].name+' off the board to rotate it'); return; } rot[pi]=(rot[pi]+1)%4; draw(); return; }
    if(b.dataset.r==='clear'){ placed=L.pieces.map(()=>null); pi=0; draw(); return; }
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
  gDrag(el,{src:'.drg',drop:'.gcell',
    ghost:(s,d,x,y)=>{ /* a full-size copy of the piece, held by the grabbed block */
      const {p,grab}=grabOf(d), cell=el.querySelector('.gcell'), size=cell.getBoundingClientRect().width;
      const cs=rotCells(levels[li].pieces[p].cells,rot[p]);
      const R=Math.max(...cs.map(c=>c[0]))+1, C=Math.max(...cs.map(c=>c[1]))+1;
      const n=document.createElement('div'); n.className='fghost';
      n.style.cssText='grid-template-columns:repeat('+C+','+size+'px);grid-auto-rows:'+size+'px;--pc:'+PCOL[p];
      for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const i=document.createElement('i');
        if(!cs.some(q=>q[0]===r&&q[1]===c)) i.style.visibility='hidden'; n.appendChild(i); }
      return {node:n,ox:grab[1]*(size+6)+size/2,oy:grab[0]*(size+6)+size/2}; },
    onDrop:(d,t)=>{ if(busy) return; const {p,grab}=grabOf(d);
      if(!t){ if(placed[p]) lift(p); return; }
      const [r,c]=t.dataset.rc.split(',').map(Number); place(p,r,c,grab); }});
  /* full solution (piece -> rotation + cells), preferring one that keeps pieces already placed */
  function solve(keep){ /* exact cover: always fill the first uncovered target cell */
    const L=levels[li], key=x=>x[0]+','+x[1], G=L.guides.map(key).sort((a,b)=>{ const [ar,ac]=a.split(',').map(Number),[br,bc]=b.split(',').map(Number); return ar-br||ac-bc; });
    const GS=new Set(G), used=new Set(), sol=[], free=L.pieces.map(()=>true);
    if(keep) for(let p=0;p<placed.length;p++) if(placed[p]){
      if(placed[p].some(x=>!GS.has(key(x))||used.has(key(x)))) return null;
      placed[p].forEach(x=>used.add(key(x))); sol[p]={r:rot[p],cells:placed[p]}; free[p]=false; }
    const rec=()=>{ const tgt=G.find(k=>!used.has(k)); if(!tgt) return free.every(f=>!f);
      const [tr,tc]=tgt.split(',').map(Number);
      for(let p=0;p<free.length;p++){ if(!free[p]) continue;
        for(let rr=0;rr<4;rr++){ const base=rotCells(L.pieces[p].cells,rr);
          for(const q of base){ const cs=base.map(x=>[x[0]-q[0]+tr,x[1]-q[1]+tc]);
            if(cs.some(x=>!GS.has(key(x))||used.has(key(x)))) continue;
            cs.forEach(x=>used.add(key(x))); free[p]=false; sol[p]={r:rr,cells:cs};
            if(rec()) return true;
            cs.forEach(x=>used.delete(key(x))); free[p]=true; } } }
      return false; };
    return rec()?sol:null;
  }
  gHint(()=>{
    if(busy) return null;
    const s=solve(true)||solve(false); if(!s) return null;
    const same=(a,b)=>a&&b&&a.length===b.length&&a.every(x=>b.some(y=>y[0]===x[0]&&y[1]===x[1]));
    const p=s.findIndex((x,i)=>!same(placed[i],x.cells)); if(p<0) return null;
    const L=levels[li];
    return ()=>{ /* lift pieces in the way, set the right rotation, light up the target cells */
      placed=placed.map((x,i)=>x&&i!==p&&x.some(q=>s[p].cells.some(y=>y[0]===q[0]&&y[1]===q[1]))?null:x);
      placed[p]=null; rot[p]=s[p].r; pi=p; draw();
      hintShow(el,'The '+L.pieces[p].name+' goes on the glowing cells (already rotated for you)','.piece[data-p="'+p+'"]');
      s[p].cells.forEach(x=>{ const c=el.querySelector('.gcell[data-rc="'+x[0]+','+x[1]+'"]'); if(c){ c.classList.add('ghintc'); c.style.setProperty('--hc',PCOL[p]); } }); };
  });
  start();
};
