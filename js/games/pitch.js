'use strict';
/* Pitch Climb — listen to the notes, then say which way they went, or put them in order from low to high */
IMPL.pitch=function(el){
  /* rounds, notes per round (2 = higher/lower, 3+ = order them), smallest gap in semitones */
  const CFG=byDiff([{r:6,n:2,gap:[5,9]},{r:7,n:2,gap:[2,5]},{r:6,n:3,gap:[3,6]},{r:6,n:3,gap:[1,3]},{r:6,n:4,gap:[1,3]}]);
  const hz=s=>261.63*Math.pow(2,s/12);
  const rounds=Array.from({length:CFG.r},()=>{ const notes=[]; let base=rnd(10);
    notes.push(base); while(notes.length<CFG.n){ const g=CFG.gap[0]+rnd(CFG.gap[1]-CFG.gap[0]+1); const n=base+(rnd(2)?g:-g); if(notes.includes(n)||n<-6||n>20) continue; notes.push(n); base=n; }
    return {notes}; });
  let ri=0,total=0,busy=false,order=[],played=false,wrong=0;
  const per=100/CFG.r, L='ABCD';
  function play(){ const N=rounds[ri].notes; busy=true; N.forEach((s,i)=>gLater(()=>{ tone(hz(s),.45); const b=el.querySelector('[data-n="'+i+'"]'); if(b){ b.classList.add('lit'); gLater(()=>b.classList.remove('lit'),380); } },i*650));
    gLater(()=>{ busy=false; played=true; draw(); },N.length*650); }
  function draw(msg,kind){
    const N=rounds[ri].notes;
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">'+(CFG.n===2?'Listen to two notes. Was the second one <b>higher</b> or <b>lower</b>?':'Listen to the notes '+L.slice(0,CFG.n).split('').join(', ')+'. Tap them in order from <b>lowest to highest</b>.')+'</div>'+
      '<div class="notes">'+N.map((_,i)=>'<button class="tac note'+(order.includes(i)?' picked':'')+'" data-n="'+i+'"'+(CFG.n===2||order.includes(i)||!played?' disabled':'')+'>'+L[i]+(order.includes(i)?'<small>'+(order.indexOf(i)+1)+'</small>':'')+'</button>').join('')+'</div>'+
      (CFG.n===2?'<div class="optrow"><button class="tac opt" data-a="up"'+(played?'':' disabled')+'>⬆ Higher</button><button class="tac opt" data-a="down"'+(played?'':' disabled')+'>⬇ Lower</button></div>':'')+
      gMsg(msg||(played?'':'Listening…'),kind)+'<div class="rowbtns"><button class="btn sm" data-r="again"'+(busy?' disabled':'')+'>🔁 Play again</button>'+(CFG.n>2&&order.length?'<button class="btn sm" data-r="undo">Undo</button>':'')+'</div></div>';
  }
  function finish(ok){
    const pts=ok?Math.max(per*.3,per-wrong*per*.4):0; total+=pts; busy=true; sfx(ok?'good':'bad');
    const N=rounds[ri].notes, right=N.map((s,i)=>i).sort((a,b)=>N[a]-N[b]).map(i=>L[i]).join(' → ');
    draw(ok?'Spot on!':(CFG.n===2?'It went '+(N[1]>N[0]?'higher':'lower'):'Low to high: '+right),ok?'ok':'bad');
    gLater(()=>{ ri++; order=[]; wrong=0; played=false; busy=false; if(ri<rounds.length){ draw(); gLater(play,400); } else showResult(Math.round(total)); },1500);
  }
  el.onclick=e=>{ const b=e.target.closest('button'); if(!b||busy) return; const N=rounds[ri].notes;
    if(b.dataset.r==='again'){ play(); draw(); return; }
    if(b.dataset.r==='undo'){ order.pop(); draw(); return; }
    if(b.dataset.a){ finish((b.dataset.a==='up')===(N[1]>N[0])); return; }
    if(b.dataset.n!=null){ const i=+b.dataset.n; tone(hz(N[i]),.35); order.push(i);
      if(order.length===N.length){ const ok=order.every((k,j)=>j===0||N[k]>N[order[j-1]]); finish(ok); } else draw(); } };
  gHint(()=>{ if(busy||!played) return null; const N=rounds[ri].notes;
    if(CFG.n===2) return ()=>{ hintShow(el,'The second note went '+(N[1]>N[0]?'up':'down'),'[data-a="'+(N[1]>N[0]?'up':'down')+'"]'); };
    const low=N.map((s,i)=>i).filter(i=>!order.includes(i)).sort((a,b)=>N[a]-N[b])[0];
    return ()=>{ hintShow(el,'The lowest note left is '+L[low],'.note[data-n="'+low+'"]'); }; });
  draw(); gLater(play,500);
};
