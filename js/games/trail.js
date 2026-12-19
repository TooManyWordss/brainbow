'use strict';
/* Tap Trail — study the target numbers & rule first, count down, then hunt them across a randomized shifting grid with decoys. */
IMPL.trail=function(el){
  const makeTrail=lv=>{
    if(lv===0){
      const targets=Array.from({length:12},(_,i)=>String((i+1)*2));
      const decoys=shuffle([3,5,7,9,11,13,15,17,19,21,23]).slice(0,4).map(String);
      return {c:4,targets,decoys,rule:'Even ↑ (2 → 4 → 6 … 24)',hint:'Tap even numbers from 2 to 24. Dodge the odd decoys.',lookSec:4.5,shuf:6,k:1.25};
    }
    if(lv===1){
      const targets=[]; for(let i=0;i<6;i++){ targets.push(String(i+1),String.fromCharCode(65+i)); }
      const decoys=['7','8','G','H'];
      return {c:4,targets,decoys,rule:'1 → A → 2 → B … 6 → F',hint:'Alternate numbers and letters in order. Dodge extra tiles.',lookSec:4.5,shuf:4,k:1.45};
    }
    if(lv===2){
      const targets=Array.from({length:14},(_,i)=>String((14-i)*3));
      const decoys=shuffle([41,38,34,31,28,25,22,19,16,13,10,7,4]).slice(0,6).map(String);
      return {c:5,targets,decoys,rule:'×3 ↓ (42 → 39 → 36 … 3)',hint:'Count down by 3s from 42 to 3. Dodge non-multiples.',lookSec:5,shuf:4,k:1.7};
    }
    if(lv===3){
      const targets=[]; for(let i=0;i<8;i++){ targets.push(String(i+1),String.fromCharCode(72-i)); }
      const decoys=['9','10','11','12','I','J','K','L','M'];
      return {c:5,targets,decoys,rule:'1 → H → 2 → G … 8 → A',hint:'Numbers go UP (1→8), letters go DOWN (H→A). Dodge decoys.',lookSec:5.5,shuf:3,k:1.95};
    }
    const targets=[]; for(let i=0;i<9;i++){ targets.push(String((9-i)*2),String.fromCharCode(65+i)); }
    const decoys=['19','17','13','7','J','K','L'];
    return {c:5,targets,decoys,rule:'18 → A → 16 → B … 2 → I',hint:'Even numbers go DOWN (18→2), letters go UP (A→I). Dodge decoys.',lookSec:6,shuf:3,k:2.2};
  };

  const CFG=makeTrail(diffLv());
  const N=CFG.targets.length;
  /* build combined tile objects: idx >= 0 is target order, idx = -1 is decoy */
  const ITEMS=CFG.targets.map((lbl,i)=>({id:'t'+i,lbl,idx:i,decoy:false}))
    .concat(CFG.decoys.map((lbl,i)=>({id:'d'+i,lbl,idx:-1,decoy:true})));

  let phase='look'; /* 'look' | 'count' | 'run' */
  let slots=ITEMS.slice(); /* current grid order */
  let next=0, t0=0, penal=0, wrongN=0, shufCount=0, untilShuf=CFG.shuf;
  let timerI=null, lookTok=0, flashMsg='', flashKind='';

  function renderGrid(mode){
    return '<div class="trailgrid'+(mode==='count'?' masked':'')+'" style="grid-template-columns:repeat('+CFG.c+',1fr)">'+
      slots.map(item=>{
        if(mode==='look'){
          const cls=item.decoy?' preview-decoy':' preview-target';
          const tag=item.decoy?'<small class="ttag">✕</small>':'<small class="ttag">'+(item.idx+1)+'</small>';
          return '<div class="tac tprev'+cls+'" aria-hidden="true">'+tag+'<span>'+esc(item.lbl)+'</span></div>';
        }
        if(mode==='count'){
          return '<div class="tac tmask" aria-hidden="true">?</div>';
        }
        const done=!item.decoy && item.idx<next;
        return '<button class="tac'+(done?' done':'')+'" data-id="'+item.id+'" data-idx="'+item.idx+'"'+(done?' disabled':'')+'>'+esc(item.lbl)+'</button>';
      }).join('')+
    '</div>';
  }

  function draw(countN){
    let body='';
    if(phase==='look'){
      body='<div class="prog moodclock"><i style="animation-duration:'+CFG.lookSec+'s"></i></div>'+
        renderGrid('look')+
        '<button class="btn primary" data-r="skip">Start</button>';
    } else if(phase==='count'){
      body='<div class="tcountwrap">'+renderGrid('count')+
        '<div class="tcountovl"><span class="a-pop">'+countN+'</span></div></div>';
    } else {
      body='<div class="clock num" id="trailclock">'+((gNow()-t0)/1000+penal).toFixed(1)+'s</div>'+
        '<div class="prog"><i id="trailprog" style="width:'+(next/N*100).toFixed(1)+'%"></i></div>'+
        renderGrid('run');
    }

    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">'+esc(CFG.rule)+'</div>'+
      body+
      gMsg(flashMsg,flashKind)+
    '</div>';
  }

  function tick(){
    if(gPaused||phase!=='run') return;
    const t=(gNow()-t0)/1000+penal;
    const c=$('#trailclock'); if(c) c.textContent=t.toFixed(1)+'s';
  }

  function startCountdown(){
    if(phase!=='look') return;
    lookTok++;
    phase='count';
    flashMsg=''; flashKind='';
    [3,2,1].forEach((n,i)=>gLater(()=>{
      draw(n);
      tone(440+i*90,.08);
    },i*600));
    gLater(()=>{
      tone(880,.13);
      startRun();
    },1800);
    draw(3);
  }

  function startRun(){
    phase='run';
    slots=shuffle(ITEMS);
    next=0; penal=0; wrongN=0; shufCount=0; untilShuf=CFG.shuf;
    flashMsg=''; flashKind='';
    t0=gNow();
    draw();
    const s=gSession;
    clearInterval(timerI);
    timerI=setInterval(()=>{ if(s!==gSession){ clearInterval(timerI); return; } tick(); },100);
  }

  function reshuffleRemaining(){
    /* shuffle all active (non-completed) tiles across the non-completed slots */
    const activePos=[], activeItems=[];
    for(let i=0;i<slots.length;i++){
      const it=slots[i];
      const done=!it.decoy && it.idx<next;
      if(!done){ activePos.push(i); activeItems.push(it); }
    }
    const mixed=shuffle(activeItems);
    for(let i=0;i<activePos.length;i++) slots[activePos[i]]=mixed[i];
    shufCount++;
    flashMsg=''; flashKind='';
    sfx('nav');
    draw();
    el.querySelectorAll('.trailgrid .tac:not(.done)').forEach(b=>b.classList.add('a-pop'));
  }

  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.r==='skip'){ startCountdown(); return; }
    if(phase==='run' && b.dataset.idx!=null){
      const idx=+b.dataset.idx;
      if(idx===next){
        b.classList.add('done'); b.disabled=true;
        next++; untilShuf--;
        tone(380+next*22,.055);
        const p=$('#trailprog'); if(p) p.style.width=(next/N*100)+'%';
        const cnt=$('#trailcnt'); if(cnt) cnt.textContent=next+'/'+N;
        const h=$('#trailhint'); if(h) h.textContent='Last tapped: '+CFG.targets[next-1]+' · Keep going & avoid decoys!';
        const m=el.querySelector('.gmsg.bad'); if(m){ m.className='gmsg'; m.innerHTML=''; }
        if(next>=N){
          clearInterval(timerI);
          const t=(gNow()-t0)/1000+penal;
          const sc=Math.max(40,Math.min(100,Math.round(135-(t/N)/CFG.k*65)));
          showResult(sc,t.toFixed(1)+'s · '+wrongN+' wrong'+(shufCount?' · '+shufCount+' shuffle'+(shufCount>1?'s':''):''));
          return;
        }
        if(untilShuf<=0){
          untilShuf=CFG.shuf;
          reshuffleRemaining();
        } else {
          const sh=$('#trailshuf'); if(sh) sh.textContent='Shuffle in '+untilShuf;
        }
      } else {
        penal+=1.5; wrongN++;
        sfx('bad');
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        const c=$('#trailclock'); if(c){ c.classList.add('bad'); gLater(()=>c.classList.remove('bad'),360); }
        const m=el.querySelector('.gmsg');
        if(m){ m.className='gmsg bad'; m.innerHTML='<span class="a-fade">+1.5s</span>'; }
      }
    }
  };

  gHint(()=>{
    if(phase!=='run'||next>=N) return 'Wait until the randomized board starts';
    return ()=>{
      const b=el.querySelector('[data-idx="'+next+'"]');
      if(b) b.classList.add('hintglow');
      hintShow(el,'Next tile is '+CFG.targets[next]);
    };
  });

  /* start immediately in Look phase, then auto-transition into 3-2-1 countdown & randomize */
  draw();
  const tok=++lookTok;
  gLater(()=>{ if(tok===lookTok&&phase==='look') startCountdown(); },CFG.lookSec*1000);
};
