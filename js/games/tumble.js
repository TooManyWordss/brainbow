'use strict';
/* Target Tumble — the sum is already laid out, like _ × _ + _ − _ = 24. Put every number in a blank so it comes true.
   Normal maths rules: × and ÷ before + and −. */
(function(){
  /* Four or five numbers, never more: longer sums were guesswork. Harder levels get bigger numbers and fewer answers instead.
     k = numbers, ops allowed, biggest number, biggest target, most arrangements that may work out of all the different ones */
  const CFGS=[{k:4,ops:'+−×',mx:9,t:40,sol:4},{k:4,ops:'+−×',mx:12,t:60,sol:2},{k:5,ops:'+−×',mx:10,t:60,sol:6},{k:5,ops:'+−×',mx:12,t:90,sol:4},{k:5,ops:'+−×÷',mx:12,t:120,sol:4}];
  const OPN={'+':'plus','−':'minus','×':'times','÷':'divided by'};
  function value(n,ops){
    let sum=0, cur=n[0], sign=1;
    for(let i=0;i<ops.length;i++){ const o=ops[i], x=n[i+1]; if(o==='×') cur*=x; else if(o==='÷') cur/=x; else { sum+=sign*cur; sign=o==='+'?1:-1; cur=x; } }
    return sum+sign*cur;
  }
  const same=(a,b)=>Math.abs(a-b)<1e-9;
  /* how many different fillings hit the target (equal numbers count once); stops after max */
  function ways(nums,ops,t,max){
    const a=nums.slice().sort((x,y)=>x-y), used=a.map(()=>false), p=[]; let c=0;
    const go=()=>{ if(c>max) return; if(p.length===a.length){ if(same(value(p,ops),t)) c++; return; }
      for(let i=0;i<a.length;i++){ if(used[i]||(i&&a[i]===a[i-1]&&!used[i-1])) continue; used[i]=true; p.push(a[i]); go(); p.pop(); used[i]=false; } };
    go(); return c;
  }
  GEN.tumble=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L];
    let best=null;
    for(let t=0;t<400&&!(best&&(best.c<=CFG.sol||t>60&&best.c<=CFG.sol*3));t++){
      const ops=Array.from({length:CFG.k-1},()=>pick([...CFG.ops]));
      /* use a good mix: at least one × or ÷ where they are allowed, never two in a row, and not all the same */
      if(!ops.some(o=>o==='×'||o==='÷')||ops.some((o,i)=>i&&'×÷'.includes(o)&&'×÷'.includes(ops[i-1]))||new Set(ops).size<Math.min(CFG.ops.length,2)) continue;
      const n=Array.from({length:CFG.k},()=>1+rnd(CFG.mx));
      ops.forEach((o,i)=>{ if(o==='÷'){ const d=2+rnd(5); n[i+1]=d; n[i]=d*(2+rnd(Math.max(1,Math.floor(CFG.mx/d)-1))); } else if(o==='×'){ n[i]=2+rnd(8); n[i+1]=2+rnd(8); } });
      const goal=value(n,ops); if(goal<3||goal>CFG.t||goal!==Math.round(goal)||new Set(n).size<CFG.k-1) continue;
      const c=ways(n,ops,goal,best?best.c:60); if(!best||c<best.c) best={n,ops,t:goal,c};
    }
    if(!best){
      const ops=Array.from({length:CFG.k-1},(_,i)=>i%2===0?'+':'−');
      const n=Array.from({length:CFG.k},(_,i)=>i+2);
      best={n,ops,t:value(n,ops),c:1};
    }
    /* tapping the numbers in the order shown must never be an answer */
    let tiles; for(let t=0;t<40;t++){ tiles=shuffle(best.n); if(!same(value(tiles,best.ops),best.t)) break; }
    return {ops:best.ops.slice(),t:best.t,sol:best.n.slice(),tiles:tiles.slice()};
  };
  IMPL.tumble=function(el,preset){
    /* days saved on the server with the old, longer sums are made here instead, from the same day's seed */
    const lv=diffLv(), raw=preset&&preset.sol.length===CFGS[lv].k&&preset.t<=CFGS[lv].t?preset:GEN.tumble(lv);
    const rounds=[{ops:raw.ops.slice(),t:raw.t,sol:raw.sol.slice(),tiles:raw.tiles.slice()}];
    let ri=0,slots,total=0,tries=0,hints=0,locked,busy=false;
    const R=()=>rounds[ri];
    function start(){ slots=R().sol.map(()=>-1); locked=new Set(); tries=0; hints=0; busy=false; draw('Use every number once'); }
    function draw(msg,kind){
      pips(ri,rounds.length); const P=R(), full=!slots.includes(-1), val=full?value(slots.map(i=>P.tiles[i]),P.ops):null, hit=full&&same(val,P.t);
      el.innerHTML='<div class="gwrap"><div class="ttgoal"><span>Make</span><b class="num">'+P.t+'</b></div>'+
        '<div class="ttrow" role="group" aria-label="The sum">'+slots.map((t,i)=>{
          const cell='<button class="tts tac'+(t>=0?' full drg':'')+(locked.has(i)?' lock':'')+(full?(hit?' good':' bad'):'')+'" data-s="'+i+'"'+(busy||locked.has(i)?' disabled':'')+' aria-label="Blank '+(i+1)+(t>=0?', '+P.tiles[t]:', empty')+'">'+(t>=0?P.tiles[t]:'')+'</button>';
          /* a sign stays on the same line as the number after it */
          return '<span class="ttp">'+(i?'<i aria-label="'+OPN[P.ops[i-1]]+'">'+P.ops[i-1]+'</i>':'')+cell+(i===slots.length-1?'<i>=</i><b class="num">'+P.t+'</b>':'')+'</span>'; }).join('')+'</div>'+
        '<div class="tilerow">'+P.tiles.map((v,t)=>{ const u=slots.includes(t); return '<button class="tac ntile'+(u?' gone':' drg')+'" data-t="'+t+'"'+(u||busy?' disabled':'')+'>'+v+'</button>'; }).join('')+'</div>'+
        gMsg(msg,kind)+gBar([['clear','Clear',busy||slots.every((t,i)=>t<0||locked.has(i))]])+'</div>';
    }
    function settle(){
      if(slots.includes(-1)){ sfx('tap'); draw(); return; }
      const P=R(), v=value(slots.map(i=>P.tiles[i]),P.ops);
      if(same(v,P.t)){ busy=true; const pts=Math.max(30,100-tries*12-hints*20); draw('That is it!','ok'); sfx('good');
        gLater(()=>stageClear('✓ '+P.t,gPts(pts),()=>{ total+=pts; ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); },450),200); return; }
      tries++; sfx('bad'); draw('That makes '+String(Math.abs(v-Math.round(v))<1e-9?Math.round(v):v.toFixed(1)).replace('-','−')+', not '+P.t+'. Swap some numbers','bad');
    }
    function put(t,s){ if(busy) return; if(s==null) s=slots.indexOf(-1); if(s<0||locked.has(s)) return;
      const from=slots.indexOf(t); if(from===s) return; if(from>=0) slots[from]=slots[s]; slots[s]=t; settle(); }
    let held=-1; /* a filled blank tapped while the sum is full: the next blank tapped swaps with it */
    el.onclick=e=>{ if(gPaused||busy) return; const b=e.target.closest('button'); if(!b||b.disabled) return;
      if(b.dataset.t!=null){ held=-1; put(+b.dataset.t); return; }
      if(b.dataset.r==='clear'){ held=-1; slots=slots.map((t,i)=>locked.has(i)?t:-1); sfx('tap'); draw(); return; }
      if(b.dataset.s!=null){ const s=+b.dataset.s; if(slots[s]<0) return;
        if(slots.includes(-1)){ slots[s]=-1; sfx('tap'); draw(); return; }
        if(held<0){ held=s; sfx('tap'); b.classList.add('held'); const m=el.querySelector('.gmsg'); m.className='gmsg'; m.textContent='Now tap the number to swap it with'; return; }
        const h=held; held=-1; if(h===s){ slots[s]=-1; sfx('tap'); draw(); return; } put(slots[h],s); } };
    gDrag(el,{src:'.ntile.drg,.tts.full:not(.lock)',drop:'.tts',touchLift:24,onDrop:(d,t)=>{ if(busy||gPaused) return; held=-1; const tile=d.t!=null?+d.t:slots[+d.s];
      if(t) put(tile,+t.dataset.s); else if(d.s!=null){ slots[+d.s]=-1; sfx('tap'); draw(); } }});
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key==='Backspace'){
        for(let i=slots.length-1;i>=0;i--) if(slots[i]>=0&&!locked.has(i)){ e.preventDefault(); slots[i]=-1; held=-1; sfx('tap'); draw(); return; }
      } else if(e.key==='Escape'){
        if(slots.some((t,i)=>t>=0&&!locked.has(i))){ e.preventDefault(); held=-1; slots=slots.map((t,i)=>locked.has(i)?t:-1); sfx('tap'); draw(); }
      } else if(/^[1-5]$/.test(e.key)){
        const t=+e.key-1;
        if(t<R().tiles.length&&!slots.includes(t)){ e.preventDefault(); held=-1; put(t); }
      }
    }
    gOn(document,'keydown',onKey);
    /* hint: fix one number of the answer in place */
    gSolve(()=>({a:rounds.map(P=>P.sol.map((v,i)=>(i?' '+P.ops[i-1]+' ':'')+v).join('')+' = '+P.t),
      s:rounds.flatMap(P=>[P.ops.some(o=>o==='×'||o==='÷')?'Plan the × and ÷ pairs first: they are worked out before + and −.':'Work from left to right.'].concat(P.sol.map((v,i)=>'Put '+v+' in blank '+(i+1))))}));
    gHint(()=>{
      if(busy) return null; const P=R(), s=P.sol.findIndex((_,i)=>!locked.has(i)); if(s<0) return null;
      return ()=>{ hints++; held=-1; let t=slots[s]>=0&&P.tiles[slots[s]]===P.sol[s]?slots[s]:P.tiles.findIndex((v,i)=>v===P.sol[s]&&![...locked].some(k=>slots[k]===i));
        const from=slots.indexOf(t); if(from>=0) slots[from]=-1; slots[s]=t; locked.add(s);
        if(slots.includes(-1)){ draw(); hintShow(el,P.sol[s]+' belongs here','.tts[data-s="'+s+'"]'); } else settle(); };
    });
    start();
  };
})();
