'use strict';
/* Hold Back — tap fast for GO signs, but stop yourself on STOP signs. Rules get trickier on harder levels. */
IMPL.holdback=function(el){
  /* trials, ms each sign shows, share of stop signs, rule set */
  const CFG=byDiff([{n:20,ms:1100,stop:.25,rule:'basic'},{n:24,ms:950,stop:.3,rule:'basic'},{n:26,ms:850,stop:.3,rule:'shape'},{n:28,ms:780,stop:.33,rule:'flip'},{n:30,ms:700,stop:.35,rule:'both'}]);
  /* a sign is {go, color, shape}; the rule decides which signs mean GO */
  const RULES={
    basic:{txt:()=>'Tap <b class="cw g">green</b>',make:go=>({go,c:go?'g':'r',s:'c'})},
    shape:{txt:()=>'Tap <b>circles</b>',make:go=>({go,c:pick(['g','r']),s:go?'c':'s'})},
    flip:{txt:f=>f?'Tap <b class="cw r">red</b>':'Tap <b class="cw g">green</b>',make:(go,i,n)=>{ const late=i>=n/2; return {go,c:(go!==late)?'g':'r',s:'c'}; }},
    both:{txt:()=>'Tap <b class="cw g">green circles</b>',make:go=>{ if(go) return {go,c:'g',s:'c'}; return rnd(2)?{go,c:'r',s:'c'}:{go,c:'g',s:'s'}; }}
  };
  const rule=RULES[CFG.rule];
  const colorMark=CFG.rule==='basic'||CFG.rule==='flip';
  const trials=Array.from({length:CFG.n},(_,i)=>rule.make(rand()>CFG.stop,i,CFG.n));
  const ses=gSession;
  let ti=-1,hits=0,miss=0,fa=0,cr=0,tapped=false,running=false,flipShown=false,trialTok=0;

  function draw(state,note){
    const T=trials[ti];
    const done=Math.max(0,Math.min(CFG.n,state==='gap'&&ti>=0?ti+1:Math.max(0,ti)));
    const pct=(done/CFG.n*100).toFixed(1);
    let inner='';
    if(state==='idle') inner='<span class="btn primary">Start</span>';
    else if(state==='sign'){
      const mk=colorMark?'<span class="sign-mk" aria-hidden="true">'+(T.c==='g'?'✓':'✕')+'</span>':'';
      inner='<span class="sign '+T.c+' '+T.s+' a-pop">'+mk+'</span>';
    } else if(state==='flip') inner='<span class="hbready a-pop">Rule flip!</span>';
    else if(note) inner='<span class="hbready">'+esc(note)+'</span>';
    else inner='<span class="dotc" aria-hidden="true"></span>';

    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill num" id="hbcnt">'+done+' / '+CFG.n+'</span>'+
        '<span class="gpill num'+(hits?' good':'')+'" id="hbhits">Hits '+hits+'</span>'+
      '</div>'+
      '<div class="prog"><i style="width:'+pct+'%"></i></div>'+
      '<div class="gcue'+(state==='flip'?' a-pop':'')+'">'+rule.txt(flipShown)+'</div>'+
      '<button class="hbpad'+(state==='sign'?' live':'')+'" id="hbpad" aria-label="Tap pad">'+inner+'</button>'+
      (state==='flip'?'<div class="gmsg bad" role="status"><span class="a-pop">Rule flip!</span></div>':gMsg(''))+
    '</div>';
  }

  function scheduleGap(){
    draw('gap');
    const tok=++trialTok;
    gLater(()=>{ if(tok===trialTok) next(); },280+rnd(250));
  }

  function next(){
    ti++; tapped=false;
    if(ti>=CFG.n){
      running=false;
      document.removeEventListener('keydown',onKey);
      const sc=Math.round((hits+cr)/CFG.n*100-fa*2);
      showResult(Math.max(0,Math.min(100,sc)),hits+' quick taps · held back '+cr+' of '+(cr+fa)+' times');
      return;
    }
    if(CFG.rule==='flip'&&!flipShown&&ti>=CFG.n/2){
      flipShown=true; ti--;
      draw('flip'); tone(300,.2);
      const tok=++trialTok;
      gLater(()=>{ if(tok===trialTok) next(); },1600);
      return;
    }
    draw('sign');
    const tok=++trialTok, i=ti;
    gLater(()=>{
      if(tok!==trialTok||ti!==i) return;
      const T=trials[i];
      if(!tapped){ if(T.go) miss++; else cr++; }
      scheduleGap();
    },CFG.ms);
  }

  function tap(){
    if(gPaused) return;
    if(!running){
      running=true;
      draw('gap','Get ready…');
      const tok=++trialTok;
      gLater(()=>{ if(tok===trialTok) next(); },800);
      return;
    }
    if(ti<0||ti>=CFG.n||tapped) return;
    const pad=$('#hbpad'); if(!pad||!pad.classList.contains('live')) return;
    const T=trials[ti]; if(!T) return;
    tapped=true;
    const tok=++trialTok;
    if(T.go){ hits++; tone(760,.05); pad.classList.add('ok'); }
    else { fa++; sfx('bad'); pad.classList.add('no'); }
    const h=$('#hbhits'); if(h){ h.textContent='Hits '+hits; h.classList.toggle('good',hits>0); }
    gLater(()=>{ if(tok===trialTok) scheduleGap(); },200);
  }

  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(!e.target.closest('#hbpad')) return;
    e.preventDefault();
    tap();
  };

  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.repeat) return;
    if(e.key===' '||e.key==='Enter'){ e.preventDefault(); tap(); }
  }
  document.addEventListener('keydown',onKey);

  gHint(()=>'Wait a split second before tapping so you don’t hit a STOP sign');
  draw('idle');
};
