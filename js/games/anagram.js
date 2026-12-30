'use strict';
/* Letter Swap — unscramble a few words. Each one gives up its gold letters, and together the gold letters spell one last word.
   Any real word that uses all the letters counts. */
(function(){
/* w = letters in each word, f = letters in the final word. Words come from SWAP_WORDS (anagram-data.js), with every other word their letters make */
const CFGS=[{w:[5,5,6],f:6},{w:[5,6,6,6],f:6},{w:[6,6,7,7],f:7},{w:[6,7,7,8],f:8},{w:[7,7,8,8],f:8}];

/* scrambled tiles that never read as an answer already */
function scramble(ok){
  for(;;){ const t=shuffle(ok[0].split('')); if(!ok.includes(t.join(''))) return t.map((c,i)=>({c,i})); }
}
GEN.anagram=function(lv,opts){
  const CFG=CFGS[typeof lv==='number'?lv:diffLv()], list=n=>SWAP_WORDS[n].split(' ').map(x=>x.split('/'));
  for(;;){
    /* deal the final word's letters out between the words, then find a word holding each share */
    const final=pick(list(CFG.f)), share=CFG.w.map(()=>[]), words=[];
    shuffle(final[0].split('')).forEach((ch,k)=>share[k%share.length].push(ch));
    const fits=CFG.w.every((n,k)=>{
      const hit=list(n).filter(ok=>{ const l=ok[0].split(''); return !ok.includes(final[0])&&!words.some(x=>ok.includes(x.w))&&share[k].every(ch=>{ const i=l.indexOf(ch); if(i<0) return false; l.splice(i,1); return true; }); });
      if(!hit.length) return false;
      const ok=pick(hit), tiles=scramble(ok), gold=[];
      share[k].forEach(ch=>gold.push(tiles.find(t=>t.c===ch&&!gold.includes(t.i)).i));
      words.push({w:ok[0],ok,tiles,gold}); return true;
    });
    if(fits) return {words,final:{w:final[0],ok:final,tiles:scramble(final)}};
  }
};

IMPL.anagram=function(el,preset){
  /* days saved on the server when a puzzle was one word are made here instead, from the same day's seed */
  const src=preset&&Array.isArray(preset.words)&&preset.final?preset:GEN.anagram(diffLv());
  const rounds=[...src.words,src.final].map(r=>({w:r.w,ok:r.ok.slice(),tiles:r.tiles.map(t=>({c:t.c,i:t.i})),gold:r.gold||r.tiles.map(t=>t.i)}));
  WORD_DICT.ready();
  const LAST=rounds.length-1, per=100/rounds.length;
  /* the final word's tiles, filled in as their letters are won */
  const won=src.final.tiles.map(()=>false);
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false,checking=false,badWord=false,reqId=0,fresh=[];
  const tileById=id=>rounds[ri].tiles.find(x=>x.i===id);
  const used=id=>slots.includes(id);
  const intro=()=>ri===LAST?'The gold letters make one last word':'Word '+(ri+1)+' of '+LAST+(ri?'':'. Its gold letters are kept for the end');
  const letGo=()=>{ reqId++; checking=false; }; /* a word being looked up is dropped as soon as the player changes it */
  function start(){ letGo(); slots=rounds[ri].tiles.map(()=>null); wrong=0; hints=0; busy=false; badWord=false; draw(); }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri], N=R.tiles.length, empty=slots.every(s=>s==null), gold=id=>R.gold.includes(id)?' gold':'';
    el.innerHTML='<div class="gwrap n'+N+'" style="--n:'+N+'">'+
      (ri===LAST?'':'<div class="lgold" role="img" aria-label="Gold letters won: '+(src.final.tiles.filter((t,i)=>won[i]).map(t=>t.c).join(', ')||'none yet')+'">'+src.final.tiles.map((t,i)=>'<i class="'+(won[i]?'on':'')+(fresh.includes(i)?' a-pop':'')+'">'+(won[i]?t.c:'')+'</i>').join('')+'</div>')+
      '<div class="lslots'+(badWord?' shake':'')+'">'+slots.map((id,i)=>{
        const t=id!=null?tileById(id):null;
        return '<button class="lslot tac'+(t?' full'+gold(id):'')+(badWord&&t?' bad':'')+'" data-slot="'+i+'" aria-label="Slot '+(i+1)+(t?', '+t.c:', empty')+'">'+(t?t.c:'')+'</button>';
      }).join('')+'</div>'+
      '<div class="ltiles">'+R.tiles.map(t=>{
        const u=used(t.i);
        return '<button class="ltile tac'+gold(t.i)+(u?' gone':' drg')+'" data-t="'+t.i+'"'+(u?' disabled':'')+' aria-label="'+(gold(t.i)?'Gold letter ':'Letter ')+t.c+'">'+t.c+'</button>';
      }).join('')+'</div>'+
      gMsg(msg||intro(),kind)+gBar([['clear','Clear',empty]],[['shuffle','Shuffle']])+'</div>';
    fresh=[];
  }
  function acceptWord(word){
    busy=true; badWord=false; const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.3); total+=pts;
    if(ri<LAST) rounds[ri].gold.forEach(id=>{ const ch=tileById(id).c, i=src.final.tiles.findIndex((t,k)=>t.c===ch&&!won[k]); won[i]=true; fresh.push(i); });
    draw(word+' — nice!','ok');
    gLater(()=>stageClear('✓ '+word,gPts(pts),()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); },480),ri<LAST?420:220);
  }
  function rejectWord(word,unsure){
    if(!unsure) wrong++;
    badWord=true; sfx('bad');
    draw(unsure?'Can’t check '+word+' right now. Try another word':word+' isn’t a word we know. Try again','bad');
  }
  function place(id,slot){
    if(busy) return;
    if(badWord){ slots=slots.map(()=>null); badWord=false; }
    if(used(id)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=id; tone(500+slot*60,.05); check();
  }
  function check(){
    if(slots.includes(null)){ draw(); return; }
    const word=slots.map(id=>tileById(id).c).join('');
    if(rounds[ri].ok.includes(word)||WORD_DICT.has(word)){ acceptWord(word); return; }
    /* not one of ours: look it up before saying no. A word nobody could check costs nothing */
    checking=true; draw('Checking '+word+'…');
    const rid=++reqId, ses=gSession;
    WORD_DICT.verify(word,'anagram').then(res=>{
      if(rid!==reqId||ses!==gSession) return;
      checking=false;
      if(res.valid) acceptWord(word); else rejectWord(word,res.status==='unknown');
    });
  }
  function doClear(){
    if(busy||slots.every(s=>s==null)) return;
    letGo(); badWord=false; slots=slots.map(()=>null); sfx('tap'); draw();
  }
  function doShuffle(){
    if(busy||checking) return;
    rounds[ri].tiles=shuffle(rounds[ri].tiles); sfx('tap'); draw();
  }
  el.onclick=e=>{
    if(gPaused||busy) return;
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.r==='clear'){ doClear(); return; }
    if(b.dataset.r==='shuffle'){ doShuffle(); return; }
    if(b.dataset.slot!=null){ const i=+b.dataset.slot; if(slots[i]!=null){ letGo(); slots[i]=null; badWord=false; sfx('tap'); draw(); } return; }
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  function onKey(e){
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Escape'){
      if(!slots.every(s=>s==null)){ e.preventDefault(); doClear(); }
      return;
    }
    if(e.key==='Backspace'){
      for(let i=slots.length-1;i>=0;i--){
        if(slots[i]!=null){ e.preventDefault(); letGo(); slots[i]=null; badWord=false; sfx('tap'); draw(); return; }
      }
    } else if(e.key===' '){
      e.preventDefault(); doShuffle();
    } else if(/^[a-z]$/i.test(e.key)){
      const ch=e.key.toUpperCase(), R=rounds[ri];
      if(badWord){
        const has=R.tiles.find(x=>x.c===ch);
        if(has){ e.preventDefault(); place(has.i); }
      } else {
        const t=R.tiles.find(x=>x.c===ch&&!used(x.i));
        if(t){ e.preventDefault(); place(t.i); }
      }
    }
  }
  gOn(document,'keydown',onKey);
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t&&!busy) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place */
  gSolve(()=>({a:rounds.map((r,i)=>(i===rounds.length-1?'Final word: ':'Word '+(i+1)+': ')+r.w),
    s:rounds.map(r=>r.w+': starts with '+r.w.slice(0,2)+' and ends with '+r.w.slice(-2))}));
  gHint(()=>{
    if(busy) return null; if(checking) return 'Your word is still being checked';
    const R=rounds[ri];
    const target=R.w, i=slots.findIndex((id,k)=>id==null||tileById(id).c!==target[k]); if(i<0) return null;
    return ()=>{
      const wasBad=badWord;
      badWord=false;
      if(wasBad){
        /* clear wrong letters so a paid hint never auto-submits the existing garbage word */
        for(let k=0;k<slots.length;k++){ if(slots[k]!=null&&tileById(slots[k]).c!==target[k]) slots[k]=null; }
      } else if(slots[i]!=null){ slots[i]=null; }
      let t=R.tiles.find(x=>x.c===target[i]&&!used(x.i));
      if(!t){ const j=slots.findIndex((id,k)=>id!=null&&tileById(id).c===target[i]&&target[k]!==target[i]);
        if(j>=0){ t=tileById(slots[j]); slots[j]=null; } }
      if(!t) return;
      hints++; slots[i]=t.i; const rid=++reqId; draw(); hintShow(el,'Letter '+(i+1)+' is '+target[i],'.lslot[data-slot="'+i+'"]');
      if(!slots.includes(null)) gLater(()=>{ if(rid===reqId&&!busy) check(); },450); };
  });
  start();
};
})();
