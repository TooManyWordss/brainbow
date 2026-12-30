'use strict';
/* Tap Trail — glance at the target numbers & rule on a mixed grid, count down, then hunt them across a randomized shifting board with decoys. */
(function(){
  const makeTrail=lv=>{
    if(lv===0){
      /* Easy — already demands real mental tracking + decoys + mid-run shuffles */
      return pick([
        ()=>{
          const targets=[]; for(let i=0;i<6;i++){ targets.push(String(i+1),String.fromCharCode(65+i)); }
          const decoys=['7','8','G','H'];
          return {c:4,targets,decoys,rule:'1 → A → 2 → B … 6 → F',lookSec:3.0,shuf:4,k:1.35};
        },
        ()=>{
          const targets=Array.from({length:12},(_,i)=>String((12-i)*2));
          const decoys=shuffle([23,21,19,17,15,13,11,9,7,5,3]).slice(0,4).map(String);
          return {c:4,targets,decoys,rule:'Even ↓ (24 → 22 → 20 … 2)',lookSec:3.0,shuf:4,k:1.35};
        },
        ()=>{
          const targets=Array.from({length:12},(_,i)=>String((i+1)*3));
          const decoys=shuffle([4,7,10,14,17,20,22,25,29,32,35]).slice(0,4).map(String);
          return {c:4,targets,decoys,rule:'×3 ↑ (3 → 6 → 9 … 36)',lookSec:3.0,shuf:4,k:1.35};
        }
      ])();
    }
    if(lv===1){
      /* Medium — 5×4 dual-track or zig-zag with 6 close decoys, shuffles every 3 taps */
      return pick([
        ()=>{
          const targets=[]; for(let i=0;i<7;i++){ targets.push(String(i+1),String.fromCharCode(71-i)); }
          const decoys=['8','9','10','H','I','J'];
          return {c:5,targets,decoys,rule:'1 → G → 2 → F … 7 → A',lookSec:3.2,shuf:3,k:1.55};
        },
        ()=>{
          const targets=Array.from({length:14},(_,i)=>String((14-i)*3));
          const decoys=shuffle([41,38,34,31,28,25,22,19,16,13,10,7,4]).slice(0,6).map(String);
          return {c:5,targets,decoys,rule:'×3 ↓ (42 → 39 → 36 … 3)',lookSec:3.2,shuf:3,k:1.55};
        },
        ()=>{
          const targets=[]; for(let i=0;i<7;i++){ targets.push(String(1+i*2),String(27-i*2)); }
          const decoys=shuffle([2,4,6,8,10,12,14,16,18,20,22,24,26]).slice(0,6).map(String);
          return {c:5,targets,decoys,rule:'Odds Inward (1 → 27 → 3 → 25 …)',lookSec:3.2,shuf:3,k:1.55};
        }
      ])();
    }
    if(lv===2){
      /* Hard — 5×5 compound dual-track with 9 sneaky decoys, shuffles every 3 taps */
      return pick([
        ()=>{
          const targets=[]; for(let i=0;i<8;i++){ targets.push(String((8-i)*3),String.fromCharCode(65+i)); }
          const decoys=['23','20','17','14','11','8','I','J','K'];
          return {c:5,targets,decoys,rule:'24 → A → 21 → B … 3 → H',lookSec:3.5,shuf:3,k:1.8};
        },
        ()=>{
          const targets=[]; for(let i=0;i<8;i++){ targets.push(String(i+1),String.fromCharCode(72-i)); }
          const decoys=['9','10','11','12','I','J','K','L','M'];
          return {c:5,targets,decoys,rule:'1 → H → 2 → G … 8 → A',lookSec:3.5,shuf:3,k:1.8};
        },
        ()=>{
          const targets=[]; for(let i=0;i<8;i++){ targets.push(String((i+1)*2),String((16-i)*2)); }
          const decoys=shuffle([3,5,7,9,11,13,15,17,19,21,23,25,27,29,31]).slice(0,9).map(String);
          return {c:5,targets,decoys,rule:'Evens Inward (2 → 32 → 4 → 30 …)',lookSec:3.5,shuf:3,k:1.8};
        }
      ])();
    }
    if(lv===3){
      /* Super Hard — 5×5 with 18 targets, 7 close decoys, shuffles every 2 taps */
      return pick([
        ()=>{
          const targets=[]; for(let i=0;i<9;i++){ targets.push(String((9-i)*2),String.fromCharCode(65+i)); }
          const decoys=['19','17','13','7','J','K','L'];
          return {c:5,targets,decoys,rule:'18 → A → 16 → B … 2 → I',lookSec:3.5,shuf:2,k:2.05};
        },
        ()=>{
          const targets=[]; for(let i=0;i<9;i++){ targets.push(String(1+i*2),String.fromCharCode(73-i)); }
          const decoys=['2','6','10','14','J','K','L'];
          return {c:5,targets,decoys,rule:'1 → I → 3 → H … 17 → A',lookSec:3.5,shuf:2,k:2.05};
        }
      ])();
    }
    /* Omega — 5×5 with 20 targets, 5 ultra-close decoys, reshuffles after every tap */
    return pick([
      ()=>{
        const targets=[]; for(let i=0;i<10;i++){ targets.push(String((10-i)*3),String.fromCharCode(65+i*2)); }
        const decoys=['28','19','11','B','H'];
        return {c:5,targets,decoys,rule:'30 → A → 27 → C → 24 → E … 3 → S',lookSec:3.5,shuf:1,k:2.3};
      },
      ()=>{
        const targets=[]; for(let i=0;i<10;i++){ targets.push(String((10-i)*2),String.fromCharCode(74-i)); }
        const decoys=['19','15','9','K','L'];
        return {c:5,targets,decoys,rule:'20 → J → 18 → I … 2 → A',lookSec:3.5,shuf:1,k:2.3};
      }
    ])();
  };

  GEN.trail=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const t=makeTrail(lvl);
    const total=t.targets.length+t.decoys.length;
    const order=shuffle(Array.from({length:total},(_,i)=>i));
    return {
      c:t.c,
      targets:t.targets.slice(),
      decoys:t.decoys.slice(),
      rule:t.rule,
      lookSec:t.lookSec,
      shuf:t.shuf,
      k:t.k,
      order
    };
  };

  IMPL.trail=function(el,preset){
    const CFG=preset&&Array.isArray(preset.targets)&&Array.isArray(preset.decoys)
      ? {
          c:preset.c||4,
          targets:preset.targets.slice(),
          decoys:preset.decoys.slice(),
          rule:preset.rule||'',
          lookSec:preset.lookSec||3.0,
          shuf:preset.shuf||3,
          k:preset.k||1.5,
          order:Array.isArray(preset.order)?preset.order.slice():null
        }
      : GEN.trail(diffLv());
    const N=CFG.targets.length;
    /* build combined tile objects: idx >= 0 is target order, idx = -1 is decoy */
    const ITEMS=CFG.targets.map((lbl,i)=>({id:'t'+i,lbl,idx:i,decoy:false}))
      .concat(CFG.decoys.map((lbl,i)=>({id:'d'+i,lbl,idx:-1,decoy:true})));

    /* shuffle immediately for the glance preview so targets & decoys are already interspersed */
    const ses=gSession;
    let phase='look'; /* 'look' | 'count' | 'run' */
    let slots=(CFG.order&&CFG.order.length===ITEMS.length)
      ? CFG.order.map(i=>ITEMS[i]).filter(Boolean)
      : shuffle(ITEMS);
    if(slots.length!==ITEMS.length) slots=shuffle(ITEMS);
    let next=0, t0=0, penal=0, wrongN=0, shufCount=0, untilShuf=CFG.shuf, lastShufAt=0;
    let timerI=null, lookTok=0, flashMsg='', flashKind='', lastClockStr='';
    let countSpanEl=null, clockEl=null, lastEl=null, cntEl=null, shufEl=null, progEl=null, msgEl=null, tileBtns=[];

    function shuffleDifferent(list){
      const prevIds=list.map(x=>x.id).join(',');
      let out=shuffle(list);
      for(let tries=0;tries<4 && out.map(x=>x.id).join(',')===prevIds;tries++) out=shuffle(list);
      return out;
    }

    function shufLabel(){
      return untilShuf===1?'Next tap shuffles!':'Shuffle in '+untilShuf;
    }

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
        body='<div class="tphase"><span class="gpill num">Targets <b>'+N+'</b></span><span class="gpill num">Decoys <b>'+CFG.decoys.length+'</b></span></div>'+
          '<div class="prog moodclock"><i style="animation-duration:'+CFG.lookSec+'s"></i></div>'+
          renderGrid('look')+
          '<button class="btn primary" data-r="skip">Randomize now</button>';
      } else if(phase==='count'){
        body='<div class="tcountwrap">'+renderGrid('count')+
          '<div class="tcountovl"><span class="a-pop">'+countN+'</span></div></div>';
      } else {
        lastClockStr=((gNow()-t0)/1000+penal).toFixed(1)+'s';
        body='<div class="tclockrow">'+
            '<div class="clock num" id="trailclock">'+lastClockStr+'</div>'+
            '<span class="gpill num" id="traillast"'+(next?'':' hidden')+'>'+(next?'Last: '+esc(CFG.targets[next-1]):'')+'</span>'+
            '<span class="gpill num" id="trailcnt">'+next+'/'+N+'</span>'+
            '<span class="gpill num'+(untilShuf===1?' gold':'')+'" id="trailshuf">'+shufLabel()+'</span>'+
          '</div>'+
          '<div class="prog"><i id="trailprog" style="width:'+(next/N*100).toFixed(1)+'%"></i></div>'+
          renderGrid('run');
      }

      el.innerHTML='<div class="gwrap">'+
        '<div class="gcue">'+esc(CFG.rule)+'</div>'+
        body+
        gMsg(flashMsg,flashKind)+
      '</div>';
      countSpanEl=phase==='count'?el.querySelector('.tcountovl span'):null;
      clockEl=phase==='run'?$('#trailclock'):null;
      lastEl=phase==='run'?$('#traillast'):null;
      cntEl=phase==='run'?$('#trailcnt'):null;
      shufEl=phase==='run'?$('#trailshuf'):null;
      progEl=phase==='run'?$('#trailprog'):null;
      msgEl=el.querySelector('.gmsg');
      tileBtns=phase==='run'?Array.from(el.querySelectorAll('.trailgrid .tac')):[];
    }

    function tick(){
      if(gPaused||phase!=='run') return;
      const t=(gNow()-t0)/1000+penal;
      const str=t.toFixed(1)+'s';
      if(str!==lastClockStr){
        lastClockStr=str;
        if(clockEl) clockEl.textContent=str;
      }
    }

    function startCountdown(){
      if(phase!=='look') return;
      lookTok++;
      phase='count';
      flashMsg=''; flashKind='';
      draw(3);
      tone(440,.075);
      [2,1].forEach((n,i)=>gLater(()=>{
        if(phase!=='count') return;
        if(countSpanEl){
          countSpanEl.textContent=String(n);
          countSpanEl.classList.remove('a-pop');
          requestAnimationFrame(()=>{ if(ses===gSession&&phase==='count'&&countSpanEl) countSpanEl.classList.add('a-pop'); });
        }
        tone(440+(i+1)*90,.075);
      },(i+1)*330));
      gLater(()=>{
        if(phase!=='count') return;
        tone(880,.12);
        startRun();
      },990);
    }

    function skipLook(){
      if(phase!=='look') return;
      lookTok++;
      tone(880,.12);
      startRun();
    }

    function startRun(){
      phase='run';
      slots=shuffleDifferent(slots);
      next=0; penal=0; wrongN=0; shufCount=0; untilShuf=CFG.shuf; lastShufAt=gNow();
      flashMsg=''; flashKind=''; lastClockStr='';
      t0=gNow();
      draw();
      clearInterval(timerI);
      timerI=setInterval(()=>{ if(ses!==gSession){ clearInterval(timerI); timerI=null; return; } if(gPaused) return; tick(); },100);
    }

    function reshuffleRemaining(){
      /* shuffle all active (non-completed) tiles across the non-completed slots and patch tiles in place */
      const activePos=[], activeItems=[];
      for(let i=0;i<slots.length;i++){
        const it=slots[i];
        const done=!it.decoy && it.idx<next;
        if(!done){ activePos.push(i); activeItems.push(it); }
      }
      const mixed=shuffleDifferent(activeItems);
      for(let i=0;i<activePos.length;i++){
        const pos=activePos[i], item=mixed[i];
        slots[pos]=item;
        const btn=tileBtns[pos];
        if(btn){
          btn.dataset.id=item.id;
          btn.dataset.idx=String(item.idx);
          btn.textContent=item.lbl;
          btn.disabled=false;
          btn.classList.remove('done','hintglow','shake','tpop');
        }
      }
      lastShufAt=gNow();
      shufCount++;
      flashMsg='Shuffled!'; flashKind='';
      sfx('nav');
      if(shufEl){
        shufEl.textContent=shufLabel();
        shufEl.classList.toggle('gold',untilShuf===1);
      }
      if(msgEl){
        msgEl.className='gmsg';
        msgEl.innerHTML='<span class="a-fade">Shuffled!</span>';
      }
      requestAnimationFrame(()=>{
        if(ses!==gSession||phase!=='run') return;
        for(let i=0;i<activePos.length;i++){
          const btn=tileBtns[activePos[i]];
          if(btn&&!btn.disabled) btn.classList.add('tpop');
        }
      });
    }

    function handleTap(b){
      if(!b||b.disabled||gPaused) return;
      if(b.dataset.r==='skip'){ skipLook(); return; }
      if(phase==='run' && b.dataset.idx!=null){
        b.classList.remove('hintglow');
        const idx=+b.dataset.idx;
        if(idx===next){
          b.classList.add('done'); b.disabled=true;
          next++; untilShuf--;
          tone(380+next*22,.055);
          if(progEl) progEl.style.width=(next/N*100)+'%';
          if(cntEl) cntEl.textContent=next+'/'+N;
          if(lastEl){ lastEl.textContent='Last: '+CFG.targets[next-1]; lastEl.hidden=false; }
          if(msgEl && msgEl.textContent){ msgEl.className='gmsg'; msgEl.innerHTML=''; flashMsg=''; flashKind=''; }
          if(next>=N){
            clearInterval(timerI); timerI=null;
            const t=(gNow()-t0)/1000+penal;
            const speed=(95-(t/N)/CFG.k*65)/60;
            showResult(Math.max(40,100-wrongN*8),t.toFixed(1)+'s · '+wrongN+' wrong'+(shufCount?' · '+shufCount+' shuffle'+(shufCount>1?'s':''):''),speed);
            return;
          }
          if(untilShuf<=0){
            untilShuf=CFG.shuf;
            reshuffleRemaining();
          } else if(shufEl){
            shufEl.textContent=shufLabel();
            shufEl.classList.toggle('gold',untilShuf===1);
          }
        } else {
          if(gNow()-lastShufAt<180) return;
          penal+=1.5; wrongN++;
          tick();
          sfx('bad');
          if(b.classList.contains('shake')){
            b.classList.remove('shake');
            requestAnimationFrame(()=>{ if(ses===gSession&&b.isConnected) b.classList.add('shake'); });
          } else {
            b.classList.add('shake');
          }
          if(clockEl){ clockEl.classList.add('bad'); gLater(()=>{ if(clockEl) clockEl.classList.remove('bad'); },360); }
          const msg=idx===-1?'Decoy · +1.5s':'Wrong order · +1.5s';
          if(msgEl){ msgEl.className='gmsg bad'; msgEl.innerHTML='<span class="a-fade">'+msg+'</span>'; }
        }
      }
    }

    el.onpointerdown=e=>{
      if(e.button>0||gPaused) return;
      const b=e.target.closest('button'); if(!b||b.disabled) return;
      e.preventDefault();
      handleTap(b);
    };

    el.onclick=e=>{
      if(e.detail!==0||gPaused) return;
      const b=e.target.closest('button'); if(!b||b.disabled) return;
      handleTap(b);
    };

    function onKey(e){
      if(gPaused||e.repeat) return;
      if(phase==='look'&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); skipLook(); }
    }
    gOn(document,'keydown',onKey);
    gClean(()=>{ clearInterval(timerI); timerI=null; });

    gSolve(()=>({a:['Rule: '+CFG.rule,CFG.targets.join(' → ')],s:['Before the tiles move, find the first few in the order and remember where they are.'].concat(CFG.targets.map((t,i)=>'Tap '+t))}));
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
})();
