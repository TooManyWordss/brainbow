'use strict';
/* Letter Swap — drag scrambled letters into the slots to spell a word (any real word counts) */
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
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false,checking=false,reqId=0;
  const per=100/CFG.r;
  function start(){ reqId++; slots=[null,null,null,null]; wrong=0; hints=0; busy=false; checking=false; draw(); }
  const used=i=>slots.includes(i);
  function draw(msg,kind){
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      '<div class="lslots">'+slots.map((t,i)=>'<button class="lslot tac'+(t!=null?' full':'')+'" data-slot="'+i+'" aria-label="Slot '+(i+1)+(t!=null?', '+R.tiles[t].c:', empty')+'">'+(t!=null?R.tiles[t].c:'')+'</button>').join('')+'</div>'+
      '<div class="ltiles">'+R.tiles.map((t,i)=>'<button class="ltile tac'+(used(i)?' gone':' drg')+'" data-t="'+i+'"'+(used(i)?' disabled':'')+' aria-label="Letter '+t.c+'">'+t.c+'</button>').join('')+'</div>'+
      gMsg(msg,kind)+gBar([['clear','Clear']],[['shuffle','Shuffle']])+'</div>';
  }
  function acceptWord(word,learned){
    busy=true; const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.3); total+=pts;
    draw(learned?(word+' — learned & accepted!'):(word+' — nice!'),'ok');
    gLater(()=>stageClear('✓ '+safeText(word),'+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),350);
  }
  function place(t,slot){
    if(busy||checking||used(t)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=t; tone(500+slot*60,.05); check();
  }
  function check(){
    const R=rounds[ri];
    if(slots.includes(null)){ draw(); return; }
    const word=slots.map(t=>R.tiles[t].c).join('');
    if(hasWord(word)){ acceptWord(word,false); return; }
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true;
      const rid=++reqId, ses=gSession;
      draw('Checking dictionaries for '+word+'…','');
      WORD_DICT.verify(word).then(res=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false;
        if(res&&res.valid){ acceptWord(word,!!res.learned); }
        else { wrong++; sfx('bad'); draw(word+(res&&res.offline?' isn’t in the offline dictionary':' isn’t a word we know — try another order'),'bad'); }
      });
      return;
    }
    wrong++; sfx('bad'); draw(word+' isn’t a word we know — try another order','bad');
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='clear'){ reqId++; checking=false; slots=[null,null,null,null]; draw(); return; }
    if(b.dataset.r==='shuffle'){ reqId++; checking=false; rounds[ri].tiles=shuffle(rounds[ri].tiles); slots=[null,null,null,null]; draw(); return; }
    if(checking) return;
    if(b.dataset.slot!=null){ const i=+b.dataset.slot; if(slots[i]!=null){ slots[i]=null; sfx('tap'); draw(); } return; }
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t&&!busy&&!checking) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place */
  gHint(()=>{
    if(busy||checking) return null; const R=rounds[ri];
    const target=R.w, i=slots.findIndex((t,k)=>t==null||R.tiles[t].c!==target[k]); if(i<0) return null;
    /* lift every letter that isn't already right, then place the needed one: the target's letters are all among the
       tiles, so a free tile with that letter always exists and a paid hint always does something */
    return ()=>{ slots=slots.map((t,k)=>t!=null&&R.tiles[t].c===target[k]?t:null);
      const t=R.tiles.findIndex((x,k)=>x.c===target[i]&&!used(k)); if(t<0){ draw(); return; }
      hints++; slots[i]=t; draw(); hintShow(el,'Letter '+(i+1)+' is '+target[i],'.lslot[data-slot="'+i+'"]');
      if(!slots.includes(null)) gLater(check,600); };
  });
  start();
};
