'use strict';
/* Letter Swap — tap or type scrambled letters into the slots to spell a word (any real word counts) */
IMPL.anagram=function(el){
  /* rounds, and extra letters that don't belong (harder levels) */
  const CFG=byDiff([{r:4,x:0},{r:5,x:0},{r:5,x:1},{r:6,x:1},{r:6,x:2}]);
  const hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const WORDS=[...DICT], AL='ABCDEFGHIKLMNOPRSTUW';
  function makeRound(){
    for(;;){ const w=pick(WORDS); let tiles=w.split('');
      for(let i=0;i<CFG.x;i++) tiles.push(AL[rnd(AL.length)]);
      tiles=shuffle(tiles); if(tiles.slice(0,4).join('')===w) continue;
      return {w,tiles:tiles.map((c,i)=>({c,i}))}; }
  }
  const rounds=Array.from({length:CFG.r},makeRound);
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false,checking=false,badWord=false,reqId=0;
  const per=100/CFG.r;
  const tileById=id=>rounds[ri].tiles.find(x=>x.i===id);
  const used=id=>slots.includes(id);
  function start(){ reqId++; slots=[null,null,null,null]; wrong=0; hints=0; busy=false; checking=false; badWord=false; draw(); }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri], empty=slots.every(s=>s==null), dis=checking?' disabled':'';
    el.innerHTML='<div class="gwrap">'+
      '<div class="lslots'+(badWord?' shake':'')+(checking?' checking':'')+'">'+slots.map((id,i)=>{
        const t=id!=null?tileById(id):null;
        return '<button class="lslot tac'+(t?' full':'')+(badWord&&t?' bad':'')+'" data-slot="'+i+'"'+dis+' aria-label="Slot '+(i+1)+(t?', '+t.c:', empty')+'">'+(t?t.c:'')+'</button>';
      }).join('')+'</div>'+
      '<div class="ltiles'+(checking?' checking':'')+'">'+R.tiles.map(t=>{
        const u=used(t.i);
        return '<button class="ltile tac'+(u?' gone':' drg')+'" data-t="'+t.i+'"'+(u||checking?' disabled':'')+' aria-label="Letter '+t.c+'">'+t.c+'</button>';
      }).join('')+'</div>'+
      gMsg(msg,kind)+gBar([['clear','Clear',empty||checking]],[['shuffle','Shuffle',checking]])+'</div>';
  }
  function acceptWord(word,learned){
    busy=true; badWord=false; const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.3); total+=pts;
    draw(learned?(word+' — learned & accepted!'):(word+' — nice!'),'ok');
    gLater(()=>stageClear('✓ '+safeText(word),'+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),350);
  }
  function rejectWord(word,offline){
    wrong++; badWord=true; sfx('bad');
    draw(word+(offline?' isn’t in the offline dictionary':' isn’t a word we know — tap a slot to swap or pick a new letter'),'bad');
  }
  function place(id,slot){
    if(busy||checking) return;
    if(badWord){ slots=[null,null,null,null]; badWord=false; }
    if(used(id)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=id; tone(500+slot*60,.05); check();
  }
  function check(){
    const R=rounds[ri];
    if(slots.includes(null)){ draw(); return; }
    const word=slots.map(id=>tileById(id).c).join('');
    if(hasWord(word)){ acceptWord(word,false); return; }
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true; badWord=false;
      const rid=++reqId, ses=gSession;
      draw('Checking dictionaries for '+word+'…','');
      WORD_DICT.verify(word).then(res=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false;
        if(res&&res.valid){ acceptWord(word,!!res.learned); }
        else rejectWord(word,!!(res&&res.offline));
      });
      return;
    }
    rejectWord(word,false);
  }
  function doClear(){
    if(busy||checking||slots.every(s=>s==null)) return;
    reqId++; checking=false; badWord=false; slots=[null,null,null,null]; sfx('tap'); draw();
  }
  function doShuffle(){
    if(busy||checking) return;
    rounds[ri].tiles=shuffle(rounds[ri].tiles); sfx('tap'); draw();
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy||b.disabled) return;
    if(b.dataset.r==='clear'){ doClear(); return; }
    if(b.dataset.r==='shuffle'){ doShuffle(); return; }
    if(checking) return;
    if(b.dataset.slot!=null){ const i=+b.dataset.slot; if(slots[i]!=null){ slots[i]=null; badWord=false; sfx('tap'); draw(); } return; }
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||checking||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Backspace'){
      for(let i=slots.length-1;i>=0;i--){
        if(slots[i]!=null){ e.preventDefault(); slots[i]=null; badWord=false; sfx('tap'); draw(); return; }
      }
    } else if(e.key==='Escape'){
      if(!slots.every(s=>s==null)){ e.preventDefault(); doClear(); }
    } else if(e.key===' '){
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
  document.addEventListener('keydown',onKey);
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t&&!busy&&!checking) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place */
  gHint(()=>{
    if(busy||checking) return null; const R=rounds[ri];
    const target=R.w, i=slots.findIndex((id,k)=>id==null||tileById(id).c!==target[k]); if(i<0) return null;
    return ()=>{ badWord=false; if(slots[i]!=null) slots[i]=null;
      let t=R.tiles.find(x=>x.c===target[i]&&!used(x.i));
      if(!t){ const j=slots.findIndex((id,k)=>id!=null&&tileById(id).c===target[i]&&target[k]!==target[i]);
        if(j>=0){ t=tileById(slots[j]); slots[j]=null; } }
      if(!t) return;
      hints++; slots[i]=t.i; draw(); hintShow(el,'Letter '+(i+1)+' is '+target[i],'.lslot[data-slot="'+i+'"]');
      if(!slots.includes(null)) gLater(check,600); };
  });
  start();
};
