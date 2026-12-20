'use strict';
/* Target Tumble — combine numbers with +, −, ×, ÷ until you hit the target */
IMPL.tumble=function(el){
  const OPN={'+':'add','−':'subtract','×':'multiply','÷':'divide'}, OPS=['+','−','×','÷'];
  function calc(a,o,c){ if(o==='+')return a+c; if(o==='−')return a-c; if(o==='×')return a*c; return (c!==0&&a%c===0)?a/c:null; }
  /* fewest fusions needed to reach T from these numbers (up to maxD), memoised with commutative pruning */
  function minFusions(nums,T,maxD){
    const memo=new Map();
    const rec=(list,d)=>{
      if(list.includes(T)) return true;
      if(!d||list.length<2) return false;
      const key=list.slice().sort((a,b)=>a-b).join(',')+'|'+d;
      if(memo.has(key)) return memo.get(key);
      let ok=false;
      const seenPair=new Set();
      outer: for(let x=0;x<list.length;x++) for(let y=0;y<list.length;y++){
        if(x===y) continue;
        const vx=list[x], vy=list[y];
        const pk=vx+','+vy;
        if(seenPair.has(pk)) continue;
        seenPair.add(pk);
        for(const o of OPS){
          if((o==='+'||o==='×')&&x>y) continue;
          const r=calc(vx,o,vy); if(r===null) continue;
          const next=[]; for(let k=0;k<list.length;k++) if(k!==x&&k!==y) next.push(list[k]);
          next.push(r);
          if(rec(next,d-1)){ ok=true; break outer; }
        }
      }
      memo.set(key,ok); return ok;
    };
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
  let ri=0,tiles,selA=-1,selB=-1,op=null,fusions,total=0,hist,eqs,fresh=-1,busy=false,hit=false,spent=0;
  let exprA=null,exprOp=null,exprB=null,swapBtn=null,tileBtns=new Map(),opRowEl=null,opBtns=new Map(),msgEl=null;

  function aliveIdx(){ return tiles.map((t,i)=>t.used?-1:i).filter(i=>i>=0); }
  function alive(){ return tiles.filter(t=>!t.used); }
  function autoSelectTwo(){
    const ids=aliveIdx();
    if(ids.length===2){ selA=ids[0]; selB=ids[1]; op=null; }
  }
  function setMsg(msg,kind){
    if(!msgEl) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
  }
  function clearHints(){
    el.querySelectorAll('.hintglow').forEach(n=>n.classList.remove('hintglow'));
  }

  function start(newRound){
    if(newRound) spent=0;
    tiles=rounds[ri].n.map(v=>({v,used:false}));
    selA=-1; selB=-1; op=null; fusions=0; hist=[]; eqs=[]; busy=false; hit=false;
    autoSelectTwo();
    buildBoard();
  }

  function buildBoard(msg,kind){
    const R=rounds[ri];
    pips(ri,rounds.length);
    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill num">Moves '+spent+'</span>'+
        '<span class="gpill'+(spent>R.par?' bad':' gold')+' num">Par '+R.par+'</span>'+
      '</div>'+
      '<div class="target'+(hit?' hit':'')+'"><b class="num">'+R.t+'</b></div>'+
      '<div class="tumble-expr" aria-live="polite">'+
        '<span class="texpr-v num" data-ea>?</span>'+
        '<span class="texpr-op" data-eo>?</span>'+
        '<span class="texpr-v num" data-eb>?</span>'+
        '<button class="tac texpr-swap" data-r="swap" aria-label="Swap numbers" title="Swap order" hidden>⇄</button>'+
      '</div>'+
      '<div class="tilerow">'+tiles.map((t,i)=>t.used?'':'<button class="tac ntile drg'+(i===fresh?' a-pop':'')+(hit&&t.v===R.t?' good':'')+'" data-i="'+i+'">'+t.v+'</button>').join('')+'</div>'+
      '<div class="oprow">'+OPS.map(o=>'<button data-o="'+o+'" class="tac" aria-label="'+OPN[o]+'">'+o+'</button>').join('')+'</div>'+
      '<div class="eqs">'+eqs.map((q,i)=>'<span class="'+(i===eqs.length-1&&fresh>=0?'a-fade':'')+'">'+q+'</span>').join('')+'</div>'+
      gMsg(msg,kind)+
      gBar([['undo','Undo',!hist.length||busy]],[['reset','Restart',!hist.length||busy]])+'</div>';
    exprA=el.querySelector('[data-ea]');
    exprOp=el.querySelector('[data-eo]');
    exprB=el.querySelector('[data-eb]');
    swapBtn=el.querySelector('[data-r="swap"]');
    opRowEl=el.querySelector('.oprow');
    msgEl=el.querySelector('.gmsg');
    tileBtns=new Map();
    el.querySelectorAll('.ntile[data-i]').forEach(b=>tileBtns.set(+b.dataset.i,b));
    opBtns=new Map();
    el.querySelectorAll('.oprow [data-o]').forEach(b=>opBtns.set(b.dataset.o,b));
    fresh=-1;
    patchSelection(msg,kind,true);
  }

  function patchSelection(msg,kind,initial){
    const both=selA>=0&&selB>=0;
    if(exprA){
      exprA.textContent=selA>=0?String(tiles[selA].v):'?';
      exprA.classList.toggle('on',selA>=0);
    }
    if(exprOp){
      exprOp.textContent=op||'?';
      exprOp.classList.toggle('on',!!op);
    }
    if(exprB){
      exprB.textContent=selB>=0?String(tiles[selB].v):'?';
      exprB.classList.toggle('on',selB>=0);
    }
    if(swapBtn) swapBtn.hidden=!both;
    tileBtns.forEach((b,i)=>{
      b.classList.toggle('sel',i===selA||i===selB);
    });
    if(opRowEl) opRowEl.classList.toggle('has-res',both);
    OPS.forEach(o=>{
      const b=opBtns.get(o); if(!b) return;
      b.classList.toggle('sel',op===o);
      if(both){
        const r=calc(tiles[selA].v,o,tiles[selB].v);
        b.disabled=r===null||busy;
        b.setAttribute('aria-label',OPN[o]+(r!==null?' equals '+r:' unavailable'));
        b.innerHTML='<span class="op-sym">'+o+'</span><span class="op-res num">'+(r!==null?r:'—')+'</span>';
      } else {
        b.disabled=selA<0||busy;
        b.setAttribute('aria-label',OPN[o]);
        if(b.childElementCount||b.textContent!==o) b.textContent=o;
      }
    });
    if(!initial){
      clearHints();
      if(msg!==undefined) setMsg(msg,kind);
      else if(msgEl&&msgEl.textContent) setMsg('');
    }
  }

  function finishRound(){
    const R=rounds[ri], over=Math.max(0,spent-R.par), pts=Math.max(10,34-8*over);
    hit=true; busy=true; buildBoard('Target hit!','ok');
    gLater(()=>stageClear(over===0?'Right on par!':'Target hit','+'+pts+' pts',()=>{
      total+=pts; ri++; if(ri<rounds.length) start(true); else showResult(Math.min(100,total));
    },480),260);
  }
  function fuse(i,j,o){
    const a=tiles[i].v, c=tiles[j].v, r=calc(a,o,c);
    if(r===null){ selA=i; selB=j; op=null; sfx('bad'); patchSelection('Only clean division is allowed','bad'); return; }
    selA=-1; selB=-1; op=null;
    hist.push({tiles:tiles.map(t=>({v:t.v,used:t.used})),f:fusions});
    eqs.push(a+' '+o+' '+c+' = '+r);
    tiles[i].used=true; tiles[j].used=true; tiles.push({v:r,used:false});
    fresh=tiles.length-1; fusions++; spent++;
    if(r===rounds[ri].t){ finishRound(); return; }
    if(alive().length<2){ sfx('bad'); buildBoard('Out of tiles — undo or restart','bad'); return; }
    autoSelectTwo();
    sfx('tap'); buildBoard();
  }
  function undo(){
    if(!hist.length||busy) return;
    const h=hist.pop(); tiles=h.tiles; fusions=h.f; eqs.pop();
    selA=-1; selB=-1; op=null; autoSelectTwo(); sfx('tap'); buildBoard();
  }
  function selectTile(i){
    if(selA>=0&&op!==null&&selB<0){
      if(i===selA){ selA=-1; op=null; patchSelection(); return; }
      fuse(selA,i,op); return;
    }
    if(selA>=0&&selB>=0){
      if(alive().length===2){
        if(i===selB){ const t=selA; selA=selB; selB=t; sfx('tap'); patchSelection(); }
        return;
      }
      if(i===selA){ selA=selB; selB=-1; op=null; sfx('tap'); patchSelection(); return; }
      if(i===selB){ selB=-1; op=null; sfx('tap'); patchSelection(); return; }
      selA=i; selB=-1; op=null; sfx('tap'); patchSelection(); return;
    }
    if(selA<0){ selA=i; op=null; sfx('tap'); patchSelection(); return; }
    if(i===selA){ selA=-1; op=null; patchSelection(); return; }
    selB=i; op=null; sfx('tap'); patchSelection();
  }

  /* first step of any shortest fusion sequence that reaches the target, memoized with commutative pruning */
  function solve(){
    const T=rounds[ri].t;
    const st=tiles.map((t,i)=>({v:t.v,i})).filter(x=>!tiles[x.i].used);
    const failed=new Set();
    const rec=(list,depth)=>{
      if(list.some(x=>x.v===T)) return [];
      if(!depth||list.length<2) return null;
      const key=list.map(x=>x.v).sort((a,b)=>a-b).join(',')+'|'+depth;
      if(failed.has(key)) return null;
      const seenPair=new Set();
      for(let x=0;x<list.length;x++) for(let y=0;y<list.length;y++){
        if(x===y) continue;
        const vx=list[x].v, vy=list[y].v;
        const pk=vx+','+vy;
        if(seenPair.has(pk)) continue;
        seenPair.add(pk);
        for(const o of OPS){
          if((o==='+'||o==='×')&&x>y) continue;
          const r=calc(vx,o,vy); if(r===null) continue;
          const rest=[]; for(let k=0;k<list.length;k++) if(k!==x&&k!==y) rest.push(list[k]);
          rest.push({v:r,i:-1});
          const s=rec(rest,depth-1);
          if(s) return [{a:list[x],b:list[y],o,r}].concat(s);
        }
      }
      failed.add(key);
      return null;
    };
    for(let d=0;d<st.length;d++){ const s=rec(st,d); if(s) return s; }
    return null;
  }

  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||busy||gPaused) return;
    if(b.dataset.r==='reset'){ start(); return; }
    if(b.dataset.r==='undo'){ undo(); return; }
    if(b.dataset.r==='swap'){ if(selA>=0&&selB>=0){ const t=selA; selA=selB; selB=t; sfx('tap'); patchSelection(); } return; }
    if(b.dataset.i!=null){ selectTile(+b.dataset.i); return; }
    if(b.dataset.o && selA>=0){
      if(selB>=0){ fuse(selA,selB,b.dataset.o); return; }
      op=b.dataset.o; sfx('tap'); patchSelection();
    }
  };
  gDrag(el,{src:'.ntile',drop:'.ntile',onDrop:(d,t)=>{
    if(busy||!t) return; const i=+d.i, j=+t.dataset.i; if(i===j) return;
    if(selA===i&&op){ fuse(i,j,op); return; }
    selA=i; selB=j; op=null; sfx('tap'); patchSelection();
  }});
  const KEY_OP={'+':'+','-':'−','*':'×','x':'×','X':'×','/':'÷'};
  function onKey(e){
    if(gPaused||busy||e.metaKey||e.altKey) return;
    if(e.key==='Backspace'||e.key==='z'||e.key==='Z'){
      if(hist.length){ e.preventDefault(); undo(); }
      return;
    }
    if(e.ctrlKey) return;
    if(e.key==='Escape'){
      if(selA>=0||selB>=0||op){
        e.preventDefault();
        if(alive().length===2){ op=null; } else { selA=-1; selB=-1; op=null; }
        sfx('tap'); patchSelection();
      }
      return;
    }
    if(e.key>='1'&&e.key<='5'){
      const ids=aliveIdx(), k=+e.key-1;
      if(k<ids.length){ e.preventDefault(); selectTile(ids[k]); }
      return;
    }
    const o=KEY_OP[e.key];
    if(o&&selA>=0){
      e.preventDefault();
      if(selB>=0) fuse(selA,selB,o);
      else { op=o; sfx('tap'); patchSelection(); }
    }
  }
  gOn(document,'keydown',onKey);
  gHint(()=>{
    if(busy) return null;
    const s=solve(); if(!s) return 'The target can’t be reached from here — try Undo or Restart';
    if(!s.length) return null;
    const f=s[0];
    return ()=>{
      selA=-1; selB=-1; op=null; autoSelectTwo(); patchSelection();
      hintShow(el,'Try '+f.a.v+' '+f.o+' '+f.b.v+' = '+f.r+(s.length>1?' · '+(s.length-1)+' more after that':''),
        '.ntile[data-i="'+f.a.i+'"],.ntile[data-i="'+f.b.i+'"],[data-o="'+f.o+'"]');
    };
  });
  start(true);
};
