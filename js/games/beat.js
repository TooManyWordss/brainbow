'use strict';
/* Beat Keeper — a 14-second song plays with drums, bass, chords and a tune; tap each note tile in its lane as the tune reaches it. */
IMPL.beat=function(el){
  const TRACK_MS=14000;
  const SEC_COUNT=14;
  const LANE_COLORS=['#F59E0B','#10B981','#3B82F6','#A855F7'];
  const KEY_MAP={'1':0,'2':1,'3':2,'4':3,'d':0,'f':1,'j':2,'k':3,'D':0,'F':1,'J':2,'K':3};

  /* 5 original 14-second melodies, each broken down into Theme -> Breakdown -> Drop sections.
     notes: [beatIndex (can be .5 for breakdown eighth notes), lane 0..3, noteLabel, freqHz]
     chords: harmonic triad frequencies per bar; with the bass roots they make the backing song. */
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

  const track=TRACKS[pick(CFG.pool)], ses=gSession;

  /* ---- the song: drums, bass, chords and the tune are mixed straight into two sample arrays while the Start card is up (the
     band, and the lead tune on its own), then played as one piece locked to the falling tiles. The lead dips when a note is
     missed and comes back on the next hit. Every song is original, written from the TRACKS above. ---- */
  const COUNT_IN=4, TAIL=1.6, beatS=TRACK_MS/track.beats/1000, LEAD_VOL=0.8, SR=32000;
  const LEN=Math.ceil(SR*((COUNT_IN+track.beats)*beatS+TAIL)), at=b=>(COUNT_IN+b)*beatS;
  let song=null, playing=null;
  /* one cycle of each voice, built from a few soft harmonics so nothing sounds harsh */
  const wave=h=>{ const w=new Float32Array(2049); let m=0; for(let i=0;i<2049;i++){ for(let k=0;k<h.length;k++) w[i]+=h[k]*Math.sin(2*Math.PI*(k+1)*i/2048); m=Math.max(m,Math.abs(w[i])); } return w.map(x=>x/m); };
  const WAVE={sine:wave([1]),bass:wave([1,.62,.36,.2,.1,.05]),pad:wave([1,.42,.24,.12,.06]),pluck:wave([1,.12,.3,.05,.12]),lead:wave([1,.5,.28,.2,.08])};
  /* add one note: quick attack, optional hold, smooth fall */
  function note(buf,w,f,t,d,v,o){
    o=o||{}; const tab=WAVE[w], i0=Math.round(t*SR), n=Math.min(Math.round(d*SR),LEN-i0), step=f*2048/SR, atk=(o.a||0.006)*SR, hold=o.hold?0.7*n:0, k=Math.pow(0.001,1/Math.max(1,n-hold));
    let ph=0, e=1; for(let i=0;i<n;i++){ if(i>hold) e*=k; buf[i0+i]+=tab[ph|0]*v*e*(i<atk?i/atk:1); ph+=step; if(ph>=2048) ph-=2048; }
  }
  /* add a burst of noise: hp/lp are 0–1 filter amounts (more hp = thinner and brighter) */
  function noise(buf,t,d,v,hp,lp){
    const i0=Math.round(t*SR), n=Math.min(Math.round(d*SR),LEN-i0), k=Math.pow(0.001,1/n); let lo=0, l2=0, e=1;
    for(let i=0;i<n;i++){ const x=Math.random()*2-1; lo+=(x-lo)*hp; l2+=((x-lo)-l2)*lp; buf[i0+i]+=l2*v*e; e*=k; }
  }
  function kick(buf,t,v){ const i0=Math.round(t*SR), n=Math.min(Math.round(.22*SR),LEN-i0); let ph=0; for(let i=0;i<n;i++){ const x=i/SR; ph+=2*Math.PI*(48+125*Math.exp(-x*32))/SR; buf[i0+i]+=Math.sin(ph)*v*Math.exp(-x*17)*(1-i/n); } noise(buf,t,.012,v*.4,.3,1); }
  const snare=(buf,t,v)=>{ noise(buf,t,.17,v*1.5,.22,.75); note(buf,'sine',196,t,.09,v*.6); };
  const hat=(buf,t,v,d)=>noise(buf,t,d||.05,v*1.3,.75,1);
  function bandBeat(buf,b){
    const sec=sectionAt(track,b), inBar=b%4, bar=Math.floor(b/4), ch=track.chords[bar%track.chords.length], root=track.bass[bar%track.bass.length], t=at(b);
    const drop=sec.hat===2, brk=sec.name==='Breakdown';
    /* drums: steady in the theme, broken up in the breakdown, four to the floor in the drop */
    if(drop?b%1===0:brk?(inBar===0||inBar===2.5):(inBar===0||inBar===2||inBar===2.5)) kick(buf,t,.5);
    if(inBar===1||inBar===3) snare(buf,t,drop?.24:.19);
    hat(buf,t,b%1?.12:.07,drop&&b%1?.13:.05); if(drop||brk) hat(buf,t+beatS/4,.05);
    if(sec.b===b) noise(buf,t,1.1,.15,.6,1); /* a crash opens each section */
    if(inBar===3.5&&sectionAt(track,b+.5)!==sec){ snare(buf,t,.18); snare(buf,t+beatS/4,.23); }
    /* bass walks root, root, octave, fifth; bright enough to carry on a phone speaker */
    if(!brk||b%1===0) note(buf,'bass',root*[1,1,2,1,1.5,1,2,1.5][inBar*2],t,beatS*(brk?.85:.5),.2,{hold:1});
    /* chords: a warm, slightly detuned bed under every bar with off-beat stabs on top */
    if(inBar===0) ch.forEach(f=>[.996,1.004].forEach(d=>note(buf,'pad',f*d,t,beatS*4.1,.03,{a:.07,hold:1})));
    if(b%1&&!brk) ch.forEach(f=>note(buf,'pluck',f*(drop?2:1),t,beatS*.45,drop?.04:.045));
    if(brk||drop) [0,.25].forEach((q,k)=>note(buf,'pluck',ch[(b*2+k)%ch.length]*2,t+q*beatS,beatS*.5,.055));
  }
  function leadPart(buf){
    track.notes.forEach((n,i)=>{ const nx=track.notes[i+1], d=Math.min(1.15,(nx?nx[0]:track.beats+1)-n[0])*beatS, t=at(n[0]);
      note(buf,'lead',n[3],t,d,.2,{hold:1,a:.008}); note(buf,'sine',n[3]*2,t,d*.6,.06); });
    const e=Math.round(beatS*.75*SR); for(let i=e;i<LEN;i++) buf[i]+=buf[i-e]*.2; /* soft echo */
  }
  /* worked out one bar at a time with a breather in between, so the screen never freezes.
     Skipped entirely when muted so muted players start in 0ms; started lazily if unmuted mid-track. */
  let composing=false, composeT=0;
  function startCompose(){
    if(song||composing||!soundOn()||ses!==gSession) return;
    composing=true;
    const band=new Float32Array(LEN), tune=new Float32Array(LEN); let bar=-1;
    (function next(){
      composeT=0;
      if(ses!==gSession||!soundOn()){ composing=false; return; }
      if(bar<0){ /* count-in: four stick clicks, then a drum pick-up into the first bar */
        for(let b=-4;b<0;b++){ note(band,'pluck',b===-4?1250:930,at(b),.07,.3); hat(band,at(b),.12); }
        [-1,-.5,-.25].forEach((b,i)=>snare(band,at(b),.11+i*.05));
      } else if(bar*4<track.beats) for(let b=bar*4;b<Math.min(track.beats,bar*4+4);b+=.5) bandBeat(band,b);
      else { /* land on the home chord and let it ring */
        const end=at(track.beats), home=track.chords[0]; kick(band,end,.5); noise(band,end,1.3,.15,.6,1);
        home.concat(track.bass[0],home[0]*2).forEach(f=>note(band,'pad',f,end,1.5,.07));
        leadPart(tune); song=[band,tune]; composing=false; return;
      }
      bar++; composeT=setTimeout(next,0);
    })();
  }
  if(soundOn()) startCompose();

  function stopSong(){ if(!playing) return; const p=playing; playing=null; p.src.forEach(s=>{ try{ s.stop(); }catch(e){} s.disconnect(); }); p.g.forEach(g=>g.disconnect()); }
  /* called every frame with the track position (ms, negative during the count-in): starts the song, and puts it back in step
     after a pause, a stutter or the sound being switched on. Speaker delay (Bluetooth) is allowed for. */
  function syncSong(now){
    if(!soundOn()){ stopSong(); return; }
    if(!song){ startCompose(); stopSong(); return; }
    const c=audioCtx(); if(!c||c.state!=='running'){ stopSong(); return; }
    if(song[0] instanceof Float32Array) song=song.map(d=>{ const b=c.createBuffer(1,LEN,SR); b.getChannelData(0).set(d); return b; });
    const pos=now/1000+COUNT_IN*beatS+Math.min(0.35,c.outputLatency||0);
    if(playing&&Math.abs(c.currentTime-playing.t0-pos)<0.07) return;
    stopSong(); if(pos<0||pos>=song[0].duration) return;
    const g=[c.createGain(),c.createGain()]; g[0].gain.value=0.75; g[1].gain.value=LEAD_VOL;
    const src=song.map((b,i)=>{ const s=c.createBufferSource(); s.buffer=b; s.connect(g[i]); g[i].connect(c.destination); s.start(c.currentTime,pos); return s; });
    playing={src,g,t0:c.currentTime-pos};
  }
  /* miss a note and the tune ducks; hit the next and it comes back */
  function leadTo(v){ if(!playing) return; const c=audioCtx(), p=playing.g[1].gain; p.cancelScheduledValues(c.currentTime); p.setTargetAtTime(v,c.currentTime,0.03); }
  /* a light sparkle on top of the song for each tap */
  function playHit(freq,perfect){ chime(freq*2,0.09,'sine',perfect?0.07:0.045); if(perfect) chime(freq*4,0.06,'sine',0.02); }
  function playMiss(){ chime(135,0.06,'triangle',0.055,95); }

  let phase='idle', raf=0, pauseT=0, tStart=0, beatMs=TRACK_MS/track.beats, notes=[], beatLines=[];
  let lastCount=0, lastBeatLed=-1, lastSecIdx=-1, lastTimeStr='14.0s', lastSecName='Theme', lastComboStr='', lastGuideLane=-1, lastGuideNote=null;
  let stageH=320;
  let roundPts=0, roundHits=0, combo=0, maxCombo=0, guideOn=false, judgeT=0;
  let stageEl=null, tilesEl=null, linesEl=null, timeEl=null, secEl=null, comboEl=null, judgeEl=null, beatDots=null, secTabs=null, secsBarEl=null;
  let tabEls=[null,null,null,null], laneEls=[null,null,null,null];
  const tabTok=[0,0,0,0], laneTok=[0,0,0,0];

  function updateStageH(){
    if(stageEl&&stageEl.clientHeight) stageH=stageEl.clientHeight;
  }

  function setCombo(str){
    if(str===lastComboStr) return;
    lastComboStr=str;
    if(comboEl) comboEl.textContent=str;
  }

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
            '<div class="bkovl-sub">14s song · Theme → Breakdown → Drop</div>'+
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
    updateStageH();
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
      tab.classList.remove('hit','miss');
      tab.classList.add('press',cls);
      gLater(()=>{ if(tabTok[lane]===t&&tab) tab.classList.remove('press','hit','miss'); },150);
    }
    if(col&&cls==='hit'){
      const lt=++laneTok[lane];
      if(col.classList.contains('flash')){
        col.classList.remove('flash');
        requestAnimationFrame(()=>{ if(ses===gSession&&laneTok[lane]===lt&&col) col.classList.add('flash'); });
      } else {
        col.classList.add('flash');
      }
      gLater(()=>{ if(laneTok[lane]===lt&&col) col.classList.remove('flash'); },220);
    }
  }

  function startTrack(){
    if(phase!=='idle') return;
    if(typeof unlockAudio==='function') unlockAudio();
    if(soundOn()&&!song) startCompose();
    phase='play'; guideOn=false;
    beatMs=TRACK_MS/track.beats;
    roundPts=0; roundHits=0; combo=0; maxCombo=0;
    lastCount=0; lastBeatLed=-1; lastSecIdx=-1; lastTimeStr='14.0s'; lastSecName='Theme'; lastComboStr=''; lastGuideLane=-1; lastGuideNote=null;

    /* remove Start overlay in place instead of rebuilding the whole stage */
    const ovl=$('#bkovl'); if(ovl) ovl.remove();
    updateStageH();
    if(tilesEl) tilesEl.textContent='';
    if(linesEl) linesEl.textContent='';

    /* build note objects and DOM tiles in one batch */
    const tileFrag=document.createDocumentFragment();
    notes=track.notes.map((n,idx)=>{
      const beat=n[0], lane=n[1], lbl=n[2], freq=n[3];
      const sec=sectionAt(track,beat);
      const isBrk=sec.name==='Breakdown';
      const elN=document.createElement('div');
      elN.className='bktile'+(isBrk?' brk':'');
      elN.dataset.l=lane;
      elN.style.cssText='--lc:'+LANE_COLORS[lane]+';left:'+(lane*25)+'%;display:none';
      elN.innerHTML='<span class="bktile-in"><span class="bktile-lbl">'+esc(lbl)+'</span>'+(isBrk?'<i class="bktile-dot" aria-hidden="true"></i>':'')+'</span>';
      tileFrag.appendChild(elN);
      return {idx,beat,t:beat*beatMs,lane,lbl,freq,isBrk,state:'wait',shown:false,node:elN};
    });
    if(tilesEl) tilesEl.appendChild(tileFrag);

    /* build horizontal beat grid lines (one per beat across the 14s track) */
    const lineFrag=document.createDocumentFragment();
    beatLines=[];
    for(let b=0;b<=track.beats;b++){
      const ln=document.createElement('div');
      ln.className='bkline'+(b%4===0?' bar':'');
      ln.style.display='none';
      lineFrag.appendChild(ln);
      beatLines.push({t:b*beatMs,shown:false,node:ln});
    }
    if(linesEl) linesEl.appendChild(lineFrag);

    /* 4-beat count-in before t=0 so the first tiles scroll in smoothly */
    tStart=gNow()+4*beatMs;
    cancelAnimationFrame(raf);
    clearTimeout(pauseT); pauseT=0;
    raf=requestAnimationFrame(loop);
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
      playHit(best.freq,isPerf); leadTo(LEAD_VOL);
      flashTab(lane,'hit');
      showJudge(isPerf?'Perfect!':'Good',isPerf?'perf':'good');
      setCombo(combo>=2?combo+'×':'');
      if(typeof haptic==='function') haptic('tap');
    } else if(now>-beatMs*0.4){
      /* empty-lane tap penalty (light so accidental double-taps aren't fatal, stops mashing) */
      roundPts=Math.max(0,roundPts-0.25);
      combo=0;
      setCombo('');
      playMiss();
      flashTab(lane,'miss');
    }
  }

  function finishTrack(){
    phase='done';
    cancelAnimationFrame(raf); raf=0;
    clearTimeout(pauseT); pauseT=0;
    for(let l=0;l<4;l++) if(tabEls[l]) tabEls[l].classList.remove('guide');
    const nTotal=notes.length;
    const sc=Math.max(0,Math.min(100,Math.round((roundPts/Math.max(1,nTotal))*100)));
    if(timeEl&&lastTimeStr!=='0.0s'){ lastTimeStr='0.0s'; timeEl.textContent='0.0s'; }
    if(secTabs) secTabs.forEach(t=>{ t.classList.add('done'); t.classList.remove('now'); });
    showJudge(sc+'%',sc>=70?'perf':'miss');
    sfx(sc>=60?'good':'bad');
    gLater(()=>{
      showResult(sc,roundHits+' of '+nTotal+' beats · '+track.name+(maxCombo>=2?' · best streak '+maxCombo:''));
    },750);
  }

  function checkResume(){
    pauseT=0;
    if(ses!==gSession||phase!=='play') return;
    if(gPaused){ pauseT=setTimeout(checkResume,120); return; }
    raf=requestAnimationFrame(loop);
  }

  function loop(){
    raf=0;
    if(ses!==gSession){ stopSong(); return; }
    if(phase!=='play') return;
    if(gPaused){
      stopSong();
      if(!pauseT) pauseT=setTimeout(checkResume,120);
      return;
    }

    const now=gNow()-tStart;
    const hitY=stageH*0.84;
    const lead=CFG.lead;
    const mult=guideOn?1.35:1;
    const goodW=CFG.good*mult;

    syncSong(now);
    /* 4, 3, 2, 1 over the count-in */
    if(now<0){ const n=Math.min(COUNT_IN,Math.ceil(-now/beatMs)); if(n!==lastCount){ lastCount=n; showJudge(String(n),'count'); } }

    /* update HUD: 14.0s countdown, 14-second tab strip, section badge, beat LEDs */
    if(now>=0){
      const clamped=Math.min(TRACK_MS,now);
      const tStr=(Math.max(0,TRACK_MS-clamped)/1000).toFixed(1)+'s';
      if(tStr!==lastTimeStr){ lastTimeStr=tStr; if(timeEl) timeEl.textContent=tStr; }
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
      if(sec.name!==lastSecName){
        lastSecName=sec.name;
        if(secEl){
          secEl.textContent=sec.name;
          secEl.classList.toggle('isbrk',sec.name==='Breakdown');
          secEl.classList.toggle('isdrop',sec.name==='Drop');
        }
      }
      const led=Math.floor(beatNow)%4;
      if(led!==lastBeatLed && beatDots){
        if(lastBeatLed>=0&&beatDots[lastBeatLed]) beatDots[lastBeatLed].classList.remove('on');
        if(beatDots[led]) beatDots[led].classList.add('on');
        lastBeatLed=led;
      }
    } else {
      const cBeat=(((Math.floor((now+4*beatMs)/beatMs))%4)+4)%4;
      if(cBeat!==lastBeatLed && beatDots){
        if(lastBeatLed>=0&&beatDots[lastBeatLed]) beatDots[lastBeatLed].classList.remove('on');
        if(beatDots[cBeat]) beatDots[cBeat].classList.add('on');
        lastBeatLed=cBeat;
      }
    }

    /* position horizontal beat lines */
    for(let i=0;i<beatLines.length;i++){
      const bl=beatLines[i], dt=bl.t-now;
      if(dt>lead || dt<-300){
        if(bl.shown){ bl.shown=false; bl.node.style.display='none'; }
        continue;
      }
      const y=hitY*(1-dt/lead);
      if(!bl.shown){ bl.shown=true; bl.node.style.display='block'; }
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
        setCombo('');
        leadTo(0.14);
        showJudge('Miss','miss');
      }
      if(guideOn && n.state==='wait' && !nextGuide && dt>-goodW && dt<beatMs*1.5) nextGuide=n;
      if(dt>lead+80 || dt<-360){
        if(n.shown){ n.shown=false; n.node.style.display='none'; }
        continue;
      }
      const y=hitY*(1-dt/lead);
      if(!n.shown){ n.shown=true; n.node.style.display='block'; }
      n.node.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';
    }
    if(nextGuide!==lastGuideNote){
      if(lastGuideNote) lastGuideNote.node.classList.remove('guide');
      if(nextGuide) nextGuide.node.classList.add('guide');
      lastGuideNote=nextGuide;
    }
    const gLane=guideOn&&nextGuide?nextGuide.lane:-1;
    if(gLane!==lastGuideLane){
      if(lastGuideLane>=0&&tabEls[lastGuideLane]) tabEls[lastGuideLane].classList.remove('guide');
      if(gLane>=0&&tabEls[gLane]) tabEls[gLane].classList.add('guide');
      lastGuideLane=gLane;
    }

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

  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    const go=e.target.closest('[data-r="go"], #bkovl');
    if(go){ if(phase==='idle') startTrack(); return; }
    const tab=e.target.closest('[data-l]');
    if(tab && phase==='play') hitLane(+tab.dataset.l);
  };

  function onKey(e){
    if(gPaused||e.repeat) return;
    if(phase==='idle'&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); startTrack(); return; }
    if(phase==='play' && KEY_MAP[e.key]!=null){ e.preventDefault(); hitLane(KEY_MAP[e.key]); }
  }
  gOn(document,'keydown',onKey);
  gOn(window,'resize',updateStageH);
  gOn(document,'click',()=>{
    if(pauseT){
      setTimeout(()=>{
        if(ses===gSession&&phase==='play'&&!gPaused&&pauseT){
          clearTimeout(pauseT); pauseT=0;
          if(!raf) raf=requestAnimationFrame(loop);
        }
      },0);
    }
  });
  gClean(()=>{
    cancelAnimationFrame(raf); raf=0;
    clearTimeout(pauseT); pauseT=0;
    clearTimeout(composeT); composeT=0;
    composing=false;
    stopSong();
    song=null;
  });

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
