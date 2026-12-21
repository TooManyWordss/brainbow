'use strict';
/* Word Ripple — change one letter at a time to climb from the start word to the target.
   Uses native editable letter tiles (opens the phone's system keyboard) and Brainbow's
   5,470+ built-in + live multi-book online learning dictionary (WORD_DICT). */
let _RIPPLE_ADJ=null, _RIPPLE_DICT_SIZE=0;
function getRippleAdj(){
  if(_RIPPLE_ADJ && _RIPPLE_DICT_SIZE===DICT.size) return _RIPPLE_ADJ;
  const buckets=new Map();
  for(const w of DICT){
    for(let i=0;i<w.length;i++){
      const k=w.slice(0,i)+'*'+w.slice(i+1);
      let list=buckets.get(k);
      if(!list){ list=[]; buckets.set(k,list); }
      list.push(w);
    }
  }
  const adj=new Map();
  for(const w of DICT) adj.set(w,[]);
  for(const list of buckets.values()){
    if(list.length<2) continue;
    for(let i=0;i<list.length;i++){
      const a=list[i], out=adj.get(a);
      for(let j=0;j<list.length;j++) if(i!==j) out.push(list[j]);
    }
  }
  _RIPPLE_ADJ=adj;
  _RIPPLE_DICT_SIZE=DICT.size;
  return adj;
}

const _RIPPLE_ADJ_N={};
function getRippleAdjFor(key,words,n){
  if(_RIPPLE_ADJ_N[key]) return _RIPPLE_ADJ_N[key];
  const buckets=new Map(), adj=new Map();
  for(const w of words){
    adj.set(w,[]);
    for(let i=0;i<n;i++){ const k=w.slice(0,i)+'*'+w.slice(i+1); let l=buckets.get(k); if(!l){ l=[]; buckets.set(k,l); } l.push(w); }
  }
  for(const l of buckets.values()){ if(l.length<2) continue; for(const a of l){ const out=adj.get(a); for(const b of l) if(b!==a) out.push(b); } }
  return (_RIPPLE_ADJ_N[key]=adj);
}

