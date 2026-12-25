'use strict';
/* ---------- audio ---------- */
let AC=null;
const soundOn=()=>!(S.prefs&&S.prefs.sound===false);
function audioCtx(){
  if(!AC){ const C=window.AudioContext||window.webkitAudioContext; if(!C) return null; try{ AC=new C(); }catch(e){ return null; } }
  if(AC.state!=='running'&&!document.hidden) AC.resume().catch(()=>{});
  return AC;
}
/* iOS/Safari only start audio inside a real user gesture, so the context is created and resumed on a
   tap or key (pointerdown alone is not a gesture for touch, hence touchend/click too). Older iOS also
   needs a sound started in that gesture: a one-sample silent buffer. Listeners go once audio runs. */
const UNLOCK=['pointerdown','touchend','click','keydown'];
function unlockAudio(){
  if(!soundOn()) return;
  const c=audioCtx(); if(!c) return disarmUnlock();
  try{ const s=c.createBufferSource(); s.buffer=c.createBuffer(1,1,22050); s.connect(c.destination); s.start(0); }catch(e){}
  if(c.state==='running') disarmUnlock();
}
function armUnlock(){ UNLOCK.forEach(t=>document.addEventListener(t,unlockAudio,{capture:true,passive:true})); }
function disarmUnlock(){ UNLOCK.forEach(t=>document.removeEventListener(t,unlockAudio,{capture:true})); }
armUnlock();
/* no sound while the page is hidden (saves battery); a refused resume waits for the next tap */
document.addEventListener('visibilitychange',()=>{
  if(!AC) return;
  if(document.hidden){ if(AC.state==='running') AC.suspend().catch(()=>{}); }
  else AC.resume().then(()=>{ if(AC.state!=='running') armUnlock(); },()=>armUnlock());
});
function chime(f,d,type,vol,slide,delay){
  if(!soundOn()) return;
  d=d||0.18; type=type||'sine'; vol=vol||0.12; delay=delay||0;
  try{
    const c=audioCtx(); if(!c) return;
    const t0=c.currentTime+delay, atk=Math.min(0.008,d*0.2);
    const o=c.createOscillator(), g=c.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t0);
    if(slide) o.frequency.exponentialRampToValueAtTime(slide,t0+d);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.linearRampToValueAtTime(vol,t0+atk);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0+d+0.015);
  }catch(e){}
}
function tone(f,d){ chime(f,d||0.18,'sine',0.14); }
/* right moves in a row climb a scale (up to an octave), so a clean run is heard; a miss or a new puzzle starts it over */
const RUN_STEPS=[0,2,4,7,9,12];
let runN=0, runOf=-1;
function runPitch(kind){
  const s=typeof gStage!=='undefined'&&gStage==='play'?gSession:-1;
  if(s!==runOf){ runOf=s; runN=0; }
  if(kind==='bad'){ runN=0; return 1; }
  return s<0?1:Math.pow(2,RUN_STEPS[Math.min(runN++,RUN_STEPS.length-1)]/12);
}
/* short UI sounds built from chime(); phones also get a matching buzz (haptics have their own setting) */
function sfx(kind){
  if(typeof haptic==='function') haptic(kind);
  const k=kind==='good'||kind==='bad'?runPitch(kind):1;
  if(!soundOn()) return;
  if(kind==='tap'){
    chime(520,0.045,'triangle',0.13,680);
  } else if(kind==='nav'){
    chime(380,0.065,'sine',0.075,520);
  } else if(kind==='good'){
    chime(587*k,0.14,'triangle',0.12,0,0);
    chime(880*k,0.24,'sine',0.13,0,0.085);
    chime(1760*k,0.16,'sine',0.03,0,0.085);
  } else if(kind==='open'){ /* a puzzle's title screen */
    chime(392,0.09,'sine',0.08,0,0);
    chime(587,0.14,'sine',0.08,0,0.05);
  } else if(kind==='start'){ /* the clock starts */
    chime(587,0.08,'triangle',0.09,0,0);
    chime(784,0.18,'sine',0.1,0,0.07);
  } else if(kind==='pause'){
    chime(520,0.1,'sine',0.08,390);
  } else if(kind==='resume'){
    chime(390,0.1,'sine',0.08,520);
  } else if(kind==='over'){ /* the round ended without a solve: a calm close, no fanfare */
    chime(392,0.2,'triangle',0.08,0,0);
    chime(329.6,0.34,'sine',0.09,0,0.14);
  } else if(kind==='bad'){
    chime(195,0.14,'triangle',0.14,135);
  } else if(kind==='coin'){
    chime(1175,0.11,'sine',0.11,0,0);
    chime(2350,0.07,'sine',0.035,0,0);
    chime(1568,0.22,'sine',0.12,0,0.055);
    chime(3136,0.14,'sine',0.04,0,0.055);
  } else if(kind==='star1'){
    chime(1046.5,0.34,'sine',0.13,0,0);
    chime(1046.5,0.06,'triangle',0.05,0,0);
    chime(2093,0.24,'sine',0.04,0,0);
  } else if(kind==='star2'){
    chime(1318.5,0.36,'sine',0.13,0,0);
    chime(1318.5,0.06,'triangle',0.05,0,0);
    chime(2637,0.26,'sine',0.04,0,0);
  } else if(kind==='star3'){
    chime(1568,0.42,'sine',0.14,0,0);
    chime(1568,0.07,'triangle',0.05,0,0);
    chime(2093,0.46,'sine',0.10,0,0.035);
    chime(3136,0.30,'sine',0.035,0,0.035);
  } else if(kind==='streak'){ /* the flame catches: a soft rush upwards, then a warm note */
    chime(180,0.32,'sine',0.09,520,0);
    chime(523.25,0.3,'triangle',0.07,0,0.2);
    chime(783.99,0.44,'sine',0.09,0,0.28);
  } else if(kind==='wave'){
    [523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51].forEach((f,i)=>{
      chime(f,i===7?0.32:0.17,'sine',0.085,0,i*0.042);
      chime(f,0.05,'triangle',0.03,0,i*0.042);
    });
  } else if(kind==='solved'){ /* a solve below the top band: the first half of the fanfare */
    [523.25,659.25,783.99].forEach((f,i)=>{
      chime(f,i===2?0.38:0.2,'triangle',0.08,0,i*0.075);
      chime(f,i===2?0.42:0.24,'sine',0.08,0,i*0.075);
    });
  } else if(kind==='win'){
    [523.25,659.25,783.99,1046.5].forEach((f,i)=>{
      chime(f,i===3?0.46:0.22,'triangle',0.085,0,i*0.075);
      chime(f,i===3?0.52:0.26,'sine',0.085,0,i*0.075);
    });
    chime(659.25,0.44,'sine',0.055,0,0.225);
    chime(783.99,0.46,'sine',0.055,0,0.225);
    chime(1318.51,0.42,'sine',0.045,0,0.24);
  }
}
