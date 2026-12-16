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
function tone(f,d){ if(!soundOn()) return; d=d||0.18; try{ const c=audioCtx(); if(!c) return;
  const o=c.createOscillator(),g=c.createGain(); o.frequency.value=f; o.type='sine';
  g.gain.setValueAtTime(0.14,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+d);
  o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime+d); }catch(e){} }
/* short UI sounds built from tone(); phones also get a matching buzz (haptics have their own setting) */
function sfx(kind){
  if(typeof haptic==='function') haptic(kind);
  if(kind==='tap') tone(620,.045);
  else if(kind==='good'){ tone(660,.1); setTimeout(()=>tone(880,.16),90); }
  else if(kind==='bad') tone(170,.18);
  else if(kind==='win') [523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.2),i*110));
}
