'use strict';
/* ---------- audio ---------- */
let AC=null;
function tone(f,d){ d=d||0.18; try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  const o=AC.createOscillator(),g=AC.createGain(); o.frequency.value=f; o.type='sine';
  g.gain.setValueAtTime(0.14,AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+d);
  o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime+d); }catch(e){} }
/* short UI sounds built from tone() */
function sfx(kind){
  if(kind==='tap') tone(620,.045);
  else if(kind==='good'){ tone(660,.1); setTimeout(()=>tone(880,.16),90); }
  else if(kind==='bad') tone(170,.18);
  else if(kind==='win') [523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.2),i*110));
}
