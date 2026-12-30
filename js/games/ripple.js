'use strict';
/* Word Ripple — change one letter at a time to climb from the start word to the target.
   Uses native editable letter tiles (opens the phone's system keyboard). Every word goes through WORD_DICT, whatever its
   length: known words count at once, the rest are looked up, and a word nobody could check costs nothing.
   Ladders come from js/lexicon/ladders.js, where Best is always both true and reachable with familiar words. */
const RIPPLE_ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/* the words of a set that are one letter away */
function rippleNear(w,set){
  const out=[];
  for(let i=0;i<w.length;i++) for(const ch of RIPPLE_ABC){ if(ch===w[i]) continue; const x=w.slice(0,i)+ch+w.slice(i+1); if(set.has(x)) out.push(x); }
  return out;
}
/* fewest steps from a to b through the words of a set, or -1 when there is no climb within max steps (searches from both ends) */
function rippleSteps(a,b,set,max){
  if(a===b) return 0;
  const A=new Set([a]), B=new Set([b]); let fa=[a], fb=[b], n=0;
  while(n<max&&fa.length&&fb.length){
    const exA=fa.length<=fb.length, M=exA?A:B, O=exA?B:A, nf=[];
    n++;
    for(const w of (exA?fa:fb)) for(const x of rippleNear(w,set)){ if(O.has(x)) return n; if(!M.has(x)){ M.add(x); nf.push(x); } }
    if(exA) fa=nf; else fb=nf;
  }
  return -1;
}

/* one ladder of the bank reads "KIDPIT4": start, goal, steps. It climbs the same both ways. */
GEN.ripple=function(lv,opts){
  const L=typeof lv==='number'?lv:diffLv();
  const s=pick((LEXICON.ladders[L]||LEXICON.ladders[0]).split(' ')), N=(s.length-1)/2;
  const a=s.slice(0,N), b=s.slice(N,2*N), flip=rnd(2)===1;
  return {len:N,f:flip?b:a,t:flip?a:b,par:+s[2*N]};
};

