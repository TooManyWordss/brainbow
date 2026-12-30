'use strict';
/* Letter Loop — swipe through the letters on the wheel to spell words and fill the little crossword.
   Puzzles come from loop-data.js: "word + row, column, upright?" entries, then other real words the letters make. */
GEN.loop=function(lv,opts){
  const tier=typeof lv==='number'?lv:diffLv();
  const bank=LOOP_PUZZLES[tier]||LOOP_PUZZLES[0];
  const idx=(opts&&opts.pickRandom)?rnd(bank.length):(((dayNo()%bank.length)+bank.length)%bank.length);
  const raw=bank[idx];
  const wordList=raw.split('|')[0].split(' ').map(x=>x.slice(0,-3).toUpperCase());
  const base=wordList.reduce((a,b)=>b.length>a.length?b:a);
  let letters=shuffle(base.split(''));
  for(let t=0;t<9&&wordList.some(w=>w===letters.join(''));t++) letters=shuffle(letters);
  return {raw,tier,letters};
};

IMPL.loop=function(el,preset){
  const src=(preset&&typeof preset==='object')?preset:GEN.loop(diffLv());
  const raw=String(src.raw||'').split('|');
  const words=raw[0].split(' ').map(x=>{ const w=x.slice(0,-3).toUpperCase(), [r,c,d]=x.slice(-3).split('').map(Number); return {w,r,c,d,done:false,cells:[...w].map((ch,k)=>(r+(d?k:0))+','+(c+(d?0:k)))}; });
  const bonus=new Set((raw[1]||'').toUpperCase().split(' ').filter(Boolean)), grid=new Map();
  words.forEach(x=>x.cells.forEach((k,i)=>grid.set(k,x.w[i])));
  const W=Math.max(...[...grid.keys()].map(k=>+k.split(',')[1]))+1, H=Math.max(...[...grid.keys()].map(k=>+k.split(',')[0]))+1;
  const base=words.reduce((a,b)=>b.w.length>a.w.length?b:a).w;
  let L=Array.isArray(src.letters)&&src.letters.length?src.letters.slice():shuffle(base.split(''));
  if(!Array.isArray(src.letters)||!src.letters.length) for(let t=0;t<9&&words.some(x=>x.w===L.join(''));t++) L=shuffle(L);
  const n=L.length, spot=k=>{ const a=-Math.PI/2+k*2*Math.PI/n; return [50+33*Math.cos(a),50+33*Math.sin(a)]; };
  const tapR=n>=8?12.5:n>=7?15.5:13.5, swipeR=n>=8?10.5:n>=7?12.2:10.8;
  let order=L.map((_,i)=>i), seatXY=new Array(n), shown=new Set(), extra=new Set(), misses=0, hints=0, sel=[], tip=null, tapping=false, busy=false;
  const asked=new Map(); let msgNo=0; /* words looked up: the message that says so while we wait, then 'no' */
  WORD_DICT.ready();
  pips(0,1);
  el.innerHTML='<div class="gwrap llwrap"><div class="ppbar"><span>Words <b class="num" id="llc">0</b> / '+words.length+'</span><span>Bonus <b class="num" id="llx">0</b></span></div>'+
    '<div class="llg" style="--w:'+W+';--h:'+H+'" role="img">'+[...grid].map(([k])=>{ const [r,c]=k.split(','); return '<i class="llq" data-k="'+k+'" style="grid-area:'+(+r+1)+'/'+(+c+1)+'"></i>'; }).join('')+'</div>'+
    '<div class="llown" id="llo" hidden></div><div id="llm"></div><button class="llword" id="llw" aria-live="polite" aria-label="Your word"></button>'+
    '<div class="llrow"><div class="llwheel'+(n>=8?' big':'')+'" tabindex="0" role="application" aria-label="Letters '+L.join(' ')+'. Type a word and press Enter"><svg viewBox="0 0 100 100" aria-hidden="true"><polyline/></svg>'+
    L.map((ch,i)=>'<span class="lll" data-l="'+i+'">'+ch+'</span>').join('')+'<button class="llmix" data-r="mix" aria-label="Shuffle letters"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.8 0 3-1.2 4-2.7M13 9.7C14 8.2 15.2 7 17 7h3M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/></svg></button></div></div></div>';
  const wheel=el.querySelector('.llwheel'), line=el.querySelector('polyline'), letters=[...el.querySelectorAll('.lll')];
  const llgEl=el.querySelector('.llg'), llwEl=$('#llw'), llcEl=$('#llc'), llxEl=$('#llx'), llmEl=$('#llm'), lloEl=$('#llo');
  /* words the player thought of that the crossword did not ask for, newest first */
  function showOwn(){ llxEl.textContent=extra.size; lloEl.hidden=!extra.size; lloEl.innerHTML='<b>Your extra words</b>'+[...extra].reverse().map(w=>'<span>'+w+'</span>').join(''); }
  const cellMap=new Map([...el.querySelectorAll('.llq')].map(b=>[b.dataset.k,b]));
  function placeLetters(){
    for(let k=0;k<n;k++){
      const i=order[k], xy=spot(k);
      seatXY[i]=xy;
      letters[i].style.left=xy[0]+'%';
      letters[i].style.top=xy[1]+'%';
    }
  }
  function updateLine(){
    const pts=sel.map(i=>seatXY[i][0]+','+seatXY[i][1]);
    if(tip&&sel.length) pts.push(tip[0]+','+tip[1]);
    line.setAttribute('points',pts.join(' '));
  }
  function updateSel(){
    for(let i=0;i<n;i++) letters[i].classList.toggle('on',sel.includes(i));
    llwEl.textContent=sel.map(i=>L[i]).join('');
    llwEl.classList.toggle('on',sel.length>0);
    llwEl.classList.toggle('tap',tapping&&sel.length>1);
    updateLine();
  }
  function draw(msg,kind){
    msgNo++;
    cellMap.forEach((b,k)=>{ const on=shown.has(k); if(on&&!b.textContent){ b.textContent=grid.get(k); b.classList.add('on'); } });
    llcEl.textContent=words.filter(x=>x.done).length; showOwn(); llmEl.innerHTML=gMsg(msg,kind);
    llgEl.setAttribute('aria-label','Crossword. '+words.map(x=>x.w.length+' letters: '+(x.cells.map((k,i)=>shown.has(k)?x.w[i]:'blank').join(' '))).join('. '));
  }
  /* words also count once crossing words or hints have filled them in */
  function tally(){ words.forEach(x=>{ if(!x.done&&x.cells.every(k=>shown.has(k))) x.done=true; });
    if(!words.every(x=>x.done)) return false;
    busy=true; draw('Crossword complete','ok'); sfx('good');
    /* each extra word wins back points lost to wrong tries and hints */
    const score=Math.min(100,100-Math.min(30,Math.max(0,misses-3)*3)-hints*6+extra.size*3);
    gLater(()=>stageClear('✓ Every word found',words.length+' words'+(extra.size?' · '+extra.size+' bonus':''),()=>showResult(Math.max(30,Math.round(score)))),800); return true; }
  function glow(x,cls){
    const bs=x.cells.map(k=>cellMap.get(k)).filter(Boolean);
    if(!bs.length) return;
    bs.forEach(b=>b.classList.remove('a-pop','seen'));
    void llgEl.offsetWidth;
    bs.forEach((b,i)=>{ b.style.animationDelay=i*45+'ms'; b.classList.add(cls); });
  }
  function submit(){
    const w=sel.map(i=>L[i]).join(''); sel=[]; tip=null; tapping=false; updateSel(); if(w.length<2||busy) return;
    const x=words.find(q=>q.w===w);
    if(x&&!x.done){ x.done=true; x.cells.forEach(k=>shown.add(k)); if(!tally()){ draw(pick2(),'ok'); sfx('good'); } glow(x,'a-pop'); }
    else if(x){ glow(x,'seen'); draw(w+' is already in'); sfx('tap'); }
    else if(extra.has(w)) draw(w+' already counted');
    else if(w.length<3){ draw('Words have 3 letters or more','bad'); sfx('bad'); }
    else if(bonus.has(w)||WORD_DICT.has(w)) addBonus(w);
    else lookUp(w);
  }
  /* any real word counts as a bonus, not only the ones listed with the puzzle */
  function addBonus(w){ extra.add(w); draw(w+' is a bonus word!','ok'); sfx('good'); }
  /* A word we do not know is looked up while the player carries on. It is only a miss once we are sure it is not a word,
     and the answer is only shown if nothing else has been said since. */
  function lookUp(w){
    if(asked.get(w)==='no'){ draw(w+' isn’t a word we know','bad'); sfx('bad'); return; }
    draw('Checking '+w+'…');
    const again=asked.has(w); asked.set(w,msgNo);
    if(again) return;
    const ses=gSession;
    WORD_DICT.verify(w,'loop').then(res=>{
      if(ses!==gSession||busy) return;
      const at=asked.get(w);
      if(res.valid){ asked.delete(w); if(at===msgNo) addBonus(w); else { extra.add(w); showOwn(); } return; }
      if(res.status==='unknown') asked.delete(w); else { asked.set(w,'no'); misses++; }
      if(at===msgNo){ draw(res.status==='unknown'?'Can’t check '+w+' right now':w+' isn’t a word we know','bad'); sfx('bad'); }
    });
  }
  let praise=0; const pick2=()=>['Nice!','Found it!','Great word!','Lovely!'][praise++%4];
  const atIn=(rect,x,y)=>[(x-rect.left)/rect.width*100,(y-rect.top)/rect.height*100];
  /* the letter whose circle the stroke from a to b passes through, so a fast swipe skips nothing */
  function crossed(a,b,R){
    const dx=b[0]-a[0], dy=b[1]-a[1], q=dx*dx+dy*dy, out=[];
    for(let i=0;i<n;i++){
      const [x,y]=seatXY[i], t=q?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/q)):0;
      const dist=Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y);
      if(dist<R) out.push([q?t:dist,i]);
    }
    return out.sort((u,v)=>u[0]-v[0]).map(v=>v[1]);
  }
  function touch(i){
    if(sel[sel.length-1]===i) return false;
    if(sel.length>1&&sel[sel.length-2]===i){ sel.pop(); sfx('tap'); return true; }
    if(!sel.includes(i)){ sel.push(i); sfx('tap'); return true; }
    return false;
  }
  el.onpointerdown=e=>{
    if(busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.llwheel')||e.target.closest('[data-r]')) return;
    const rect=wheel.getBoundingClientRect();
    if(!(rect.width>0&&rect.height>0)) return;
    let p=atIn(rect,e.clientX,e.clientY); const i0=crossed(p,p,tapR)[0]; if(i0===undefined) return;
    const ses=gSession, before=sel.slice(), had=tapping; e.preventDefault(); holdPointer(el,e.pointerId);
    if(!had) sel=[]; const n0=sel.length; let slid=false; touch(i0); updateSel();
    const end=ok=>{
      untrack(); gestureStop=null; releasePointer(el,e.pointerId);
      if(ses!==gSession) return;
      tip=null;
      if(slid) swallowClick();
      if(!ok||gPaused){ sel=[]; tapping=false; updateSel(); return; }
      if(slid){ submit(); return; }
      /* single taps build a word too: it goes in by itself when it fits, or tap the word to try it */
      tapping=true; if(had&&before[before.length-1]===i0) sel.pop();
      if(!sel.length) tapping=false;
      updateSel();
      const w=sel.map(i=>L[i]).join('');
      if(words.some(x=>x.w===w&&!x.done)||sel.length===n&&sel.length>n0) submit();
    };
    const untrack=trackPointer(e.pointerId,ev=>{
      if(ses!==gSession||gPaused) return end(false);
      ev.preventDefault();
      const q=atIn(rect,ev.clientX,ev.clientY);
      let changed=false;
      for(const i of crossed(p,q,swipeR)){
        if(i!==sel[sel.length-1]){
          if(!slid&&had){ sel=[i0]; changed=true; }
          slid=true;
          if(touch(i)) changed=true;
        }
      }
      p=q; tip=q;
      if(changed) updateSel(); else updateLine();
    },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  el.onclick=e=>{
    if(busy||gPaused) return;
    if(e.target.closest('#llw')){ if(tapping) submit(); return; }
    const mix=e.target.closest('[data-r="mix"]');
    if(mix){
      sel=[]; tip=null; tapping=false;
      const o=order.join(); for(let t=0;t<9&&order.join()===o;t++) order=shuffle(order);
      sfx('tap'); placeLetters(); updateSel();
      if(mix.blur) mix.blur();
    }
  };
  function onKey(e){
    if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
    if(/^[a-z]$/i.test(e.key)){
      const i=L.findIndex((ch,k)=>ch===e.key.toUpperCase()&&!sel.includes(k));
      if(i>=0){ tapping=true; sel.push(i); sfx('tap'); updateSel(); }
    } else if(e.key==='Backspace'&&sel.length){
      e.preventDefault(); sel.pop(); if(!sel.length) tapping=false; updateSel();
    } else if(e.key==='Escape'&&sel.length){
      e.preventDefault(); sel=[]; tip=null; tapping=false; updateSel();
    } else if(e.key==='Enter'&&sel.length){
      const btn=e.target&&e.target.closest&&e.target.closest('button');
      if(btn&&!btn.closest('.llwheel')&&btn.id!=='llw') return;
      e.preventDefault(); submit();
    }
  }
  gOn(document,'keydown',onKey);
  gClean(()=>{ sel=[]; tip=null; tapping=false; });
  gSolve(()=>{ const rows=Array.from({length:H},(_,r)=>Array.from({length:W},(_,c)=>grid.has(r+','+c)?[grid.get(r+','+c),'']:null));
    return {a:[{g:rows},words.map(x=>x.w).join(', ')],s:words.slice().sort((a,b)=>b.w.length-a.w.length).map(x=>x.w+': row '+(x.r+1)+', column '+(x.c+1)+', '+(x.d?'going down':'going across'))}; });
  gHint(()=>{
    if(busy) return null;
    const x=words.filter(q=>!q.done).sort((a,b)=>b.cells.filter(k=>shown.has(k)).length-a.cells.filter(k=>shown.has(k)).length||a.w.length-b.w.length)[0]; if(!x) return null;
    return ()=>{
      const k=x.cells.find(c=>!shown.has(c));
      hints++; shown.add(k);
      const newlyDone=words.filter(q=>!q.done&&q.cells.every(c=>shown.has(c)));
      const finished=tally();
      if(!finished){
        draw();
        if(newlyDone.length){
          sfx('good');
          newlyDone.forEach(q=>glow(q,'a-pop'));
          hintShow(el,newlyDone.length===1?newlyDone[0].w+' completed!':'Word completed!','.llq[data-k="'+k+'"]');
        } else {
          hintShow(el,'One letter is in.','.llq[data-k="'+k+'"]');
        }
      } else {
        newlyDone.forEach(q=>glow(q,'a-pop'));
      }
    };
  });
  placeLetters(); updateSel(); draw('Swipe the letters to spell a word');
};
