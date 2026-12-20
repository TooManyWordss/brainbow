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
  /* pick 3 distractors with a uniformly random split below vs above the answer so rank can't be gamed */
  const spreadWrong=(ans,negOff,posOff)=>{
    const neg=shuffle([...new Set(negOff.map(d=>ans+d).filter(v=>v>0&&v!==ans))]);
    const pos=shuffle([...new Set(posOff.map(d=>ans+d).filter(v=>v>0&&v!==ans))]);
    const below=rnd(4);
    const w=neg.slice(0,below).concat(pos.slice(0,3-below));
    for(const v of pos.concat(neg)){
      if(w.length>=3) break;
      if(!w.includes(v)) w.push(v);
    }
    return w.slice(0,3);
  };
  const EQ_FRACS=[[1,2],[1,3],[2,3],[1,4],[3,4],[1,5],[2,5],[3,5],[4,5],[1,6],[5,6]];
  /* question makers: [question, answer, wrong options] */
  const Q={
    add:()=>{ const a=R(12,69),b=R(12,49),s=a+b; return [a+' + '+b,s,spreadWrong(s,[-1,-2,-9,-10,-11],[1,2,9,10,11])]; },
    sub:()=>{ const a=R(40,99),b=R(11,39),s=a-b; return [a+' − '+b,s,spreadWrong(s,[-1,-2,-3,-9,-10,-11],[1,2,3,9,10,11])]; },
    mul:()=>{ const a=R(3,12),b=R(3,12),s=a*b; return [a+' × '+b,s,spreadWrong(s,[-a,-b,-1,-2,-(a-1)],[a,b,1,2,a+1])]; },
    big:()=>{
      if(rand()<0.25){
        const [p,q]=pick(EQ_FRACS);
        const maxM=Math.max(2,Math.floor(15/q));
        const ms=shuffle(Array.from({length:maxM},(_,i)=>i+1));
        const m1=ms[0], m2=ms[1]||2;
        const f1=(p*m1)+'/'+(q*m1), f2=(p*m2)+'/'+(q*m2);
        return ['Which is bigger: '+f1+' or '+f2+'?','They’re equal',[f1,f2]];
      }
      for(let tries=0;tries<40;tries++){
        const a=R(2,9),b=R(a+1,12),c=R(2,9),d=R(c+1,12);
        const x=a/b,y=c/d;
        if(Math.abs(x-y)>=.02) return ['Which is bigger: '+a+'/'+b+' or '+c+'/'+d+'?',x>y?a+'/'+b:c+'/'+d,[x>y?c+'/'+d:a+'/'+b,'They’re equal']];
      }
      return ['Which is bigger: 3/5 or 5/8?','5/8',['3/5','They’re equal']];
    },
    est:()=>{ const a=R(31,89),b=R(11,49), p=a*b, r=Math.round(p/100)*100;
      const w=pickWrong(r,shuffle([r+600,r-500,r*2,r+400,r-300,r+900,r-200].filter(v=>v>=100)));
      return ['About how much is '+a+' × '+b+'?','≈ '+r,w.map(v=>'≈ '+v)]; },
    pct:()=>{ const p=pick([10,20,25,50,75]),n=R(2,20)*20,ans=p*n/100,step=Math.max(5,Math.round(n/10));
      const w=pickWrong(ans,shuffle([ans+step,ans*2,Math.round(ans/2),ans-step,Math.round(n/p),ans+10,ans-10,ans+20].filter(v=>v>0)));
      return [p+'% of '+n,ans,w]; },
    days:()=>{
      const d=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], i=rnd(7), k=R(3,30), ansIdx=(i+k)%7;
      const neg=shuffle([-1,-2,-3]), pos=shuffle([1,2,3]), below=rnd(4);
      const offs=neg.slice(0,below).concat(pos.slice(0,3-below));
      return ['If today is '+d[i]+', what day is it in '+k+' days?',d[ansIdx],offs.map(o=>d[(ansIdx+o+7)%7])];
    },
    seq:()=>{ const a=R(2,9),k=R(2,4),ans=a*k*k*k;
      const w=pickWrong(ans,shuffle([a*k*k+a*k,a*k*k*(k+1),ans+k,ans-a,a*k*k*2+a].filter(v=>v>0)));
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
  let ri=0,total=0,busy=false,tok=0,rightN=0,canSkip=false,advT=null,skipT=null;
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
  function advance(){
    if(!busy) return;
    gCancel(advT); gCancel(skipT); advT=null; skipT=null;
    canSkip=false; ri++; busy=false;
    if(ri<rounds.length) begin();
    else showResult(Math.round(total),rightN+' of '+CFG.r+' right');
  }
  function answer(o){
    if(busy||gPaused) return;
    const Qn=rounds[ri]; busy=true; tok++; canSkip=false;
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
    if(!ok){
      const wrap=el.querySelector('.gwrap');
      if(wrap) wrap.classList.add('busy');
      skipT=gLater(()=>{ canSkip=true; },180);
    }
    advT=gLater(advance,ok?300:900);
  }
  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(busy){ if(canSkip){ e.preventDefault(); advance(); } return; }
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.o!=null){ e.preventDefault(); answer(b.dataset.o); }
  };
  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    if(busy){ if(canSkip) advance(); return; }
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.o!=null) answer(b.dataset.o);
  };
  function onKey(e){
    if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(canSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
      return;
    }
    if(e.key>='1'&&e.key<='4'){
      const b=el.querySelectorAll('.opt')[+e.key-1];
      if(b&&!b.disabled){ e.preventDefault(); answer(b.dataset.o); }
    }
  }
  gOn(document,'keydown',onKey);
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
