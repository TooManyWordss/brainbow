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

IMPL.ripple=function(el){
  const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  const fullDict=()=>typeof WORD_DICT!=='undefined'?WORD_DICT.all():DICT;
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  const isFine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  function shortDef(def){
    const d=String(def||'').trim();
    if(!d) return '';
    return d.length>68?d.slice(0,67).replace(/\s+\S*$/,'')+'…':d;
  }
  /* ladders are generated from familiar words (DICT) using cached 1-letter wildcard adjacency,
     while any real English word in WORD_DICT (5,470+ offline + live multi-book online dictionaries) is accepted mid-climb */
  /* one climb per day: fewest steps from start to goal. The two hardest levels use climbs worked out in advance (start, goal, steps),
     as hunting for ones that long would keep a phone waiting; each can run either way */
  const ADJ=getRippleAdj();
  const [lo,hi]=byDiff([[3,3],[5,6],[8,9],[11,12],[13,17]]);
  const LONG=diffLv()>2?('KNEESAGE11 ODDSTRIO11 ACTSPLUS12 AREASICK11 DICEKNEE11 BUZZGLOW11 AGEDARMY11 GRAYODDS11 SNOWUSER11 PARAUSED11 FAREUSER11 SHOPUSED11 GREWJAZZ11 KNEWONLY12 ARMYKNEW11 BUZZPLUG12 AREASUCH12 ATOMAXIS11 ARTSCHIP11 GLENRELY11 ACTSFROM11 ACIDONES11 INCHSNOW12 DEMODRUM11 CLUBTAXI12 AXISGLAD11 ARTSCLUB11 GREWINCH12 GAINUSES11 AGESGRIP11 DUKEPLUS11 AGEDDRAG11 ACIDSUCH11 USESWALK11 FROGONLY11 BABYDREW11 OVERTRIO11 JAZZQUIZ11 ATOMRELY11 AGESTRIP12 GULFOVER11 DEMODRAW11 DATAGLEN11 DREWVISA11 DRAGOWNS11 CHAREVER11 KNOWNAVY11 OWNSWRAP11 MEMOTRUE11 EVERGRIP11 TAXITRUE11 KNOWVISA11 BASSKNEE11 TRIPUSED12 RAILUSED12 COINUSED11 TRUEUSER12 KNEETINY11 KEYSKNEE11 JURYKNEW11 AREASURF11 BUZZDRAG11 CALLUSER11 CALMKNEW11 SUCHUSER12 AREANICK11 AREACITY12 ACTSFLOW11 AXISTRIM11 ARMYGRIP11 DEMOGREW11 GAGEKNEW11 BUZZDRUM12 ACIDARMS12 JURYPLUS11 ACIDBUZZ12 INCHTHAN12 CHIPINCH11 ACIDAIMS11 GRAYINCH12 ACTSGLEN12 ACTSFLIP11 ARTSDRAW11 ARMYAXIS11 ATOMSUCH11 JAILUSES11 AXISSOMA11 AGEDDUTY11 ATOMONLY11 AGESTRUE11 PLUGRELY11 JOINODDS11 DRAGOVER11 JOINOVER11 ARMYTRUE11 TAILUSES11 AGESDUTY11 FAIRUSES11 EVERPLUS11 ARTSGRAB11 JAZZUNIT11 ODDSWRAP11 AGEDBABY11 GRABOVER11 AGESFROM11 ARTSPLUG11 BLUEDEMO11 PLUSTAXI12 ATOMNAVY11 DEMOGLEN11 AGEDGRAB11 ONLYQUIZ11 JAZZTRIO11 JAZZWRAP11 ODDSTRIP11 CLUBEVER11 KNOWONLY11 DREWSUCH11 OWNSTRIO11 OWNSTRIP11 EACHGLEN11 CLUBRELY11 DRUMOWNS11 CLUBDUKE11 KNOWTAXI11 BLUERELY11 DREWTAXI11 DAWNUSED11 EASYUSED11 BLOWUSED12 EASYKNEE11 TALEUSED11 KNEEYARD11 CHEFUSED11 USERWRAP12 BATHKNEE11 SAFEUSED11 DREWUSED12 KNEERIDE11 KIDSKNEE11 BILLKNEE11 AREADUKE12 SUREUSER11 KNEERAGE11 DISHUSER11 MAILUSER11 AREARUGS11 BACKUSER11 AREAKISS11 KNEWYOGA11|'+
    'KNEEUSES13 ATOMINCH13 GRIPUSED13 AREAARMY14 INCHTRUE13 AREAOVER13 KNEETAXI13 KNEWUSED13 ACIDUSER14 CHARUSER13 ACIDAXIS13 JAZZKNEW13 AREAUSES14 AGESAREA14 INCHPLUS13 AREAUSED15 BLUEINCH13 JAZZKNEE14 INCHUSER15 PLUSUSED13 KNEEVISA13 GRIPUSER13 CLUBUSER13 KNEEONLY13 ACIDUSED14 ACIDAGES13 ACIDARMY13 INCHQUIZ13 DRAWINCH13 ACIDINCH13 AREAUSER15 INCHUSES14 INCHTRIO13 INCHUNIT13 AREATAXI13 AREAAXIS14 KNEENAVY13 KNEEUSED14 INCHKNOW13 AREADEMO13 AGEDAREA13 DEMOKNEE13 AREAARTS14 AREAARMS13 PLUSUSER13 KNEEUSER14 ACIDUSES13 BUZZKNEE13 CHARUSED13 ACIDARTS13 ACIDACTS14 ACTSKNEE13 CLUBUSED13 KNEWUSER13').split('|')[diffLv()-3].split(' '):null;
  function makeLadders(n){
    const words=[...DICT], out=[];
    const bfsFrom=(f,limit)=>{
      const d=new Map([[f,0]]), q=[f];
      for(let qi=0;qi<q.length;qi++){
        const w=q[qi], dist=d.get(w);
        if(dist>=limit) continue;
        const nbrs=ADJ.get(w);
        if(!nbrs) continue;
        for(let j=0;j<nbrs.length;j++){
          const x=nbrs[j];
          if(!d.has(x)){ d.set(x,dist+1); q.push(x); }
        }
      }
      return d;
    };
    for(let tries=0;out.length<n&&tries<400;tries++){
      const f=pick(words), d=bfsFrom(f,hi);
      const ok=[...d].filter(([w,k])=>k>=lo&&k<=hi&&!out.some(l=>l.f===f||l.t===w));
      if(ok.length){ const [t,k]=pick(ok); out.push({f,t,par:k}); }
    }
    if(out.length<n){
      for(let tries=0;out.length<n&&tries<200;tries++){
        const f=pick(words), d=bfsFrom(f,12);
        const ok=[...d].filter(([w,k])=>k>=2&&!out.some(l=>l.f===f||l.t===w));
        if(ok.length){ const [t,k]=pick(ok); out.push({f,t,par:k}); }
      }
    }
    const fallbacks=[{f:'COLD',t:'WARM',par:4},{f:'HEAD',t:'TALL',par:4},{f:'GAME',t:'HARD',par:4}];
    for(const fb of fallbacks){ if(out.length>=n) break; if(!out.some(l=>l.f===fb.f&&l.t===fb.t)) out.push(fb); }
    return out;
  }
  const far=LONG&&LONG[dayNo()%LONG.length], back=LONG&&((dayNo()/LONG.length)|0)%2===1;
  const ladders=far?[{f:far.slice(back?4:0,back?8:4),t:far.slice(back?0:4,back?4:8),par:+far.slice(8)}]:makeLadders(1);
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
        '<div class="goalrow">'+L.t.split('').map(c=>'<span class="g">'+c+'</span>').join('')+'</div>'+
        '<span class="wrg-hit num" data-wrh></span>'+
      '</div>'+
      '<div class="ladder" aria-label="Word trail"></div>'+
      '<div class="wrcard">'+
        '<div class="wordrow">'+cur.split('').map((c,i)=>
          '<input class="tac wtile" type="text" inputmode="text" maxlength="4" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" data-i="'+i+'" value="'+c+'" placeholder="'+c+'" aria-label="Letter '+(i+1)+', '+c+'. Tap to change">'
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
    for(let i=0;i<4;i++){
      const hit=cur[i]===L.t[i];
      if(hit) matchCount++;
      if(goalEls[i]) goalEls[i].classList.toggle('hit',hit);
    }
    if(stepsEl){
      stepsEl.textContent='Steps '+moves+' · Best '+L.par;
      stepsEl.classList.toggle('over',moves>L.par);
    }
    if(goalHitEl) goalHitEl.textContent=matchCount+'/4';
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
      for(let step=1;step<=4;step++){
        const k=(i+step)%4;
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
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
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
    return bfsTo(goal,true,DICT)||bfsTo(goal,false,fullDict());
  }

  /* native tile focus: clear text to show placeholder letter faintly & pop phone keyboard without redrawing DOM */
  el.onfocusin=e=>{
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
  };

  el.onfocusout=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp) return;
    const i=+inp.dataset.i;
    if(sel===i) sel=-1;
    if(inp.isConnected && (!pending||pending.i!==i)) inp.value=cur[i];
    syncFocusVisuals();
  };

  /* native system keyboard input (iOS, Android Gboard, Desktop) */
  el.oninput=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||gPaused) return;
    if(checking){ cancelVerify(); }
    const i=+inp.dataset.i;
    const letters=String(inp.value||'').toUpperCase().replace(/[^A-Z]/g,'');
    if(!letters){ inp.value=''; return; }
    /* if a player swipes/pastes a full 4-letter word differing by 1 letter, apply that exact slot change */
    if(letters.length===4){
      let diffIdx=-1, diffs=0;
      for(let k=0;k<4;k++){ if(letters[k]!==cur[k]){ diffIdx=k; diffs++; } }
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
      const nextI=(i+(e.key==='ArrowRight'?1:3))%4;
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
