'use strict';
/* Sum Stack — a pyramid where every block is the sum of the two blocks under it. Fill in the blanks
   from the number tiles below, which include some that belong nowhere.
   Blanks are chosen so the pyramid can always be worked out one block at a time (so there is exactly one answer). */
(function(){
  /* b = base width, hi = biggest base number, keep = share of blocks left showing (the fewest that still solve), x = extra tiles that fit nowhere */
  const CFGS=[{b:5,hi:9,keep:.5,x:4},{b:5,hi:12,keep:.4,x:5},{b:5,hi:15,keep:0,x:6},{b:6,hi:12,keep:.38,x:5},{b:6,hi:20,keep:0,x:6}];
  /* cells are numbered row by row from the top: row r has r+1 cells; cell (r,c) sits on (r+1,c) and (r+1,c+1) */
  const idx=(r,c)=>r*(r+1)/2+c;
  function triples(n){ const t=[]; for(let r=0;r<n-1;r++) for(let c=0;c<=r;c++) t.push([idx(r,c),idx(r+1,c),idx(r+1,c+1)]); return t; }
  /* which blocks can be worked out from the known ones, one step at a time */
  function solveOrder(n,known,T){
    const k=new Set(known), tris=T||triples(n), order=[]; let grew=true;
    while(grew){ grew=false;
      for(const [p,a,b] of tris){ const m=[p,a,b].filter(x=>!k.has(x)); if(m.length===1){ k.add(m[0]); order.push(m[0]); grew=true; } } }
    return {all:k.size===n*(n+1)/2,order};
  }
  GEN.stack=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L], n=CFG.b;
    const total=n*(n+1)/2, v=Array(total), T=triples(n);
    for(let c=0;c<n;c++) v[idx(n-1,c)]=1+rnd(CFG.hi);
    for(let r=n-2;r>=0;r--) for(let c=0;c<=r;c++) v[idx(r,c)]=v[idx(r+1,c)]+v[idx(r+1,c+1)];
    /* start with everything showing and take blocks away while it still solves */
    let shown=new Set(Array.from({length:total},(_,i)=>i));
    const want=Math.max(n,Math.round(total*CFG.keep));
    for(const i of shuffle([...shown])){
      if(shown.size<=want) break;
      const s=new Set(shown); s.delete(i);
      if(solveOrder(n,s,T).all) shown=s;
    }
    /* the tiles: every missing number, plus near misses (a slip of 1, 2 or 10 in the adding) that are not the answer anywhere */
    const need=v.filter((_,i)=>!shown.has(i)), spare=new Set();
    for(let t=0;t<500&&spare.size<CFG.x;t++){ const x=pick(need)+pick([-10,-2,-1,1,2,10]); if(x>0&&!need.includes(x)) spare.add(x); }
    return {n,v,shown:[...shown].sort((a,b)=>a-b),bank:need.concat([...spare]).sort((a,b)=>a-b)};
  };
  IMPL.stack=function(el,preset){
    /* days saved on the server before there were tiles are made here instead, from the same day's seed */
    const P=preset&&Array.isArray(preset.bank)?preset:GEN.stack(diffLv()), T=triples(P.n), given=new Set(P.shown), got=new Set(P.shown), used=new Set();
    /* tap a block then a tile, or a tile then a block: sel is the block waiting for a tile, held the tile waiting for a block */
    let sel=-1, held=-1, wrong=0, hints=0, busy=false;
    pips(0,1);
    function draw(msg,kind,at,fx){
      let rows='';
      for(let r=0;r<P.n;r++){
        rows+='<div class="skrow">';
        for(let c=0;c<=r;c++){
          const i=idx(r,c), known=got.has(i);
          rows+='<button class="skb num'+(given.has(i)?' given':known?' solved':' blank')+(i===sel?' sel':'')+(i===at?' '+fx:'')+'" data-i="'+i+'"'+(known||busy?' disabled':'')+' aria-label="'+(known?P.v[i]:'Blank block, row '+(r+1)+', number '+(c+1))+'">'+(known?P.v[i]:i===sel?'?':'')+'</button>';
        }
        rows+='</div>';
      }
      el.innerHTML='<div class="gwrap skwrap"><div class="skpyr" style="--n:'+P.n+'">'+rows+'</div>'+gMsg(msg,kind)+
        '<div class="skbank" role="group" aria-label="Number tiles">'+P.bank.map((v,t)=>{ const u=used.has(t);
          return '<button class="tac ntile num'+(u?' gone':' drg')+(t===held?' held':'')+'" data-t="'+t+'"'+(u||busy?' disabled':'')+' aria-pressed="'+(t===held)+'">'+v+'</button>'; }).join('')+'</div></div>';
    }
    function fill(i){ got.add(i); used.add(P.bank.findIndex((v,t)=>v===P.v[i]&&!used.has(t))); sel=held=-1; }
    function done(i){
      if(got.size<P.v.length) return false;
      busy=true; draw('Every block adds up','ok',i,'a-pop'); sfx('good');
      const pts=Math.max(30,100-wrong*10-hints*15);
      gLater(()=>stageClear('✓ Stacked',gPts(pts),()=>showResult(pts)),420); return true;
    }
    function put(t,i){
      if(busy||used.has(t)||got.has(i)) return;
      if(P.bank[t]===P.v[i]){ fill(i); if(!done(i)){ sfx('good'); draw('','',i,'a-pop'); } return; }
      wrong++; sel=held=-1; sfx('bad'); draw(P.bank[t]+' doesn’t add up there','bad',i,'shake');
    }
    el.onclick=e=>{
      if(gPaused||busy) return;
      const b=e.target.closest('button'); if(!b||b.disabled) return;
      if(b.dataset.t!=null){ const t=+b.dataset.t; if(sel>=0){ put(t,sel); return; } held=held===t?-1:t; sfx('tap'); draw(held<0?'':'Now tap the block for '+P.bank[t]); }
      else if(b.dataset.i!=null){ const i=+b.dataset.i; if(held>=0){ put(held,i); return; } sel=sel===i?-1:i; sfx('tap'); draw(sel<0?'':'Now tap its number'); }
    };
    gDrag(el,{src:'.ntile.drg',drop:'.skb.blank',touchLift:24,onDrop:(d,b)=>{ if(b&&!gPaused) put(+d.t,+b.dataset.i); }});
    /* a hint fills in a block that can be worked out right now */
    gSolve(()=>{ const rows=Array.from({length:P.n},(_,r)=>Array.from({length:r+1},(_,c)=>[String(P.v[r*(r+1)/2+c]),P.shown.includes(r*(r+1)/2+c)?'':'#2F7CF6']));
      const known=new Set(P.shown), steps=[]; for(let grew=true;grew;){ grew=false; for(const [a,b,c] of T){ const miss=[a,b,c].filter(i=>!known.has(i)); if(miss.length!==1) continue; const x=miss[0];
        steps.push(x===a?P.v[b]+' + '+P.v[c]+' = '+P.v[a]:P.v[a]+' − '+P.v[x===b?c:b]+' = '+P.v[x]); known.add(x); grew=true; } }
      return {a:[{g:rows,hex:true}],s:steps}; });
    gHint(()=>{
      if(busy) return null;
      const next=solveOrder(P.n,got,T).order; if(!next.length) return null;
      const i=T.some(x=>x.includes(sel)&&x.filter(k=>!got.has(k)).length===1)?sel:next[0];
      return ()=>{ hints++; fill(i); if(!done(i)){ draw(); hintShow(el,'That block is '+P.v[i]+'. Look at the blocks around it.','.skb[data-i="'+i+'"]'); } };
    });
    draw('Fill the blanks. Some numbers fit nowhere');
  };
})();
