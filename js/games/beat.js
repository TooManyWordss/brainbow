'use strict';
/* Beat Keeper — play a 14-second melody with live beats and musical breakdowns, tapping each note tile in its tab lane. */
IMPL.beat=function(el){
  const TRACK_MS=14000;
  const SEC_COUNT=14;
  const LANE_COLORS=['#F59E0B','#10B981','#3B82F6','#A855F7'];
  const KEY_MAP={'1':0,'2':1,'3':2,'4':3,'d':0,'f':1,'j':2,'k':3,'D':0,'F':1,'J':2,'K':3};

  /* 5 original 14-second melodies, each broken down into Theme -> Breakdown -> Drop sections.
     notes: [beatIndex (can be .5 for breakdown eighth notes), lane 0..3, noteLabel, freqHz]
     chords: harmonic triad frequencies per bar so the track plays a rich live melody + breakdown groove. */
  const TRACKS=[
    {
      id:'sunrise', name:'Sunrise Pulse', beats:24, minDiff:0,
      tabs:['C','E','G','C+'],
      bass:[130.81,164.81,110.00,174.61,196.00,130.81],
      chords:[[261.63,329.63,392.00],[329.63,392.00,493.88],[220.00,261.63,329.63],[349.23,440.00,523.25],[392.00,493.88,587.33],[261.63,329.63,523.25]],
      sections:[{b:0,name:'Theme',hat:0},{b:8,name:'Breakdown',hat:1},{b:16,name:'Drop',hat:2}],
      notes:[
        /* Theme (bars 1-2) */
        [0,0,'C',261.63],[1,1,'E',329.63],[2,2,'G',392.00],[3,1,'E',329.63],
        [4,2,'G',392.00],[5,3,'C+',523.25],[6,2,'G',392.00],[7,1,'E',329.63],
        /* Breakdown (bars 3-4) — stepped call-and-response */
        [8,0,'A',440.00],[9,2,'G',392.00],[9.5,1,'E',329.63],[10,0,'C',261.63],[11,1,'D',293.66],
        [12,1,'F',349.23],[13,2,'A',440.00],[13.5,3,'C+',523.25],[14,2,'G',392.00],[15,1,'E',329.63],
        /* Drop (bars 5-6) — soaring hook */
        [16,2,'G',392.00],[17,3,'D+',587.33],[18,3,'C+',523.25],[19,2,'G',392.00],
        [20,1,'E',329.63],[21,2,'G',392.00],[22,3,'C+',523.25],[23,3,'C+',523.25]
      ]
    },
    {
      id:'emerald', name:'Emerald Groove', beats:24, minDiff:0,
      tabs:['A','C','E','A+'],
      bass:[110.00,130.81,146.83,164.81,110.00,110.00],
      chords:[[220.00,261.63,329.63],[261.63,329.63,392.00],[293.66,349.23,440.00],[329.63,392.00,493.88],[220.00,329.63,440.00],[220.00,261.63,440.00]],
      sections:[{b:0,name:'Theme',hat:0},{b:8,name:'Breakdown',hat:1},{b:16,name:'Drop',hat:2}],
      notes:[
        [0,0,'A',220.00],[1,1,'C',261.63],[2,2,'E',329.63],[3,2,'E',329.63],
        [4,1,'C',261.63],[5,2,'E',329.63],[6,3,'G',392.00],[7,2,'E',329.63],
        /* Breakdown */
        [8,1,'D',293.66],[8.5,2,'E',329.63],[9,1,'D',293.66],[10,0,'A',220.00],[11,1,'C',261.63],
        [12,2,'E',329.63],[12.5,3,'G',392.00],[13,2,'E',329.63],[14,1,'D',293.66],[15,0,'A',220.00],
        /* Drop */
        [16,0,'A',220.00],[17,2,'E',329.63],[18,3,'A+',440.00],[19,2,'G',392.00],
        [20,2,'E',329.63],[21,1,'C',261.63],[22,2,'E',329.63],[23,3,'A+',440.00]
      ]
    },
    {
      id:'prism', name:'Prism Bounce', beats:28, minDiff:1,
      tabs:['G','B','D','G+'],
      bass:[98.00,146.83,164.81,130.81,98.00,146.83,98.00],
      chords:[[196.00,246.94,293.66],[293.66,369.99,440.00],[329.63,392.00,493.88],[261.63,329.63,392.00],[196.00,246.94,392.00],[293.66,369.99,587.33],[196.00,293.66,392.00]],
      sections:[{b:0,name:'Theme',hat:0},{b:8,name:'Breakdown',hat:1},{b:20,name:'Drop',hat:2}],
      notes:[
        /* Theme (bars 1-2) */
        [0,0,'G',392.00],[1,1,'B',493.88],[2,2,'D',587.33],[3,1,'B',493.88],
        [4,2,'D',587.33],[5,3,'G+',783.99],[6,2,'E',659.25],[7,2,'D',587.33],
        /* Breakdown (bars 3-5) */
        [8,1,'B',493.88],[8.5,2,'D',587.33],[9,1,'B',493.88],[10,0,'G',392.00],[11,1,'A',440.00],
        [12,1,'C',523.25],[12.5,2,'D',587.33],[13,2,'E',659.25],[14,3,'G+',783.99],[15,2,'E',659.25],
        [16,0,'G',392.00],[16.5,1,'B',493.88],[17,2,'D',587.33],[18,3,'G+',783.99],[18.5,2,'E',659.25],[19,2,'D',587.33],
        /* Drop (bars 6-7) */
        [20,2,'D',587.33],[21,3,'G+',783.99],[21.5,2,'E',659.25],[22,2,'D',587.33],[23,1,'B',493.88],
        [24,0,'G',392.00],[25,1,'B',493.88],[26,2,'D',587.33],[27,3,'G+',783.99]
      ]
    },
    {
      id:'velvet', name:'Velvet Rush', beats:32, minDiff:2,
      tabs:['D','F','A','D+'],
      bass:[146.83,130.81,116.54,110.00,146.83,174.61,130.81,146.83],
      chords:[[293.66,349.23,440.00],[261.63,329.63,392.00],[233.08,293.66,349.23],[220.00,277.18,329.63],[293.66,349.23,440.00],[349.23,440.00,523.25],[261.63,329.63,392.00],[293.66,440.00,587.33]],
      sections:[{b:0,name:'Theme',hat:0},{b:8,name:'Build',hat:1},{b:16,name:'Breakdown',hat:1},{b:24,name:'Drop',hat:2}],
      notes:[
        /* Theme */
        [0,0,'D',293.66],[1,1,'F',349.23],[2,2,'A',440.00],[3,1,'F',349.23],
        [4,1,'G',392.00],[5,2,'A',440.00],[6,3,'C+',523.25],[7,2,'A',440.00],
        /* Build */
        [8,0,'D',293.66],[9,1,'F',349.23],[9.5,2,'A',440.00],[10,3,'D+',587.33],[11,2,'C+',523.25],
        [12,2,'A',440.00],[13,1,'G',392.00],[13.5,1,'F',349.23],[14,0,'E',329.63],[15,0,'D',293.66],
        /* Breakdown */
        [16,0,'D',293.66],[16.5,2,'A',440.00],[17,1,'F',349.23],[17.5,3,'D+',587.33],[18,2,'A',440.00],[19,1,'F',349.23],
        [20,1,'F',349.23],[20.5,2,'A',440.00],[21,3,'C+',523.25],[21.5,2,'A',440.00],[22,1,'G',392.00],[23,2,'A',440.00],
        /* Drop */
        [24,3,'D+',587.33],[25,2,'C+',523.25],[25.5,2,'A',440.00],[26,1,'G',392.00],[27,1,'F',349.23],
        [28,0,'D',293.66],[29,1,'F',349.23],[30,2,'A',440.00],[31,3,'D+',587.33]
      ]
    },
    {
      id:'starlight', name:'Starlight Drop', beats:32, minDiff:2,
      tabs:['F','A','C','F+'],
      bass:[174.61,130.81,146.83,116.54,174.61,196.00,130.81,174.61],
      chords:[[349.23,440.00,523.25],[261.63,329.63,392.00],[293.66,349.23,440.00],[233.08,293.66,349.23],[349.23,440.00,523.25],[392.00,493.88,587.33],[261.63,329.63,523.25],[349.23,440.00,698.46]],
      sections:[{b:0,name:'Theme',hat:0},{b:8,name:'Build',hat:1},{b:16,name:'Breakdown',hat:1},{b:24,name:'Drop',hat:2}],
      notes:[
        /* Theme */
        [0,0,'F',349.23],[1,1,'A',440.00],[2,2,'C',523.25],[3,3,'F+',698.46],
        [4,2,'D',587.33],[5,2,'C',523.25],[6,1,'A',440.00],[7,0,'G',392.00],
        /* Build */
        [8,0,'F',349.23],[8.5,1,'A',440.00],[9,2,'C',523.25],[10,2,'D',587.33],[11,3,'F+',698.46],
        [12,3,'E',659.25],[12.5,2,'D',587.33],[13,2,'C',523.25],[14,1,'A',440.00],[15,2,'C',523.25],
        /* Breakdown */
        [16,0,'F',349.23],[16.5,1,'G',392.00],[17,1,'A',440.00],[17.5,2,'C',523.25],[18,3,'F+',698.46],[19,2,'C',523.25],
        [20,1,'A',440.00],[20.5,2,'C',523.25],[21,2,'D',587.33],[21.5,3,'F+',698.46],[22,2,'D',587.33],[23,2,'C',523.25],
        /* Drop */
        [24,3,'F+',698.46],[24.5,2,'D',587.33],[25,2,'C',523.25],[26,1,'A',440.00],[26.5,2,'C',523.25],[27,3,'F+',698.46],
        [28,2,'D',587.33],[29,2,'C',523.25],[30,1,'A',440.00],[31,3,'F+',698.46]
      ]
    }
  ];

  /* strictly one 14-second track per puzzle; difficulty controls track complexity, scroll speed & timing window */
  const CFG=byDiff([
    {pool:[0,1],     lead:2150, perf:115, good:220},
    {pool:[0,1,2],   lead:1950, perf:100, good:195},
    {pool:[2,3,4],   lead:1750, perf:88,  good:170},
    {pool:[2,3,4],   lead:1600, perf:78,  good:155},
    {pool:[3,4,2],   lead:1480, perf:70,  good:140}
  ]);

  const track=TRACKS[pick(CFG.pool)];

  /* lightweight Web Audio percussion, backing harmony & melody synth */
  let noiseBuf=null;
  function getNoise(c){
    if(noiseBuf && noiseBuf.sampleRate===c.sampleRate) return noiseBuf;
    const len=Math.floor(c.sampleRate*0.09), b=c.createBuffer(1,len,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2);
    noiseBuf=b; return b;
  }
  function playKick(){
    if(!soundOn()) return;
    try{
      const c=audioCtx(); if(!c) return;
      const t=c.currentTime, o=c.createOscillator(), g=c.createGain();
      o.type='sine'; o.frequency.setValueAtTime(148,t); o.frequency.exponentialRampToValueAtTime(44,t+0.13);
      g.gain.setValueAtTime(0.24,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.15);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+0.16);
    }catch(e){}
  }
  function playSnare(){
    if(!soundOn()) return;
    try{
      const c=audioCtx(); if(!c) return;
      const t=c.currentTime;
      const s=c.createBufferSource(), f=c.createBiquadFilter(), gn=c.createGain();
      s.buffer=getNoise(c); f.type='bandpass'; f.frequency.setValueAtTime(2200,t);
      gn.gain.setValueAtTime(0.11,t); gn.gain.exponentialRampToValueAtTime(0.0001,t+0.075);
      s.connect(f); f.connect(gn); gn.connect(c.destination); s.start(t);
      const o=c.createOscillator(), g=c.createGain();
      o.type='triangle'; o.frequency.setValueAtTime(210,t); o.frequency.exponentialRampToValueAtTime(115,t+0.06);
      g.gain.setValueAtTime(0.09,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.07);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+0.08);
    }catch(e){}
  }
  function playHat(accent){
    if(!soundOn()) return;
    try{
      const c=audioCtx(); if(!c) return;
      const t=c.currentTime, s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain();
      s.buffer=getNoise(c); f.type='highpass'; f.frequency.setValueAtTime(6400,t);
      g.gain.setValueAtTime(accent?0.065:0.04,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.032);
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
    }catch(e){}
  }
  function playBass(freq,dur){
    if(!soundOn()) return;
    chime(freq,Math.min(0.65,dur),'triangle',0.085);
  }
  function playChordPad(freqs,dur,vol){
    if(!soundOn()||!freqs) return;
    for(let i=0;i<freqs.length;i++) chime(freqs[i],Math.min(0.85,dur),'sine',vol||0.022);
  }
  function playArpPluck(freq,dur){
    if(!soundOn()) return;
    chime(freq,Math.min(0.18,dur),'triangle',0.036);
  }
  function playMelody(freq,dur,perfect){
    if(!soundOn()) return;
    chime(freq,dur,'triangle',perfect?0.16:0.125);
    chime(freq*2,dur*0.65,'sine',perfect?0.045:0.028);
  }
  function playGhost(freq){
    if(!soundOn()) return;
    chime(freq,0.12,'sine',0.028);
  }
  function playMiss(){
    if(!soundOn()) return;
    chime(135,0.06,'triangle',0.055,95);
  }

  const ses=gSession;
  let phase='idle', raf=0, tStart=0, beatMs=TRACK_MS/track.beats, notes=[], beatLines=[], lastStep=-9, lastBeatLed=-1, lastSecIdx=-1;
  let roundPts=0, roundHits=0, combo=0, maxCombo=0, guideOn=false, judgeT=0;
  let stageEl=null, tilesEl=null, linesEl=null, timeEl=null, secEl=null, comboEl=null, judgeEl=null, beatDots=null, secTabs=null, secsBarEl=null;
  let tabEls=[null,null,null,null], laneEls=[null,null,null,null];
  const tabTok=[0,0,0,0], laneTok=[0,0,0,0];

  function sectionAt(tr,beat){
    let cur=tr.sections[0];
    for(let i=0;i<tr.sections.length;i++){ if(beat>=tr.sections[i].b) cur=tr.sections[i]; }
    return cur;
  }

  /* precompute which section each of the 14 seconds belongs to so the 14s tab strip shows Breakdown & Drop */
  const secRoles=Array.from({length:SEC_COUNT},(_,s)=>{
    const beatMid=((s+0.5)/SEC_COUNT)*track.beats;
    const name=sectionAt(track,beatMid).name;
    return name==='Breakdown'?'brk':(name==='Drop'?'drop':'');
  });

  function buildStage(){
    el.innerHTML='<div class="gwrap bkwrap">'+
      '<div class="bkhud">'+
        '<span class="bksec" id="bksec">Theme</span>'+
        '<div class="bkbeats" id="bkbeats" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
        '<span class="bkcombo num" id="bkcombo"></span>'+
        '<span class="bktime num" id="bktime">14.0s</span>'+
      '</div>'+
      '<div class="bksecs" id="bksecs" role="progressbar" aria-label="14 second melody timeline" aria-valuemin="0" aria-valuemax="14" aria-valuenow="0">'+
        secRoles.map((role,s)=>'<span class="bksectab'+(role?' '+role:'')+'" data-sec="'+s+'"><i>'+(s+1)+'</i></span>').join('')+
      '</div>'+
      '<div class="bkdeck">'+
        '<div class="bkstage" id="bkstage">'+
          '<div class="bklanes" aria-hidden="true">'+
            [0,1,2,3].map(l=>'<div class="bklane" data-l="'+l+'" style="--lc:'+LANE_COLORS[l]+'"></div>').join('')+
          '</div>'+
          '<div class="bklines" id="bklines" aria-hidden="true"></div>'+
          '<div class="bkhitline" aria-hidden="true"></div>'+
          '<div class="bktiles" id="bktiles"></div>'+
          '<div class="bkjudge" id="bkjudge" aria-live="polite"></div>'+
          (phase==='idle'?'<div class="bkoverlay" id="bkovl">'+
            '<div class="bkovl-meta">'+esc(track.name)+'</div>'+
            '<div class="bkovl-sub">14s melody · Theme → Breakdown → Drop</div>'+
            '<button class="btn primary bkgo" data-r="go">Start</button>'+
          '</div>':'')+
        '</div>'+
        '<div class="bktabs" role="group" aria-label="Melody tabs">'+
          track.tabs.map((lbl,l)=>'<button class="bktab" data-l="'+l+'" style="--lc:'+LANE_COLORS[l]+'" aria-label="Tab '+(l+1)+' '+esc(lbl)+'"><span class="bktab-note">'+esc(lbl)+'</span><span class="bktab-key" aria-hidden="true">'+(l+1)+'</span></button>').join('')+
        '</div>'+
      '</div>'+
      gMsg('')+
    '</div>';
    stageEl=$('#bkstage'); tilesEl=$('#bktiles'); linesEl=$('#bklines');
    timeEl=$('#bktime'); secEl=$('#bksec'); secsBarEl=$('#bksecs');
    comboEl=$('#bkcombo'); judgeEl=$('#bkjudge');
    beatDots=el.querySelectorAll('#bkbeats i');
    secTabs=el.querySelectorAll('#bksecs .bksectab');
    tabEls=[0,1,2,3].map(l=>el.querySelector('.bktab[data-l="'+l+'"]'));
    laneEls=[0,1,2,3].map(l=>el.querySelector('.bklane[data-l="'+l+'"]'));
  }

  function showJudge(text,cls){
    if(!judgeEl) return;
    judgeEl.textContent=text;
    judgeEl.className='bkjudge show'+(cls?' '+cls:'');
    const tok=++judgeT;
    gLater(()=>{ if(tok===judgeT&&judgeEl) judgeEl.className='bkjudge'; },460);
  }

  function flashTab(lane,cls){
    const tab=tabEls[lane], col=laneEls[lane];
    if(tab){
      const t=++tabTok[lane];
      tab.classList.remove('press','hit','miss'); void tab.offsetWidth; tab.classList.add('press',cls);
      gLater(()=>{ if(tabTok[lane]===t&&tab) tab.classList.remove('press','hit','miss'); },150);
    }
    if(col&&cls==='hit'){
      const lt=++laneTok[lane];
      col.classList.remove('flash'); void col.offsetWidth; col.classList.add('flash');
      gLater(()=>{ if(laneTok[lane]===lt&&col) col.classList.remove('flash'); },220);
    }
  }

  function startTrack(){
    phase='play'; guideOn=false;
    beatMs=TRACK_MS/track.beats;
    roundPts=0; roundHits=0; combo=0; maxCombo=0; lastStep=-9; lastBeatLed=-1; lastSecIdx=-1;
    buildStage();

    /* build note objects and DOM tiles */
    notes=track.notes.map((n,idx)=>{
      const beat=n[0], lane=n[1], lbl=n[2], freq=n[3];
      const sec=sectionAt(track,beat);
      const isBrk=sec.name==='Breakdown';
      const elN=document.createElement('div');
      elN.className='bktile'+(isBrk?' brk':'');
      elN.dataset.l=lane;
      elN.style.cssText='--lc:'+LANE_COLORS[lane]+';left:'+(lane*25)+'%;display:none';
      elN.innerHTML='<span class="bktile-in"><span class="bktile-lbl">'+esc(lbl)+'</span>'+(isBrk?'<i class="bktile-dot" aria-hidden="true"></i>':'')+'</span>';
      tilesEl.appendChild(elN);
      return {idx,beat,t:beat*beatMs,lane,lbl,freq,isBrk,state:'wait',node:elN};
    });

    /* build horizontal beat grid lines (one per beat across the 14s track) */
    beatLines=[];
    for(let b=0;b<=track.beats;b++){
      const ln=document.createElement('div');
      ln.className='bkline'+(b%4===0?' bar':'');
      ln.style.display='none';
      linesEl.appendChild(ln);
      beatLines.push({t:b*beatMs,node:ln});
    }

    /* 4-beat count-in before t=0 so the first tiles scroll in smoothly */
    tStart=gNow()+4*beatMs;
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(loop);
  }

  function triggerBeatAudio(stepHalf){
    const beat=stepHalf/2;
    /* count-in clicks on whole beats -4, -3, -2, -1 */
    if(stepHalf<0){
      if(stepHalf%2===0){
        const c=Math.abs(beat);
        chime(c===4?920:680,0.045,'triangle',0.12);
        showJudge(String(c),'count');
      }
      return;
    }
    if(beat>=track.beats) return;
    const sec=sectionAt(track,beat);
    const inBar=stepHalf%8; /* 8 half-beats per 4/4 bar */
    const barIdx=Math.floor(beat/4);
    const chord=track.chords[barIdx%track.chords.length];
    if(inBar===0){
      playKick();
      const bf=track.bass[barIdx%track.bass.length];
      if(bf) playBass(bf,beatMs*0.0019);
      /* warm chord swell on bar downbeat so the melody feels musically alive */
      if(chord) playChordPad(chord,beatMs*0.0022,sec.hat===2?0.028:0.02);
    } else if(inBar===4){
      playKick();
      if(sec.hat===2 && chord) playChordPad(chord,beatMs*0.0014,0.022);
    } else if(inBar===2||inBar===6){
      playSnare();
    }
    /* breakdown: rhythmic syncopated arpeggio pluck + offbeat hats */
    if(sec.name==='Breakdown' && chord && stepHalf%2===1){
      playArpPluck(chord[Math.floor(stepHalf/2)%chord.length],beatMs*0.00045);
    }
    /* hi-hats intensify on Breakdown & Drop */
    if(sec.hat===1 && stepHalf%2===1) playHat(false);
    else if(sec.hat===2) playHat(stepHalf%2===0);
    /* also pulse kick on every beat during Drop for extra drive */
    if(sec.hat===2 && (inBar===2||inBar===6)) playKick();
  }

  function hitLane(lane){
    if(phase!=='play'||gPaused) return;
    const now=gNow()-tStart;
    const mult=guideOn?1.35:1;
    const perfW=CFG.perf*mult, goodW=CFG.good*mult;

    /* find closest unjudged note in this lane within the good window */
    let best=null, bestAbs=Infinity;
    for(let i=0;i<notes.length;i++){
      const n=notes[i];
      if(n.state!=='wait'||n.lane!==lane) continue;
      const d=Math.abs(now-n.t);
      if(d<=goodW && d<bestAbs){ best=n; bestAbs=d; }
    }

    if(best){
      const isPerf=bestAbs<=perfW;
      best.state='hit';
      best.node.classList.add('hit',isPerf?'perf':'good');
      roundPts+=isPerf?1:0.74;
      roundHits++;
      combo++; if(combo>maxCombo) maxCombo=combo;
      playMelody(best.freq,Math.min(0.45,beatMs*0.00095),isPerf);
      flashTab(lane,'hit');
      showJudge(isPerf?'Perfect!':'Good',isPerf?'perf':'good');
      if(comboEl) comboEl.textContent=combo>=2?combo+'×':'';
      if(typeof haptic==='function') haptic('tap');
    } else if(now>-beatMs*0.4){
      /* empty-lane tap penalty (light so accidental double-taps aren't fatal, stops mashing) */
      roundPts=Math.max(0,roundPts-0.25);
      combo=0;
      if(comboEl) comboEl.textContent='';
      playMiss();
      flashTab(lane,'miss');
    }
  }

  function finishTrack(){
    phase='done';
    cancelAnimationFrame(raf);
    for(let l=0;l<4;l++) if(tabEls[l]) tabEls[l].classList.remove('guide');
    const nTotal=notes.length;
    const sc=Math.max(0,Math.min(100,Math.round((roundPts/Math.max(1,nTotal))*100)));
    if(timeEl) timeEl.textContent='0.0s';
    if(secTabs) secTabs.forEach(t=>{ t.classList.add('done'); t.classList.remove('now'); });
    showJudge(sc+'%',sc>=70?'perf':'miss');
    sfx(sc>=60?'good':'bad');
    gLater(()=>{
      showResult(sc,roundHits+' of '+nTotal+' beats · '+track.name+(maxCombo>=2?' · best streak '+maxCombo:''));
    },1250);
  }

  function loop(){
    if(ses!==gSession) return;
    if(phase!=='play') return;
    if(gPaused){ raf=requestAnimationFrame(loop); return; }

    const now=gNow()-tStart;
    const stageH=stageEl?stageEl.clientHeight:320;
    const hitY=stageH*0.84;
    const lead=CFG.lead;
    const mult=guideOn?1.35:1;
    const goodW=CFG.good*mult;

    /* trigger beat & half-beat percussion + harmony on exact schedule */
    const stepHalf=Math.floor((now/beatMs)*2);
    if(stepHalf>lastStep){
      if(stepHalf-lastStep>2){
        triggerBeatAudio(stepHalf);
      } else {
        for(let s=Math.max(lastStep+1,-8);s<=stepHalf;s++) triggerBeatAudio(s);
      }
      lastStep=stepHalf;
    }

    /* update HUD: 14.0s countdown, 14-second tab strip, section badge, beat LEDs */
    if(now>=0){
      const clamped=Math.min(TRACK_MS,now);
      if(timeEl) timeEl.textContent=(Math.max(0,TRACK_MS-clamped)/1000).toFixed(1)+'s';
      const secIdx=Math.min(SEC_COUNT-1,Math.floor(clamped/1000));
      if(secIdx!==lastSecIdx && secTabs){
        secTabs.forEach((tab,i)=>{
          tab.classList.toggle('done',i<secIdx);
          tab.classList.toggle('now',i===secIdx);
        });
        if(secsBarEl) secsBarEl.setAttribute('aria-valuenow',String(secIdx+1));
        lastSecIdx=secIdx;
      }
      const beatNow=now/beatMs;
      const sec=sectionAt(track,beatNow);
      if(secEl && secEl.textContent!==sec.name){
        secEl.textContent=sec.name;
        secEl.classList.toggle('isbrk',sec.name==='Breakdown');
        secEl.classList.toggle('isdrop',sec.name==='Drop');
      }
      const led=Math.floor(beatNow)%4;
      if(led!==lastBeatLed && beatDots){
        beatDots.forEach((d,i)=>d.classList.toggle('on',i===led));
        lastBeatLed=led;
      }
    } else {
      const cBeat=(((Math.floor((now+4*beatMs)/beatMs))%4)+4)%4;
      if(cBeat!==lastBeatLed && beatDots){
        beatDots.forEach((d,i)=>d.classList.toggle('on',i===cBeat));
        lastBeatLed=cBeat;
      }
    }

    /* position horizontal beat lines */
    for(let i=0;i<beatLines.length;i++){
      const bl=beatLines[i], dt=bl.t-now;
      if(dt>lead || dt<-300){ bl.node.style.display='none'; continue; }
      const y=hitY*(1-dt/lead);
      bl.node.style.display='block';
      bl.node.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';
    }

    /* position note tiles & mark missed tiles */
    let nextGuide=null;
    for(let i=0;i<notes.length;i++){
      const n=notes[i], dt=n.t-now;
      if(n.state==='wait' && dt<-goodW){
        n.state='miss';
        n.node.classList.add('miss');
        combo=0;
        if(comboEl) comboEl.textContent='';
        playGhost(n.freq);
        showJudge('Miss','miss');
      }
      if(guideOn && n.state==='wait' && !nextGuide && dt>-goodW && dt<beatMs*1.5) nextGuide=n;
      if(dt>lead+80 || dt<-360){
        n.node.style.display='none';
        continue;
      }
      const y=hitY*(1-dt/lead);
      n.node.style.display='block';
      n.node.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';
      n.node.classList.toggle('guide',n===nextGuide);
    }
    const gLane=guideOn&&nextGuide?nextGuide.lane:-1;
    for(let l=0;l<4;l++) if(tabEls[l]) tabEls[l].classList.toggle('guide',l===gLane);

    if(now>=TRACK_MS+260){
      finishTrack();
      return;
    }
    raf=requestAnimationFrame(loop);
  }

  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    const go=e.target.closest('[data-r="go"], #bkovl');
    if(go){ e.preventDefault(); if(phase==='idle') startTrack(); return; }
    const tab=e.target.closest('[data-l]');
    if(tab && phase==='play'){ e.preventDefault(); hitLane(+tab.dataset.l); }
  };

  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.repeat) return;
    if(phase==='idle'&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); startTrack(); return; }
    if(phase==='play' && KEY_MAP[e.key]!=null){ e.preventDefault(); hitLane(KEY_MAP[e.key]); }
  }
  document.addEventListener('keydown',onKey);

  gHint(()=>{
    if(phase!=='play') return 'Start the melody first';
    if(guideOn) return 'Beat Guide is already active for this track';
    return ()=>{
      guideOn=true;
      hintShow(el,'Beat Guide active — next tab highlighted & wider timing window');
    };
  });

  buildStage();
};
