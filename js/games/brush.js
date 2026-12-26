'use strict';
/* A square board you fill by picking a piece from the tray below and tapping squares (Sweet & Sour, Hue Crew).
   o: n size · sol answer (piece numbers) · given fixed squares · vals [{name,art}] · cls(i) extra classes · inner(i) extra markup
   say(i) extra words for screen readers · clash(st) → [{cells,msg}] every rule broken right now · start, win, title texts */
function brushGrid(el,o){
  const {n,sol,vals}=o, N=n*n, fixed=new Set(o.given);
  const st=Array.from({length:N},(_,i)=>fixed.has(i)?sol[i]:-1);
  let brush=0, past=[], slips=0, hints=0, busy=false;
  pips(0,1);
  el.innerHTML='<div class="gwrap"><div class="ppbar"><span>Squares left <b class="num" id="bgl"></b></span></div>'+
    '<div class="bgb '+o.kind+'" style="--n:'+n+'" role="group" aria-label="Board, '+n+' by '+n+'">'+
      st.map((_,i)=>'<button class="bgc '+o.cls(i)+(fixed.has(i)?' fix':'')+'" data-i="'+i+'">'+o.inner(i)+'<span class="bgp"></span></button>').join('')+'</div>'+
    '<div id="bgm"></div><div class="bgpal" role="group" aria-label="Piece to place">'+
      vals.map((v,k)=>'<button data-b="'+k+'" aria-label="'+v.name+'">'+v.art+'</button>').join('')+'</div><div id="bgx"></div></div>';
  const node=[...el.querySelectorAll('.bgc')], leftEl=$('#bgl'), msgEl=$('#bgm'), barEl=$('#bgx'), pal=[...el.querySelectorAll('[data-b]')];
  const left=()=>st.filter(v=>v<0).length;
  function draw(msg,kind){
    const bad=o.clash(st), hot=new Set(bad.flatMap(b=>b.cells));
    node.forEach((b,i)=>{
      const v=st[i]; if(b._v!==v){ b._v=v; b.lastElementChild.innerHTML=v<0?'':vals[v].art; }
      b.classList.toggle('bad',hot.has(i)); b.classList.remove('hintglow');
      b.setAttribute('aria-label','Row '+(((i/n)|0)+1)+', column '+(i%n+1)+', '+(v<0?'empty':vals[v].name)+(fixed.has(i)?', fixed':'')+o.say(i)+(hot.has(i)?', breaks a rule':''));
    });
    pal.forEach((b,k)=>{ b.classList.toggle('on',k===brush); b.setAttribute('aria-pressed',k===brush); });
    leftEl.textContent=left(); msgEl.innerHTML=gMsg(msg||(bad[0]&&bad[0].msg)||'',msg?kind:bad.length?'bad':'');
    barEl.innerHTML=gBar([['undo','Undo',!past.length||busy],['reset','Clear',busy||st.every((v,i)=>v<0||fixed.has(i))]]);
  }
  function won(){
    if(left()||o.clash(st).length) return false;
    busy=true; draw(o.win,'ok'); sfx('good');
    const score=100-Math.min(40,Math.max(0,slips-2)*4)-hints*8;
    gLater(()=>stageClear('✓ '+o.title,slips?slips+(slips===1?' slip':' slips'):'No slips',()=>showResult(Math.max(30,score))),700);
    return true;
  }
  function put(i){
    if(fixed.has(i)){ node[i].classList.remove('shake'); void node[i].offsetWidth; node[i].classList.add('shake'); return; }
    const was=o.clash(st).length;
    past.push([[i,st[i]]]); st[i]=st[i]===brush?-1:brush;
    if(st[i]>=0&&o.clash(st).length>was){ slips++; sfx('bad'); } else sfx('tap');
    if(!won()) draw();
  }
  function undo(){ if(!past.length||busy||gPaused) return; past.pop().forEach(([i,v])=>{ st[i]=v; }); sfx('tap'); draw(); }
  function clear(){ const log=[]; st.forEach((v,i)=>{ if(v>=0&&!fixed.has(i)){ log.push([i,v]); st[i]=-1; } }); if(log.length) past.push(log); sfx('tap'); draw(); }
  el.onclick=e=>{
    if(busy||gPaused) return;
    const b=e.target.closest('[data-b]'), r=e.target.closest('[data-r]'), c=e.target.closest('.bgc');
    if(b){ brush=+b.dataset.b; sfx('tap'); draw(); }
    else if(r){ if(!r.disabled) r.dataset.r==='undo'?undo():clear(); }
    else if(c) put(+c.dataset.i);
  };
  gOn(document,'keydown',e=>{
    if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='z'||e.key==='Z'||e.key==='Backspace'){ e.preventDefault(); undo(); return; }
    const k=+e.key; if(k>=1&&k<=vals.length){ e.preventDefault(); brush=k-1; draw(); return; }
    const c=e.target&&e.target.closest&&e.target.closest('.bgc'); if(!c) return;
    const i=+c.dataset.i, r=(i/n)|0, q=i%n, j={ArrowUp:r?i-n:i,ArrowDown:r<n-1?i+n:i,ArrowLeft:q?i-1:i,ArrowRight:q<n-1?i+1:i}[e.key];
    if(j!==undefined){ e.preventDefault(); node[j].focus(); }
  });
  gHint(()=>{
    if(busy) return null;
    /* a wrong piece comes first: nothing else helps while it is there */
    const wrong=st.map((v,i)=>i).filter(i=>st[i]>=0&&st[i]!==sol[i]), open=st.map((v,i)=>i).filter(i=>st[i]<0), i=wrong.length?pick(wrong):open.length?pick(open):-1;
    if(i<0) return null;
    return ()=>{ hints++; st[i]=sol[i]; fixed.add(i); node[i].classList.add('fix'); past=past.map(L=>L.filter(([j])=>j!==i)).filter(L=>L.length);
      if(!won()){ sfx('good'); draw(); hintShow(el,(wrong.length?'That one was wrong. It is ':'This one is ')+vals[sol[i]].name+'.','.bgc[data-i="'+i+'"]'); } };
  });
  draw(o.start);
}
