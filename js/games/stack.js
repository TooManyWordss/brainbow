'use strict';
/* Sum Stack — a pyramid where every block is the sum of the two blocks under it. Fill in the blanks.
   Blanks are chosen so the pyramid can always be worked out one block at a time (so there is exactly one answer). */
(function(){
  /* b = base width, hi = biggest base number, keep = share of blocks left showing (the fewest that still solve) */
  const CFGS=[{b:4,hi:6,keep:.55},{b:5,hi:9,keep:.45},{b:5,hi:12,keep:.3},{b:6,hi:12,keep:0},{b:6,hi:20,keep:0}];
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
    return {n,v,shown:[...shown].sort((a,b)=>a-b)};
  };
  /* the two keypad keys that aren't numbers */
  const KEYS={'⌫':'<svg class="keyic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H9l-6.5-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>','→':'<svg class="keyic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13.5 5.5L20 12l-6.5 6.5"/></svg>'};
  IMPL.stack=function(el,preset){
    const raw=preset||GEN.stack(diffLv());
    const pyr=[{n:raw.n,v:raw.v.slice(),shown:new Set(raw.shown),T:triples(raw.n)}];
    let pi=0, P, got, sel=-1, entry='', wrong=0, hints=0, total=0, busy=false;
    let cellBtns=[], padBtns=[], delBtn=null, msgEl=null;
    const per=100/pyr.length;

    function deducibleSet(){
      const s=new Set();
      for(const [p,a,b] of P.T){
        const kp=got.has(p), ka=got.has(a), kb=got.has(b);
        if(!kp&&ka&&kb) s.add(p);
        else if(kp&&!ka&&kb) s.add(a);
        else if(kp&&ka&&!kb) s.add(b);
      }
      return s;
    }
    function nextBlank(from,dir){
      const L=P.v.length, step=dir||1;
      for(let k=1;k<=L;k++){ const i=((from+k*step)%L+L)%L; if(!got.has(i)) return i; }
      return -1;
    }
    /* pick an immediately deducible blank (2 of 3 triangle neighbors known) before falling back to any blank */
    function nextDeducible(from){
      const d=deducibleSet(), L=P.v.length;
      if(d.size){
        for(let k=1;k<=L;k++){ const i=(from+k)%L; if(d.has(i)) return i; }
      }
      return nextBlank(from,1);
    }
    function setMsg(msg,kind){
      if(!msgEl) return;
      msgEl.className='gmsg'+(kind?' '+kind:'');
      msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
    }
    function start(){
      P=pyr[pi]; got=new Set(P.shown); wrong=0; hints=0; busy=false; entry='';
      sel=nextDeducible(P.v.length-1);
      pips(pi,pyr.length);
      let rows='';
      for(let r=0;r<P.n;r++){
        rows+='<div class="skrow">';
        for(let c=0;c<=r;c++){
          const i=idx(r,c), known=got.has(i), given=P.shown.has(i);
          rows+='<button class="skb num'+(given?' given':known?' solved':' blank')+(i===sel?' sel':'')+'" data-i="'+i+'"'+(known?' disabled':'')+' style="touch-action:manipulation" aria-label="'+(known?P.v[i]:'Blank block')+'">'+(known?P.v[i]:i===sel?'?':'')+'</button>';
        }
        rows+='</div>';
      }
      el.innerHTML='<div class="gwrap skwrap"><div class="skpyr" style="--n:'+P.n+';touch-action:manipulation">'+rows+'</div>'+
        gMsg('Tap a blank block, then type its number.')+
        '<div class="skpad" style="touch-action:manipulation">'+['1','2','3','4','5','6','7','8','9','⌫','0','→'].map(k=>'<button class="tac skk num" data-k="'+k+'" style="touch-action:manipulation" aria-label="'+(k==='⌫'?'Delete':k==='→'?'Next blank':k)+'">'+(KEYS[k]||k)+'</button>').join('')+'</div></div>';
      cellBtns=Array(P.v.length);
      el.querySelectorAll('.skb').forEach(b=>{ cellBtns[+b.dataset.i]=b; });
      padBtns=[...el.querySelectorAll('.skk')];
      delBtn=el.querySelector('[data-k="⌫"]');
      msgEl=el.querySelector('.gmsg');
      patch();
    }
    function patch(msg,kind){
      for(let i=0;i<P.v.length;i++){
        const b=cellBtns[i]; if(!b) continue;
        const known=got.has(i), given=P.shown.has(i), isSel=i===sel;
        b.classList.toggle('given',given);
        b.classList.toggle('solved',known&&!given);
        b.classList.toggle('blank',!known);
        b.classList.toggle('sel',isSel);
        b.disabled=known||busy;
        const txt=known?String(P.v[i]):isSel?(entry||'?'):'';
        if(b.textContent!==txt) b.textContent=txt;
        const lbl=known?String(P.v[i]):'Blank block';
        if(b.getAttribute('aria-label')!==lbl) b.setAttribute('aria-label',lbl);
      }
      const padOff=busy||sel<0;
      for(let i=0;i<padBtns.length;i++){
        const b=padBtns[i];
        b.disabled=b===delBtn?(padOff||!entry):padOff;
      }
      if(msg!==undefined) setMsg(msg,kind);
    }
    function selectCell(i){
      if(busy||gPaused||got.has(i)) return;
      sel=i; entry=''; sfx('tap');
      patch('');
    }
    function key(k){
      if(busy||gPaused||sel<0) return;
      if(k==='⌫'){
        if(!entry) return;
        entry=entry.slice(0,-1); sfx('tap'); patch(''); return;
      }
      if(k==='→'){
        entry=''; sel=nextBlank(sel,1); sfx('tap'); patch(''); return;
      }
      const ans=String(P.v[sel]);
      if(entry.length>=ans.length) entry='';
      entry+=k; sfx('tap');
      if(entry.length<ans.length){ patch(''); return; }
      if(entry===ans){
        got.add(sel); entry=''; sfx('good');
        const done=got.size===P.v.length;
        const was=sel; sel=done?-1:nextDeducible(sel);
        patch('');
        const b=cellBtns[was];
        if(b){ b.classList.remove('a-pop'); void b.offsetWidth; b.classList.add('a-pop'); }
        if(done) finish();
      } else {
        wrong++; sfx('bad'); const bad=entry; entry='';
        patch(bad+' doesn’t add up there','bad');
        const b=cellBtns[sel];
        if(b){ b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      }
    }
    function finish(){
      busy=true; patch();
      const pts=Math.max(per*.3,per-wrong*per*.1-hints*per*.15); total+=pts;
      gLater(()=>stageClear('✓ Stacked',gPts(pts),()=>{ pi++; if(pi<pyr.length) start(); else showResult(Math.round(total)); }),420);
    }
    el.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||gPaused||busy) return;
      const k=e.target.closest('[data-k]');
      if(k&&!k.disabled){ e.preventDefault(); key(k.dataset.k); return; }
      const b=e.target.closest('.skb');
      if(b&&!b.disabled){ e.preventDefault(); selectCell(+b.dataset.i); }
    };
    el.onclick=e=>{
      if(e.detail!==0||gPaused||busy) return;
      const k=e.target.closest('[data-k]');
      if(k&&!k.disabled){ key(k.dataset.k); return; }
      const b=e.target.closest('.skb');
      if(b&&!b.disabled) selectCell(+b.dataset.i);
    };
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(/^[0-9]$/.test(e.key)){ e.preventDefault(); key(e.key); }
      else if(e.key==='Backspace'){ e.preventDefault(); key('⌫'); }
      else if(e.key==='ArrowRight'||e.key==='ArrowDown'){ e.preventDefault(); key('→'); }
      else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){ e.preventDefault(); if(sel>=0){ entry=''; sel=nextBlank(sel,-1); sfx('tap'); patch(''); } }
      else if(e.key==='Enter'){
        const a=document.activeElement;
        if(!a||a.tagName!=='BUTTON'){ e.preventDefault(); key('→'); }
      }
    }
    gOn(document,'keydown',onKey);
    /* a hint fills in an immediately deducible block */
    gHint(()=>{
      if(busy||gPaused) return null;
      const d=deducibleSet();
      let i=-1;
      if(d.has(sel)) i=sel;
      else if(d.size) i=d.values().next().value;
      else { const ord=solveOrder(P.n,got,P.T).order; if(ord.length) i=ord[0]; }
      if(i<0) return null;
      return ()=>{
        if(busy) return;
        hints++; got.add(i); entry='';
        const done=got.size===P.v.length;
        if(done) sel=-1;
        else if(sel===i||sel<0) sel=nextDeducible(i);
        patch();
        hintShow(el,'That block is '+P.v[i]+'. Look at the blocks around it.','.skb[data-i="'+i+'"]');
        if(done) finish();
      };
    });
    start();
  };
})();
