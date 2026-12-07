'use strict';
/* Hold Back — tap fast for GO signs, but stop yourself on STOP signs. Rules get trickier on harder levels. */
IMPL.holdback=function(el){
  /* trials, ms each sign shows, share of stop signs, rule set */
  const CFG=byDiff([{n:20,ms:1100,stop:.25,rule:'basic'},{n:24,ms:950,stop:.3,rule:'basic'},{n:26,ms:850,stop:.3,rule:'shape'},{n:28,ms:780,stop:.33,rule:'flip'},{n:30,ms:700,stop:.35,rule:'both'}]);
  /* a sign is {go, color, shape}; the rule decides which signs mean GO */
  const RULES={
    basic:{txt:'Tap on <b class="cw g">green</b>. Don’t tap on <b class="cw r">red</b>.',make:go=>({go,c:go?'g':'r',s:'c'})},
    shape:{txt:'Tap on <b>circles</b> (any color). Don’t tap on <b>squares</b> — even green ones.',make:go=>({go,c:pick(['g','r']),s:go?'c':'s'})},
    flip:{txt:'First half: tap <b class="cw g">green</b>. Second half the rule flips: tap <b class="cw r">red</b>!',make:(go,i,n)=>{ const late=i>=n/2; return {go,c:(go!==late)?'g':'r',s:'c'}; }},
    both:{txt:'Tap only <b class="cw g">green circles</b>. Not red ones, and not green squares.',make:go=>{ if(go) return {go,c:'g',s:'c'}; return rnd(2)?{go,c:'r',s:'c'}:{go,c:'g',s:'s'}; }}
  };
  const rule=RULES[CFG.rule];
  const trials=Array.from({length:CFG.n},(_,i)=>rule.make(rand()>CFG.stop,i,CFG.n));
  let ti=-1,hits=0,miss=0,fa=0,cr=0,tapped=false,running=false,flipShown=false;
  function draw(state,note){
    const T=trials[ti];
    el.innerHTML='<div class="gwrap"><div class="gstatus"><span class="gstat num">'+Math.max(0,ti+1)+'/'+CFG.n+'</span><span class="gstat num">✓ '+(hits+cr)+' · ✗ '+(miss+fa)+'</span></div>'+
      '<div class="ghint">'+rule.txt+'</div>'+
      '<button class="hbpad'+(state==='sign'?' live':'')+'" id="hbpad" aria-label="Tap pad">'+
        (state==='idle'?'<span class="btn primary">Start</span>':state==='sign'?'<span class="sign '+T.c+' '+T.s+' a-pop"></span>':'<span class="dotc">'+(note||'')+'</span>')+'</button>'+
      gMsg(state==='flip'?'Rule flip! Now tap RED':'',state==='flip'?'bad':'')+gBar()+'</div>';
  }
  function next(){
    ti++; tapped=false;
    if(ti>=CFG.n){ running=false; const sc=Math.round((hits+cr)/CFG.n*100-fa*2);
      showResult(Math.max(0,Math.min(100,sc)),hits+' quick taps · held back '+cr+' of '+(cr+fa)+' times'); return; }
    if(CFG.rule==='flip'&&!flipShown&&ti>=CFG.n/2){ flipShown=true; ti--; draw('flip'); tone(300,.2); gLater(next,1600); return; }
    draw('sign');
    const i=ti; gLater(()=>{ if(ti!==i) return; const T=trials[i];
      if(!tapped){ if(T.go){ miss++; } else { cr++; } }
      draw('gap'); gLater(next,280+rnd(250)); },CFG.ms);
  }
  el.onpointerdown=e=>{ if(!e.target.closest('#hbpad')) return; e.preventDefault();
    if(!running){ running=true; draw('gap','Get ready…'); gLater(next,900); return; }
    if(ti<0||ti>=CFG.n||tapped) return; const T=trials[ti]; if(!T||!$('#hbpad.live')) return;
    tapped=true; if(T.go){ hits++; tone(760,.05); $('#hbpad').classList.add('ok'); } else { fa++; sfx('bad'); $('#hbpad').classList.add('no'); } };
  gHint(()=>'Go a touch slower — it’s better to wait a split second than to tap a STOP sign');
  draw('idle');
};
