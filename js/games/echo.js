'use strict';
/* Echo Beat — watch and listen, then repeat a growing sequence */
IMPL.echo=function(el){
  /* pads, rounds to clear, starting length, note speed (ms) */
  const CFG=byDiff([{p:3,r:4,s:2,ms:700},{p:4,r:6,s:3,ms:520},{p:4,r:8,s:3,ms:420},{p:6,r:9,s:4,ms:360},{p:6,r:11,s:4,ms:290}]);
  const FQ=CFG.p===4?[262,330,392,523]:CFG.p===3?[262,330,392]:[262,294,330,392,440,523];
  const colors=['var(--w2)','var(--w3)','var(--w6)','var(--w5)','var(--w1)','var(--w4)'].slice(0,CFG.p);
  const names=(CFG.p===6?['low','second','middle','fourth','high','top']:CFG.p===3?['low','mid','high']:['low','mid','high','top']);
  const RN=CFG.r, score=r=>Math.round(r/RN*100);
  const ses=gSession;
  let seq=[],round=0,inputPos=0,phase='idle';
  const flashTok=new Array(CFG.p).fill(0);
  let padEls=[],dotsEl=null,stEl=null,lenEl=null,goBtn=null,msgEl=null;

  function build(){
    pips(0,RN);
    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill" id="echost">Ready</span>'+
        '<span class="gpill num" id="echolen">'+CFG.s+' notes</span>'+
      '</div>'+
      '<div class="pads" style="'+(CFG.p===6||CFG.p===3?'grid-template-columns:repeat(3,1fr);max-width:330px':'')+'">'+
        colors.map((c,i)=>'<button class="pad" data-i="'+i+'" style="--pc:'+c+'" aria-label="Pad '+names[i]+'"></button>').join('')+
      '</div>'+
      '<div class="seqdots" id="echodots" aria-hidden="true"></div>'+
      '<button class="btn primary" id="echogo" data-r="start">Start</button>'+
      gMsg('')+
    '</div>';
    padEls=Array.from(el.querySelectorAll('.pad'));
    dotsEl=$('#echodots'); stEl=$('#echost'); lenEl=$('#echolen'); goBtn=$('#echogo');
    msgEl=el.querySelector('.gmsg');
  }

  function setPhase(nextPhase){
    phase=nextPhase;
    const allow=phase==='input'||phase==='idle';
    for(let i=0;i<padEls.length;i++) padEls[i].disabled=!allow;
    if(goBtn) goBtn.hidden=phase!=='idle';
    if(stEl){
      if(phase==='idle'){ stEl.textContent='Ready'; stEl.className='gpill'; }
      else if(phase==='watch'){ stEl.textContent='Watch…'; stEl.className='gpill gold'; }
      else if(phase==='input'){ stEl.textContent='Your turn'; stEl.className='gpill good'; }
      else if(phase==='between'){ stEl.textContent='Nice!'; stEl.className='gpill good'; }
      else if(phase==='over'){ stEl.textContent='Missed'; stEl.className='gpill bad'; }
    }
  }

  function lit(i,on){ const p=padEls[i]; if(p) p.classList.toggle('lit',on); }
  function flashPad(i,ms){
    const t=++flashTok[i];
    lit(i,true);
    gLater(()=>{ if(flashTok[i]===t) lit(i,false); },ms);
  }

  function play(leadMs){
    pips(round,RN);
    inputPos=0;
    setPhase('watch');
    if(lenEl) lenEl.textContent=seq.length+' notes';
    if(dotsEl) dotsEl.innerHTML=seq.map(()=>'<i></i>').join('');
    if(msgEl){ msgEl.className='gmsg'; msgEl.innerHTML=''; }
    for(let i=0;i<padEls.length;i++){ flashTok[i]++; padEls[i].classList.remove('lit','hintglow','shake'); }
    let k=0;
    const offMs=Math.max(80,Math.round(0.55*CFG.ms));
    const step=()=>{
      const idx=seq[k];
      flashPad(idx,offMs);
      tone(FQ[idx],Math.min(0.26,offMs/1000));
      k++;
      if(k>=seq.length){
        gLater(()=>{ setPhase('input'); },offMs);
      } else {
        gLater(step,CFG.ms);
      }
    };
    gLater(step,leadMs!=null?leadMs:260);
  }

  function startGame(){
    if(phase!=='idle') return;
    seq=Array.from({length:CFG.s},()=>rnd(CFG.p));
    play(260);
  }

  function tapPad(i){
    if(gPaused) return;
    if(phase==='idle'){ startGame(); return; }
    if(phase!=='input') return;
    const p=padEls[i]; if(!p) return;
    p.classList.remove('hintglow');
    if(i===seq[inputPos]){
      tone(FQ[i],0.2);
      flashPad(i,180);
      inputPos++;
      const d=dotsEl&&dotsEl.children[inputPos-1];
      if(d) d.classList.add('done');
      if(inputPos>=seq.length){
        round++;
        setPhase('between');
        if(round>=RN){
          gLater(()=>showResult(100,'Perfect pitch memory'),400);
          return;
        }
        gLater(()=>{ seq.push(rnd(CFG.p)); play(240); },280);
      }
    } else {
      setPhase('over');
      if(p.classList.contains('shake')){
        p.classList.remove('shake');
        requestAnimationFrame(()=>{ if(ses===gSession&&p.isConnected) p.classList.add('shake'); });
      } else {
        p.classList.add('shake');
      }
      sfx('bad');
      if(msgEl){
        msgEl.className='gmsg bad';
        msgEl.innerHTML='<span class="a-fade">That was the '+names[seq[inputPos]]+' pad</span>';
      }
      flashTok[seq[inputPos]]++;
      lit(seq[inputPos],true);
      gLater(()=>showResult(score(round),'You held '+round+' of '+RN+' rounds'),1100);
    }
  }

  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    const go=e.target.closest('[data-r="start"]');
    if(go){ e.preventDefault(); startGame(); return; }
    const pad=e.target.closest('.pad');
    if(pad&&!pad.disabled){ e.preventDefault(); tapPad(+pad.dataset.i); }
  };

  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    const go=e.target.closest('[data-r="start"]');
    if(go){ startGame(); return; }
    const pad=e.target.closest('.pad');
    if(pad&&!pad.disabled) tapPad(+pad.dataset.i);
  };

  function onKey(e){
    if(gPaused||e.repeat) return;
    if(phase==='idle'&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); startGame(); return; }
    if(e.key>='1'&&e.key<=String(CFG.p)){
      if(phase==='idle'||phase==='input'){ e.preventDefault(); tapPad(+e.key-1); }
    }
  }
  gOn(document,'keydown',onKey);

  gHint(()=>{ if(phase!=='input') return phase==='idle'?'Start the round first':'Watch and listen first — hints work on your turn';
    const n=seq[inputPos];
    return ()=>{ flashPad(n,500); tone(FQ[n],0.26);
      hintShow(el,'Next is the '+names[n]+' pad','.pad[data-i="'+n+'"]'); }; });

  build();
};
