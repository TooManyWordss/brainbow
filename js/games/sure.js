'use strict';
/* Sure Thing — answer quick mental math & logic questions accurately. */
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
  const CFG=byDiff([
    {r:6,k:['add','sub','days'],sec:0},
    {r:7,k:['add','sub','mul','days'],sec:0},
    {r:7,k:['mul','big','pct','days'],sec:0},
    {r:8,k:['big','est','pct','seq','days'],sec:12},
    {r:8,k:['big','est','pct','seq','days','mul'],sec:8}
  ]);
  /* distinct options; numeric questions are topped up to 4 with near misses when the makers' distractors collide */
  function options(a,w){
    const opts=[...new Set([String(a)].concat(w.map(String)))];
    if(typeof a==='number') for(const d of [1,-1,2,-2,10,-10,5]){ if(opts.length>=4) break; const x=a+d; if(x>=0&&!opts.includes(String(x))) opts.push(String(x)); }
    return shuffle(opts.slice(0,4));
  }
  /* no question twice in one game (bounded re-roll) */
  const seen=new Set();
  const rounds=Array.from({length:CFG.r},()=>{
    let q,a,w; for(let t=0;t<40;t++){ [q,a,w]=Q[pick(CFG.k)](); if(!seen.has(q)) break; } seen.add(q);
    return {q,a:String(a),opts:options(a,w)};
  });
  let ri=0,picked=null,total=0,busy=false,tok=0,rightN=0;
  const per=100/CFG.r;
  function draw(){
    const Qn=rounds[ri];
    const ok=picked===Qn.a;
    el.innerHTML='<div class="gwrap">'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s'+(picked?';animation-play-state:paused':'')+'"></i></div>':'')+
      '<div class="card bigq">'+esc(Qn.q)+(Qn.q.endsWith('?')?'':' = ?')+'</div>'+
      '<div class="optrow">'+Qn.opts.map(o=>{
        let c='';
        if(picked){ if(o===Qn.a) c=' good'; else if(o===picked) c=' bad'; }
        return '<button class="tac opt'+c+'" data-o="'+esc(o)+'">'+esc(o)+'</button>';
      }).join('')+'</div>'+
      gMsg(picked?(ok?'':Qn.a):'',picked?(ok?'ok':'bad'):'')+'</div>';
  }
  function begin(){
    draw();
    const t=++tok;
    if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) answer('⏱'); },CFG.sec*1000);
  }
  function answer(o){
    if(busy) return;
    const Qn=rounds[ri]; busy=true; picked=o; tok++;
    const ok=o===Qn.a;
    if(ok){ rightN++; total+=per; }
    sfx(ok?'good':'bad');
    draw();
    gLater(()=>{
      ri++; picked=null; busy=false;
      if(ri<rounds.length) begin();
      else showResult(Math.round(total),rightN+' of '+CFG.r+' right');
    },1150);
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||busy) return;
    if(b.dataset.o!=null) answer(b.dataset.o);
  };
  gHint(()=>{
    if(busy) return null;
    const Qn=rounds[ri];
    if(Qn.hinted) return 'You’ve already ruled out what a hint can for this question';
    const wrong=Qn.opts.filter(o=>o!==Qn.a);
    if(wrong.length<2) return null;
    const out=wrong.slice(0,Math.max(1,wrong.length-1));
    return ()=>{ Qn.hinted=true;
      el.querySelectorAll('[data-o]').forEach(b=>{ if(out.includes(b.dataset.o)) b.disabled=true; });
      hintShow(el,'Ruled out '+out.length+' wrong answer'+(out.length>1?'s':''));
    };
  });
  begin();
};
