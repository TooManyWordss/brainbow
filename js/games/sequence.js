'use strict';
/* Number Run — work out the rule and tap the next number in the sequence */
IMPL.sequence=function(el){
  /* rule makers: each returns {seq (shown terms + the answer last), rule (said by the hint)} */
  const R=(a,b)=>a+rnd(b-a+1);
  const MAKE={
    add:()=>{ const a=R(1,20), d=R(2,9); return {seq:Array.from({length:6},(_,i)=>a+d*i),rule:'add '+d+' each time'}; },
    sub:()=>{ const d=R(3,9), a=d*6+R(5,30); return {seq:Array.from({length:6},(_,i)=>a-d*i),rule:'take away '+d+' each time'}; },
    dbl:()=>{ const a=R(1,5), k=pick([2,3]); return {seq:Array.from({length:6},(_,i)=>a*Math.pow(k,i)),rule:'multiply by '+k+' each time'}; },
    alt:()=>{ const a=R(2,15), p=R(3,9), q=R(1,p-1); /* step back smaller than step forward, so terms never go negative */ const s=[a]; for(let i=1;i<6;i++) s.push(s[i-1]+(i%2?p:-q)); return {seq:s,rule:'add '+p+', then take away '+q+', and repeat'}; },
    sq:()=>{ const o=R(1,4); return {seq:Array.from({length:6},(_,i)=>(i+o)*(i+o)),rule:'square numbers: '+o+'×'+o+', '+(o+1)+'×'+(o+1)+', …'}; },
    grow:()=>{ const a=R(1,10), d=R(1,4); const s=[a]; for(let i=1;i<6;i++) s.push(s[i-1]+d+i-1); return {seq:s,rule:'the gap grows by 1 each time (+'+d+', +'+(d+1)+', +'+(d+2)+' …)'}; },
    fib:()=>{ const a=R(1,4), b=R(a,a+4); const s=[a,b]; for(let i=2;i<6;i++) s.push(s[i-1]+s[i-2]); return {seq:s,rule:'each number is the two before it added together'}; },
    mulAdd:()=>{ const a=R(1,4), k=2, c=R(1,3); const s=[a]; for(let i=1;i<6;i++) s.push(s[i-1]*k+c); return {seq:s,rule:'double it, then add '+c}; },
    weave:()=>{ const a=R(1,9), d=R(2,5), b=R(20,40), e=R(2,4); const s=[]; for(let i=0;i<7;i++) s.push(i%2?b-e*((i-1)/2):a+d*(i/2)); return {seq:s.slice(0,7),rule:'two runs woven together: one goes up by '+d+', the other down by '+e}; },
    prime:()=>{ const P=[2,3,5,7,11,13,17,19,23,29,31,37,41,43]; const o=R(0,6); return {seq:P.slice(o,o+6),rule:'prime numbers (only divisible by 1 and themselves)'}; }
  };
  const CFG=byDiff([{r:5,k:['add','sub'],o:3},{r:5,k:['add','sub','dbl'],o:4},{r:6,k:['dbl','alt','sq','grow'],o:4},{r:6,k:['alt','sq','grow','fib','mulAdd'],o:4},{r:6,k:['grow','fib','mulAdd','weave','prime'],o:5}]);
  /* no sequence twice in one game: re-roll a repeat (bounded, so a tiny pool can't loop forever) */
  const seen=new Set();
  const fresh=()=>{ let m; for(let t=0;t<40;t++){ m=MAKE[pick(CFG.k)](); if(!seen.has(m.seq.join(','))) break; } seen.add(m.seq.join(',')); return m; };
  const rounds=Array.from({length:CFG.r},()=>{ const m=fresh(); const ans=m.seq[m.seq.length-1];
    const opts=new Set([ans]); const near=[ans+1,ans-1,ans+2,ans-2,ans+m.seq[1]-m.seq[0],ans*2,Math.round(ans*1.5),ans+10,ans-10].filter(x=>x>=0&&x!==ans);
    for(const x of shuffle(near)){ if(opts.size>=CFG.o) break; opts.add(x); }
    return {show:m.seq.slice(0,-1),ans,rule:m.rule,opts:shuffle([...opts])}; });
  let ri=0,wrong=0,total=0,busy=false,picked=null,hinted=false,tried=new Set();
  const per=100/CFG.r;
  function setMsg(msg,kind){
    const m=el.querySelector('.gmsg'); if(!m) return;
    m.className='gmsg'+(kind?' '+kind:'');
    m.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      '<div class="seqrow">'+Q.show.map(n=>'<span class="sq num">'+n+'</span>').join('')+'<span class="sq gap num'+(picked!=null?' good a-pop':'')+'">'+(picked!=null?picked:'?')+'</span></div>'+
      '<div class="optrow seqopts">'+Q.opts.map(o=>{
        const isAns=picked!=null&&o===Q.ans, isBad=tried.has(o);
        return '<button class="tac opt num'+(isAns?' good a-pop':isBad?' bad':'')+'" data-o="'+o+'"'+(isBad||(busy&&!isAns)?' disabled':'')+'>'+o+'</button>';
      }).join('')+'</div>'+
      gMsg(msg,kind)+'</div>';
  }
  function answer(v){
    if(busy) return; const Q=rounds[ri]; v=+v;
    if(tried.has(v)) return;
    if(v===Q.ans){
      busy=true; picked=v;
      const pts=Math.max(per*.25,per-wrong*per*.35-(hinted?per*.3:0)); total+=pts;
      sfx('good');
      const gap=el.querySelector('.sq.gap');
      if(gap){ gap.textContent=v; gap.classList.add('good','a-pop'); }
      el.querySelectorAll('.seqopts [data-o]').forEach(b=>{
        if(+b.dataset.o===v) b.classList.add('good','a-pop');
        else b.disabled=true;
      });
      setMsg('Yes — '+Q.rule,'ok');
      gLater(()=>stageClear('✓ '+v,'+'+Math.round(pts)+' pts',()=>{ ri++; wrong=0; picked=null; hinted=false; busy=false; tried=new Set(); if(ri<rounds.length) draw(); else showResult(Math.round(total)); }),420);
    } else {
      wrong++; tried.add(v); sfx('bad');
      const b=el.querySelector('.seqopts [data-o="'+v+'"]');
      if(b){ b.disabled=true; b.classList.add('bad','shake'); }
      setMsg(v+' doesn’t fit the rule','bad');
    }
  }
  el.onclick=e=>{ const b=e.target.closest('[data-o]'); if(b&&!b.disabled) answer(b.dataset.o); };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key>='1'&&e.key<='5'){
      const idx=+e.key-1, Q=rounds[ri];
      if(idx<Q.opts.length){ e.preventDefault(); answer(Q.opts[idx]); }
    }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{ if(busy) return null; const Q=rounds[ri]; if(hinted) return 'The rule: '+Q.rule;
    return ()=>{ hinted=true; hintShow(el,'The rule: '+Q.rule); }; });
  draw();
};
