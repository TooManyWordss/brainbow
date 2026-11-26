'use strict';
/* Path & Paradox — drag from a colored dot to its partner without crossing */
IMPL.path=function(el){
  const COLS={rose:'var(--w5)',blue:'var(--w2)',teal:'var(--w6)',gold:'var(--w3)',violet:'var(--w4)',orange:'var(--w1)'};
  /* grid size, pairs, × blocks, path length range */
  const CFG=byDiff([{N:5,k:2,b:2,len:[4,7]},{N:5,k:3,b:1,len:[4,7]},{N:6,k:4,b:2,len:[4,8]},{N:6,k:5,b:2,len:[4,8]},{N:7,k:6,b:3,len:[5,10]}]);
  const N=CFG.N;
  /* lay down k random non-crossing routes, keep their ends as the dots (so it is always solvable) */
  function makeLevel(){
    const names=Object.keys(COLS).slice(0,CFG.k), D=[[1,0],[-1,0],[0,1],[0,-1]];
    for(let tries=0;tries<800;tries++){
      const used=new Set(), key=(r,c)=>r+','+c, pairs={}, sol={}; let ok=true;
      for(const nm of names){ let got=null;
        for(let t=0;t<60&&!got;t++){
          let cur=[rnd(N),rnd(N)]; if(used.has(key(...cur))) continue;
          const want=CFG.len[0]+rnd(CFG.len[1]-CFG.len[0]+1), path=[cur], seen=new Set([key(...cur)]);
          while(path.length<want){ const nb=shuffle(D).map(d=>[cur[0]+d[0],cur[1]+d[1]])
              .filter(x=>x[0]>=0&&x[0]<N&&x[1]>=0&&x[1]<N&&!used.has(key(...x))&&!seen.has(key(...x)));
            if(!nb.length) break; cur=nb[0]; path.push(cur); seen.add(key(...cur)); }
          const a=path[0], z=path[path.length-1];
          if(path.length>=CFG.len[0] && Math.abs(a[0]-z[0])+Math.abs(a[1]-z[1])>=2) got=path; }
        if(!got){ ok=false; break; }
        got.forEach(x=>used.add(key(...x))); pairs[nm]=[got[0],got[got.length-1]]; sol[nm]=got; }
      if(!ok) continue;
      const free=[]; for(let r=0;r<N;r++) for(let c=0;c<N;c++) if(!used.has(key(r,c))) free.push([r,c]);
      return {pairs,sol,blocks:shuffle(free).slice(0,CFG.b)};
    }
  }
  const levels=[makeLevel(),makeLevel()];
  let li=0,paths,active=null,total=0,freshRC=null,busy=false,shakeG=false;
  function start(){ paths={}; Object.keys(levels[li].pairs).forEach(k=>paths[k]=[]); active=null; busy=false; draw(); }
  function cellOwner(r,c){ for(const k in paths){ if(paths[k].some(x=>x[0]===r&&x[1]===c)) return k; } return null; }
  function endpointAt(r,c){ const P=levels[li].pairs; for(const k in P){ if(P[k].some(x=>x[0]===r&&x[1]===c)) return k; } return null; }
  function doneColor(k){ const P=levels[li].pairs[k], p=paths[k];
    if(p.length<2) return false; const a=p[0], b=p[p.length-1];
    return P.some(x=>x[0]===a[0]&&x[1]===a[1]) && P.some(x=>x[0]===b[0]&&x[1]===b[1]) && !(a[0]===b[0]&&a[1]===b[1]); }
  function draw(msg,kind){
    const L=levels[li], keys=Object.keys(L.pairs);
    const done=keys.filter(doneColor).length;
    if(!msg){ msg=active?'Keep dragging to the matching dot':'Drag from a colored dot to its partner'; kind=''; }
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(li,2)+'<span class="gstat">'+keys.map(k=>'<span class="idot" style="background:'+COLS[k]+';opacity:'+(doneColor(k)?1:.3)+'"></span>').join('')+'<span class="num">'+done+'/'+keys.length+'</span></span></div>'+
      '<div class="ghint">Drag to connect each pair of matching dots. Paths can’t cross each other or the × blocks. Drag back over a path to undo it.</div>'+
      '<div class="grid5 trace'+(shakeG?' shake':'')+'" style="grid-template-columns:repeat('+N+',1fr)">'+Array.from({length:N*N},(_,n)=>{ const r=Math.floor(n/N),c=n%N;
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
  /* one tap, or one step of a drag (tr: 'start' | 'move' | undefined for taps) */
  function act(r,c,tr){
    const L=levels[li]; const ep=endpointAt(r,c); const own=cellOwner(r,c); const quiet=tr==='move';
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
    if(ep===active && doneColor(active)){ active=null;
      if(Object.keys(L.pairs).every(doneColor)){
        busy=true; draw('All pairs connected!','ok');
        gLater(()=>stageClear('Paths connected!','+50 pts',()=>{ total+=50; li++;
          if(li<levels.length) start(); else showResult(Math.min(100,total)); }),400);
        return; }
      sfx('good'); draw('Pair connected','ok'); return; }
    draw();
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='reset'){ start(); return; }
    if(!b.dataset.rc) return;
    const [r,c]=b.dataset.rc.split(',').map(Number); act(r,c);
  };
  gTrace(el,'.gcell[data-rc]',(cell,first)=>{ if(busy) return; const [r,c]=cell.dataset.rc.split(',').map(Number); act(r,c,first?'start':'move'); });
  /* a set of non-crossing paths for every pair, for hints */
  function solve(fixed){
    const L=levels[li], keys=Object.keys(L.pairs), k=x=>x[0]+','+x[1];
    const taken=new Set(L.blocks.map(k)); let budget=200000;
    keys.forEach(c=>{ if(fixed[c]) fixed[c].forEach(x=>taken.add(k(x))); });
    keys.forEach(c=>L.pairs[c].forEach(x=>taken.add(k(x))));
    const out={};
    const rec=ci=>{ if(ci===keys.length) return true; const col=keys[ci];
      if(fixed[col]){ out[col]=fixed[col]; return rec(ci+1); }
      const [a,b]=L.pairs[col], path=[a];
      const dfs=cur=>{ if(--budget<0) return false;
        const nb=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>[cur[0]+d[0],cur[1]+d[1]])
          .filter(x=>x[0]>=0&&x[0]<N&&x[1]>=0&&x[1]<N)
          .sort((x,y)=>(Math.abs(x[0]-b[0])+Math.abs(x[1]-b[1]))-(Math.abs(y[0]-b[0])+Math.abs(y[1]-b[1])));
        for(const n of nb){
          if(n[0]===b[0]&&n[1]===b[1]){ path.push(n); out[col]=path.slice(); if(rec(ci+1)) return true; path.pop(); continue; }
          if(taken.has(k(n))) continue;
          taken.add(k(n)); path.push(n); if(dfs(n)) return true; path.pop(); taken.delete(k(n)); }
        return false; };
      return dfs(a); };
    return rec(0)?out:null;
  }
  gHint(()=>{
    if(busy) return null;
    const keys=Object.keys(levels[li].pairs), col=keys.find(c=>!doneColor(c)); if(!col) return null;
    const fixed={}; keys.forEach(c=>{ if(doneColor(c)) fixed[c]=paths[c]; });
    const fit=solve(fixed), s=fit||solve({})||levels[li].sol; if(!s) return null;
    return ()=>{ active=null; draw();
      hintShow(el,'Here’s a route for the '+col+' pair'+(fit?'':' — you may need to redo another path'));
      s[col].forEach(x=>{ const c=el.querySelector('.gcell[data-rc="'+x[0]+','+x[1]+'"]'); if(c){ c.classList.add('ghintc'); c.style.setProperty('--hc',COLS[col]); } }); };
  });
  start();
};