IMPL.ripple=function(el){
  const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  let hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  let fullDict=()=>typeof WORD_DICT!=='undefined'?WORD_DICT.all():DICT;
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const isFine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  function shortDef(def){
    const d=String(def||'').trim();
    if(!d) return '';
    return d.length>68?d.slice(0,67).replace(/\s+\S*$/,'')+'…':d;
  }
  /* one climb per day: start and goal come from familiar words (cached 1-letter wildcard adjacency);
     any real word of the same length is accepted mid-climb */
  /* tiles per word and fewest steps per climb (through any accepted word): Easy 3 letters, Medium/Hard 4, Super Hard/Omega 5 */
  const CFG=byDiff([{len:3,lo:3,hi:3},{len:4,lo:4,hi:5},{len:4,lo:7,hi:8},{len:5,lo:6,hi:7},{len:5,lo:7,hi:8}]), N=CFG.len, lo=CFG.lo, hi=CFG.hi;
  /* 4-letter climbs use DICT + WORD_DICT (with online checks); 3 and 5 letters use RIPPLE_WORDS (offline ENABLE list) */
  const RW=N!==4&&typeof RIPPLE_WORDS!=='undefined'?RIPPLE_WORDS[N]:null;
  const COMMON=RW?new Set(RW.common.split(' ')):DICT;
  const ALLN=RW?new Set(RW.all.split(' ')):null;
  if(ALLN) COMMON.forEach(w=>ALLN.add(w));
  const ADJ=RW?getRippleAdjFor(N,COMMON,N):getRippleAdj();
  if(RW){ hasWord=w=>ALLN.has(w); fullDict=()=>ALLN; }
  /* every offline word of this length (the same on every device, so the day's climb is the same for everyone):
     "Best" is the true fewest steps through any of them, so no shortcut can beat it */
  const FULL=ALLN||(()=>{ const f=new Set(DICT); if(typeof WORD_DICT_BASE_STR==='string') for(const w of WORD_DICT_BASE_STR.split(' ')) if(w.length===4) f.add(w); return f; })();
  const FADJ=getRippleAdjFor('f'+N,FULL,N);
  /* start and goal come from everyday words only (no names, places or rare words) */
  const ENDS=typeof RIPPLE_WORDS!=='undefined'&&RIPPLE_WORDS.ends?new Set(RIPPLE_WORDS.ends[N].split(' ').filter(w=>COMMON.has(w))):COMMON;
  function makeLadders(n){
    const words=[...ENDS], out=[];
    const bfsFrom=(f,limit,G)=>{
      const d=new Map([[f,0]]), q=[f];
      for(let qi=0;qi<q.length;qi++){
        const w=q[qi], dist=d.get(w);
        if(dist>=limit) continue;
        const nbrs=G.get(w);
        if(!nbrs) continue;
        for(let j=0;j<nbrs.length;j++){
          const x=nbrs[j];
          if(!d.has(x)){ d.set(x,dist+1); q.push(x); }
        }
      }
      return d;
    };
    /* goal: an everyday word lo..hi true steps away whose shortest climb also works through familiar words,
       so Best and the hints always agree */
    /* two-sided search: is there any climb from a to b of at most L steps (through every accepted word)? */
    const within=(a,b,L,G)=>{
      if(a===b) return true;
      const A=new Set([a]), B=new Set([b]); let fa=[a], fb=[b], da=0, db=0;
      while(da+db<L){
        const exA=fa.length<=fb.length, F=exA?fa:fb, M=exA?A:B, O=exA?B:A, nf=[];
        for(const w of F){ const nb=G.get(w); if(!nb) continue;
          for(const x of nb){ if(O.has(x)) return true; if(!M.has(x)){ M.add(x); nf.push(x); } } }
        if(!nf.length) return false;
        if(exA){ fa=nf; da++; } else { fb=nf; db++; }
      }
      return false;
    };
    for(let tries=0;out.length<n&&tries<250;tries++){
      const f=pick(words), cd=bfsFrom(f,hi,ADJ);
      const cands=shuffle([...cd].filter(([w,k])=>k>=lo&&k<=hi&&ENDS.has(w)&&!out.some(l=>l.f===f||l.t===w))).slice(0,10);
      for(const [t,k] of cands) if(!within(f,t,k-1,FADJ)){ out.push({f,t,par:k}); break; }
    }
    if(out.length<n){
      for(let tries=0;out.length<n&&tries<200;tries++){
        const f=pick(words), d=bfsFrom(f,hi,FADJ), cd=bfsFrom(f,hi+3,ADJ);
        const ok=[...d].filter(([w,k])=>k>=Math.max(2,lo-2)&&ENDS.has(w)&&cd.has(w)&&!out.some(l=>l.f===f||l.t===w));
        if(ok.length){ const [t]=pick(ok); out.push({f,t,par:cd.get(t)}); }
      }
    }
    const fallbacks={3:[{f:'CAT',t:'DOG',par:3}],4:[{f:'COLD',t:'WARM',par:4},{f:'HEAD',t:'TALL',par:4}],5:[{f:'CHASE',t:'WHITE',par:5}]}[N];
    for(const fb of fallbacks){ if(out.length>=n) break; if(!out.some(l=>l.f===fb.f&&l.t===fb.t)) out.push(fb); }
    return out;
  }
  const ladders=makeLadders(1);
  let hints=0,li=0,cur,moves,sel=-1,total=0,trail,busy=false,checking=false,pending=null,skipArm=false,verifySeq=0;
  let stepsEl=null,goalEls=[],goalHitEl=null,trailEl=null,wordRowEl=null,tileEls=[],tipEl=null,msgEl=null,undoBtn=null,resetBtn=null,skipBtn=null;
  let animRaf=0;
  gClean(()=>{ if(animRaf){ cancelAnimationFrame(animRaf); animRaf=0; } });

  function tipText(){
    if(checking) return 'Checking dictionaries…';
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
    if(animRaf) cancelAnimationFrame(animRaf);
    animRaf=requestAnimationFrame(()=>{ animRaf=0; if(wordRowEl&&wordRowEl.isConnected) wordRowEl.classList.add('shake'); });
  }
  function triggerFlip(i){
    const t=tileEls[i]; if(!t) return;
    t.classList.remove('a-flip');
    if(animRaf) cancelAnimationFrame(animRaf);
    animRaf=requestAnimationFrame(()=>{ animRaf=0; if(t.isConnected) t.classList.add('a-flip'); });
  }

  function buildBoard(){
    const L=ladders[li];
    pips(li,ladders.length);
    el.innerHTML='<div class="gwrap wrwrap">'+
      '<div class="wrmeta">'+
        '<span class="wrpill num" data-wrs></span>'+
      '</div>'+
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
      stepsEl.textContent='Steps '+moves+' · Best '+L.par;
      stepsEl.classList.toggle('over',moves>L.par);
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
      inp.readOnly=checking;
      inp.placeholder=c;
      inp.setAttribute('aria-label','Letter '+(i+1)+', '+c+'. Tap to change');
      if(isPend) inp.value=pending.ch;
      else if(!active) inp.value=c;
      else if(document.activeElement===inp) inp.value='';
    });
    if(flipIdx!=null) triggerFlip(flipIdx);
    if(tipEl) tipEl.textContent=tipText();
    if(undoBtn) undoBtn.disabled=trail.length<=1||busy;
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
    if(busy||trail.length<=1) return;
    cancelVerify();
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
      gLater(()=>stageClear(moves<=L.par?'Perfect ladder!':'Ladder climbed',gPts(pts),()=>next(pts),480),220);
      return;
    }
    sfx('tap');
    patch(learnedMsg||undefined,learnedMsg?'ok':undefined,i);
    if(isFine()||(document.activeElement&&tileEls.includes(document.activeElement))){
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
      sfx('tap');
      const t=tileEls[i];
      if(t){ t.value=''; }
      sel=i;
      syncFocusVisuals();
      setMsg('Pick a different letter for slot '+(i+1),'');
      return;
    }
    if(hasWord(cand)){ commitMove(i,cand); return; }
    if(!RW&&typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true; pending={i,ch}; sel=-1;
      const rid=++verifySeq, ses=gSession;
      patch('Checking dictionaries for '+cand+'…','');
      Promise.resolve(WORD_DICT.verify(cand)).then(res=>{
        if(rid!==verifySeq||ses!==gSession) return;
        checking=false; pending=null;
        if(res&&res.valid){
          const d=shortDef(res.def);
          const note=res.learned?('Learned '+cand+(d?' — '+safeText(d):'!')):'';
          commitMove(i,cand,note);
        } else {
          sel=i; sfx('bad');
          patch(cand+(res&&res.offline?' isn’t in the offline dictionary':' isn’t in the dictionary'),'bad');
          triggerShake();
          focusTile(i);
        }
      }).catch(()=>{
        if(rid!==verifySeq||ses!==gSession) return;
        checking=false; pending=null; sel=i; sfx('bad');
        patch('Couldn’t reach dictionary — try another word','bad');
        triggerShake();
        focusTile(i);
      });
      return;
    }
    sel=i; sfx('bad');
    patch(cand+' isn’t in the word list','bad');
    triggerShake();
    focusTile(i);
  }

  /* shortest ladder from the current word, for hints (uses cached ADJ for DICT, falls back to fullDict) */
  function bfsTo(goal,useAdj,wordSet){
    const prev=new Map([[cur,null]]), q=[cur];
    for(let qi=0;qi<q.length;qi++){
      const w=q[qi];
      if(w===goal) break;
      if(useAdj){
        const nbrs=ADJ.get(w);
        if(nbrs){
          for(let j=0;j<nbrs.length;j++){
            const n=nbrs[j];
            if(!prev.has(n)){ prev.set(n,w); q.push(n); }
          }
          continue;
        }
      }
      for(let i=0;i<w.length;i++) for(const ch of ABC){
        const n=w.slice(0,i)+ch+w.slice(i+1);
        if(!prev.has(n)&&wordSet.has(n)){ prev.set(n,w); q.push(n); }
      }
    }
    if(!prev.has(goal)) return null;
    const path=[]; for(let w=goal;w;w=prev.get(w)) path.unshift(w); return path;
  }
  function solve(){
    const goal=ladders[li].t;
    return bfsTo(goal,true,COMMON)||bfsTo(goal,false,fullDict());
  }

  /* native tile focus: clear text to show placeholder letter faintly & pop phone keyboard without redrawing DOM */
  gOn(el,'focusin',e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||gPaused) return;
    if(checking){ cancelVerify(); patch(); }
    if(skipArm){
      skipArm=false;
      if(skipBtn) skipBtn.textContent='Give up';
    }
    sel=+inp.dataset.i;
    inp.value='';
    syncFocusVisuals();
  });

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
    if(checking){ cancelVerify(); }
    const i=+inp.dataset.i;
    const letters=String(inp.value||'').toUpperCase().replace(/[^A-Z]/g,'');
    if(!letters){ inp.value=''; return; }
    /* if a player swipes/pastes a full word differing by 1 letter, apply that exact slot change */
    if(letters.length===N){
      let diffIdx=-1, diffs=0;
      for(let k=0;k<N;k++){ if(letters[k]!==cur[k]){ diffIdx=k; diffs++; } }
      if(diffs===1){ setLetter(diffIdx,letters[diffIdx]); return; }
      if(diffs===0){ setLetter(i,cur[i]); return; }
    }
    const ch=letters[letters.length-1];
    inp.value=ch;
    setLetter(i,ch);
  };

  el.onkeydown=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||gPaused) return;
    const i=+inp.dataset.i;
    if(e.key==='Backspace'&&!inp.value){
      if(checking){ e.preventDefault(); cancelVerify(); patch(); focusTile(i); return; }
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
      if(checking){ cancelVerify(); patch(); }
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

  gHint(()=>{
    if(busy||checking) return null;
    const p=solve(); if(!p||p.length<2) return 'No ladder from here — try Undo or Restart';
    const n=p[1]; const i=[...n].findIndex((c,k)=>c!==cur[k]);
    return ()=>{
      hints++; skipArm=false; sel=-1; clearHints(); patch();
      hintShow(el,'Change letter '+(i+1)+' to '+n[i]+' → '+n+' ('+(p.length-1)+' to go)','.wtile[data-i="'+i+'"]');
    };
  });

  start();
};
