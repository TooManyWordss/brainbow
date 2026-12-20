'use strict';
/* Letter Swap — tap or type scrambled letters into the slots to spell a word (any real word counts) */
IMPL.anagram=function(el){
  /* rounds, and extra letters that don't belong (harder levels) */
  const CFG=byDiff([{r:4,x:0},{r:5,x:0},{r:5,x:1},{r:6,x:1},{r:6,x:2}]);
  const hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const WORDS=[...DICT], AL='ABCDEFGHIKLMNOPRSTUW';
  const usedWords=new Set();
  function makeRound(){
    for(let tries=0;tries<400;tries++){
      const w=pick(WORDS);
      if(usedWords.has(w)) continue;
      let tiles=w.split('');
      for(let i=0;i<CFG.x;i++) tiles.push(AL[rnd(AL.length)]);
      tiles=shuffle(tiles);
      if(tiles.slice(0,4).join('')===w) continue;
      usedWords.add(w);
      return {w,tiles:tiles.map((c,i)=>({c,i}))};
    }
    const w=WORDS.find(x=>!usedWords.has(x))||WORDS[0]||'WORD';
    usedWords.add(w);
    let tiles=w.split('');
    for(let i=0;i<CFG.x;i++) tiles.push(AL[rnd(AL.length)]);
    tiles=shuffle(tiles);
    if(tiles.slice(0,4).join('')===w){ const tmp=tiles[0]; tiles[0]=tiles[tiles.length-1]; tiles[tiles.length-1]=tmp; }
    return {w,tiles:tiles.map((c,i)=>({c,i}))};
  }
  const rounds=Array.from({length:CFG.r},makeRound);
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false,checking=false,badWord=false,verifySeq=0,moveSeq=0,hintCheckT=null;
  let slotsWrap=null,slotEls=[],tilesWrap=null,tileEls=new Map(),msgEl=null,clearBtn=null,shuffleBtn=null,shakeRaf=0;
  const per=100/CFG.r;
  const tileById=id=>rounds[ri].tiles.find(x=>x.i===id);
  const used=id=>slots.includes(id);

  gClean(()=>{
    if(shakeRaf){ cancelAnimationFrame(shakeRaf); shakeRaf=0; }
    if(hintCheckT){ gCancel(hintCheckT); hintCheckT=null; }
  });

  function cancelPending(){
    verifySeq++;
    moveSeq++;
    checking=false;
    if(hintCheckT){ gCancel(hintCheckT); hintCheckT=null; }
  }
  function setMsg(msg,kind){
    if(!msgEl) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
  }
  function clearHints(){
    slotEls.forEach(s=>s.classList.remove('hintglow'));
  }
  function triggerShake(){
    if(!slotsWrap) return;
    slotsWrap.classList.remove('shake');
    if(shakeRaf) cancelAnimationFrame(shakeRaf);
    shakeRaf=requestAnimationFrame(()=>{ shakeRaf=0; if(slotsWrap&&slotsWrap.isConnected) slotsWrap.classList.add('shake'); });
  }

  function buildBoard(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      '<div class="lslots">'+slots.map((_,i)=>'<button class="lslot tac" data-slot="'+i+'"></button>').join('')+'</div>'+
      '<div class="ltiles">'+R.tiles.map(t=>'<button class="ltile tac" data-t="'+t.i+'" aria-label="Letter '+t.c+'">'+t.c+'</button>').join('')+'</div>'+
      gMsg(msg,kind)+gBar([['clear','Clear',true]],[['shuffle','Shuffle',false]])+'</div>';
    slotsWrap=el.querySelector('.lslots');
    slotEls=[...el.querySelectorAll('.lslot[data-slot]')];
    tilesWrap=el.querySelector('.ltiles');
    tileEls=new Map();
    el.querySelectorAll('.ltile[data-t]').forEach(b=>tileEls.set(+b.dataset.t,b));
    msgEl=el.querySelector('.gmsg');
    clearBtn=el.querySelector('[data-r="clear"]');
    shuffleBtn=el.querySelector('[data-r="shuffle"]');
    patch(msg,kind,true);
  }

  function patch(msg,kind,initial){
    const R=rounds[ri], empty=slots.every(s=>s==null);
    if(tilesWrap) tilesWrap.classList.toggle('checking',checking);
    if(slotsWrap&&!badWord) slotsWrap.classList.remove('shake');
    for(let i=0;i<slotEls.length;i++){
      const b=slotEls[i], id=slots[i], t=id!=null?tileById(id):null;
      b.classList.toggle('full',!!t);
      b.classList.toggle('bad',!!(badWord&&t));
      b.disabled=busy;
      const txt=t?t.c:'';
      if(b.textContent!==txt) b.textContent=txt;
      const lbl='Slot '+(i+1)+(t?', '+t.c:', empty');
      if(b.getAttribute('aria-label')!==lbl) b.setAttribute('aria-label',lbl);
    }
    R.tiles.forEach(t=>{
      const b=tileEls.get(t.i); if(!b) return;
      const u=used(t.i);
      b.classList.toggle('gone',u);
      b.classList.toggle('drg',!u&&!checking&&!busy);
      b.disabled=u||checking||busy;
    });
    if(clearBtn) clearBtn.disabled=empty||busy;
    if(shuffleBtn) shuffleBtn.disabled=checking||busy;
    if(msg!==undefined) setMsg(msg,kind);
    else if(!initial&&msgEl&&msgEl.textContent) setMsg('');
  }

  function start(){
    cancelPending();
    slots=[null,null,null,null]; wrong=0; hints=0; busy=false; badWord=false;
    buildBoard('');
  }
  function acceptWord(word,learned){
    cancelPending();
    busy=true; badWord=false;
    const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.3); total+=pts;
    patch(learned?(word+' — learned & accepted!'):(word+' — nice!'),'ok');
    gLater(()=>stageClear('✓ '+safeText(word),'+'+Math.round(pts)+' pts',()=>{
      ri++; if(ri<rounds.length) start(); else showResult(Math.round(total));
    },480),220);
  }
  function rejectWord(word,offline,noPenalty){
    if(!noPenalty) wrong++;
    badWord=true; sfx('bad');
    patch(word+(offline?' isn’t in the offline dictionary':' isn’t a word we know — tap a slot to swap or pick a new letter'),'bad');
    triggerShake();
  }
  function place(id,slot){
    if(busy||checking) return;
    if(hintCheckT){ gCancel(hintCheckT); hintCheckT=null; }
    moveSeq++;
    clearHints();
    if(badWord){ slots=[null,null,null,null]; badWord=false; }
    if(used(id)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=id; tone(500+slot*60,.05); check();
  }
  function check(){
    if(busy) return;
    if(slots.includes(null)){ patch(); return; }
    const word=slots.map(id=>tileById(id).c).join('');
    if(hasWord(word)){ acceptWord(word,false); return; }
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true; badWord=false;
      const rid=++verifySeq, ses=gSession;
      patch('Checking dictionaries for '+word+'…','');
      Promise.resolve(WORD_DICT.verify(word)).then(res=>{
        if(rid!==verifySeq||ses!==gSession) return;
        checking=false;
        if(res&&res.valid){ acceptWord(word,!!res.learned); }
        else rejectWord(word,!!(res&&res.offline),false);
      }).catch(()=>{
        if(rid!==verifySeq||ses!==gSession) return;
        checking=false;
        rejectWord(word,true,true);
      });
      return;
    }
    rejectWord(word,false,false);
  }
  function doClear(){
    if(busy||slots.every(s=>s==null)) return;
    cancelPending(); clearHints(); badWord=false; slots=[null,null,null,null]; sfx('tap'); patch();
  }
  function doShuffle(){
    if(busy||checking) return;
    rounds[ri].tiles=shuffle(rounds[ri].tiles); sfx('tap'); buildBoard();
  }
  function removeSlot(i){
    if(busy||slots[i]==null) return;
    cancelPending(); clearHints(); slots[i]=null; badWord=false; sfx('tap'); patch();
  }

  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy||b.disabled||gPaused) return;
    if(b.dataset.r==='clear'){ doClear(); return; }
    if(b.dataset.r==='shuffle'){ doShuffle(); return; }
    if(b.dataset.slot!=null){ removeSlot(+b.dataset.slot); return; }
    if(checking) return;
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  function onKey(e){
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Escape'){
      if(!slots.every(s=>s==null)||checking){ e.preventDefault(); doClear(); }
      return;
    }
    if(e.key==='Backspace'){
      for(let i=slots.length-1;i>=0;i--){
        if(slots[i]!=null){ e.preventDefault(); removeSlot(i); return; }
      }
      return;
    }
    if(checking) return;
    if(e.key===' '){
      e.preventDefault(); doShuffle();
    } else if(/^[a-z]$/i.test(e.key)){
      const ch=e.key.toUpperCase(), R=rounds[ri];
      if(badWord){
        const has=R.tiles.find(x=>x.c===ch);
        if(has){ e.preventDefault(); slots=[null,null,null,null]; badWord=false; place(has.i); }
      } else {
        const t=R.tiles.find(x=>x.c===ch&&!used(x.i));
        if(t){ e.preventDefault(); place(t.i); }
      }
    }
  }
  gOn(document,'keydown',onKey);
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t&&!busy&&!checking) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place without ever auto-submitting wrong slots */
  gHint(()=>{
    if(busy||checking) return null;
    const R=rounds[ri], target=R.w;
    const i=slots.findIndex((id,k)=>id==null||tileById(id).c!==target[k]);
    if(i<0) return null;
    return ()=>{
      cancelPending();
      clearHints();
      /* if the player had a rejected word (or filled all slots with non-matching letters), clear wrong slots first */
      if(badWord||!slots.includes(null)){
        for(let k=0;k<slots.length;k++){
          if(slots[k]!=null&&tileById(slots[k]).c!==target[k]) slots[k]=null;
        }
      }
      badWord=false;
      if(slots[i]!=null) slots[i]=null;
      let t=R.tiles.find(x=>x.c===target[i]&&!used(x.i));
      if(!t){
        const j=slots.findIndex((id,k)=>id!=null&&tileById(id).c===target[i]&&target[k]!==target[i]);
        if(j>=0){ t=tileById(slots[j]); slots[j]=null; }
      }
      if(!t) return;
      hints++; slots[i]=t.i; patch();
      hintShow(el,'Letter '+(i+1)+' is '+target[i],'.lslot[data-slot="'+i+'"]');
      if(!slots.includes(null)){
        const tok=++moveSeq;
        hintCheckT=gLater(()=>{ hintCheckT=null; if(tok===moveSeq&&!busy&&!checking) check(); },420);
      }
    };
  });
  start();
};
