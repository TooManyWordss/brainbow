'use strict';
/* Pitch Climb — listen to the notes, then say which way they went, or put them in order from low to high */
IMPL.pitch=function(el){
  /* rounds, notes per round (2 = higher/lower, 3+ = order them), smallest gap in semitones */
  const CFG=byDiff([{r:6,n:2,gap:[5,9]},{r:7,n:2,gap:[2,5]},{r:6,n:3,gap:[3,6]},{r:6,n:3,gap:[1,3]},{r:6,n:4,gap:[1,3]}]);
  const hz=s=>261.63*Math.pow(2,s/12);
  const rounds=Array.from({length:CFG.r},()=>{ const notes=[]; let base=rnd(10);
    notes.push(base); while(notes.length<CFG.n){ const g=CFG.gap[0]+rnd(CFG.gap[1]-CFG.gap[0]+1); const n=base+(rnd(2)?g:-g); if(notes.includes(n)||n<-6||n>20) continue; notes.push(n); base=n; }
    return {notes}; });
  const ses=gSession;
  let ri=0,total=0,locking=false,replaying=false,order=[],played=false,playTok=0;
  const per=100/CFG.r, L='ABCD';

  function cancelPlay(){
    playTok++;
    replaying=false;
    el.querySelectorAll('.note.lit').forEach(b=>b.classList.remove('lit'));
  }

  function play(isReplay){
    const N=rounds[ri].notes;
    const tok=++playTok;
    replaying=true;
    if(!isReplay) played=false;
    draw();
    N.forEach((s,i)=>gLater(()=>{
      if(tok!==playTok) return;
      tone(hz(s),.45);
      const b=el.querySelector('[data-n="'+i+'"]');
      if(b){
        b.classList.add('lit');
        gLater(()=>{ if(tok===playTok&&b.isConnected) b.classList.remove('lit'); },380);
      }
    },i*650));
    gLater(()=>{
      if(tok!==playTok) return;
      replaying=false;
      played=true;
      draw();
    },N.length*650);
  }

  function draw(msg,kind){
    const N=rounds[ri].notes;
    pips(ri,rounds.length);
    const canAct=!locking&&played;
    el.innerHTML='<div class="gwrap">'+
      (CFG.n>2?'<div class="gcue">Low → High</div>':'')+
      '<div class="notes">'+N.map((_,i)=>{
        const picked=order.includes(i);
        return '<button class="tac note'+(picked?' picked':'')+'" data-n="'+i+'"'+(CFG.n===2||!canAct?' disabled':'')+(picked?' aria-pressed="true"':'')+'>'+L[i]+(picked?'<small>'+(order.indexOf(i)+1)+'</small>':'')+'</button>';
      }).join('')+'</div>'+
      (CFG.n===2?'<div class="optrow"><button class="tac opt" data-a="up"'+(canAct?'':' disabled')+'>⬆ Higher</button><button class="tac opt" data-a="down"'+(canAct?'':' disabled')+'>⬇ Lower</button></div>':'')+
      gMsg(msg,kind)+gBar([['again','Again',locking||replaying]],CFG.n>2?[['undo','Undo',locking||!order.length]]:[])+'</div>';
  }

  function finish(ok){
    cancelPlay();
    if(ok) total+=per;
    locking=true; sfx(ok?'good':'bad');
    const N=rounds[ri].notes, right=N.map((s,i)=>i).sort((a,b)=>N[a]-N[b]).map(i=>L[i]).join(' → ');
    draw(ok?'Spot on!':(CFG.n===2?'It went '+(N[1]>N[0]?'higher':'lower'):'Low to high: '+right),ok?'ok':'bad');
    gLater(()=>{
      ri++; order=[]; played=false; locking=false;
      if(ri<rounds.length){ draw(); gLater(()=>play(false),250); }
      else {
        document.removeEventListener('keydown',onKey);
        showResult(Math.round(total));
      }
    },ok?850:1300);
  }

  function tapNote(i){
    if(locking||!played||CFG.n===2) return;
    cancelPlay();
    const N=rounds[ri].notes;
    const pos=order.indexOf(i);
    if(pos!==-1){
      order.splice(pos,1);
      sfx('tap');
      draw();
      return;
    }
    tone(hz(N[i]),.35);
    order.push(i);
    if(order.length===N.length){
      const ok=order.every((k,j)=>j===0||N[k]>N[order[j-1]]);
      finish(ok);
    } else draw();
  }

  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled||locking) return;
    const N=rounds[ri].notes;
    if(b.dataset.r==='again'){ play(true); return; }
    if(b.dataset.r==='undo'){ if(order.length){ cancelPlay(); order.pop(); draw(); } return; }
    if(b.dataset.a){ if(played) finish((b.dataset.a==='up')===(N[1]>N[0])); return; }
    if(b.dataset.n!=null){ tapNote(+b.dataset.n); }
  };

  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||locking||e.repeat) return;
    const k=e.key, kl=k.toLowerCase();
    if(kl==='r'&&played&&!replaying){ e.preventDefault(); play(true); return; }
    if(!played) return;
    const N=rounds[ri].notes;
    if(CFG.n===2){
      if(k==='ArrowUp'||kl==='w'){ e.preventDefault(); finish(N[1]>N[0]); return; }
      if(k==='ArrowDown'||kl==='s'){ e.preventDefault(); finish(!(N[1]>N[0])); return; }
    } else {
      if(k==='Backspace'&&order.length){ e.preventDefault(); cancelPlay(); order.pop(); draw(); return; }
      let idx=-1;
      if(k>='1'&&k<=String(CFG.n)) idx=+k-1;
      else if(kl>='a'&&kl<='d'){ const p=kl.charCodeAt(0)-97; if(p<CFG.n) idx=p; }
      if(idx>=0){ e.preventDefault(); tapNote(idx); }
    }
  }
  document.addEventListener('keydown',onKey);

  gHint(()=>{ if(locking||!played) return null; const N=rounds[ri].notes;
    if(CFG.n===2) return ()=>{ cancelPlay(); hintShow(el,'The second note went '+(N[1]>N[0]?'up':'down'),'[data-a="'+(N[1]>N[0]?'up':'down')+'"]'); };
    const low=N.map((s,i)=>i).filter(i=>!order.includes(i)).sort((a,b)=>N[a]-N[b])[0];
    return ()=>{ cancelPlay(); hintShow(el,'The lowest note left is '+L[low],'.note[data-n="'+low+'"]'); }; });

  draw(); gLater(()=>play(false),350);
};
