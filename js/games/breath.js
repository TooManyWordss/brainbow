'use strict';
/* Steady Breath — press and hold while you breathe in (and hold), let go while you breathe out.
   The closer you stay to the rhythm, the higher the score. On harder levels the guide fades and you keep time yourself. */
IMPL.breath=function(el){
  /* seconds for in / hold / out, number of breaths, which breath the guide fades from (0 = never) */
  const CFG=byDiff([{i:3,h:0,o:3,n:3,fade:0},{i:4,h:0,o:4,n:4,fade:0},{i:4,h:2,o:5,n:4,fade:0},{i:4,h:4,o:4,n:4,fade:3},{i:4,h:5,o:6,n:4,fade:2}]);
  const phases=[]; for(let c=0;c<CFG.n;c++){ phases.push(['in',CFG.i,c]); if(CFG.h) phases.push(['hold',CFG.h,c]); phases.push(['out',CFG.o,c]); }
  const total=phases.reduce((a,p)=>a+p[1],0)*1000;
  const ses=gSession;
  let pointerHeld=false, keyHeld=false, t0=0, lastMs=0, raf=0, good=0, all=0, running=false, started=false;
  let ringEl=null, padEl=null, lblEl=null, prEl=null, pillEl=null, stEl=null;

  const isPressed=()=>pointerHeld||keyHeld;
  function syncHeld(){
    if(padEl) padEl.classList.toggle('held',isPressed());
  }
  function releaseAll(){
    pointerHeld=false; keyHeld=false;
    if(padEl) padEl.classList.remove('held','sync');
  }

  function draw(state){
    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill num" id="brpill">Breath 1 / '+CFG.n+'</span>'+
        '<span class="gpill" id="brstate">'+(state==='idle'?'Ready':'Get ready')+'</span>'+
      '</div>'+
      '<div class="breathbox" id="brbox"><div class="bring" id="bring"></div><button class="bpad" id="bpad" aria-label="Hold while breathing in">'+(state==='idle'?'Start':'<span id="blbl">Get ready</span>')+'</button></div>'+
      '<div class="prog"><i id="brprog" style="width:0%"></i></div></div>';
    ringEl=$('#bring'); padEl=$('#bpad'); lblEl=$('#blbl'); prEl=$('#brprog'); pillEl=$('#brpill'); stEl=$('#brstate');
    if(ringEl){
      ringEl.style.transition='none';
      ringEl.style.transform='scale(0.45)';
    }
    syncHeld();
  }

  function phaseAt(ms){ let acc=0; for(const p of phases){ if(ms<acc+p[1]*1000) return {p,into:ms-acc}; acc+=p[1]*1000; } return null; }

  function cleanup(){
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown',onKeyDown);
    document.removeEventListener('keyup',onKeyUp);
    window.removeEventListener('blur',onBlur);
  }

  function loop(){
    if(ses!==gSession){ cleanup(); return; }
    if(!running) return;
    if(gPaused){
      if(isPressed()) releaseAll();
      raf=requestAnimationFrame(loop);
      return;
    }
    const ms=gNow()-t0;
    if(ms>=total){
      running=false;
      releaseAll();
      cleanup();
      if(prEl) prEl.style.width='100%';
      const sc=Math.round(good/Math.max(1,all)*100);
      showResult(sc,sc+'% of the time in rhythm');
      return;
    }
    const dt=Math.max(0,Math.min(100,ms-lastMs));
    lastMs=ms;
    const {p,into}=phaseAt(ms), k=into/(p[1]*1000), fade=!!(CFG.fade&&p[2]>=CFG.fade-1);
    const size=p[0]==='in'?.45+.55*k:p[0]==='hold'?1:1-.55*k;
    if(ringEl){ ringEl.style.transform='scale('+size.toFixed(4)+')'; ringEl.style.opacity=fade?.12:1; }
    if(lblEl) lblEl.textContent=fade?'…':p[0]==='in'?'Breathe in':p[0]==='hold'?'Hold':'Breathe out';
    if(pillEl) pillEl.textContent='Breath '+(p[2]+1)+' / '+CFG.n;
    if(stEl){
      stEl.textContent=fade?'Keep the rhythm':(p[0]==='out'?'Release':'Hold');
      stEl.className='gpill'+(fade?'':(p[0]==='out'?'':' gold'));
    }
    if(prEl) prEl.style.width=(ms/total*100).toFixed(2)+'%';
    const want=p[0]!=='out', pressed=isPressed();
    if(padEl) padEl.classList.toggle('sync',!fade&&pressed===want);
    /* allow a short moment to react after each change */
    if(into>350&&dt>0){ all+=dt; if(pressed===want) good+=dt; }
    raf=requestAnimationFrame(loop);
  }

  function begin(){
    draw('run');
    [3,2,1].forEach((n,i)=>gLater(()=>{ if(lblEl) lblEl.textContent=n; tone(440,.06); },i*480));
    gLater(()=>{
      if(ses!==gSession) return;
      t0=gNow(); lastMs=0; running=true;
      raf=requestAnimationFrame(loop);
    },1450);
  }

  el.onpointerdown=e=>{
    if(e.button>0||!e.isPrimary||gPaused) return;
    if(!e.target.closest('#brbox')) return;
    e.preventDefault();
    if(!started){ started=true; begin(); return; }
    holdPointer(el,e.pointerId);
    pointerHeld=true;
    syncHeld();
  };
  const up=()=>{ pointerHeld=false; syncHeld(); };
  el.onpointerup=up; el.onpointercancel=up;

  function onBlur(){
    if(ses!==gSession){ cleanup(); return; }
    releaseAll();
  }
  function onKeyDown(e){
    if(ses!==gSession){ cleanup(); return; }
    if(gPaused||e.repeat) return;
    if(!started&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); started=true; begin(); return; }
    if(started&&e.key===' '){ e.preventDefault(); keyHeld=true; syncHeld(); }
  }
  function onKeyUp(e){
    if(ses!==gSession){ cleanup(); return; }
    if(e.key===' '){ keyHeld=false; syncHeld(); }
  }
  window.addEventListener('blur',onBlur);
  document.addEventListener('keydown',onKeyDown);
  document.addEventListener('keyup',onKeyUp);

  gHint(()=>'Hold while the circle grows'+(CFG.h?' and pauses':'')+', let go while it shrinks');
  draw('idle');
};
