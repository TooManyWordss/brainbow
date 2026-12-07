'use strict';
/* Echo Beat — watch and listen, then repeat a growing sequence */
IMPL.echo=function(el){
  /* pads, rounds to clear, starting length, note speed (ms) */
  const CFG=byDiff([{p:3,r:4,s:2,ms:700},{p:4,r:6,s:3,ms:520},{p:4,r:8,s:3,ms:420},{p:6,r:9,s:4,ms:360},{p:6,r:11,s:4,ms:290}]);
  const FQ=CFG.p===4?[262,330,392,523]:CFG.p===3?[262,330,392]:[262,294,330,392,440,523];
  const colors=['var(--w2)','var(--w3)','var(--w6)','var(--w5)','var(--w1)','var(--w4)'].slice(0,CFG.p);
  const names=(CFG.p===6?['low','second','middle','fourth','high','top']:CFG.p===3?['low','mid','high']:['low','mid','high','top']);
  const RN=CFG.r, score=r=>Math.round(r/RN*100);
  let seq=[],round=0,inputPos=0,phase='idle';
  function draw(note,kind){
    const lbl=phase==='watch'?'Listen…':phase==='input'?'Your turn':phase==='idle'?'Ready':'';
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(Math.min(round,RN),RN)+'<span class="gstat">'+lbl+'</span></div>'+
      '<div class="ghint">Watch and listen, then tap the pads in the same order. Each round adds a note.</div>'+
      '<div class="pads" style="'+(CFG.p===6?'grid-template-columns:repeat(3,1fr);max-width:330px':CFG.p===3?'grid-template-columns:repeat(3,1fr);max-width:330px':'')+'">'+colors.map((c,i)=>'<button class="pad" data-i="'+i+'" style="--pc:'+c+'" aria-label="Pad '+names[i]+'" '+(phase!=='input'?'disabled':'')+'></button>').join('')+'</div>'+
      '<div class="seqdots" aria-hidden="true">'+seq.map(()=>'<i></i>').join('')+'</div>'+
      (phase==='idle'?'<button class="btn primary" data-r="start">Start</button>':gMsg(note,kind))+gBar()+'</div>';
  }
  function lit(i,on){ const p=el.querySelector('.pad[data-i="'+i+'"]'); if(p) p.classList.toggle('lit',on); }
  function play(){
    phase='watch'; inputPos=0; draw('Round '+(round+1)); let k=0;
    const step=()=>{ if(k>0) lit(seq[k-1],false);
      if(k>=seq.length){ phase='input'; draw('Repeat the '+seq.length+' notes'); return; }
      lit(seq[k],true); tone(FQ[seq[k]],0.26); k++; gLater(step,CFG.ms); };
    gLater(step,550);
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.r==='start'){ seq=Array.from({length:CFG.s},()=>rnd(CFG.p)); play(); return; }
    if(b.dataset.i!=null && phase==='input'){
      const i=+b.dataset.i; tone(FQ[i],0.2); lit(i,true); gLater(()=>lit(i,false),180);
      if(i===seq[inputPos]){
        inputPos++; const d=el.querySelectorAll('.seqdots i')[inputPos-1]; if(d) d.classList.add('done');
        if(inputPos>=seq.length){ round++; phase='between';
          if(round>=RN){ gLater(()=>showResult(100,'Perfect pitch memory'),400); return; }
          gLater(()=>{ draw('Nice! One more note…','ok'); gLater(()=>{ seq.push(rnd(CFG.p)); play(); },750); },300);
        }
      } else {
        phase='over'; b.classList.add('shake'); sfx('bad');
        el.querySelector('.gmsg').innerHTML='<span class="a-fade">That was the '+names[seq[inputPos]]+' pad</span>'; el.querySelector('.gmsg').className='gmsg bad';
        lit(seq[inputPos],true);
        gLater(()=>showResult(score(round),'You held '+round+' of '+RN+' rounds'),1100);
      }
    }
  };
  gHint(()=>{ if(phase!=='input') return phase==='idle'?'Start the round first':'Watch and listen first — hints work on your turn';
    const n=seq[inputPos];
    return ()=>{ lit(n,true); tone(FQ[n],0.26); gLater(()=>lit(n,false),500);
      hintShow(el,'Next is the '+names[n]+' pad','.pad[data-i="'+n+'"]'); }; });
  draw();
};
