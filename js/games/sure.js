'use strict';
/* Sure Thing — answer quick questions, but first say how sure you are.
   Points reward knowing what you know: right and sure scores most, wrong and sure scores nothing. */
IMPL.sure=function(el){
  const R=(a,b)=>a+rnd(b-a+1);
  /* question makers: [question, answer, wrong options] */
  const Q={
    add:()=>{ const a=R(12,69),b=R(12,49); return [a+' + '+b,a+b,[a+b+10,a+b-1,a+b+1]]; },
    sub:()=>{ const a=R(40,99),b=R(11,39); return [a+' − '+b,a-b,[a-b+10,a-b-1,a-b+2]]; },
    mul:()=>{ const a=R(3,12),b=R(3,12); return [a+' × '+b,a*b,[a*b+a,a*b-b,a*b+1]]; },
    big:()=>{ const a=R(2,9),b=R(a+1,12),c=R(2,9),d=R(c+1,12); const x=a/b,y=c/d; if(Math.abs(x-y)<.02) return Q.big();
      return ['Which is bigger: '+a+'/'+b+' or '+c+'/'+d+'?',x>y?a+'/'+b:c+'/'+d,[x>y?c+'/'+d:a+'/'+b,'They’re equal']]; },
    est:()=>{ const a=R(31,89),b=R(11,49), p=a*b, r=Math.round(p/100)*100; return ['About how much is '+a+' × '+b+'?','≈ '+r,['≈ '+(r+600),'≈ '+Math.max(100,r-500),'≈ '+(r*2)]]; },
    pct:()=>{ const p=pick([10,20,25,50,75]),n=R(2,20)*20; return [p+'% of '+n,p*n/100,[p*n/100+n/10,p*n/100*2,Math.round(n/p)]]; },
    days:()=>{ const d=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], i=rnd(7), k=R(3,30); return ['If today is '+d[i]+', what day is it in '+k+' days?',d[(i+k)%7],[d[(i+k+1)%7],d[(i+k+6)%7]]]; },
    seq:()=>{ const a=R(2,9),k=R(2,4); return ['What comes next: '+a+', '+a*k+', '+a*k*k+', …',a*k*k*k,[a*k*k+a*k,a*k*k*2,a*k*k*k+k]]; }
  };
  const CFG=byDiff([{r:6,k:['add','sub','days'],sec:0},{r:7,k:['add','sub','mul','days'],sec:0},{r:7,k:['mul','big','pct','days'],sec:0},{r:8,k:['big','est','pct','seq','days'],sec:12},{r:8,k:['big','est','pct','seq','days','mul'],sec:8}]);
  const rounds=Array.from({length:CFG.r},()=>{ const [q,a,w]=Q[pick(CFG.k)](); const opts=[...new Set([String(a)].concat(w.map(String)))].slice(0,4); return {q,a:String(a),opts:shuffle(opts)}; });
  let ri=0,stage='conf',conf=null,picked=null,total=0,busy=false,tok=0, sureN=0,sureRight=0,guessN=0,guessRight=0;
  const per=100/CFG.r;
  function draw(){
    const Qn=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">'+(stage==='conf'?'First: how sure are you that you’ll get this right?':'Now answer.')+' Right &amp; sure = most points. Wrong &amp; sure = none. Honest guesses still earn a little.</div>'+
      (CFG.sec&&stage==='ans'?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s'+(picked?';animation-play-state:paused':'')+'"></i></div>':'')+
      '<div class="card bigq">'+esc(Qn.q)+(Qn.q.endsWith('?')?'':' = ?')+'</div>'+
      (stage==='conf'?'<div class="optrow"><button class="tac opt confb" data-c="sure">💪 I’m sure</button><button class="tac opt confb" data-c="guess">🤔 Not sure</button></div>':
       '<div class="optrow">'+Qn.opts.map(o=>{ let c=''; if(picked){ if(o===Qn.a) c=' good'; else if(o===picked) c=' bad'; } return '<button class="tac opt'+c+'" data-o="'+esc(o)+'">'+esc(o)+'</button>'; }).join('')+'</div>')+
      gMsg(picked?((picked===Qn.a?'Right':'Not quite — it’s '+Qn.a)+(conf==='sure'?(picked===Qn.a?' · and you knew it':' · you felt sure, but weren’t'):(picked===Qn.a?' · trust yourself more!':' · good call to be unsure'))):(stage==='ans'?'You said: '+(conf==='sure'?'I’m sure':'Not sure'):''),picked?(picked===Qn.a?'ok':'bad'):'')+gBar()+'</div>';
  }
  function answer(o){
    if(busy||stage!=='ans') return; const Qn=rounds[ri]; busy=true; picked=o; tok++;
    const ok=o===Qn.a;
    if(conf==='sure'){ sureN++; if(ok) sureRight++; } else { guessN++; if(ok) guessRight++; }
    total+=per*(conf==='sure'?(ok?1:0):(ok?.6:.35)); sfx(ok?'good':'bad'); draw();
    gLater(()=>{ ri++; picked=null; conf=null; stage='conf'; busy=false;
      if(ri<rounds.length) draw(); else showResult(Math.round(total),'Sure '+sureN+'× (right '+sureRight+') · unsure '+guessN+'× (right '+guessRight+')'); },1500);
  }
  el.onclick=e=>{ const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.c){ conf=b.dataset.c; stage='ans'; sfx('tap'); draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) answer('⏱'); },CFG.sec*1000); return; }
    if(b.dataset.o!=null) answer(b.dataset.o); };
  gHint(()=>{ if(busy) return null; const Qn=rounds[ri]; if(stage==='conf') return 'Decide how sure you feel first — that part is all you';
    const wrong=Qn.opts.filter(o=>o!==Qn.a); if(wrong.length<2) return null; const out=wrong.slice(0,Math.max(1,wrong.length-1));
    return ()=>{ el.querySelectorAll('[data-o]').forEach(b=>{ if(out.includes(b.dataset.o)){ b.disabled=true; } }); hintShow(el,'Ruled out '+out.length+' wrong answer'+(out.length>1?'s':'')); }; });
  draw();
};
