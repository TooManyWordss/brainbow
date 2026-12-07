'use strict';
/* Letter Swap — drag scrambled letters into the slots to spell a word (any real word counts) */
IMPL.anagram=function(el){
  /* rounds, and extra letters that don't belong (harder levels) */
  const CFG=byDiff([{r:4,x:0},{r:5,x:0},{r:5,x:1},{r:6,x:1},{r:6,x:2}]);
  const WORDS=[...DICT], AL='ABCDEFGHIKLMNOPRSTUW';
  function makeRound(){
    for(;;){ const w=pick(WORDS); let tiles=w.split('');
      for(let i=0;i<CFG.x;i++) tiles.push(AL[rnd(AL.length)]);
      tiles=shuffle(tiles); if(tiles.slice(0,4).join('')===w) continue;
      return {w,tiles:tiles.map((c,i)=>({c,i}))}; }
  }
  const rounds=Array.from({length:CFG.r},makeRound);
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false;
  const per=100/CFG.r;
  function start(){ slots=[null,null,null,null]; wrong=0; hints=0; busy=false; draw(); }
  const used=i=>slots.includes(i);
  function draw(msg,kind){
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">Drag the letters into the slots to spell a 4-letter word.'+(CFG.x?' '+(CFG.x>1?CFG.x+' letters don’t':'One letter doesn’t')+' belong.':'')+' Tap a slot to take a letter back.</div>'+
      '<div class="lslots">'+slots.map((t,i)=>'<button class="lslot tac'+(t!=null?' full':'')+'" data-slot="'+i+'" aria-label="Slot '+(i+1)+(t!=null?', '+R.tiles[t].c:', empty')+'">'+(t!=null?R.tiles[t].c:'')+'</button>').join('')+'</div>'+
      '<div class="ltiles">'+R.tiles.map((t,i)=>'<button class="ltile tac'+(used(i)?' gone':' drg')+'" data-t="'+i+'"'+(used(i)?' disabled':'')+' aria-label="Letter '+t.c+'">'+t.c+'</button>').join('')+'</div>'+
      gMsg(msg,kind)+'<div class="rowbtns"><button class="btn sm" data-r="clear">Clear</button><button class="btn sm" data-r="shuffle">Shuffle</button></div></div>';
  }
  function place(t,slot){
    if(busy||used(t)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=t; tone(500+slot*60,.05); check();
  }
  function check(){
    const R=rounds[ri];
    if(slots.includes(null)){ draw(); return; }
    const word=slots.map(t=>R.tiles[t].c).join('');
    if(DICT.has(word)){
      busy=true; const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.3); total+=pts;
      draw(word+' — nice!','ok');
      gLater(()=>stageClear('✓ '+word,'+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),350);
    } else { wrong++; sfx('bad'); draw(word+' isn’t a word we know — try another order','bad'); }
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='clear'){ slots=[null,null,null,null]; draw(); return; }
    if(b.dataset.r==='shuffle'){ rounds[ri].tiles=shuffle(rounds[ri].tiles); slots=[null,null,null,null]; draw(); return; }
    if(b.dataset.slot!=null){ const i=+b.dataset.slot; if(slots[i]!=null){ slots[i]=null; sfx('tap'); draw(); } return; }
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place */
  gHint(()=>{
    if(busy) return null; const R=rounds[ri];
    const target=R.w, i=slots.findIndex((t,k)=>t==null||R.tiles[t].c!==target[k]); if(i<0) return null;
    return ()=>{ if(slots[i]!=null) slots[i]=null;
      const t=R.tiles.findIndex((x,k)=>x.c===target[i]&&!used(k)); if(t<0) return;
      hints++; slots[i]=t; draw(); hintShow(el,'Letter '+(i+1)+' is '+target[i],'.lslot[data-slot="'+i+'"]');
      if(!slots.includes(null)) gLater(check,600); };
  });
  start();
};
