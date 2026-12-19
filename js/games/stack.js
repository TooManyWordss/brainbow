'use strict';
/* Sum Stack — a pyramid where every block is the sum of the two blocks under it. Fill in the blanks.
   Blanks are chosen so the pyramid can always be worked out one block at a time (so there is exactly one answer). */
IMPL.stack=function(el){
  /* b = base widths (one pyramid each), hi = biggest base number, keep = share of blocks left showing (the fewest that still solve) */
  const CFG=byDiff([{b:[3,4],hi:6,keep:.55},{b:[4,4],hi:9,keep:.45},{b:[5],hi:9,keep:.38},{b:[5,6],hi:12,keep:0},{b:[6],hi:15,keep:0}]);
  /* cells are numbered row by row from the top: row r has r+1 cells; cell (r,c) sits on (r+1,c) and (r+1,c+1) */
  const idx=(r,c)=>r*(r+1)/2+c;
  function triples(n){ const t=[]; for(let r=0;r<n-1;r++) for(let c=0;c<=r;c++) t.push([idx(r,c),idx(r+1,c),idx(r+1,c+1)]); return t; }
  /* which blocks can be worked out from the known ones, one step at a time */
  function solveOrder(n,known){
    const k=new Set(known), T=triples(n), order=[]; let grew=true;
    while(grew){ grew=false;
      for(const [p,a,b] of T){ const m=[p,a,b].filter(x=>!k.has(x)); if(m.length===1){ k.add(m[0]); order.push(m[0]); grew=true; } } }
    return {all:k.size===n*(n+1)/2,order};
  }
  function make(n){
    const total=n*(n+1)/2, v=Array(total);
    for(let c=0;c<n;c++) v[idx(n-1,c)]=1+rnd(CFG.hi);
    for(let r=n-2;r>=0;r--) for(let c=0;c<=r;c++) v[idx(r,c)]=v[idx(r+1,c)]+v[idx(r+1,c+1)];
    /* start with everything showing and take blocks away while it still solves */
    let shown=new Set(Array.from({length:total},(_,i)=>i));
    const want=Math.max(n,Math.round(total*CFG.keep));
    for(const i of shuffle([...shown])){
      if(shown.size<=want) break;
      const s=new Set(shown); s.delete(i);
      if(solveOrder(n,s).all) shown=s;
    }
    return {n,v,shown};
  }
  const pyr=CFG.b.map(make);
  let pi=0, P, got, sel=-1, entry='', wrong=0, hints=0, total=0, busy=false;
  const per=100/pyr.length;
  function nextBlank(from){ const L=P.v.length; for(let k=1;k<=L;k++){ const i=(from+k)%L; if(!got.has(i)) return i; } return -1; }
  function start(){
    P=pyr[pi]; got=new Set(P.shown); wrong=0; hints=0; busy=false; entry='';
    sel=nextBlank(P.v.length-1); draw('Tap a blank block, then type its number.');
  }
  function draw(msg,kind){
    pips(pi,pyr.length);
    let rows='';
    for(let r=0;r<P.n;r++){
      rows+='<div class="skrow">';
      for(let c=0;c<=r;c++){ const i=idx(r,c), known=got.has(i), given=P.shown.has(i);
        rows+='<button class="skb num'+(given?' given':known?' solved':' blank')+(i===sel?' sel':'')+'" data-i="'+i+'"'+(known?' disabled':'')+' aria-label="'+(known?P.v[i]:'Blank block')+'">'+(known?P.v[i]:i===sel?(entry||'?'):'')+'</button>'; }
      rows+='</div>';
    }
    el.innerHTML='<div class="gwrap skwrap"><div class="skpyr" style="--n:'+P.n+'">'+rows+'</div>'+gMsg(msg,kind)+
      '<div class="skpad">'+['1','2','3','4','5','6','7','8','9','⌫','0','→'].map(k=>'<button class="tac skk num" data-k="'+k+'" aria-label="'+(k==='⌫'?'Delete':k==='→'?'Next blank':k)+'">'+k+'</button>').join('')+'</div></div>';
  }
  function key(k){
    if(busy||sel<0) return;
    if(k==='⌫'){ entry=entry.slice(0,-1); sfx('tap'); draw(); return; }
    if(k==='→'){ entry=''; sel=nextBlank(sel); sfx('tap'); draw(); return; }
    const ans=String(P.v[sel]);
    if(entry.length>=ans.length) entry='';
    entry+=k; sfx('tap');
    if(entry.length<ans.length){ draw(); return; }
    if(entry===ans){
      got.add(sel); entry=''; sfx('good');
      const done=got.size===P.v.length;
      const was=sel; sel=done?-1:nextBlank(sel); draw();
      const b=el.querySelector('.skb[data-i="'+was+'"]'); if(b) b.classList.add('a-pop');
      if(done) finish();
    } else {
      wrong++; sfx('bad'); const bad=entry; entry=''; draw(bad+' doesn’t add up there','bad');
      const b=el.querySelector('.skb.sel'); if(b) b.classList.add('shake');
    }
  }
  function finish(){
    busy=true;
    const pts=Math.max(per*.3,per-wrong*per*.1-hints*per*.15); total+=pts;
    gLater(()=>stageClear('✓ Stacked','+'+Math.round(pts)+' pts',()=>{ pi++; if(pi<pyr.length) start(); else showResult(Math.round(total)); }),500);
  }
  el.onclick=e=>{
    const k=e.target.closest('[data-k]'); if(k) return key(k.dataset.k);
    const b=e.target.closest('.skb'); if(b&&!b.disabled&&!busy){ sel=+b.dataset.i; entry=''; sfx('tap'); draw(); }
  };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(/^[0-9]$/.test(e.key)){ e.preventDefault(); key(e.key); }
    else if(e.key==='Backspace'){ e.preventDefault(); key('⌫'); }
    else if(e.key==='Tab'||e.key==='ArrowRight'||e.key==='Enter'){ e.preventDefault(); key('→'); }
  }
  document.addEventListener('keydown',onKey);
  /* a hint fills in a block you can work out right now */
  gHint(()=>{
    if(busy) return null;
    const ord=solveOrder(P.n,got).order; if(!ord.length) return null;
    const i=ord[0];
    return ()=>{ hints++; got.add(i); entry=''; if(sel===i||sel<0) sel=nextBlank(i); draw();
      hintShow(el,'That block is '+P.v[i]+'. Look at the blocks around it.','.skb[data-i="'+i+'"]');
      if(got.size===P.v.length){ sel=-1; finish(); } };
  });
  start();
};
