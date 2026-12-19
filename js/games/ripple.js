'use strict';
/* Word Ripple — change one letter at a time to climb from the start word to the target */
IMPL.ripple=function(el){
  const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const hasWord=w=>typeof WORD_DICT!=='undefined'?WORD_DICT.has(w):DICT.has(w);
  const fullDict=()=>typeof WORD_DICT!=='undefined'?WORD_DICT.all():DICT;
  const safeText=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,'');
  function shortDef(def){
    const d=String(def||'').trim();
    if(!d) return '';
    return d.length>68?d.slice(0,67).replace(/\s+\S*$/,'')+'…':d;
  }
  /* ladders are generated from familiar words (DICT) so goals are always recognizable and par is fair */
  const [lo,hi]=byDiff([[2,3],[3,4],[5,6],[7,8],[9,12]]);
  function makeLadders(n){
    const words=[...DICT], out=[];
    for(let tries=0;out.length<n&&tries<400;tries++){
      const f=pick(words), d=new Map([[f,0]]), q=[f];
      for(let qi=0;qi<q.length;qi++){ const w=q[qi]; /* index, not shift(): O(1) per step */ if(d.get(w)>=hi) continue;
        for(let i=0;i<w.length;i++) for(const ch of ABC){ const x=w.slice(0,i)+ch+w.slice(i+1); if(!d.has(x)&&DICT.has(x)){ d.set(x,d.get(w)+1); q.push(x); } } }
      const ok=[...d].filter(([w,k])=>k>=lo&&k<=hi&&!out.some(l=>l.f===f||l.t===w));
      if(ok.length){ const [t,k]=pick(ok); out.push({f,t,par:k}); } }
    return out;
  }
  const ladders=makeLadders(3);
  let li=0,cur,moves,sel=-1,selC=null,total=0,trail,flipI=-1,bad=false,busy=false,checking=false,reqId=0;
  function draw(msg,kind){
    const L=ladders[li];
    el.innerHTML='<div class="gwrap">'+
      (trail.length>1?'<div class="ladder">'+trail.map((w,i)=>(i?'<span class="arr">→</span>':'')+'<span class="rung'+(i>0&&i===trail.length-1?' a-pop':'')+'">'+w+'</span>').join('')+'</div>':'')+
      '<div class="wordrow'+(bad?' shake':'')+'">'+cur.split('').map((c,i)=>'<button class="tac wtile'+(c===L.t[i]?' match':'')+(i===sel?' sel':'')+(i===flipI?' a-flip':'')+'" data-i="'+i+'" aria-label="Letter '+(i+1)+', '+c+'">'+c+'</button>').join('')+'</div>'+
      '<div class="goalrow" aria-label="Target '+L.t+'">'+L.t.split('').map((c,i)=>'<span class="g'+(cur[i]===c?' hit':'')+'">'+c+'</span>').join('')+'</div>'+
      gMsg(msg,kind)+
      '<div class="alpha">'+ABC.map(c=>'<button class="tac drg'+(c===selC?' sel':'')+'" data-c="'+c+'"'+(c===selC?' aria-pressed="true"':'')+'>'+c+'</button>').join('')+'</div>'+
      gBar([['reset','Restart']],[['skip','Skip']])+'</div>';
    flipI=-1; bad=false;
  }
  function start(){ reqId++; cur=ladders[li].f; moves=0; sel=-1; selC=null; trail=[cur]; busy=false; checking=false; draw(); }
  function next(rs){ reqId++; checking=false; total+=rs; li++; if(li<ladders.length) start(); else showResult(Math.min(100,total)); }
  function commitMove(i,cand,learnedMsg){
    flipI=i; cur=cand; moves++; sel=-1; trail.push(cur);
    const L=ladders[li];
    if(cur===L.t){
      const pts=Math.max(12,34-8*Math.max(0,moves-L.par));
      busy=true; draw('Reached '+L.t+'!','ok');
      gLater(()=>stageClear(moves<=L.par?'Perfect ladder!':'Ladder climbed','+'+pts+' pts',()=>next(pts)),380);
      return;
    }
    sfx('tap');
    if(learnedMsg) draw(learnedMsg,'ok');
    else draw();
  }
  function setLetter(i,ch){
    if(busy||checking) return;
    selC=null;
    const cand=cur.slice(0,i)+ch+cur.slice(i+1);
    if(cand===cur){ sel=-1; draw(); return; }
    if(hasWord(cand)){ commitMove(i,cand); return; }
    if(typeof WORD_DICT!=='undefined'&&typeof WORD_DICT.verify==='function'){
      checking=true;
      const rid=++reqId, ses=gSession;
      draw('Checking dictionaries for '+cand+'…','');
      WORD_DICT.verify(cand).then(res=>{
        if(rid!==reqId||ses!==gSession) return;
        checking=false;
        if(res&&res.valid){
          const d=shortDef(res.def);
          const note=res.learned?('Learned '+cand+(d?' — '+safeText(d):'!')):'';
          commitMove(i,cand,note);
        } else {
          sel=-1; bad=true; sfx('bad');
          draw(cand+(res&&res.offline?' isn’t in the offline dictionary':' isn’t in the dictionary'),'bad');
        }
      });
      return;
    }
    sel=-1; bad=true; sfx('bad'); draw(cand+' isn’t in the word list','bad');
  }
  /* shortest ladder from the current word, for hints (prefers familiar words, falls back to full + learned dictionary) */
  function bfsTo(goal,wordSet){
    const prev=new Map([[cur,null]]), q=[cur];
    for(let qi=0;qi<q.length;qi++){ const w=q[qi]; if(w===goal) break;
      for(let i=0;i<w.length;i++) for(const ch of ABC){ const n=w.slice(0,i)+ch+w.slice(i+1);
        if(!prev.has(n)&&wordSet.has(n)){ prev.set(n,w); q.push(n); } } }
    if(!prev.has(goal)) return null;
    const path=[]; for(let w=goal;w;w=prev.get(w)) path.unshift(w); return path;
  }
  function solve(){
    const goal=ladders[li].t;
    return bfsTo(goal,DICT)||bfsTo(goal,fullDict());
  }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.r==='reset'){ start(); return; }
    if(b.dataset.r==='skip'){ next(0); return; }
    if(checking) return;
    if(b.dataset.i!=null){ if(selC){ const c=selC; selC=null; setLetter(+b.dataset.i,c); return; } sel=(sel===+b.dataset.i)?-1:+b.dataset.i; draw(); return; }
    if(b.dataset.c){ if(sel<0){ selC=b.dataset.c; draw(); return; } setLetter(sel,b.dataset.c); }
  };
  /* keyboard: with a letter tile chosen, typing a letter places it */
  el.onkeydown=e=>{ if(busy||checking||sel<0||e.ctrlKey||e.metaKey||e.altKey||!/^[a-z]$/i.test(e.key)) return; e.preventDefault(); setLetter(sel,e.key.toUpperCase()); };
  gDrag(el,{src:'.alpha [data-c]',drop:'.wtile',onDrop:(d,t)=>{ if(t&&!busy&&!checking) setLetter(+t.dataset.i,d.c); }});
  gHint(()=>{
    if(busy||checking) return null;
    const p=solve(); if(!p) return 'No ladder from here — try Restart ladder';
    const n=p[1]; const i=[...n].findIndex((c,k)=>c!==cur[k]);
    return ()=>{ sel=-1; draw(); hintShow(el,'Change letter '+(i+1)+' to '+n[i]+' → '+n+' ('+(p.length-1)+' to go)','.wtile[data-i="'+i+'"],.alpha [data-c="'+n[i]+'"]'); };
  });
  start();
};
