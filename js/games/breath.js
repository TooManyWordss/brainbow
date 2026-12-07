'use strict';
/* Steady Breath — press and hold while you breathe in (and hold), let go while you breathe out.
   The closer you stay to the rhythm, the higher the score. On harder levels the guide fades and you keep time yourself. */
IMPL.breath=function(el){
  /* seconds for in / hold / out, number of breaths, which breath the guide fades from (0 = never) */
  const CFG=byDiff([{i:3,h:0,o:3,n:3,fade:0},{i:4,h:0,o:4,n:4,fade:0},{i:4,h:2,o:5,n:4,fade:0},{i:4,h:4,o:4,n:4,fade:3},{i:4,h:5,o:6,n:4,fade:2}]);
  const phases=[]; for(let c=0;c<CFG.n;c++){ phases.push(['in',CFG.i,c]); if(CFG.h) phases.push(['hold',CFG.h,c]); phases.push(['out',CFG.o,c]); }
  const total=phases.reduce((a,p)=>a+p[1],0)*1000;
  let pressed=false, t0=0, timer=null, good=0, all=0, running=false, started=false;
  function draw(state){
    el.innerHTML='<div class="gwrap"><div class="gstatus"><span class="gstat">'+CFG.i+(CFG.h?' · '+CFG.h:'')+' · '+CFG.o+' rhythm</span><span class="gstat num" id="brsc">'+(all?Math.round(good/all*100):0)+'% in time</span></div>'+
      '<div class="ghint">Hold the circle while you <b>breathe in</b>'+(CFG.h?' and <b>hold</b>':'')+', let go while you <b>breathe out</b>.'+(CFG.fade?' After a few breaths the guide fades — keep the rhythm yourself.':'')+'</div>'+
      '<div class="breathbox"><div class="bring" id="bring"></div><button class="bpad" id="bpad" aria-label="Hold while breathing in">'+(state==='idle'?'Start':'<span id="blbl">Get ready</span>')+'</button></div>'+
      '<div class="prog"><i id="brprog" style="width:0%"></i></div>'+gMsg('')+gBar()+'</div>';
  }
  function phaseAt(ms){ let acc=0; for(const p of phases){ if(ms<acc+p[1]*1000) return {p,into:ms-acc}; acc+=p[1]*1000; } return null; }
  function tick(){
    if(gPaused) return;
    const ms=gNow()-t0, ring=$('#bring'), lbl=$('#blbl'), pr=$('#brprog');
    if(ms>=total){ clearInterval(timer); running=false; const sc=Math.round(good/Math.max(1,all)*100); showResult(sc,sc+'% of the time in rhythm'); return; }
    const {p,into}=phaseAt(ms), k=into/(p[1]*1000), fade=CFG.fade&&p[2]>=CFG.fade-1;
    const size=p[0]==='in'?.45+.55*k:p[0]==='hold'?1:1-.55*k;
    if(ring){ ring.style.transform='scale('+size.toFixed(3)+')'; ring.style.opacity=fade?(.12):1; }
    if(lbl) lbl.textContent=fade?'…':p[0]==='in'?'Breathe in':p[0]==='hold'?'Hold':'Breathe out';
    if(pr) pr.style.width=(ms/total*100)+'%';
    /* allow a short moment to react after each change */
    if(into>350){ all++; const want=p[0]!=='out'; if(pressed===want) good++; }
    const sc=$('#brsc'); if(sc) sc.textContent=Math.round(good/Math.max(1,all)*100)+'% in time';
  }
  function begin(){ draw('run'); [3,2,1].forEach((n,i)=>gLater(()=>{ const l=$('#blbl'); if(l) l.textContent=n; tone(440,.06); },i*700));
    gLater(()=>{ t0=gNow(); running=true; const s=gSession; timer=setInterval(()=>{ if(s!==gSession){ clearInterval(timer); return; } tick(); },100); },2100); }
  const down=e=>{ const b=e.target.closest('#bpad'); if(!b) return; e.preventDefault(); if(!started){ started=true; begin(); return; } pressed=true; b.classList.add('held'); };
  const up=()=>{ pressed=false; const b=$('#bpad'); if(b) b.classList.remove('held'); };
  el.onpointerdown=down; el.onpointerup=up; el.onpointercancel=up; el.onpointerleave=up;
  gHint(()=>'Breathe slowly with the circle: hold while it grows'+(CFG.h?' and while it stays big':'')+', let go while it shrinks');
  draw('idle');
};
