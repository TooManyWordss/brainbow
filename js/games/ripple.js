'use strict';
/* Word Ripple — change one letter at a time to climb from the start word to the target.
   Uses native editable letter tiles (opens the phone's system keyboard) and Brainbow's
   5,470+ built-in + live multi-book online learning dictionary (WORD_DICT). */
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
  /* ladders are generated from familiar words (DICT) so goals are always recognizable and par is fair,
     while any real English word in WORD_DICT (5,470+ offline + live multi-book online dictionaries) is accepted mid-climb */
  const [lo,hi]=byDiff([[2,3],[3,4],[5,6],[7,8],[9,12]]);
  function makeLadders(n){
    const words=[...DICT], out=[];
    for(let tries=0;out.length<n&&tries<400;tries++){
      const f=pick(words), d=new Map([[f,0]]), q=[f];
      for(let qi=0;qi<q.length;qi++){ const w=q[qi]; /* index, not shift(): O(1) per step */ if(d.get(w)>=hi) continue;
        for(let i=0;i<w.length;i++) for(const ch of ABC){ const x=w.slice(0,i)+ch+w.slice(i+1); if(!d.has(x)&&DICT.has(x)){ d.set(x,d.get(w)+1); q.push(x); } } }
      const ok=[...d].filter(([w,k])=>k>=lo&&k<=hi&&!out.some(l=>l.f===f||l.t===w));
      if(ok.length){ const [t,k]=pick(ok); out.push({f,t,par:k}); } }
    if(out.length<n){
      for(let tries=0;out.length<n&&tries<200;tries++){
        const f=pick(words), d=new Map([[f,0]]), q=[f];
        for(let qi=0;qi<q.length;qi++){ const w=q[qi]; if(d.get(w)>=12) continue;
          for(let i=0;i<w.length;i++) for(const ch of ABC){ const x=w.slice(0,i)+ch+w.slice(i+1); if(!d.has(x)&&DICT.has(x)){ d.set(x,d.get(w)+1); q.push(x); } } }
        const ok=[...d].filter(([w,k])=>k>=2&&!out.some(l=>l.f===f||l.t===w));
        if(ok.length){ const [t,k]=pick(ok); out.push({f,t,par:k}); }
      }
    }
    const fallbacks=[{f:'COLD',t:'WARM',par:4},{f:'HEAD',t:'TALL',par:4},{f:'GAME',t:'HARD',par:4}];
    for(const fb of fallbacks){ if(out.length>=n) break; if(!out.some(l=>l.f===fb.f&&l.t===fb.t)) out.push(fb); }
    return out;
  }
  const ladders=makeLadders(3);
  let li=0,cur,moves,sel=-1,total=0,trail,flipI=-1,bad=false,busy=false,checking=false,pending=null,skipArm=false,reqId=0;

  function tipText(){
    if(checking) return 'Checking dictionaries…';
    if(sel>=0) return 'Type a new letter for tile '+(sel+1);
    return 'Tap any tile to type with your keyboard';
  }

  function syncFocusVisuals(){
    const tiles=el.querySelectorAll('.wtile');
    tiles.forEach(inp=>{
      const idx=+inp.dataset.i;
      const active=idx===sel;
      inp.classList.toggle('sel',active);
      if(!active && !pending && inp.value!==cur[idx]) inp.value=cur[idx];
    });
    const tip=$('#wrtip');
    if(tip) tip.textContent=tipText();
  }

  function focusTile(idx){
    const t=el.querySelector('.wtile[data-i="'+idx+'"]');
    if(t&&!t.disabled){
      sel=idx;
      t.focus({preventScroll:true});
      t.value='';
      syncFocusVisuals();
    }
  }

  function draw(msg,kind){
    const L=ladders[li];
    const matchCount=cur.split('').filter((c,i)=>c===L.t[i]).length;
    pips(li,ladders.length);
    el.innerHTML='<div class="gwrap wrwrap">'+
      '<div class="wrmeta">'+
        '<span class="wrpill num">Ladder '+(li+1)+' / '+ladders.length+'</span>'+
        '<span class="wrpill num'+(moves>L.par?' over':'')+'">Steps '+moves+' · Par '+L.par+'</span>'+
      '</div>'+
      '<div class="wrgoal" aria-label="Target word '+L.t+'">'+
        '<span class="wrg-lbl">GOAL</span>'+
        '<div class="goalrow">'+L.t.split('').map((c,i)=>'<span class="g'+(cur[i]===c?' hit':'')+'">'+c+'</span>').join('')+'</div>'+
        '<span class="wrg-hit num">'+matchCount+'/4</span>'+
      '</div>'+
      (trail.length>1?'<div class="ladder" aria-label="Word trail">'+trail.map((w,i)=>{
        const arr=i?'<span class="arr" aria-hidden="true">→</span>':'';
        if(i<trail.length-1) return arr+'<button type="button" class="rung rung-btn" data-jump="'+i+'"'+(busy||checking?' disabled':'')+' aria-label="Jump back to '+w+'">'+w+'</button>';
        return arr+'<span class="rung cur'+(i>0?' a-pop':'')+'">'+w+'</span>';
      }).join('')+'</div>':'')+
      '<div class="wrcard">'+
        '<div class="wordrow'+(bad?' shake':'')+'">'+cur.split('').map((c,i)=>{
          const isPend=pending&&pending.i===i;
          const shown=isPend?pending.ch:c;
          return '<input class="tac wtile'+(c===L.t[i]&&!isPend?' match':'')+(i===sel?' sel':'')+(isPend?' checking':'')+(i===flipI?' a-flip':'')+'"'+
            ' type="text" inputmode="text" maxlength="4" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"'+
            ' data-i="'+i+'" value="'+shown+'" placeholder="'+c+'"'+(busy||checking?' disabled':'')+
            ' aria-label="Letter '+(i+1)+', '+c+'. Tap to change">';
        }).join('')+'</div>'+
        '<div class="wrtip" id="wrtip">'+esc(tipText())+'</div>'+
      '</div>'+
      gMsg(msg,kind)+
      gBar([['undo','Undo',trail.length<=1||busy||checking],['reset','Restart',trail.length<=1||busy]],[['skip',skipArm?'Skip? Tap again':'Skip',busy]])+
    '</div>';
    flipI=-1; bad=false;
  }

  function start(){ reqId++; cur=ladders[li].f; moves=0; sel=-1; trail=[cur]; busy=false; checking=false; pending=null; skipArm=false; draw(); }
  function next(rs){ reqId++; checking=false; pending=null; skipArm=false; total+=rs; li++; if(li<ladders.length) start(); else showResult(Math.min(100,total)); }
  function undo(refocusIdx){
    if(busy||checking||trail.length<=1) return;
    reqId++;
    skipArm=false;
    pending=null;
    trail.pop();
    cur=trail[trail.length-1];
    moves=Math.max(0,moves-1);
    sel=-1;
    sfx('tap');
    draw();
    if(refocusIdx>=0) focusTile(refocusIdx);
  }
  function jumpTo(idx){
    if(busy||checking||idx<0||idx>=trail.length-1) return;
    reqId++;
    skipArm=false;
    pending=null;
    trail=trail.slice(0,idx+1);
    cur=trail[trail.length-1];
    moves=idx;
    sel=-1;
    sfx('tap');
    draw();
  }

  function commitMove(i,cand,learnedMsg){
    flipI=i; cur=cand; moves++; sel=-1; pending=null; skipArm=false; trail.push(cur);
    const L=ladders[li];
    if(cur===L.t){
      const pts=Math.max(12,34-8*Math.max(0,moves-L.par));
      busy=true; draw('Reached '+L.t+'!','ok');
      gLater(()=>stageClear(moves<=L.par?'Perfect ladder!':'Ladder climbed','+'+pts+' pts',()=>next(pts)),380);
      return;
    }
    sfx('tap');
    if(learnedMsg) draw(learnedMsg,'ok');
    else draw();
    if(isFine()){
      let nextI=-1;
      for(let step=1;step<=4;step++){
        const k=(i+step)%4;
        if(cur[k]!==L.t[k]){ nextI=k; break; }
      }
      focusTile(nextI>=0?nextI:i);
    }
  }

  function setLetter(i,ch){
    if(busy||checking) return;
    skipArm=false;
    const cand=cur.slice(0,i)+ch+cur.slice(i+1);
    if(cand===cur){ sel=-1; draw(); return; }
    if(hasWord(cand)){ commitMove(i,cand); return; }
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true; pending={i,ch}; sel=-1;
      const rid=++reqId, ses=gSession;
      draw('Checking dictionaries for '+cand+'…','');
      WORD_DICT.verify(cand).then(res=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false; pending=null;
        if(res&&res.valid){
          const d=shortDef(res.def);
          const note=res.learned?('Learned '+cand+(d?' — '+safeText(d):'!')):'';
          commitMove(i,cand,note);
        } else {
          sel=i; bad=true; sfx('bad');
          draw(cand+(res&&res.offline?' isn’t in the offline dictionary':' isn’t in the dictionary'),'bad');
          focusTile(i);
        }
      });
      return;
    }
    sel=i; bad=true; sfx('bad'); draw(cand+' isn’t in the word list','bad');
    focusTile(i);
  }

  /* shortest ladder from the current word, for hints (prefers familiar words, falls back to full + learned dictionary) */
  function bfsTo(goal,wordSet){
    const prev=new Map([[cur,null]]), q=[cur];
    for(let qi=0;qi<q.length;qi++){ const w=q[qi]; if(w===goal) break;
      for(let i=0;i<w.length;i++) for(const ch of ABC){ const n=w.slice(0,i)+ch+w.slice(i+1);
        if(!prev.has(n)&&wordSet.has(n)){ prev.set(n,w); q.push(n); } } }
    if(!prev.has(goal)) return null;
    const path=[]; for(let w=goal;w;w=prev.get(w)) path.unshift(w); return path;
  }
  function solve(){
    const goal=ladders[li].t;
    return bfsTo(goal,DICT)||bfsTo(goal,fullDict());
  }

  /* native tile focus: clear text to show placeholder letter faintly & pop phone keyboard immediately without redrawing DOM */
  el.onfocusin=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||checking) return;
    if(skipArm){
      skipArm=false;
      const sb=el.querySelector('[data-r="skip"]');
      if(sb) sb.textContent='Skip';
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
    if(inp.isConnected && !pending) inp.value=cur[i];
    syncFocusVisuals();
  };

  /* native system keyboard input (iOS, Android Gboard, Desktop) */
  el.oninput=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||checking) return;
    const i=+inp.dataset.i;
    const letters=String(inp.value||'').toUpperCase().replace(/[^A-Z]/g,'');
    if(!letters){ inp.value=''; return; }
    /* if a player swipes/pastes a full 4-letter word differing by 1 letter, apply that exact slot change */
    if(letters.length===4){
      let diffIdx=-1, diffs=0;
      for(let k=0;k<4;k++){ if(letters[k]!==cur[k]){ diffIdx=k; diffs++; } }
      if(diffs===1){ setLetter(diffIdx,letters[diffIdx]); return; }
      if(diffs===0){ inp.value=cur[i]; inp.blur(); return; }
    }
    const ch=letters[letters.length-1];
    inp.value=ch;
    if(ch===cur[i]){ inp.blur(); return; }
    setLetter(i,ch);
  };

  el.onkeydown=e=>{
    const inp=e.target.closest('.wtile');
    if(!inp||busy||checking) return;
    const i=+inp.dataset.i;
    if(e.key==='Backspace'&&!inp.value){
      if(trail.length>1){ e.preventDefault(); undo(isFine()?i:-1); }
      return;
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      const nextI=(i+(e.key==='ArrowRight'?1:3))%4;
      const target=el.querySelector('.wtile[data-i="'+nextI+'"]');
      if(target) target.focus();
      return;
    }
    if(e.key==='Escape'||e.key==='Enter'){
      e.preventDefault();
      e.stopPropagation();
      inp.blur();
    }
  };

  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||busy) return;
    if(b.dataset.jump!=null){ jumpTo(+b.dataset.jump); return; }
    if(b.dataset.r==='undo'){ undo(); return; }
    if(b.dataset.r==='reset'){ start(); return; }
    if(b.dataset.r==='skip'){
      if(!skipArm){
        skipArm=true; sfx('tap');
        draw('Tap Skip again to forfeit this ladder (0 pts)','');
        return;
      }
      skipArm=false; next(0); return;
    }
  };

  gHint(()=>{
    if(busy||checking) return null;
    const p=solve(); if(!p||p.length<2) return 'No ladder from here — try Undo or Restart';
    const n=p[1]; const i=[...n].findIndex((c,k)=>c!==cur[k]);
    return ()=>{ skipArm=false; sel=-1; draw(); hintShow(el,'Change letter '+(i+1)+' to '+n[i]+' → '+n+' ('+(p.length-1)+' to go)','.wtile[data-i="'+i+'"]'); };
  });

  start();
};
