'use strict';
/* Letter Swap — tap or type scrambled letters into the slots to spell a word (any real word counts) */
(function(){
/* rounds, and letters in the word. Longer words come from SWAP_WORDS (anagram-data.js) with every other word their letters make */
const CFGS=[{r:1,n:4},{r:1,n:5},{r:1,n:6},{r:1,n:7},{r:1,n:8}];

GEN.anagram=function(lv,opts){
  const L=typeof lv==='number'?lv:diffLv();
  const CFG=CFGS[L]||CFGS[0], N=CFG.n;
  const words=shuffle(N===4?[...DICT]:SWAP_WORDS[N].split(' ')).slice(0,1)[0].split('/');
  for(let tries=0;tries<60;tries++){
    const tiles=shuffle(words[0].split(''));
    if(words.includes(tiles.join(''))) continue;
    return {n:N,w:words[0],ok:words.slice(),tiles:tiles.map((c,i)=>({c,i}))};
  }
  const base=words[0].split('');
  if(base.length>=2){ const tmp=base[0]; base[0]=base[base.length-1]; base[base.length-1]=tmp; }
  return {n:N,w:words[0],ok:words.slice(),tiles:base.map((c,i)=>({c,i}))};
};

IMPL.anagram=function(el,preset){
  const src=(preset&&typeof preset==='object')?preset:GEN.anagram(diffLv());
  const N=src.n||(src.w?src.w.length:(CFGS[diffLv()]||CFGS[0]).n), blank=()=>new Array(N).fill(null);
  const hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const rounds=[{
    w:src.w,
    ok:Array.isArray(src.ok)?src.ok.slice():[src.w],
    tiles:(src.tiles||[]).map(t=>({c:t.c,i:t.i}))
  }];
  let ri=0,slots,total=0,wrong=0,hints=0,busy=false,checking=false,badWord=false,reqId=0;
  const per=100/rounds.length;
  const tileById=id=>rounds[ri].tiles.find(x=>x.i===id);
  const used=id=>slots.includes(id);
  function start(){ reqId++; slots=blank(); wrong=0; hints=0; busy=false; checking=false; badWord=false; draw(); }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri], empty=slots.every(s=>s==null), dis=checking?' disabled':'';
    el.innerHTML='<div class="gwrap n'+N+'" style="--n:'+N+'">'+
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
    gLater(()=>stageClear('✓ '+safeText(word),gPts(pts),()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); },480),220);
  }
  function rejectWord(word,offline){
    wrong++; badWord=true; sfx('bad');
    draw(word+(offline?' isn’t in the offline dictionary':' isn’t a word we know — tap a slot to swap or pick a new letter'),'bad');
  }
  function place(id,slot){
    if(busy||checking) return;
    if(badWord){ slots=blank(); badWord=false; }
    if(used(id)) return;
    if(slot==null) slot=slots.indexOf(null); if(slot<0) return;
    slots[slot]=id; tone(500+slot*60,.05); check();
  }
  function check(){
    const R=rounds[ri];
    if(slots.includes(null)){ draw(); return; }
    const word=slots.map(id=>tileById(id).c).join('');
    if(N===4?hasWord(word):R.ok.includes(word)){ acceptWord(word,false); return; }
    if(N===4&&typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true; badWord=false;
      const rid=++reqId, ses=gSession;
      draw('Checking dictionaries for '+word+'…','');
      Promise.resolve(WORD_DICT.verify(word)).then(res=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false;
        if(res&&res.valid){ acceptWord(word,!!res.learned); }
        else rejectWord(word,!!(res&&res.offline));
      }).catch(()=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false;
        rejectWord(word,true);
      });
      return;
    }
    rejectWord(word,false);
  }
  function doClear(){
    if(busy||slots.every(s=>s==null)) return;
    reqId++; checking=false; badWord=false; slots=blank(); sfx('tap'); draw();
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
    if(checking) return;
    if(b.dataset.slot!=null){ const i=+b.dataset.slot; if(slots[i]!=null){ slots[i]=null; badWord=false; sfx('tap'); draw(); } return; }
    if(b.dataset.t!=null) place(+b.dataset.t);
  };
  function onKey(e){
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Escape'){
      if(checking||!slots.every(s=>s==null)){ e.preventDefault(); doClear(); }
      return;
    }
    if(checking) return;
    if(e.key==='Backspace'){
      for(let i=slots.length-1;i>=0;i--){
        if(slots[i]!=null){ e.preventDefault(); slots[i]=null; badWord=false; sfx('tap'); draw(); return; }
      }
    } else if(e.key===' '){
      e.preventDefault(); doShuffle();
    } else if(/^[a-z]$/i.test(e.key)){
      const ch=e.key.toUpperCase(), R=rounds[ri];
      if(badWord){
        const has=R.tiles.find(x=>x.c===ch);
        if(has){ e.preventDefault(); slots=blank(); badWord=false; place(has.i); }
      } else {
        const t=R.tiles.find(x=>x.c===ch&&!used(x.i));
        if(t){ e.preventDefault(); place(t.i); }
      }
    }
  }
  gOn(document,'keydown',onKey);
  gDrag(el,{src:'.ltile.drg',drop:'.lslot',onDrop:(d,t)=>{ if(t&&!busy&&!checking) place(+d.t,+t.dataset.slot); }});
  /* hint: put the next correct letter of a real answer in place */
  gHint(()=>{
    if(busy||checking) return null; const R=rounds[ri];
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
      if(!slots.includes(null)) gLater(()=>{ if(rid===reqId&&!busy&&!checking) check(); },450); };
  });
  start();
};
})();
