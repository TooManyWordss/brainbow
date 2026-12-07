'use strict';
/* Beat Keeper — four clicks count you in; keep tapping on the beat. On harder levels the clicks stop and you keep time alone. */
IMPL.beat=function(el){
  /* beats per minute, beats to tap, whether the click keeps playing while you tap, rounds */
  const CFG=byDiff([{bpm:80,n:8,click:true,r:2},{bpm:96,n:8,click:true,r:3},{bpm:100,n:8,click:false,r:3},{bpm:116,n:10,click:false,r:3},{bpm:132,n:12,click:false,r:3}]);
  let ri=0,scores=[],taps=[],t0=0,running=false,iv=0,started=false;
  function draw(msg,kind){
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+CFG.bpm+' bpm</span></div>'+
      '<div class="ghint">Listen to 4 count-in clicks, then tap the pad on every beat — '+CFG.n+' taps.'+(CFG.click?'':' The clicks stop after the count-in: keep the beat in your head.')+'</div>'+
      '<button class="beatpad" id="beatpad" aria-label="Tap on the beat"><span class="bdot" id="bdot"></span><span class="blab" id="blab">'+(running?'':'Start')+'</span></button>'+
      '<div class="seqdots" id="bdots">'+Array.from({length:CFG.n},(_,i)=>'<i class="'+(i<taps.length?'done':'')+'"></i>').join('')+'</div>'+gMsg(msg,kind)+'</div>';
  }
  function pulse(strong){ const d=$('#bdot'); if(d){ d.classList.remove('p'); void d.offsetWidth; d.classList.add('p'); } tone(strong?1000:760,.05); }
  function startRound(){
    running=true; taps=[]; iv=60000/CFG.bpm; draw(); const lab=$('#blab'); if(lab) lab.textContent='Listen…';
    for(let i=0;i<4;i++) gLater(()=>{ pulse(i===0); const l=$('#blab'); if(l) l.textContent=4-i; },i*iv);
    t0=Date.now()+4*iv; /* beat k of the tapping part lands at t0 + k*iv */
    if(CFG.click) for(let k=0;k<CFG.n;k++) gLater(()=>pulse(false),4*iv+k*iv);
    gLater(()=>{ const l=$('#blab'); if(l) l.textContent='Tap!'; },4*iv-120);
    gLater(()=>{ if(running) endRound(); },4*iv+CFG.n*iv+iv*.8);
  }
  function endRound(){
    running=false;
    /* each tap is matched to its nearest beat; error as a share of one beat */
    const errs=[]; const used=new Set();
    taps.forEach(t=>{ const k=Math.round((t-t0)/iv); if(k<0||k>=CFG.n||used.has(k)) return; used.add(k); errs.push(Math.abs(t-(t0+k*iv))/iv); });
    const hitShare=used.size/CFG.n, avg=errs.length?errs.reduce((a,b)=>a+b,0)/errs.length:1;
    const sc=Math.round(Math.max(0,hitShare*(1-Math.min(1,avg*2.2)))*100); scores.push(sc);
    const ms=Math.round(avg*iv);
    draw('Round score '+sc+' · '+(errs.length?'about '+ms+' ms off the beat on average':'no taps on the beat'),sc>=60?'ok':'bad');
    gLater(()=>{ ri++; if(ri<CFG.r){ taps=[]; draw('Next round…'); gLater(startRound,900); } else showResult(Math.round(scores.reduce((a,b)=>a+b,0)/scores.length),'Average timing score across '+CFG.r+' rounds'); },1900);
  }
  el.onpointerdown=e=>{ const p=e.target.closest('#beatpad'); if(!p) return; e.preventDefault();
    if(!started){ started=true; startRound(); return; }
    if(!running) return; const now=Date.now(); if(now<t0-iv*.5) return;
    taps.push(now); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit');
    const dots=el.querySelectorAll('#bdots i'); if(dots[taps.length-1]) dots[taps.length-1].classList.add('done'); };
  gHint(()=>'Nod your head or tap your foot with the count-in, then keep that same swing going');
  draw();
};
