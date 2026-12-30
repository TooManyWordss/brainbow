'use strict';
/* Word Pairs — five rounds, each asking for a different kind of partner: same meaning, opposite, plural and two more that change by day.
   Tap a word on either side, then tap its partner. */
(function(){
  /* what each round asks. n = pairs, x = traps: words on the right that look like a partner but are not.
     Plurals and past tenses would match by their first letters, so there every word gets its own trap */
  const KINDS={same:{cue:'Same meaning',n:5,x:2},opp:{cue:'Opposite meaning',n:5,x:2},plural:{cue:'Plural',n:4,x:4},past:{cue:'Past tense',n:4,x:4},
    sound:{cue:'Sounds the same',n:5,x:2},young:{cue:'Animal and its young',n:5,x:2},group:{cue:'Animals and their group name',n:5,x:2},
    adj:{cue:'Its describing word',n:5,x:2},study:{cue:'The study of it',n:5,x:2}};
  const ALWAYS=['same','opp','plural'], EXTRA=['past','sound','young','group','adj','study'];
  /* every level plays the same rounds with the same number of words. Only the words get harder: each level has its own stretch of the lists */
  const stretch=(list,L)=>{ const n=Math.max(14,Math.ceil(list.length*.3)); return list.slice(Math.round((list.length-n)*L/4)).slice(0,n); };
  const clash=(p,q)=>[p.a,p.b,p.t].some(w=>w===q.a||w===q.b||w===q.t)||p.g.some(t=>q.g.includes(t));

  function round(kind,L,random){
    const K=KINDS[kind], list=stretch(PAIR_WORDS[kind],L);
    /* the day moves through the stretch, so the same words do not come back the next day */
    let order=random?shuffle(list):daily(list,K.n+1,'pairs'+kind+L);
    order=order.concat(shuffle(list.filter(p=>!order.includes(p))));
    for(let t=0;;t++){
      const ps=[]; for(const p of order){ if(ps.length<K.n&&!ps.some(q=>clash(p,q))) ps.push(p); }
      if(ps.length===K.n){
        const traps=shuffle(ps).slice(0,K.x).map(p=>p.t);
        return {kind,left:shuffle(ps).map(p=>p.a),ans:Object.fromEntries(ps.map(p=>[p.a,p.b])),right:shuffle(ps.map(p=>p.b).concat(traps))};
      }
      order=shuffle(t<60?list:PAIR_WORDS[kind]);
    }
  }
  GEN.pairs=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv(), random=!!(opts&&opts.pickRandom);
    const extra=random?shuffle(EXTRA).slice(0,2):daily(EXTRA,2,'pairkinds');
    return {rounds:shuffle(ALWAYS.concat(extra)).map(k=>round(k,L,random))};
  };

  IMPL.pairs=function(el,preset){
    /* days saved on the server when a puzzle was one board are made here instead, from the same day's seed */
    const src=preset&&Array.isArray(preset.rounds)?preset:GEN.pairs(diffLv());
    const rounds=src.rounds.map(r=>({kind:r.kind,left:r.left.slice(),ans:Object.assign({},r.ans),right:r.right.slice()}));
  let ri=0,done={},wrong=0,hints=0,total=0,busy=false,sel=null;
  let leftBtns=[],rightBtns=[],leftMap=new Map(),rightMap=new Map(),msgEl=null;
  let badTimer=null,badNodes=[],shakeRaf=0;
  const per=100/rounds.length;

  function clearBad(){
    if(badTimer){ gCancel(badTimer); badTimer=null; }
    if(shakeRaf){ cancelAnimationFrame(shakeRaf); shakeRaf=0; }
    badNodes.forEach(n=>{ if(n&&n.isConnected) n.classList.remove('bad','shake'); });
    badNodes=[];
  }
  gClean(clearBad);

  function setMsg(msg,kind){
    if(!msgEl||msgEl.textContent===msg) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function clearHints(){
    leftBtns.forEach(b=>b.classList.remove('hintglow'));
    rightBtns.forEach(b=>b.classList.remove('hintglow'));
  }
  function syncSel(){
    leftBtns.forEach(b=>{
      const on=!!(sel&&sel.side==='l'&&sel.val===b.dataset.w);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
    rightBtns.forEach(b=>{
      const on=!!(sel&&sel.side==='r'&&sel.val===b.dataset.r);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
  }
  const intro=()=>'Round '+(ri+1)+' of '+rounds.length+(ri?'':'. Watch out for traps');
  function buildBoard(){
    pips(ri,rounds.length);
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap prs">'+
      '<div class="gcue">'+KINDS[R.kind].cue+'</div>'+
      '<div class="pcols"><div class="pcol">'+R.left.map(w=>
        '<button class="tac pleft" data-w="'+w+'" aria-pressed="false"><b>'+w+'</b></button>'
      ).join('')+'</div>'+
      '<div class="pcol">'+R.right.map(w=>
        '<button class="tac pright" data-r="'+w+'" aria-pressed="false">'+w+'</button>'
      ).join('')+'</div></div>'+
      gMsg(intro())+'</div>';
    leftBtns=[...el.querySelectorAll('.pleft')];
    rightBtns=[...el.querySelectorAll('.pright')];
    leftMap=new Map(leftBtns.map(b=>[b.dataset.w,b]));
    rightMap=new Map(rightBtns.map(b=>[b.dataset.r,b]));
    msgEl=el.querySelector('.gmsg');
  }
  function start(){ clearBad(); done={}; wrong=0; hints=0; busy=false; sel=null; buildBoard(); }

  function patchMatch(l,r){
    const lb=leftMap.get(l), rb=rightMap.get(r);
    if(lb){
      lb.classList.remove('sel','bad','shake','hintglow');
      lb.classList.add('ok');
      lb.disabled=true;
      lb.removeAttribute('aria-pressed');
      lb.setAttribute('aria-label',l+', matched with '+r);
      const sp=document.createElement('span');
      sp.className='pmatch a-pop';
      sp.textContent=r;
      lb.appendChild(sp);
    }
    if(rb){
      rb.classList.remove('sel','bad','shake','hintglow');
      rb.classList.add('gone');
      rb.disabled=true;
      rb.removeAttribute('aria-pressed');
    }
  }

  function tryPair(l,r){
    const R=rounds[ri]; if(busy||done[l]) return;
    clearBad();
    clearHints();
    if(R.ans[l]===r){
      done[l]=r; sfx('good');
      patchMatch(l,r);
      if(Object.keys(done).length===R.left.length){
        busy=true;
        const pts=Math.max(per*.3,per-wrong*per*.15-hints*per*.2); total+=pts;
        setMsg('All matched!','ok');
        gLater(()=>stageClear('Matched!',gPts(pts),()=>{
          ri++; if(ri<rounds.length) start(); else showResult(Math.round(total));
        },480),220);
        return;
      }
      setMsg(intro());
    } else {
      wrong++; sfx('bad');
      const lb=leftMap.get(l), rb=rightMap.get(r);
      badNodes=[lb,rb].filter(Boolean);
      badNodes.forEach(n=>{ n.classList.add('bad'); });
      shakeRaf=requestAnimationFrame(()=>{ shakeRaf=0; badNodes.forEach(n=>{ if(n.isConnected) n.classList.add('shake'); }); });
      setMsg('Not a match','bad');
      badTimer=gLater(()=>{ badTimer=null; clearBad(); },700);
    }
  }

  function pickLeft(w){
    if(busy||done[w]) return;
    clearBad();
    clearHints();
    if(sel&&sel.side==='r'){ const rw=sel.val; sel=null; syncSel(); tryPair(w,rw); return; }
    sel=(sel&&sel.side==='l'&&sel.val===w)?null:{side:'l',val:w};
    sfx('tap'); syncSel(); setMsg(intro());
  }
  function pickRight(w){
    if(busy||Object.values(done).includes(w)) return;
    clearBad();
    clearHints();
    if(sel&&sel.side==='l'){ const lw=sel.val; sel=null; syncSel(); tryPair(lw,w); return; }
    sel=(sel&&sel.side==='r'&&sel.val===w)?null:{side:'r',val:w};
    sfx('tap'); syncSel(); setMsg(intro());
  }

  el.onclick=e=>{
    if(busy||gPaused) return;
    const r=e.target.closest('.pright'), l=e.target.closest('.pleft');
    if(r&&!r.disabled){ pickRight(r.dataset.r); return; }
    if(l&&!l.disabled){ pickLeft(l.dataset.w); }
  };

  function onKey(e){
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Escape'){
      if(sel){ e.preventDefault(); sel=null; sfx('tap'); syncSel(); setMsg(intro()); }
      return;
    }
    if(e.key>='1'&&e.key<='9'){
      const idx=+e.key-1, R=rounds[ri];
      if(sel&&sel.side==='l'){
        if(idx<R.right.length&&!Object.values(done).includes(R.right[idx])){ e.preventDefault(); pickRight(R.right[idx]); }
      } else {
        if(idx<R.left.length&&!done[R.left[idx]]){ e.preventDefault(); pickLeft(R.left[idx]); }
      }
      return;
    }
    if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const act=document.activeElement;
      const inL=leftBtns.indexOf(act), inR=rightBtns.indexOf(act);
      const activeL=leftBtns.filter(b=>!b.disabled), activeR=rightBtns.filter(b=>!b.disabled);
      if(!activeL.length&&!activeR.length) return;
      e.preventDefault();
      if(e.key==='ArrowLeft'){
        const list=activeL.length?activeL:activeR;
        const pos=inR>=0?Math.min(Math.max(0,activeR.indexOf(act)),list.length-1):0;
        list[pos].focus({preventScroll:true});
      } else if(e.key==='ArrowRight'){
        const list=activeR.length?activeR:activeL;
        const pos=inL>=0?Math.min(Math.max(0,activeL.indexOf(act)),list.length-1):0;
        list[pos].focus({preventScroll:true});
      } else {
        const list=(inR>=0&&activeR.length)?activeR:(activeL.length?activeL:activeR);
        const curIdx=list.indexOf(act);
        const dir=e.key==='ArrowDown'?1:-1;
        const nextIdx=curIdx<0?0:(curIdx+dir+list.length)%list.length;
        list[nextIdx].focus({preventScroll:true});
      }
    }
  }
  gOn(document,'keydown',onKey);

  gSolve(()=>({a:rounds.flatMap(R=>R.left.map(l=>l+' — '+R.ans[l])),
    s:rounds.map((R,i)=>{ const used=new Set(Object.values(R.ans)), spare=R.right.filter(x=>!used.has(x)); return 'Board '+(i+1)+': match the pairs you are sure of first'+(spare.length?'. These fit nothing: '+spare.join(', '):''); })}));
  gHint(()=>{
    if(busy) return null;
    const R=rounds[ri], l=R.left.find(w=>!done[w]);
    if(!l) return null;
    return ()=>{
      hints++; clearBad(); clearHints(); sel=null; syncSel();
      hintShow(el,l+' goes with '+R.ans[l],'.pleft[data-w="'+l+'"],.pright[data-r="'+R.ans[l]+'"]');
    };
  });
  start();
};
})();
