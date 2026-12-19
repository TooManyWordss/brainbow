'use strict';
/* Number Locks — tap digits into the slots until every clue is true at once */
IMPL.locks=function(el){
  /* digits in the lock and which kinds of clue can appear */
  const CFG=byDiff([{n:3,t:['sum2']},{n:3,t:['sum2','prod','sumall']},{n:3,t:['sum2','prod','diff','sumall']},
    {n:4,t:['sum2','prod','diff','sumall','double']},{n:4,t:['prod','diff','double','odd','gt','sumall','mod']}]);
  const NM='ABCD'.slice(0,CFG.n).split('');
  /* clue makers: each returns [text, test(v), "now" readout(v)] for the hidden solution s */
  function pair(){ const i=rnd(CFG.n); let j=rnd(CFG.n-1); if(j>=i) j++; return [i,j]; }
  const MAKE={
    sum2:s=>{ const [i,j]=pair(), k=s[i]+s[j]; return [NM[i]+' + '+NM[j]+' = '+k,v=>v[i]+v[j]===k,v=>v[i]+v[j]]; },
    prod:s=>{ const [i,j]=pair(), k=s[i]*s[j]; return [NM[i]+' × '+NM[j]+' = '+k,v=>v[i]*v[j]===k,v=>v[i]*v[j]]; },
    diff:s=>{ let [i,j]=pair(); if(s[i]<s[j]) [i,j]=[j,i]; const k=s[i]-s[j]; return [NM[i]+' − '+NM[j]+' = '+k,v=>v[i]-v[j]===k,v=>v[i]-v[j]]; },
    sumall:s=>{ const k=s.reduce((a,b)=>a+b,0); return [NM.join(' + ')+' = '+k,v=>v.reduce((a,b)=>a+b,0)===k,v=>v.reduce((a,b)=>a+b,0)]; },
    double:s=>{ const [i,j]=pair(); if(s[i]!==2*s[j]) return null; return [NM[i]+' is double '+NM[j],v=>v[i]===2*v[j],v=>v[i]===2*v[j]?'yes':'no']; },
    odd:s=>{ const i=rnd(CFG.n), o=s[i]%2===1; return [NM[i]+' is '+(o?'odd':'even'),v=>(v[i]%2===1)===o,v=>v[i]%2?'odd':'even']; },
    gt:s=>{ let [i,j]=pair(); if(s[i]===s[j]) return null; if(s[i]<s[j]) [i,j]=[j,i]; return [NM[i]+' is bigger than '+NM[j],v=>v[i]>v[j],v=>v[i]>v[j]?'yes':'no']; },
    mod:s=>{ const [i,j]=pair(), k=(s[i]+s[j])%3; return ['('+NM[i]+' + '+NM[j]+') leaves '+k+' when split into 3s',v=>(v[i]+v[j])%3===k,v=>(v[i]+v[j])%3]; }
  };
  const ALL=(()=>{ const out=[], n=CFG.n, v=new Array(n).fill(0);
    const rec=k=>{ if(k===n){ out.push(v.slice()); return; } for(let d=0;d<10;d++){ v[k]=d; rec(k+1); } }; rec(0); return out; })();
  const count=cl=>{ let c=0; for(const v of ALL){ if(cl.every(x=>x[1](v))){ c++; if(c>1) return c; } } return c; };
  /* add random clues until only one combination works, then drop any clue that isn't needed */
  function makeLevel(){
    for(let tries=0;tries<200;tries++){
      const s=Array.from({length:CFG.n},()=>rnd(10));
      if(s.every(d=>d===0)) continue;
      let cl=[];
      for(let g=0;g<40&&cl.length<8;g++){ const c=MAKE[pick(CFG.t)](s); if(!c||cl.some(x=>x[0]===c[0])) continue; cl.push(c); if(count(cl)===1) break; }
      if(count(cl)!==1) continue;
      for(let i=cl.length-1;i>=0;i--){ const t=cl.filter((_,k)=>k!==i); if(count(t)===1) cl=t; }
      if(cl.length<=CFG.n+3) return {clues:cl,sol:s};
    }
    const sol=CFG.n===3?[2,5,3]:[2,5,3,4];
    const clues=[
      ['A + B = 7',v=>v[0]+v[1]===7,v=>v[0]+v[1]],
      ['B + C = 8',v=>v[1]+v[2]===8,v=>v[1]+v[2]],
      ['A + C = 5',v=>v[0]+v[2]===5,v=>v[0]+v[2]]
    ];
    if(CFG.n===4) clues.push(['C + D = 7',v=>v[2]+v[3]===7,v=>v[2]+v[3]]);
    return {clues,sol};
  }
  const levels=[makeLevel(),makeLevel(),makeLevel()];
  let li=0,v,sel=0,total=0,hints=0,busy=false,clueEls,nowEls,slotEls,valEls;
  function start(){ v=new Array(CFG.n).fill(0); sel=0; hints=0; busy=false; build(); }
  /* the screen is built once per lock; after that only the numbers that change are touched, so quick taps never get lost */
  function build(){
    const L=levels[li]; pips(li,levels.length);
    el.innerHTML='<div class="gwrap">'+L.clues.map(cl=>'<div class="clue"><span>'+cl[0]+'</span><span class="now num"></span></div>').join('')+
      '<div class="digits">'+[1,2,3,4,5,6,7,8,9,0].map(d=>'<button class="tac" data-d="'+d+'" aria-label="Digit '+d+'">'+d+'</button>').join('')+'</div>'+
      '<div class="steppers'+(CFG.n>3?' n4':'')+'" style="grid-template-columns:repeat('+CFG.n+',1fr)">'+NM.map((n,i)=>'<div class="stepper" data-slot="'+i+'" role="group"><div class="eyebrow">'+n+'</div><div class="val num"></div>'+
        '<div class="pm"><button class="tac" data-s="'+i+',-1" aria-label="Decrease '+n+'">−</button><button class="tac" data-s="'+i+',1" aria-label="Increase '+n+'">+</button></div></div>').join('')+'</div>'+
      '<div id="lkm">'+gMsg('')+'</div>'+gBar([['reset','Reset']])+'</div>';
    clueEls=[...el.querySelectorAll('.clue')]; nowEls=[...el.querySelectorAll('.clue .now')]; slotEls=[...el.querySelectorAll('.stepper')]; valEls=[...el.querySelectorAll('.stepper .val')]; paint();
  }
  function paint(){
    levels[li].clues.forEach((cl,i)=>{ const ok=cl[1](v); clueEls[i].classList.toggle('ok',ok); nowEls[i].textContent=ok?'✓':cl[2](v); });
    valEls.forEach((x,i)=>{ x.textContent=v[i]; slotEls[i].classList.toggle('sel',i===sel&&!busy); slotEls[i].setAttribute('aria-label','Slot '+NM[i]+', '+v[i]+(i===sel?', active':'')); });
    el.querySelectorAll('.hintglow').forEach(x=>x.classList.remove('hintglow'));
  }
  function setDigit(i,nv,advance){
    if(busy) return;
    v[i]=nv; tone(330+nv*30,.04); if(advance) sel=(i+1)%CFG.n;
    if(levels[li].clues.every(cl=>cl[1](v))){
      const pts=Math.max(10,100/3-hints*7); busy=true; paint(); $('#lkm').innerHTML=gMsg('Unlocked!','ok');
      gLater(()=>stageClear('🔓 Lock opened',gPts(pts),()=>{ total+=pts; li++; if(li<levels.length) start(); else showResult(Math.round(total)); },380),60);
      return;
    }
    paint();
  }
  function press(t){
    if(busy) return; const b=t.closest('button'), st=t.closest('.stepper');
    if(b&&b.dataset.d!=null) setDigit(sel,+b.dataset.d,true);
    else if(b&&b.dataset.s){ const [i,d]=b.dataset.s.split(',').map(Number); sel=i; setDigit(i,(v[i]+d+10)%10,false); }
    else if(b&&b.dataset.r==='reset'){ v=new Array(CFG.n).fill(0); sel=0; sfx('tap'); paint(); }
    else if(st){ sel=+st.dataset.slot; sfx('tap'); paint(); }
  }
  /* every finger counts, the instant it lands: two thumbs can type at once */
  el.onpointerdown=e=>{ if(e.button>0||gPaused) return; if(e.target.closest('button,.stepper')){ const b=e.target.closest('.tac,.abtn'); if(b){ b.classList.add('hit'); gLater(()=>b.classList.remove('hit'),90); } press(e.target); } };
  el.onclick=e=>{ if(e.detail===0&&!gPaused) press(e.target); }; /* keyboard and screen readers; touches were handled above */
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(/^[0-9]$/.test(e.key)){ e.preventDefault(); setDigit(sel,+e.key,true); return; }
    if(e.key==='ArrowLeft'){ e.preventDefault(); sel=(sel+CFG.n-1)%CFG.n; sfx('tap'); paint(); return; }
    if(e.key==='ArrowRight'){ e.preventDefault(); sel=(sel+1)%CFG.n; sfx('tap'); paint(); return; }
    if(e.key==='ArrowUp'){ e.preventDefault(); setDigit(sel,(v[sel]+1)%10,false); return; }
    if(e.key==='ArrowDown'){ e.preventDefault(); setDigit(sel,(v[sel]+9)%10,false); return; }
    if(e.key==='Backspace'){
      e.preventDefault();
      if(v[sel]!==0){ const prev=sel; sel=(sel+CFG.n-1)%CFG.n; setDigit(prev,0,false); }
      else { sel=(sel+CFG.n-1)%CFG.n; setDigit(sel,0,false); }
    }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{
    if(busy) return null; const s=levels[li].sol;
    const i=s.findIndex((x,k)=>v[k]!==x);
    if(i<0) return 'Lock is opening!';
    return ()=>{ hints++; sel=i; paint(); hintShow(el,'Digit '+NM[i]+' is '+s[i],'.stepper[data-slot="'+i+'"],.digits [data-d="'+s[i]+'"]'); };
  });
  start();
};
