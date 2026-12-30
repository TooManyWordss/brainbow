'use strict';
/* Word Train — every word joins the one before it to make a compound word or common pair
   (FIRE → ALARM → CLOCK → WORK …). You get the first letter of each next word and type the rest.
   Pairs come from WORD_DICT. Any real pair counts: the words further down are still hidden, so when a player finds another
   good answer the rest of the train is laid again from there. */
const chainLinked=(a,b)=>WORD_DICT.hasCompound(a,b);
const _CHAIN_CFGS=[{g:4,show:2,min:3,max:6},{g:5,show:1,min:3,max:6},{g:6,show:1,min:3,max:7},{g:7,show:1,min:3,max:8},{g:8,show:1,min:3,max:8}];

GEN.chain=function(lv,opts){
  const L=typeof lv==='number'?lv:diffLv();
  /* g = words to guess (the first word is given); show = letters shown up front */
  const CFG=_CHAIN_CFGS[L]||_CHAIN_CFGS[0];
  const okW=w=>w.length>=CFG.min&&w.length<=CFG.max;
  /* seeded depth-first walk through the familiar pairs: no word twice, each word fits the length window */
  for(const s of shuffle(WORD_DICT.pairStarts().filter(okW))){
    const rest=chainRoute([s],CFG.g,okW,shuffle);
    if(rest) return {words:[s,...rest],show:CFG.show};
  }
  return {words:['FIRE','ALARM','CLOCK','WORK','SHOP','FRONT','DOOR','BELL','BOY'].slice(0,CFG.g+1),show:CFG.show};
};
/* n more words that lead on from the end of a train without repeating any of it, or null. Without an order function the
   most familiar pairs come first, so the same train always goes on the same way. */
function chainRoute(train,n,okW,order){
  let budget=4000;
  const used=new Set(train);
  const go=(last,left)=>{
    if(!left) return [];
    if(--budget<0) return null;
    const nx=WORD_DICT.nextOf(last).filter(w=>okW(w)&&!used.has(w));
    for(const w of (order?order(nx):nx)){
      used.add(w); const r=go(w,left-1); if(r) return [w,...r]; used.delete(w);
    }
    return null;
  };
  return go(train[train.length-1],n);
}