IMPL.ripple=function(el,preset){
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const isFine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  /* the player is still at the tiles, so the next one may take the focus */
  const typing=()=>!gPaused&&(isFine()||tileEls.includes(document.activeElement));
  function shortDef(def){
    const d=String(def||'').trim();
    if(!d) return '';
    return d.length>34?d.slice(0,33).replace(/\s+\S*$/,'')+'…':d;
  }
  const src=(preset&&typeof preset==='object')?preset:GEN.ripple(diffLv());
  const N=src.f.length;
  /* A saved puzzle can hold a Best from before the word lists were completed. Show the true one (without rude words, so
     hints reach it), but keep scoring against the saved one, so nobody loses points for a ladder that used to be perfect. */
  const short=rippleSteps(src.f,src.t,WORD_DICT.words(N,'polite'),src.par-1);
  const ladders=[{f:src.f,t:src.t,par:src.par,best:short>0?short:src.par}];
  let hints=0,li=0,cur,moves,sel=-1,total=0,trail,busy=false,checking=false,pending=null,skipArm=false,verifySeq=0;
  let stepsEl=null,goalEls=[],goalHitEl=null,trailEl=null,wordRowEl=null,tileEls=[],tipEl=null,msgEl=null,undoBtn=null,resetBtn=null,skipBtn=null;
  let shakeRaf=0,flipRaf=0; /* one each: a flip must not cancel a shake */
  gClean(()=>{ cancelAnimationFrame(shakeRaf); cancelAnimationFrame(flipRaf); });

  function tipText(){
    if(checking) return 'Checking the dictionary…';
    if(sel>=0) return 'Type a new letter for tile '+(sel+1);
    return 'Tap any tile to type with your keyboard';
  }
  function setMsg(msg,kind){
    if(!msgEl) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
  }
  function clearHints(){
    tileEls.forEach(t=>t.classList.remove('hintglow'));
  }
  function cancelVerify(){
    verifySeq++;
    checking=false;
    pending=null;
  }
  function syncFocusVisuals(){
    tileEls.forEach((inp,idx)=>{
      const active=idx===sel&&!busy;
      inp.classList.toggle('sel',active);
      if(!active && (!pending || pending.i!==idx) && inp.value!==cur[idx]) inp.value=cur[idx];
    });
    if(tipEl) tipEl.textContent=tipText();
  }
  function focusTile(idx){
    const t=tileEls[idx];
    if(t&&!t.disabled){
      sel=idx;
      t.focus({preventScroll:true});
      t.value='';
      syncFocusVisuals();
    }
  }
  function triggerShake(){
    if(!wordRowEl) return;
    wordRowEl.classList.remove('shake');
    cancelAnimationFrame(shakeRaf);
    shakeRaf=requestAnimationFrame(()=>{ if(wordRowEl&&wordRowEl.isConnected) wordRowEl.classList.add('shake'); });
  }
  function triggerFlip(i){
    const t=tileEls[i]; if(!t) return;
    t.classList.remove('a-flip');
    cancelAnimationFrame(flipRaf);
    flipRaf=requestAnimationFrame(()=>{ if(t.isConnected) t.classList.add('a-flip'); });
  }

  function buildBoard(){
    const L=ladders[li];
    pips(li,ladders.length);
    el.innerHTML='<div class="gwrap wrwrap">'+
      '<div class="ppbar num" data-wrs></div>'+
      '<div class="wrgoal" aria-label="Target word '+L.t+'">'+
        '<span class="wrg-lbl">GOAL</span>'+
        '<div class="goalrow n'+N+'">'+L.t.split('').map(c=>'<span class="g">'+c+'</span>').join('')+'</div>'+
        '<span class="wrg-hit num" data-wrh></span>'+
      '</div>'+
      '<div class="ladder" aria-label="Word trail"></div>'+
      '<div class="wrcard">'+
        '<div class="wordrow n'+N+'">'+cur.split('').map((c,i)=>
          '<input class="tac wtile" type="text" inputmode="text" maxlength="'+N+'" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" data-i="'+i+'" value="'+c+'" placeholder="'+c+'" aria-label="Letter '+(i+1)+', '+c+'. Tap to change">'
        ).join('')+'</div>'+
        '<div class="wrtip" id="wrtip"></div>'+
      '</div>'+
      gMsg('')+
      gBar([['undo','Undo',true],['reset','Restart',true]],[['skip','Give up',false]])+
    '</div>';
    stepsEl=el.querySelector('[data-wrs]');
    goalEls=[...el.querySelectorAll('.goalrow .g')];
    goalHitEl=el.querySelector('[data-wrh]');
    trailEl=el.querySelector('.ladder');
    wordRowEl=el.querySelector('.wordrow');
    tileEls=[...el.querySelectorAll('.wtile')];
    tipEl=el.querySelector('#wrtip');
    msgEl=el.querySelector('.gmsg');
    undoBtn=el.querySelector('[data-r="undo"]');
    resetBtn=el.querySelector('[data-r="reset"]');
    skipBtn=el.querySelector('[data-r="skip"]');
    patch('');
  }

  function patch(msg,kind,flipIdx){
    const L=ladders[li];
    let matchCount=0;
    for(let i=0;i<N;i++){
      const hit=cur[i]===L.t[i];
      if(hit) matchCount++;
      if(goalEls[i]) goalEls[i].classList.toggle('hit',hit);
    }
    if(stepsEl){
      stepsEl.innerHTML='<span>Steps <b>'+moves+'</b></span><span>Best <b>'+L.best+'</b></span>';
    }
    if(goalHitEl) goalHitEl.textContent=matchCount+'/'+N;
    if(trailEl){
      if(trail.length>1){
        trailEl.innerHTML=trail.map((w,i)=>{
          const arr=i?'<span class="arr" aria-hidden="true">→</span>':'';
          if(i<trail.length-1) return arr+'<button type="button" class="rung rung-btn" data-jump="'+i+'"'+(busy?' disabled':'')+' aria-label="Jump back to '+w+'">'+w+'</button>';
          return arr+'<span class="rung cur'+(flipIdx!=null&&i>0?' a-pop':'')+'">'+w+'</span>';
        }).join('');
      } else {
        trailEl.innerHTML='';
      }
    }
    tileEls.forEach((inp,i)=>{
      const c=cur[i];
      const isPend=!!(pending&&pending.i===i);
      const active=i===sel&&!busy;
      inp.classList.toggle('match',c===L.t[i]&&!isPend);
      inp.classList.toggle('sel',active);
      inp.classList.toggle('checking',isPend);
      inp.disabled=busy;
      /* never read-only while a word is checked: that closes the phone's keyboard, and iOS will not reopen it by itself */
      inp.placeholder=c;
      inp.setAttribute('aria-label','Letter '+(i+1)+', '+c+'. Tap to change');
      if(isPend) inp.value=pending.ch;
      else if(!active) inp.value=c;
      else if(document.activeElement===inp) inp.value='';
    });
    if(flipIdx!=null) triggerFlip(flipIdx);
    if(tipEl) tipEl.textContent=tipText();
    if(undoBtn) undoBtn.disabled=trail.length<=1&&!checking||busy;
    if(resetBtn) resetBtn.disabled=trail.length<=1||busy;
    if(skipBtn){
      skipBtn.disabled=busy;
      skipBtn.textContent=skipArm?'Sure? Tap again':'Give up';
    }
    if(msg!==undefined) setMsg(msg,kind);
    else if(msgEl&&msgEl.textContent) setMsg('');
  }

  function start(){
    cancelVerify();
    cur=ladders[li].f; moves=0; sel=-1; trail=[cur]; busy=false; skipArm=false;
    buildBoard();
  }
  function next(rs){
    cancelVerify();
    skipArm=false; total+=rs; li++;
    if(li<ladders.length) start(); else showResult(Math.min(100,total));
  }
  function undo(refocusIdx){
    if(checking){ cancelVerify(); sfx('tap'); patch(); return; } /* takes back the letter being checked, not the step before it */
    if(busy||trail.length<=1) return;
    clearHints();
    skipArm=false;
    trail.pop();
    cur=trail[trail.length-1];
    moves=Math.max(0,moves-1);
    sel=-1;
    sfx('tap');
    patch();
    if(refocusIdx>=0) focusTile(refocusIdx);
  }
  function jumpTo(idx){
    if(busy||idx<0||idx>=trail.length-1) return;
    cancelVerify();
    clearHints();
    skipArm=false;
    trail=trail.slice(0,idx+1);
    cur=trail[trail.length-1];
    moves=idx;
    sel=-1;
    sfx('tap');
    patch();
  }

  function commitMove(i,cand,learnedMsg){
    clearHints();
    cur=cand; moves++; sel=-1; pending=null; skipArm=false; trail.push(cur);
    const L=ladders[li];
    if(cur===L.t){
      const pts=Math.round(Math.max(30,100-60*Math.max(0,moves-L.par)/L.par-hints*5));
      busy=true;
      if(document.activeElement&&el.contains(document.activeElement)) document.activeElement.blur();
      patch('Reached '+L.t+'!','ok',i);
      gLater(()=>stageClear(moves<=L.best?'Perfect ladder!':'Ladder climbed',gPts(pts),()=>next(pts),480),220);
      return;
    }
    sfx('tap');
    patch(learnedMsg||undefined,learnedMsg?'ok':undefined,i);
    if(typing()){
      let nextI=-1;
      for(let step=1;step<=N;step++){
        const k=(i+step)%N;
        if(cur[k]!==L.t[k]){ nextI=k; break; }
      }
      focusTile(nextI>=0?nextI:i);
    }
  }

  function setLetter(i,ch){
    if(busy) return;
    clearHints();
    skipArm=false;
    const cand=cur.slice(0,i)+ch+cur.slice(i+1);
    if(cand===cur){
      sfx('tap'); sel=i;
      patch('Pick a different letter for slot '+(i+1),'');
      return;
    }
    if(cand===ladders[li].t||WORD_DICT.has(cand)){ commitMove(i,cand); return; }
    checking=true; pending={i,ch}; sel=-1;
    const rid=++verifySeq, ses=gSession;
    patch('Checking '+cand+'…','');
    WORD_DICT.verify(cand,'ripple').then(res=>{
      if(rid!==verifySeq||ses!==gSession) return;
      checking=false; pending=null;
      if(res.valid){
        const d=shortDef(res.def);
        commitMove(i,cand,res.learned?'Learned '+cand+(d?' — '+safeText(d):'!'):'');
        return;
      }
      const again=typing(); sel=again?i:-1; sfx('bad');
      patch(res.status==='unknown'?'Can’t check '+cand+' right now. Try another word':cand+' isn’t a word we know','bad');
      triggerShake();
      if(again) focusTile(i);
    });
  }

  /* the ladder hints follow: always a shortest one, so following them reaches Best. Among equals it takes the most familiar
     words, and it never goes through a rude one. */
  function solve(){
    const goal=ladders[li].t, common=WORD_DICT.words(N,'common');
    const polite=new Set(WORD_DICT.words(N,'polite')).add(goal);
    const best=new Map([[cur,{odd:0,from:null}]]); let row=[cur];
    while(row.length&&!best.has(goal)){
      const next=new Map();
      for(const w of row) for(const x of rippleNear(w,polite)){
        if(best.has(x)||(x!==goal&&!WORD_DICT.has(x))) continue;
        const odd=best.get(w).odd+(common.has(x)?0:1), old=next.get(x);
        if(!old||odd<old.odd) next.set(x,{odd,from:w});
      }
      next.forEach((v,k)=>best.set(k,v)); row=[...next.keys()];
    }
    if(!best.has(goal)) return null;
    const path=[]; for(let w=goal;w;w=best.get(w).from) path.unshift(w); return path;
  }

  /* native tile focus: clear text to show placeholder letter faintly & pop phone keyboard without redrawing DOM */
  function pick(inp){
    if(!inp||busy||gPaused) return;
    if(checking){ cancelVerify(); patch(); }
    if(skipArm){
      skipArm=false;
      if(skipBtn) skipBtn.textContent='Give up';
    }
    sel=+inp.dataset.i;
    inp.value='';
    syncFocusVisuals();
  }
  gOn(el,'focusin',e=>pick(e.target.closest('.wtile')));
  /* closing a hint gives a tile its focus back while the game is still paused, so the tap that follows brings no focusin */
  gOn(el,'click',e=>{ const inp=e.target.closest('.wtile'); if(inp&&sel!==+inp.dataset.i&&document.activeElement===inp) pick(inp); });

  gOn(el,'focusout',e=>{
    const inp=e.target.closest('.wtile');
    if(!inp) return;
    const i=+inp.dataset.i;
    if(sel===i) sel=-1;
    if(inp.isConnected && (!pending||pending.i!==i)) inp.value=cur[i];
    syncFocusVisuals();
  });

  /* native system keyboard input (iOS, Android Gboard, Desktop) */
  el.oninput=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||gPaused) return;
    const i=+inp.dataset.i;
    const letters=String(inp.value||'').toUpperCase().replace(/[^A-Z]/g,'');
    const had=pending&&pending.i===i?pending.ch:cur[i]; /* what the box showed before this key */
    if(checking){ cancelVerify(); sel=i; if(!letters) patch(); }
    if(!letters){ inp.value=''; return; }
    /* if a player swipes/pastes a full word differing by 1 letter, apply that exact slot change */
    if(letters.length===N){
      let diffIdx=-1, diffs=0;
      for(let k=0;k<N;k++){ if(letters[k]!==cur[k]){ diffIdx=k; diffs++; } }
      if(diffs===1){ setLetter(diffIdx,letters[diffIdx]); return; }
      if(diffs===0){ setLetter(i,cur[i]); return; }
      /* a whole word that is further away is a mistake, not a request to use its last letter */
      sel=i; sfx('bad'); patch('Change one letter at a time','bad'); triggerShake(); focusTile(i);
      return;
    }
    /* the old letter can still be in the box, and iOS types in front of it: take the letter that is new */
    const fresh=letters.length===2?letters.replace(had,''):letters, ch=fresh[fresh.length-1];
    inp.value=ch;
    setLetter(i,ch);
  };

  el.onkeydown=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||gPaused) return;
    const i=+inp.dataset.i;
    if(e.key==='Backspace'&&!inp.value){
      if(trail.length>1){ e.preventDefault(); undo(isFine()?i:-1); }
      return;
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      if(checking){ cancelVerify(); patch(); }
      const nextI=(i+(e.key==='ArrowRight'?1:N-1))%N;
      focusTile(nextI);
      return;
    }
    if(e.key==='Escape'||e.key==='Enter'){
      e.preventDefault();
      e.stopPropagation();
      if(checking&&e.key==='Escape'){ cancelVerify(); patch(); } /* Done only closes the keyboard: the check goes on */
      inp.blur();
    }
  };

  el.onclick=e=>{
    if(busy||gPaused) return;
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.jump!=null){ jumpTo(+b.dataset.jump); return; }
    if(b.dataset.r==='undo'){ undo(); return; }
    if(b.dataset.r==='reset'){ start(); return; }
    if(b.dataset.r==='skip'){
      if(checking) cancelVerify();
      if(!skipArm){
        skipArm=true; sfx('tap');
        patch('Tap again to give up. It scores 0','');
        return;
      }
      skipArm=false; next(0); return;
    }
  };

  gOn(document,'keydown',e=>{
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.target&&e.target.closest&&e.target.closest('.wtile')) return;
    if(e.key==='Escape'&&checking){ e.preventDefault(); cancelVerify(); patch(); return; }
    if((e.key==='z'||e.key==='Z')&&trail.length>1){ e.preventDefault(); undo(); }
  });

  /* worked out from the first word, then everything is put back */
  gSolve(()=>{ const keep=cur, at=li; li=0; cur=ladders[0].f; const way=solve(); cur=keep; li=at;
    return !way||way.length<2?null:{a:[way.join(' → ')],s:way.slice(1).map((w,i)=>{ const k=[...w].findIndex((c,j)=>c!==way[i][j]); return 'Change letter '+(k+1)+' from '+way[i][k]+' to '+w[k]+', making '+w; })}; });
  gHint(()=>{
    if(busy) return null;
    if(checking) return 'Your word is still being checked';
    const p=solve(); if(!p||p.length<2) return 'No ladder from here — try Undo or Restart';
    const n=p[1]; const i=[...n].findIndex((c,k)=>c!==cur[k]);
    return ()=>{
      hints++; skipArm=false; sel=-1; clearHints(); patch();
      hintShow(el,'Change letter '+(i+1)+' to '+n[i]+' → '+n+' ('+(p.length-1)+' to go)','.wtile[data-i="'+i+'"]');
    };
  });

  start();
};
