'use strict';
/* Number Locks — tap digits or steppers until every clue is true at once */
(function(){
  /* digits in the lock and which kinds of clue can appear */
  /* Super Hard drops the easy "all digits" total and brings in remainders; Omega caps clues so the lock fits one screen */
  const CFGS=[{n:3,t:['sum2'],max:6},{n:3,t:['sum2','prod','diff','sumall'],max:6},{n:4,t:['sum2','prod','diff','sumall'],max:7},
    {n:4,t:['sum2','prod','diff','double','gt','mod'],max:7},{n:5,t:['sum2','prod','diff','double','odd','gt','sumall','mod'],max:6}];

  function compileClue(spec){
    const {kind,i,j,k,o,text}=spec;
    switch(kind){
      case 'sum2': return [text,v=>v[i]+v[j]===k,v=>v[i]+v[j]];
      case 'prod': return [text,v=>v[i]*v[j]===k,v=>v[i]*v[j]];
      case 'diff': return [text,v=>v[i]-v[j]===k,v=>v[i]-v[j]];
      case 'sumall': return [text,v=>v.reduce((a,b)=>a+b,0)===k,v=>v.reduce((a,b)=>a+b,0)];
      case 'double': return [text,v=>v[i]===2*v[j],v=>v[i]===2*v[j]?'yes':'no'];
      case 'odd': return [text,v=>(v[i]%2===1)===o,v=>v[i]%2?'odd':'even'];
      case 'gt': return [text,v=>v[i]>v[j],v=>v[i]>v[j]?'yes':'no'];
      case 'mod': return [text,v=>(v[i]+v[j])%3===k,v=>(v[i]+v[j])%3];
      default: throw new Error('Unknown locks clue kind: '+kind);
    }
  }

  GEN.locks=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L], n=CFG.n;
    const NM='ABCDE'.slice(0,n).split('');
    /* clue makers: each returns a plain JSON-serializable spec for the hidden solution s */
    function pair(){ const i=rnd(n); let j=rnd(n-1); if(j>=i) j++; return [i,j]; }
    function pairOrd(){ let [i,j]=pair(); if(i>j) [i,j]=[j,i]; return [i,j]; }
    const MAKE={
      sum2:s=>{ const [i,j]=pairOrd(), k=s[i]+s[j]; return {kind:'sum2',i,j,k,text:NM[i]+' + '+NM[j]+' = '+k}; },
      prod:s=>{ const [i,j]=pairOrd(), k=s[i]*s[j]; return {kind:'prod',i,j,k,text:NM[i]+' × '+NM[j]+' = '+k}; },
      diff:s=>{ let [i,j]=pair(); if(s[i]<s[j]||(s[i]===s[j]&&i>j)) [i,j]=[j,i]; const k=s[i]-s[j]; return {kind:'diff',i,j,k,text:NM[i]+' − '+NM[j]+' = '+k}; },
      sumall:s=>{ const k=s.reduce((a,b)=>a+b,0); return {kind:'sumall',k,text:NM.join(' + ')+' = '+k}; },
      double:s=>{ const [i,j]=pair(); if(s[j]===0||s[i]!==2*s[j]) return null; return {kind:'double',i,j,text:NM[i]+' is double '+NM[j]}; },
      odd:s=>{ const i=rnd(n), o=s[i]%2===1; return {kind:'odd',i,o,text:NM[i]+' is '+(o?'odd':'even')}; },
      gt:s=>{ let [i,j]=pair(); if(s[i]===s[j]) return null; if(s[i]<s[j]) [i,j]=[j,i]; return {kind:'gt',i,j,text:NM[i]+' is bigger than '+NM[j]}; },
      mod:s=>{ const [i,j]=pairOrd(), k=(s[i]+s[j])%3; return {kind:'mod',i,j,k,text:'('+NM[i]+' + '+NM[j]+') ÷ 3 leaves '+k}; }
    };
    const ALL=[], cur=new Array(n).fill(0);
    const rec=k=>{ if(k===n){ ALL.push(cur.slice()); return; } for(let d=0;d<10;d++){ cur[k]=d; rec(k+1); } };
    rec(0);
    const isUnique=items=>{
      let c=0;
      outer: for(let a=0;a<ALL.length;a++){
        const v=ALL[a];
        for(let b=0;b<items.length;b++) if(!items[b].fn[1](v)) continue outer;
        if(++c>1) return false;
      }
      return c===1;
    };
    for(let tries=0;tries<200;tries++){
      const s=Array.from({length:n},()=>rnd(10));
      if(s.every(d=>d===0)) continue;
      let items=[], cands=ALL;
      for(let g=0;g<40&&items.length<8&&cands.length>1;g++){
        const spec=MAKE[pick(CFG.t)](s);
        if(!spec||items.some(x=>x.spec.text===spec.text)) continue;
        const fn=compileClue(spec);
        const next=cands.filter(fn[1]);
        if(next.length===cands.length) continue;
        items.push({spec,fn}); cands=next;
      }
      if(cands.length!==1) continue;
      for(let i=items.length-1;i>=0;i--){
        const t=items.filter((_,k)=>k!==i);
        if(t.length&&isUnique(t)) items=t;
      }
      if(items.length<=CFG.max) return {n,sol:s,clues:items.map(x=>x.spec)};
    }
    const sol=[2,5,3,4,6].slice(0,n);
    const clues=[
      {kind:'sum2',i:0,j:1,k:7,text:'A + B = 7'},
      {kind:'sum2',i:1,j:2,k:8,text:'B + C = 8'},
      {kind:'sum2',i:0,j:2,k:5,text:'A + C = 5'}
    ];
    if(n>=4) clues.push({kind:'sum2',i:2,j:3,k:7,text:'C + D = 7'});
    if(n>=5) clues.push({kind:'sum2',i:3,j:4,k:10,text:'D + E = 10'});
    return {n,sol,clues};
  };

  IMPL.locks=function(el,preset){
    const raw=preset||GEN.locks(diffLv());
    const n=raw.n||raw.sol.length;
    const NM='ABCDE'.slice(0,n).split('');
    const levels=[{sol:raw.sol.slice(),clues:raw.clues.map(compileClue)}];

    let li=0,v,sel=0,total=0,hints=0,busy=false;
    let prevV=[],prevOk=[],prevNows=[],prevSel=-1,prevCur=-1,prevBusy=false;
    let clueEls=[],clueNowEls=[],digitBtns=[],digitMap=new Array(10),slotEls=[],valEls=[],pmBtns=[],msgEl=null,resetBtn=null;
    let holdDelay=null,holdInt=null,holdBtn=null,activeBtn=null;

    function clearActiveBtn(){
      if(activeBtn){ activeBtn.classList.remove('pressed'); activeBtn=null; }
    }
    function stopHold(){
      if(holdDelay){ clearTimeout(holdDelay); holdDelay=null; }
      if(holdInt){ clearInterval(holdInt); holdInt=null; }
      if(holdBtn){ holdBtn.classList.remove('pressed'); holdBtn=null; }
      clearActiveBtn();
    }
    gClean(stopHold);
    gOn(window,'pointerup',stopHold);
    gOn(window,'pointercancel',stopHold);
    gOn(window,'blur',stopHold);

    function setMsg(msg,kind){
      if(!msgEl) return;
      msgEl.className='gmsg'+(kind?' '+kind:'');
      msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
    }
    function clearHints(){
      el.querySelectorAll('.hintglow').forEach(x=>x.classList.remove('hintglow'));
    }

    function buildBoard(){
      const L=levels[li];
      pips(li,levels.length);
      el.innerHTML='<div class="gwrap">'+
        L.clues.map(cl=>'<div class="clue"><span>'+cl[0]+'</span><span class="now num"></span></div>').join('')+
        '<div class="digits">'+[1,2,3,4,5,6,7,8,9,0].map(d=>'<button class="tac" data-d="'+d+'" aria-label="Digit '+d+'">'+d+'</button>').join('')+'</div>'+
        '<div class="steppers'+(n>3?' n4':'')+(n>4?' n5':'')+'" style="grid-template-columns:repeat('+n+',1fr)">'+NM.map((nm,i)=>
          '<div class="stepper" data-slot="'+i+'" role="group" aria-label="Slot '+nm+'">'+
            '<div class="eyebrow">'+nm+'</div><div class="val num"><span>0</span></div>'+
            '<div class="pm"><button class="tac" data-s="'+i+',-1" aria-label="Decrease '+nm+'">−</button><button class="tac" data-s="'+i+',1" aria-label="Increase '+nm+'">+</button></div></div>'
        ).join('')+'</div>'+
        gMsg('')+
        gBar([['reset','Reset',true]])+'</div>';
      clueEls=[...el.querySelectorAll('.clue')];
      clueNowEls=clueEls.map(c=>c.querySelector('.now'));
      digitBtns=[...el.querySelectorAll('.digits [data-d]')];
      digitMap=new Array(10);
      digitBtns.forEach(b=>{ digitMap[+b.dataset.d]=b; });
      slotEls=[...el.querySelectorAll('.stepper[data-slot]')];
      valEls=slotEls.map(s=>s.querySelector('.val'));
      pmBtns=[...el.querySelectorAll('.stepper .pm button')];
      msgEl=el.querySelector('.gmsg');
      resetBtn=el.querySelector('[data-r="reset"]');
      prevV=v.slice();
      prevOk=L.clues.map(cl=>cl[1](v));
      prevNows=L.clues.map(()=>null);
      prevSel=-1; prevCur=-1; prevBusy=false;
      patch(undefined,undefined,null,true);
    }

    function patch(msg,kind,roll,initial){
      const L=levels[li];
      /* patch slot digits & active slot highlight */
      for(let i=0;i<n;i++){
        if(initial||v[i]!==prevV[i]){
          const cls=roll&&roll.i===i?(roll.d>0?' class="a-up"':' class="a-down"'):'';
          valEls[i].innerHTML='<span'+cls+'>'+v[i]+'</span>';
          prevV[i]=v[i];
        }
        const isSel=sel===i&&!busy;
        if(initial||sel!==prevSel||busy!==prevBusy){
          slotEls[i].classList.toggle('sel',isSel);
          slotEls[i].setAttribute('aria-label','Slot '+NM[i]+', '+v[i]+(isSel?', active':''));
        }
      }
      /* patch keypad current-digit highlight & disabled state */
      const curDigit=busy?-1:v[sel];
      if(initial||curDigit!==prevCur){
        if(prevCur>=0&&digitMap[prevCur]) digitMap[prevCur].classList.remove('cur');
        if(curDigit>=0&&digitMap[curDigit]) digitMap[curDigit].classList.add('cur');
        prevCur=curDigit;
      }
      if(initial||busy!==prevBusy){
        digitBtns.forEach(b=>{ b.disabled=busy; });
        pmBtns.forEach(b=>{ b.disabled=busy; });
      }
      /* patch clues */
      for(let i=0;i<L.clues.length;i++){
        const ok=L.clues[i][1](v);
        const now=ok?'✓':String(L.clues[i][2](v));
        if(initial||ok!==prevOk[i]){
          clueEls[i].classList.toggle('ok',ok);
        }
        if(initial||ok!==prevOk[i]||now!==prevNows[i]){
          clueNowEls[i].innerHTML=ok?('<span'+(!initial&&!prevOk[i]?' class="a-pop"':'')+'>✓</span>'):now;
          prevNows[i]=now;
        }
        prevOk[i]=ok;
      }
      if(resetBtn) resetBtn.disabled=v.every(x=>x===0)||busy;
      prevSel=sel; prevBusy=busy;
      if(msg!==undefined) setMsg(msg,kind);
      else if(!initial&&msgEl&&msgEl.textContent) setMsg('');
    }

    function start(){
      stopHold();
      v=new Array(n).fill(0);
      sel=0; hints=0; busy=false;
      buildBoard();
    }

    function setDigit(i,nv,advance,dir){
      if(busy) return;
      clearHints();
      let roll=null;
      if(nv!==v[i]){
        const d=dir!=null?dir:(nv>v[i]?1:-1);
        roll={i,d}; v[i]=nv;
        tone(330+nv*30,.04);
      } else {
        sfx('tap');
      }
      if(advance) sel=(i+1)%n;
      const L=levels[li];
      if(L.clues.every(cl=>cl[1](v))){
        const pts=Math.max(30,100-hints*20); busy=true; stopHold();
        patch('Unlocked!','ok',roll);
        gLater(()=>stageClear(pic('🔓')+'Lock opened',gPts(pts),()=>{
          total+=pts; li++; if(li<levels.length) start(); else showResult(Math.round(total));
        },380),60);
        return;
      }
      patch(undefined,undefined,roll);
    }

    function stepSlot(i,d){
      if(busy||gPaused) return;
      sel=i;
      setDigit(i,(v[i]+d+10)%10,false,d);
    }

    function startHold(btn,i,d){
      stopHold();
      holdBtn=btn;
      btn.classList.add('pressed');
      const ses=gSession;
      stepSlot(i,d);
      holdDelay=setTimeout(()=>{
        holdDelay=null;
        if(ses!==gSession||busy||gPaused||!holdBtn) return;
        holdInt=setInterval(()=>{
          if(ses!==gSession||busy||gPaused||!holdBtn){ stopHold(); return; }
          stepSlot(i,d);
        },95);
      },320);
    }

    /* every finger counts the instant it lands: two thumbs can type at once */
    el.onpointerdown=e=>{
      if(e.button>0||gPaused||busy) return;
      const b=e.target.closest('button');
      if(b&&!b.disabled){
        if(b.dataset.d!=null){
          e.preventDefault();
          clearActiveBtn();
          activeBtn=b; b.classList.add('pressed');
          setDigit(sel,+b.dataset.d,true);
          return;
        }
        if(b.dataset.s){
          e.preventDefault();
          const [i,d]=b.dataset.s.split(',').map(Number);
          startHold(b,i,d);
          return;
        }
        return;
      }
      const st=e.target.closest('.stepper');
      if(st){
        e.preventDefault();
        const i=+st.dataset.slot;
        clearHints();
        if(sel!==i){ sel=i; sfx('tap'); patch(); }
      }
    };
    el.onpointerleave=e=>{
      if(holdBtn&&e.target===holdBtn) stopHold();
    };

    el.onclick=e=>{
      if(busy||gPaused) return;
      const b=e.target.closest('button');
      if(b){
        if(b.dataset.r==='reset'){
          if(v.every(x=>x===0)) return;
          clearHints();
          v=new Array(n).fill(0); sel=0; sfx('tap'); patch();
          return;
        }
        /* mouse/touch already fired instantaneously on pointerdown; keep keyboard/AT activation (detail===0) */
        if(e.detail!==0) return;
        if(b.dataset.d!=null){ setDigit(sel,+b.dataset.d,true); return; }
        if(b.dataset.s){ const [i,d]=b.dataset.s.split(',').map(Number); stepSlot(i,d); return; }
        return;
      }
      if(e.detail!==0) return;
      const st=e.target.closest('.stepper');
      if(st){ const i=+st.dataset.slot; clearHints(); if(sel!==i){ sel=i; sfx('tap'); patch(); } }
    };
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(/^[0-9]$/.test(e.key)){ e.preventDefault(); setDigit(sel,+e.key,true); return; }
      if(e.key==='ArrowLeft'){ e.preventDefault(); clearHints(); sel=(sel+n-1)%n; sfx('tap'); patch(); return; }
      if(e.key==='ArrowRight'){ e.preventDefault(); clearHints(); sel=(sel+1)%n; sfx('tap'); patch(); return; }
      if(e.key==='ArrowUp'){ e.preventDefault(); setDigit(sel,(v[sel]+1)%10,false,1); return; }
      if(e.key==='ArrowDown'){ e.preventDefault(); setDigit(sel,(v[sel]+9)%10,false,-1); return; }
      if(e.key==='Backspace'){
        e.preventDefault();
        if(v[sel]!==0){
          setDigit(sel,0,false,-1);
        } else {
          sel=(sel+n-1)%n;
          if(v[sel]!==0) setDigit(sel,0,false,-1);
          else { clearHints(); sfx('tap'); patch(); }
        }
      }
    }
    gOn(document,'keydown',onKey);

    gSolve(()=>{ const V=levels[li], NM='ABCDEFGH';
      let all=[[]]; for(let k=0;k<n;k++) all=all.flatMap(c=>[0,1,2,3,4,5,6,7,8,9].map(d=>c.concat(d)));
      const steps=V.clues.map(q=>{ all=all.filter(c=>q[1](c)); return 'Use “'+q[0]+'”: '+all.length.toLocaleString()+(all.length===1?' code is':' codes are')+' still possible'; });
      return {a:['The code is '+V.sol.join(' ')].concat(V.clues.map(q=>q[0])),s:steps.concat(V.sol.map((d,i)=>NM[i]+' = '+d))}; });
    gHint(()=>{
      if(busy) return null;
      const s=levels[li].sol;
      const i=s.findIndex((x,k)=>v[k]!==x);
      if(i<0) return 'Lock is opening!';
      return ()=>{
        hints++; clearHints(); sel=i; patch();
        hintShow(el,'Digit '+NM[i]+' is '+s[i],'.stepper[data-slot="'+i+'"],.digits [data-d="'+s[i]+'"]');
      };
    });

    start();
  };
})();
