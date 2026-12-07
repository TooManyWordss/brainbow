'use strict';
/* Number Locks — drag digits into the slots until every clue is true at once */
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
      const s=Array.from({length:CFG.n},()=>rnd(10)); let cl=[];
      for(let g=0;g<40&&cl.length<8;g++){ const c=MAKE[pick(CFG.t)](s); if(!c||cl.some(x=>x[0]===c[0])) continue; cl.push(c); if(count(cl)===1) break; }
      if(count(cl)!==1) continue;
      for(let i=cl.length-1;i>=0;i--){ const t=cl.filter((_,k)=>k!==i); if(count(t)===1) cl=t; }
      if(cl.length<=CFG.n+3) return {clues:cl,sol:s};
    }
  }
  const levels=[makeLevel(),makeLevel(),makeLevel()];
  let li=0,v,wrong,total=0,roll=null,prevOk=[],shakeS=false,busy=false;
  function start(){ v=new Array(CFG.n).fill(0); wrong=0; busy=false; prevOk=levels[li].clues.map(cl=>cl[1](v)); draw(); }
  function draw(msg,kind){
    const L=levels[li];
    const oks=L.clues.map(cl=>cl[1](v));
    const nOk=oks.filter(Boolean).length;
    if(!msg){ msg=nOk===L.clues.length?'Every clue fits — check the lock!':'Adjust the digits until every clue lights up'; kind=nOk===L.clues.length?'ok':''; }
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(li,3)+'<span class="gstat num">'+nOk+'/'+L.clues.length+' clues · '+wrong+' wrong</span></div>'+
      '<div class="ghint">Drag digits onto '+NM.slice(0,-1).join(', ')+' and '+NM[NM.length-1]+' (or use − / +) so every clue is true.</div>'+
      L.clues.map((cl,i)=>{ const now=cl[2](v);
        return '<div class="clue'+(oks[i]?' ok':'')+'"><span>'+cl[0]+'</span><span class="now num">'+(oks[i]?'<span class="'+(prevOk[i]?'':'a-pop')+'">✓</span> ':'')+'now '+now+'</span></div>'; }).join('')+
      '<div class="digits">'+[0,1,2,3,4,5,6,7,8,9].map(d=>'<button class="tac drg" data-d="'+d+'" aria-label="Digit '+d+'">'+d+'</button>').join('')+'</div>'+
      '<div class="steppers'+(CFG.n>3?' n4':'')+(shakeS?' shake':'')+'" style="grid-template-columns:repeat('+CFG.n+',1fr)">'+NM.map((n,i)=>'<div class="stepper" data-slot="'+i+'"><div class="eyebrow">Digit '+n+'</div><div class="val num"><span class="'+(roll&&roll.i===i?(roll.d>0?'a-up':'a-down'):'')+'">'+v[i]+'</span></div>'+
        '<div class="pm"><button class="tac" data-s="'+i+',-1" aria-label="Decrease '+n+'">−</button><button class="tac" data-s="'+i+',1" aria-label="Increase '+n+'">+</button></div></div>').join('')+'</div>'+
      gMsg(msg,kind)+
      '<button class="btn primary" data-r="check">Check the lock</button>'+gBar()+'</div>';
    prevOk=oks; roll=null; shakeS=false;
  }
  function setDigit(i,nv){ if(nv!==v[i]){ roll={i,d:nv>v[i]?1:-1}; v[i]=nv; tone(330+nv*30,.05); } draw(); }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.d!=null){ draw('Drag '+b.dataset.d+' onto one of the digit slots'); return; }
    if(b.dataset.s){ const [i,d]=b.dataset.s.split(',').map(Number); setDigit(i,Math.max(0,Math.min(9,v[i]+d))); return; }
    if(b.dataset.r==='check'){
      const L=levels[li];
      if(L.clues.every(cl=>cl[1](v))){
        const pts=Math.max(10,34-8*wrong); busy=true;
        gLater(()=>stageClear('🔓 Lock opened',(wrong===0?'First try! ':'')+'+'+pts+' pts',()=>{
          total+=pts; li++; if(li<levels.length) start(); else showResult(Math.min(100,total)); }),60);
      } else { wrong++; shakeS=true; sfx('bad'); draw('The lock stays shut — a clue is off','bad'); }
    }
  };
  gDrag(el,{src:'.digits [data-d]',drop:'.stepper',onDrop:(d,t)=>{ if(t&&!busy) setDigit(+t.dataset.slot,+d.d); }});
  gHint(()=>{
    if(busy) return null; const s=levels[li].sol;
    const i=s.findIndex((x,k)=>v[k]!==x);
    if(i<0) return 'Every digit is right — check the lock!';
    return ()=>{ draw(); hintShow(el,'Digit '+NM[i]+' is '+s[i],'.stepper[data-slot="'+i+'"],.digits [data-d="'+s[i]+'"]'); };
  });
  start();
};
