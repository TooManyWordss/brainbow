'use strict';
/* Target Tumble — drag one number onto another, pick how they fuse, until you hit the target */
IMPL.tumble=function(el){
  const OPN={'+':'add','−':'subtract','×':'multiply','÷':'divide'}, OPS=['+','−','×','÷'];
  function calc(a,o,c){ if(o==='+')return a+c; if(o==='−')return a-c; if(o==='×')return a*c; return (c!==0&&a%c===0)?a/c:null; }
  /* fewest fusions needed to reach T from these numbers (up to maxD), memoised */
  function minFusions(nums,T,maxD){
    const memo=new Map();
    const rec=(list,d)=>{ if(list.includes(T)) return true; if(!d||list.length<2) return false;
      const key=list.slice().sort((a,b)=>a-b).join(',')+'|'+d; if(memo.has(key)) return memo.get(key);
      let ok=false;
      outer: for(let x=0;x<list.length;x++) for(let y=0;y<list.length;y++){ if(x===y) continue;
        for(const o of OPS){ const r=calc(list[x],o,list[y]); if(r===null) continue;
          if(rec(list.filter((_,k)=>k!==x&&k!==y).concat([r]),d-1)){ ok=true; break outer; } } }
      memo.set(key,ok); return ok; };
    for(let d=0;d<=maxD;d++) if(rec(nums,d)) return d;
    return Infinity;
  }
  /* generated rounds: [tiles, biggest tile, fewest fusions needed, target range] */
  const CFG=byDiff([{n:3,mx:9,par:[1,2],t:[5,40]},{n:4,mx:9,par:[2,2],t:[10,80]},{n:4,mx:12,par:[3,3],t:[20,150]},
    {n:5,mx:12,par:[3,3],t:[40,300]},{n:5,mx:15,par:[4,4],t:[100,999]}]);
  function makeRound(){
    for(let tries=0;tries<3000;tries++){
      const n=Array.from({length:CFG.n},()=>1+rnd(CFG.mx));
      let list=n.slice(); const steps=CFG.par[0]+rnd(CFG.par[1]-CFG.par[0]+1);
      for(let k=0;k<steps;k++){ const x=rnd(list.length); let y=rnd(list.length-1); if(y>=x) y++;
        const r=calc(list[x],pick(OPS),list[y]); if(r===null||r<1) { list=null; break; }
        list=list.filter((_,i)=>i!==x&&i!==y).concat([r]); }
      if(!list) continue; const t=list[list.length-1];
      if(t<CFG.t[0]||t>CFG.t[1]||n.includes(t)) continue;
      const par=minFusions(n,t,CFG.par[1]);
      if(par>=CFG.par[0]&&par<=CFG.par[1]) return {n,t,par};
    }
    return {n:[2,3,5,7],t:17,par:2};
  }
  const rounds=[makeRound(),makeRound(),makeRound()];
  let ri=0,tiles,selA=-1,selB=-1,op=null,fusions,total=0,hist,eqs,fresh=-1,busy=false,hit=false;
  function start(){ tiles=rounds[ri].n.map(v=>({v,used:false})); selA=-1; selB=-1; op=null; fusions=0; hist=[]; eqs=[]; busy=false; hit=false; draw(); }
  function alive(){ return tiles.filter(t=>!t.used); }
  function draw(msg,kind){
    const R=rounds[ri];
    if(!msg){ msg=selB>=0?'How should '+tiles[selA].v+' and '+tiles[selB].v+' fuse? Pick an operation'
      :selA<0?'Drag a number onto another to fuse them':op===null?'Now pick an operation':'Pick (or drop onto) a second number'; kind=''; }
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,3)+'<span class="gstat num">'+fusions+(fusions===1?' fusion':' fusions')+' · par '+R.par+'</span></div>'+
      '<div class="target'+(hit?' hit':'')+'"><span class="eyebrow" style="color:inherit">Make this number</span><b class="num">'+R.t+'</b></div>'+
      '<div class="tilerow">'+tiles.map((t,i)=>t.used?'':'<button class="tac ntile drg'+(i===selA||i===selB?' sel':'')+(i===fresh?' a-pop':'')+(hit&&t.v===R.t?' good':'')+'" data-i="'+i+'">'+t.v+'</button>').join('')+'</div>'+
      '<div class="oprow">'+OPS.map(o=>'<button data-o="'+o+'" class="tac'+(op===o?' sel':'')+'" '+(selA<0?'disabled':'')+' aria-label="'+OPN[o]+'">'+o+'</button>').join('')+'</div>'+
      '<div class="eqs">'+eqs.map((q,i)=>'<span class="'+(i===eqs.length-1&&fresh>=0?'a-fade':'')+'">'+q+'</span>').join('')+'</div>'+
      gMsg(msg,kind)+
      '<div class="rowbtns"><button class="btn sm" data-r="undo" '+(hist.length?'':'disabled')+'>Undo</button><button class="btn sm" data-r="reset">Restart</button></div></div>';
    fresh=-1;
  }
  function finishRound(){
    const R=rounds[ri], pts=Math.max(10,34-8*Math.max(0,fusions-R.par));
    hit=true; busy=true; draw('Target hit!','ok');
    gLater(()=>stageClear(fusions<=R.par?'Right on par!':'Target hit','+'+pts+' pts',()=>{
      total+=pts; ri++; if(ri<rounds.length) start(); else showResult(Math.min(100,total)); }),450);
  }
  function fuse(i,j,o){
    const a=tiles[i].v, c=tiles[j].v, r=calc(a,o,c);
    selA=-1; selB=-1; op=null;
    if(r===null){ sfx('bad'); draw('Only clean division is allowed','bad'); return; }
    hist.push({tiles:tiles.map(t=>({v:t.v,used:t.used})),f:fusions});
    eqs.push(a+' '+o+' '+c+' = '+r);
    tiles[i].used=true; tiles[j].used=true; tiles.push({v:r,used:false});
    fresh=tiles.length-1; fusions++;
    if(r===rounds[ri].t){ finishRound(); return; }
    if(alive().length<2){ sfx('bad'); draw('Out of tiles — undo or restart','bad'); return; }
    sfx('tap'); draw();
  }
  /* first step of any fusion sequence that reaches the target, for hints */
  function solve(){
    const T=rounds[ri].t;
    const rec=(list,depth)=>{ if(list.some(x=>x.v===T)) return []; if(!depth) return null;
      for(let x=0;x<list.length;x++) for(let y=0;y<list.length;y++){ if(x===y) continue;
        for(const o of OPS){ const r=calc(list[x].v,o,list[y].v); if(r===null) continue;
          const rest=list.filter((_,k)=>k!==x&&k!==y).concat([{v:r,i:-1}]);
          const s=rec(rest,depth-1); if(s) return [{a:list[x],b:list[y],o,r}].concat(s); } }
      return null; };
    const start=tiles.map((t,i)=>({v:t.v,i})).filter(x=>!tiles[x.i].used);
    for(let d=0;d<start.length;d++){ const s=rec(start,d); if(s) return s; } /* shortest first */
    return null;
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='reset'){ start(); return; }
    if(b.dataset.r==='undo'){ const h=hist.pop(); if(h){ tiles=h.tiles; fusions=h.f; eqs.pop(); } selA=-1; selB=-1; op=null; draw(); return; }
    if(b.dataset.i!=null){
      const i=+b.dataset.i; selB=-1;
      if(selA<0||op===null){ selA=(selA===i)?-1:i; op=null; sfx('tap'); draw(); return; }
      if(i===selA){ selA=-1; op=null; draw(); return; }
      fuse(selA,i,op); return;
    }
    if(b.dataset.o && selA>=0){ if(selB>=0){ fuse(selA,selB,b.dataset.o); return; } op=b.dataset.o; draw(); }
  };
  gDrag(el,{src:'.ntile',drop:'.ntile',onDrop:(d,t)=>{
    if(busy||!t) return; const i=+d.i, j=+t.dataset.i; if(i===j) return;
    if(selA===i&&op){ fuse(i,j,op); return; }
    selA=i; selB=j; op=null; sfx('tap'); draw();
  }});
  gHint(()=>{
    if(busy) return null;
    const s=solve(); if(!s) return 'The target can’t be reached from here — try Undo or Restart';
    if(!s.length) return null;
    const f=s[0];
    return ()=>{ selA=-1; selB=-1; op=null; draw();
      hintShow(el,'Try '+f.a.v+' '+f.o+' '+f.b.v+' = '+f.r+(s.length>1?' · '+(s.length-1)+' more after that':''),
        '.ntile[data-i="'+f.a.i+'"],.ntile[data-i="'+f.b.i+'"],[data-o="'+f.o+'"]'); };
  });
  start();
};
