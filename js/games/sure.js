'use strict';
/* Sure Thing — answer quick mental math & logic questions accurately. */
IMPL.sure=function(el){
  const R=(a,b)=>a+rnd(b-a+1);
  const pickWrong=(ans,cands)=>{
    const w=[];
    for(const v of cands){
      if(v!==ans && !w.includes(v)) w.push(v);
      if(w.length===3) break;
    }
    return w;
  };
  /* question makers: [question, answer, wrong options] */
  const Q={
    add:()=>{ const a=R(12,69),b=R(12,49),s=a+b; return [a+' + '+b,s,[s+10,s-1,s+1]]; },
    sub:()=>{ const a=R(40,99),b=R(11,39),s=a-b; return [a+' − '+b,s,[s+10,s-1,s+2]]; },
    mul:()=>{ const a=R(3,12),b=R(3,12),s=a*b; return [a+' × '+b,s,[s+a,s-b,s+1]]; },
    big:()=>{ const a=R(2,9),b=R(a+1,12),c=R(2,9),d=R(c+1,12); const x=a/b,y=c/d; if(Math.abs(x-y)<.02) return Q.big();
      return ['Which is bigger: '+a+'/'+b+' or '+c+'/'+d+'?',x>y?a+'/'+b:c+'/'+d,[x>y?c+'/'+d:a+'/'+b,'They’re equal']]; },
    est:()=>{ const a=R(31,89),b=R(11,49), p=a*b, r=Math.round(p/100)*100;
      const w=pickWrong(r,[r+600,r-500,r*2,r+400,r-300,r+900].filter(v=>v>=100));
      return ['About how much is '+a+' × '+b+'?','≈ '+r,w.map(v=>'≈ '+v)]; },
    pct:()=>{ const p=pick([10,20,25,50,75]),n=R(2,20)*20,ans=p*n/100,step=Math.max(5,Math.round(n/10));
      const w=pickWrong(ans,[ans+step,ans*2,Math.round(ans/2),ans-step,Math.round(n/p),ans+10,ans+20].filter(v=>v>0));
      return [p+'% of '+n,ans,w]; },
    days:()=>{ const d=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], i=rnd(7), k=R(3,30); return ['If today is '+d[i]+', what day is it in '+k+' days?',d[(i+k)%7],[d[(i+k+1)%7],d[(i+k+6)%7]]]; },
    seq:()=>{ const a=R(2,9),k=R(2,4),ans=a*k*k*k;
      const w=pickWrong(ans,[a*k*k+a*k,a*k*k*(k+1),ans+k,ans-a,a*k*k*2+a].filter(v=>v>0));
      return ['What comes next: '+a+', '+a*k+', '+a*k*k+', …',ans,w]; }
  };
  const CFG=byDiff([
    {r:6,k:['add','sub','days'],sec:0},
    {r:7,k:['add','sub','mul','days'],sec:0},
    {r:7,k:['mul','big','pct','days'],sec:0},
    {r:8,k:['big','est','pct','seq','days'],sec:12},
    {r:8,k:['big','est','pct','seq','days','mul'],sec:8}
  ]);
  const seen=new Set();
  const rounds=Array.from({length:CFG.r},()=>{
    let q,a,w; for(let t=0;t<40;t++){ [q,a,w]=Q[pick(CFG.k)](); if(!seen.has(q)) break; } seen.add(q);
    const opts=[...new Set([String(a)].concat(w.map(String)))].slice(0,4);
    return {q,a:String(a),opts:shuffle(opts)};
  });
  const ses=gSession;
  let ri=0,total=0,busy=false,tok=0,rightN=0;
  const per=100/CFG.r;
  function draw(){
    const Qn=rounds[ri];
    pips(ri,rounds.length);
    el.innerHTML='<div class="gwrap">'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s"></i></div>':'')+
      '<div class="card bigq">'+esc(Qn.q)+(Qn.q.endsWith('?')?'':' = ?')+'</div>'+
      '<div class="optrow'+(Qn.opts.length===3?' n3':'')+'">'+Qn.opts.map(o=>
        '<button class="tac opt" data-o="'+esc(o)+'">'+esc(o)+'</button>'
      ).join('')+'</div>'+
      gMsg('')+'</div>';
  }
  function begin(){
    draw();
    const t=++tok;
    if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) answer('⏱'); },CFG.sec*1000);
  }
  function answer(o){
    if(busy) return;
    const Qn=rounds[ri]; busy=true; tok++;
    const ok=o===Qn.a;
    if(ok){ rightN++; total+=per; }
    sfx(ok?'good':'bad');
    const mc=el.querySelector('.moodclock i');
    if(mc) mc.style.animationPlayState='paused';
    el.querySelectorAll('.opt').forEach(b=>{
      const v=b.dataset.o;
      if(v===Qn.a) b.classList.add('good');
      else if(v===o) b.classList.add('bad','shake');
    });
    const m=el.querySelector('.gmsg');
    if(m){
      if(ok){ m.className='gmsg ok'; m.innerHTML=''; }
      else {
        m.className='gmsg bad';
        m.innerHTML='<span class="a-fade">'+esc(o==='⏱'?'Out of time · '+Qn.a:Qn.a)+'</span>';
      }
    }
    gLater(()=>{
      ri++; busy=false;
      if(ri<rounds.length) begin();
      else {
        document.removeEventListener('keydown',onKey);
        showResult(Math.round(total),rightN+' of '+CFG.r+' right');
      }
    },ok?480:1050);
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||busy) return;
    if(b.dataset.o!=null) answer(b.dataset.o);
  };
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.repeat) return;
    if(e.key>='1'&&e.key<='4'){
      const b=el.querySelectorAll('.opt')[+e.key-1];
      if(b&&!b.disabled){ e.preventDefault(); answer(b.dataset.o); }
    }
  }
  document.addEventListener('keydown',onKey);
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