IMPL.chain=function(el,preset){
  const src=(preset&&typeof preset==='object')?preset:GEN.chain(diffLv());
  const words=(src.words||[]).slice();
  const show=typeof src.show==='number'?src.show:(_CHAIN_CFGS[diffLv()]||_CHAIN_CFGS[0]).show;
  const gCount=Math.max(1,words.length-1);
  let cur=1, letters=[], shown=1, wrong=0, hints=0, total=0, over=false, busy=false, shakeT=null;
  const per=100/gCount, BLANK='\u200b'; /* every box holds this invisible mark, so Delete on an empty box still reaches us on Android */
  const isFine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  const usedBefore=w=>words.slice(0,cur).includes(w);

  const CFG=_CHAIN_CFGS[diffLv()]||_CHAIN_CFGS[0], okW=w=>w.length>=CFG.min&&w.length<=CFG.max;
  /* the hidden words that follow if this row becomes w: as planned when they still fit, otherwise a new route. null = a dead end */
  function restAfter(w){
    const rest=words.slice(cur+1);
    if(!rest.length||w===words[cur]||(!rest.includes(w)&&chainLinked(w,rest[0]))) return rest;
    return chainRoute([...words.slice(0,cur),w],rest.length,okW);
  }
  const boxes=()=>[...el.querySelectorAll('.chrow.now .chin')];
  const tiles=w=>w.split('').map(c=>'<span class="cht">'+c+'</span>').join('');
  /* the first `shown` letters are given; the rest are boxes. Tapping a box opens the phone's own keyboard. */
  function nowHTML(){
    return words[cur].split('').map((c,i)=>i<shown?'<span class="cht lead">'+c+'</span>'
      :'<input class="cht chin" data-i="'+i+'" type="text" inputmode="text" value="'+BLANK+'" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="Letter '+(i+1)+' of '+words[cur].length+'">').join('');
  }
  function say(html,kind){ const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg'+(kind?' '+kind:''); m.innerHTML=html?'<span class="a-fade">'+html+'</span>':''; } }
  function ask(){ say('<span>Which word goes with <b>'+esc(words[cur-1])+'</b>? Tap a box to type.</span>'); }
  function put(box,ch){ letters[+box.dataset.i]=ch||''; box.value=BLANK+(ch||''); box.classList.toggle('filled',!!ch); }
  function caretEnd(b){ try{ b.setSelectionRange(b.value.length,b.value.length); }catch(_){ /* not focusable yet */ } }
  function focusBox(b){ if(b){ b.focus({preventScroll:true}); caretEnd(b); } }
  /* only the row being worked on is ever rebuilt, so typing never makes the board jump and the keyboard stays up */
  function openRow(){
    pips(cur-1,gCount);
    letters=words[cur].split('').map((c,i)=>i<shown?c:'');
    const row=el.querySelector('.chrow[data-w="'+cur+'"]');
    row.className='chrow now'; row.innerHTML=nowHTML();
    el.querySelectorAll('.chrow').forEach((r,i)=>r.classList.toggle('old',i<cur-2));
    row.setAttribute('aria-label','Next word, '+words[cur].length+' letters');
  }
  function draw(){
    el.innerHTML='<div class="gwrap chwrap">'+gMsg('')+'<div class="chlist">'+words.map((w,i)=>
      '<div class="chrow '+(i?'later':'given')+'" data-w="'+i+'">'+(i?'<span class="chdot"></span>':tiles(w))+'</div>').join('')+'</div></div>';
    shown=Math.min(show,words[1].length-1); openRow(); ask();
    /* defer past startPlay()'s .blur() so desktop players can start typing right away */
    gLater(()=>{ if(!over&&!busy&&!gPaused&&isFine()) focusBox(boxes()[0]); },20);
  }
  /* say why, shake, then clear the row. Only a word that is definitely wrong costs points */
  function refuse(msg,costs){
    const row=el.querySelector('.chrow.now'), held=row.contains(document.activeElement);
    busy=true; if(costs) wrong++; sfx('bad'); say(msg,'bad');
    row.classList.remove('shake','bad'); void row.offsetWidth; row.classList.add('shake','bad');
    gCancel(shakeT);
    shakeT=gLater(()=>{
      shakeT=null; busy=false;
      row.classList.remove('bad','shake');
      boxes().forEach(b=>put(b,''));
      if(!gPaused&&(held||isFine())) focusBox(boxes()[0]);
    },450);
  }
  function check(){
    const w=letters.join(''), prev=words[cur-1], pair=esc(prev)+' + '+esc(w);
    if(usedBefore(w)) return refuse('Already used — try a different word',true);
    if(w===words[cur]||chainLinked(prev,w)) return settle(w);
    /* not one of ours: look it up. The boxes keep the focus, so the phone's keyboard stays up. */
    busy=true; say('Checking '+pair+'…');
    const ses=gSession;
    WORD_DICT.verifyCompound(prev,w,'chain').then(res=>{
      if(ses!==gSession||over) return;
      if(res.status==='valid') return settle(w);
      if(res.status==='accident') return refuse(esc(prev+w)+' is one word, not '+pair,false);
      if(res.status==='unknown') return refuse('Can’t check that right now. Try another word',false);
      refuse(pair+' isn’t a pair we know',true);
    });
  }
  function settle(w){
    const rest=restAfter(w);
    if(!rest) return refuse('That works, but it doesn’t lead on. Try another',false);
    words.splice(cur+1,rest.length,...rest);
    const prev=words[cur-1], row=el.querySelector('.chrow.now'), held=row.contains(document.activeElement);
    busy=false;
    total+=Math.max(per*.3,per-wrong*per*.2-hints*per*.25);
    words[cur]=w; cur++; wrong=0; hints=0; sfx('good');
    /* open the next row before this one loses its boxes: the focus moves straight across and the keyboard never drops */
    if(cur<words.length){ shown=Math.min(show,words[cur].length-1); openRow(); if(!gPaused&&(held||isFine())) focusBox(el.querySelector('.chrow[data-w="'+cur+'"] .chin')); }
    else { over=true; if(held) document.activeElement.blur(); }
    row.className='chrow done a-pop'; row.removeAttribute('aria-label'); row.innerHTML=tiles(w);
    say(esc(prev)+' + '+esc(w)+' ✓','ok');
    if(over) gLater(()=>stageClear('All aboard!',gPts(total),()=>showResult(Math.round(total))),500);
  }
  function applyRun(b,fresh,isPaste){
    const all=boxes(), at=all.indexOf(b);
    const prefix=words[cur].slice(0,shown);
    /* if a pasted/swiped full word includes the locked prefix, strip that duplicate prefix once; otherwise keep all letters */
    const dupPrefix=fresh.length>all.length&&fresh.startsWith(prefix);
    const run=dupPrefix?fresh.slice(shown):fresh;
    const from=(dupPrefix||(isPaste&&fresh.length>=all.length))?0:at;
    run.split('').forEach((c,k)=>{ if(all[from+k]) put(all[from+k],c); });
    sfx('tap');
    if(all.every(x=>letters[+x.dataset.i])){ check(); return; }
    const next=Math.min(all.length,from+run.length);
    focusBox(all.slice(next).concat(all).find(x=>!letters[+x.dataset.i]));
  }
  el.oninput=e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    const had=letters[+b.dataset.i];
    if(over||busy||gPaused){ put(b,had); caretEnd(b); return; }
    const all=boxes(), at=all.indexOf(b);
    const got=b.value.toUpperCase().replace(/[^A-Z]/g,'');
    if(!got){ /* deleted: clear this box, or step back from an empty one */
      const back=!had&&at>0&&b.value!==BLANK;
      put(b,''); if(back){ put(all[at-1],''); focusBox(all[at-1]); } else caretEnd(b);
      return;
    }
    /* typing over a filled box replaces its letter */
    const fresh=had&&got.length>1?(got.startsWith(had)?got.slice(had.length):got.slice(0,-had.length)):got;
    put(b,had);
    applyRun(b,fresh,false);
  };
  gOn(el,'focusin',e=>{ const b=e.target.closest('.chin'); if(b) caretEnd(b); });
  el.onkeydown=e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    if(gPaused||over||busy){ if(e.key.length===1||e.key==='Backspace'||e.key==='Delete'||e.key==='Enter') e.preventDefault(); return; }
    const all=boxes(), at=all.indexOf(b);
    if(e.key==='Backspace'){
      e.preventDefault();
      const had=letters[+b.dataset.i];
      if(had){ put(b,''); caretEnd(b); }
      else if(at>0){ put(all[at-1],''); focusBox(all[at-1]); }
      else { put(b,''); caretEnd(b); }
    } else if(e.key==='Delete'){
      e.preventDefault();
      put(b,''); caretEnd(b);
    } else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      focusBox(all[at+(e.key==='ArrowRight'?1:-1)]);
    } else if(e.key==='Enter'||e.key==='Escape'){
      e.preventDefault(); e.stopPropagation(); b.blur();
    }
  };
  gOn(el,'paste',e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    e.preventDefault();
    if(over||busy||gPaused) return;
    const clip=(e.clipboardData||window.clipboardData)?.getData('text')||'';
    const raw=clip.toUpperCase().replace(/[^A-Z]/g,'');
    if(raw) applyRun(b,raw,true);
  });
  /* desktop convenience: typing a letter when focus drifted to body puts it into the first open box */
  gOn(document,'keydown',e=>{
    if(gPaused||over||busy||e.metaKey||e.ctrlKey||e.altKey||!isFine()) return;
    if(!/^[a-zA-Z]$/.test(e.key)) return;
    const a=document.activeElement;
    if(a&&(a.classList?.contains('chin')||a.tagName==='INPUT'||a.tagName==='TEXTAREA')) return;
    const target=boxes().find(x=>!letters[+x.dataset.i])||boxes()[0];
    if(!target) return;
    e.preventDefault();
    applyRun(target,e.key.toUpperCase(),false);
  });
  /* a hint gives one more letter of the next word, preserving already-typed matching letters */
  gSolve(()=>({a:[words.join(' → ')],s:words.slice(1).map((w,i)=>words[i]+' + '+w)}));
  gHint(()=>{
    if(over||gPaused) return null;
    if(busy) return 'Your word is still being checked';
    if(shown>=words[cur].length-1) return 'Only the last letter is left. It goes with '+words[cur-1]+'.';
    return ()=>{
      if(over||busy) return;
      const prevLetters=letters.slice();
      hints++; shown++; openRow();
      const all=boxes();
      for(const b of all){
        const idx=+b.dataset.i;
        if(prevLetters[idx]&&prevLetters[idx]===words[cur][idx]) put(b,prevLetters[idx]);
      }
      hintShow(el,'Next letter: '+words[cur][shown-1],'.chrow.now .lead:nth-child('+shown+')');
      if(all.every(x=>letters[+x.dataset.i])){ check(); return; }
      if(isFine()) focusBox(all.find(x=>!letters[+x.dataset.i])||all[0]);
    };
  });
  draw();
};
