'use strict';
/* Path & Paradox — connect every pair of matching dots and fill the whole board: no square may stay empty */
IMPL.path=function(el){
  const COLS={rose:'var(--w5)',blue:'var(--w2)',teal:'var(--w6)',gold:'var(--w3)',violet:'var(--w4)',orange:'var(--w1)',sky:'var(--w8)',brown:'var(--w7)'};
  /* grid size and number of pairs; bigger boards with long winding paths are harder */
  const CFG=byDiff([{N:5,k:4},{N:6,k:5},{N:7,k:6},{N:8,k:7},{N:9,k:8}]);
  const N=CFG.N, D=[[1,0],[-1,0],[0,1],[0,-1]], same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  /* One random path through every square (a snake reshaped by "backbite" moves), cut into k pieces.
     The pieces' ends become the dots, so the puzzle always has a full-board answer. */
  function makeLevel(){
    const names=Object.keys(COLS).slice(0,CFG.k);
    for(let tries=0;tries<300;tries++){
      let p=[]; for(let r=0;r<N;r++) for(let c=0;c<N;c++) p.push([r,r%2?N-1-c:c]);
      if(rnd(2)) p=p.map(x=>[x[1],x[0]]);
      for(let m=0;m<N*N*40;m++){
        if(rnd(2)) p.reverse();
        const h=p[0], d=D[rnd(4)], n=[h[0]+d[0],h[1]+d[1]];
        if(n[0]<0||n[0]>=N||n[1]<0||n[1]>=N) continue;
        const i=p.findIndex(x=>same(x,n)); if(i<=1) continue;
        p=p.slice(0,i).reverse().concat(p.slice(i));
      }
      /* piece lengths: at least 3 each, the rest shared out unevenly */
      const lens=names.map(()=>3), w=names.map(()=>.4+rand()); let left=N*N-3*names.length;
      const ws=w.reduce((a,b)=>a+b,0); names.forEach((_,i)=>{ const a=Math.floor(left*w[i]/ws); lens[i]+=a; });
      for(let r=N*N-lens.reduce((a,b)=>a+b,0);r>0;r--) lens[rnd(lens.length)]++;
      const pairs={}, sol={}; let at=0, ok=true;
      names.forEach((nm,i)=>{ const seg=p.slice(at,at+lens[i]); at+=lens[i];
        const a=seg[0], z=seg[seg.length-1];
        if(Math.abs(a[0]-z[0])+Math.abs(a[1]-z[1])<2) ok=false;
        pairs[nm]=[a,z]; sol[nm]=seg; });
      if(ok) return {pairs,sol,blocks:[]};
    }
  }
  const levels=[makeLevel(),makeLevel()];
  let li=0,paths,active=null,total=0,freshRC=null,busy=false,shakeG=false;
  function start(){ paths={}; Object.keys(levels[li].pairs).forEach(k=>paths[k]=[]); active=null; busy=false; draw(); }
  function cellOwner(r,c){ for(const k in paths){ if(paths[k].some(x=>x[0]===r&&x[1]===c)) return k; } return null; }
  function endpointAt(r,c){ const P=levels[li].pairs; for(const k in P){ if(P[k].some(x=>x[0]===r&&x[1]===c)) return k; } return null; }
  function doneColor(k){ const P=levels[li].pairs[k], p=paths[k];
    if(p.length<2) return false; const a=p[0], b=p[p.length-1];
    return P.some(x=>same(x,a)) && P.some(x=>same(x,b)) && !same(a,b); }
  const cellsTotal=()=>N*N-levels[li].blocks.length;
  const filled=()=>Object.keys(paths).reduce((n,k)=>n+paths[k].length,0);
  function draw(msg,kind){
    const L=levels[li], keys=Object.keys(L.pairs);
    const done=keys.filter(doneColor).length, pct=Math.round(filled()/cellsTotal()*100);
    if(!msg){ msg=active?'Keep dragging to the matching dot':'Drag from a colored dot to its partner'; kind=''; }
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(li,2)+'<span class="gstat">'+keys.map(k=>'<span class="idot" style="background:'+COLS[k]+';opacity:'+(doneColor(k)?1:.3)+'"></span>').join('')+'<span class="num">'+done+'/'+keys.length+'</span></span>'+
      '<span class="gstat num" title="Board filled">'+pct+'% filled</span></div>'+
      '<div class="ghint">Connect each pair of matching dots <b>and fill every square</b>. Paths can’t cross. Drag back over a path to undo it.</div>'+
      '<div class="grid5 trace'+(shakeG?' shake':'')+'" style="grid-template-columns:repeat('+N+',1fr);gap:'+(N>7?4:N>5?5:6)+'px">'+Array.from({length:N*N},(_,n)=>{ const r=Math.floor(n/N),c=n%N;
        if(L.blocks.some(x=>x[0]===r&&x[1]===c)) return '<span class="gcell blk"></span>';
        const ep=endpointAt(r,c), own=cellOwner(r,c);
        const isFresh=freshRC&&freshRC[0]===r&&freshRC[1]===c;
        const inner=ep?'<span class="pdot'+(active===ep?' act':'')+'" style="--pc:'+COLS[ep]+'"></span>':'';
        return '<button class="gcell'+(own?' fill':'')+(isFresh?' a-pop':'')+'" data-rc="'+r+','+c+'"'+(own?' style="--pc:'+COLS[own]+'"':'')+' aria-label="'+(ep?ep+' endpoint':own?own+' path':'Empty square')+'">'+inner+'</button>'; }).join('')+'</div>'+
      gMsg(msg,kind)+
      '<div class="rowbtns"><button class="btn sm" data-r="reset">Restart level</button></div></div>';
    freshRC=null; shakeG=false;
  }
  function bad(msg,quiet){ if(quiet) return; shakeG=true; sfx('bad'); draw(msg,'bad'); }
  /* after a pair links up: win only when every pair is linked AND the board is full */
  function afterLink(){
    const L=levels[li];
    if(!Object.keys(L.pairs).every(doneColor)){ sfx('good'); draw('Pair connected','ok'); return; }
    const empty=cellsTotal()-filled();
    if(empty>0){ sfx('bad'); draw('Every pair is linked, but '+empty+' square'+(empty>1?'s are':' is')+' still empty — reroute a path to fill '+(empty>1?'them':'it'),'bad'); return; }
    busy=true; draw('Board filled — all pairs connected!','ok');
    gLater(()=>stageClear('Board filled!','+50 pts',()=>{ total+=50; li++;
      if(li<levels.length) start(); else showResult(Math.min(100,total)); }),400);
  }
  /* one tap, or one step of a drag (tr: 'start' | 'move' | undefined for taps) */
  function act(r,c,tr){
    const ep=endpointAt(r,c); const own=cellOwner(r,c); const quiet=tr==='move';
    if(tr==='start'){
      /* pressing a dot (even a finished one) restarts that color from here */
      if(ep && !(own&&own!==ep)){ active=ep; paths[ep]=[[r,c]]; freshRC=[r,c]; sfx('tap'); draw(); return; }
      /* pressing the loose end of an unfinished path continues it */
      if(own && !doneColor(own)){ const p=paths[own], l=p[p.length-1]; if(l[0]===r&&l[1]===c){ active=own; draw(); return; } }
    }
    if(ep && (!active || active!==ep) && !doneColor(ep)){
      if(tr==='move' && active) { /* dragged into another color's dot */ return; }
      if(own && own!==ep){ bad('That square belongs to another path',quiet); return; }
      active=ep; if(!own){ paths[ep]=[[r,c]]; freshRC=[r,c]; } sfx('tap'); draw(); return;
    }
    if(ep && active===ep && paths[ep].length<=1 && !tr){ active=null; paths[ep]=[]; draw(); return; }
    if(!active){ if(own && !tr){ paths[own]=[]; draw(); } return; }
    const p=paths[active];
    const last=p[p.length-1];
    if(own===active && p.length>1 && r===p[p.length-2][0] && c===p[p.length-2][1]){ p.pop(); draw(); return; }
    /* dragging back onto an earlier part of the same path trims it there */
    if(own===active && tr==='move'){ const k=p.findIndex(x=>x[0]===r&&x[1]===c); if(k>=0&&k<p.length-1){ p.length=k+1; draw(); } return; }
    if(!last){ return; }
    const adj=Math.abs(last[0]-r)+Math.abs(last[1]-c)===1;
    if(!adj){ bad('Step one square at a time',quiet); return; }
    if(own && !(ep===active)){ bad('Paths can’t cross',quiet); return; }
    if(ep && ep!==active){ bad('Wrong endpoint',quiet); return; }
    if(doneColor(active)) return;
    p.push([r,c]); freshRC=[r,c]; tone(300+p.length*35,.06);
    if(ep===active && doneColor(active)){ active=null; afterLink(); return; }
    draw();
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='reset'){ start(); return; }
    if(!b.dataset.rc) return;
    const [r,c]=b.dataset.rc.split(',').map(Number); act(r,c);
  };
  gTrace(el,'.gcell[data-rc]',(cell,first)=>{ if(busy) return; const [r,c]=cell.dataset.rc.split(',').map(Number); act(r,c,first?'start':'move'); });
  /* hint: lay down the answer's route for one color, clearing anything in its way */
  const samePath=(a,b)=>a.length===b.length&&(a.every((x,i)=>same(x,b[i]))||a.every((x,i)=>same(x,b[b.length-1-i])));
  gHint(()=>{
    if(busy) return null;
    const L=levels[li], keys=Object.keys(L.pairs);
    const col=keys.find(c=>!doneColor(c)&&!samePath(paths[c],L.sol[c]))||keys.find(c=>!samePath(paths[c],L.sol[c]));
    if(!col) return null;
    return ()=>{
      const route=L.sol[col].map(x=>x.slice());
      keys.forEach(c=>{ if(c===col) return; const p=paths[c], k=p.findIndex(x=>route.some(y=>same(x,y)));
        if(k>=0) paths[c]=k>1?p.slice(0,k):[]; });
      paths[col]=route; active=null;
      afterLink();
      if(busy) return;
      hintShow(el,'Here’s the '+col+' route');
      route.forEach(x=>{ const c=el.querySelector('.gcell[data-rc="'+x[0]+','+x[1]+'"]'); if(c) c.classList.add('hintglow'); });
    };
  });
  start();
};
