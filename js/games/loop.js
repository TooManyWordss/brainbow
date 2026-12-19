'use strict';
/* Letter Loop — swipe through the letters on the wheel to spell words and fill the little crossword.
   Puzzles come from loop-data.js: "word + row, column, upright?" entries, then other real words the letters make. */
IMPL.loop=function(el){
  const bank=LOOP_PUZZLES[diffLv()], raw=bank[dayNo()%bank.length].split('|');
  const words=raw[0].split(' ').map(x=>{ const w=x.slice(0,-3).toUpperCase(), [r,c,d]=x.slice(-3).split('').map(Number); return {w,r,c,d,done:false,cells:[...w].map((ch,k)=>(r+(d?k:0))+','+(c+(d?0:k)))}; });
  const bonus=new Set(raw[1].toUpperCase().split(' ')), grid=new Map();
  words.forEach(x=>x.cells.forEach((k,i)=>grid.set(k,x.w[i])));
  const W=Math.max(...[...grid.keys()].map(k=>+k.split(',')[1]))+1, H=Math.max(...[...grid.keys()].map(k=>+k.split(',')[0]))+1;
  const base=words.reduce((a,b)=>b.w.length>a.w.length?b:a).w; let L=shuffle(base.split('')); for(let t=0;t<9&&words.some(x=>x.w===L.join(''));t++) L=shuffle(L);
  const n=L.length, spot=k=>{ const a=-Math.PI/2+k*2*Math.PI/n; return [50+33*Math.cos(a),50+33*Math.sin(a)]; };
  let order=L.map((_,i)=>i), shown=new Set(), extra=new Set(), misses=0, hints=0, sel=[], tip=null, tapping=false, busy=false;
  pips(0,1);
  el.innerHTML='<div class="gwrap llwrap"><div class="ppbar"><span>Words <b class="num" id="llc">0</b> / '+words.length+'</span><span>Bonus <b class="num" id="llx">0</b></span></div>'+
    '<div class="llg" style="--w:'+W+';--h:'+H+'" role="img">'+[...grid].map(([k])=>{ const [r,c]=k.split(','); return '<i class="llq" data-k="'+k+'" style="grid-area:'+(+r+1)+'/'+(+c+1)+'"></i>'; }).join('')+'</div>'+
    '<div id="llm"></div><button class="llword" id="llw" aria-live="polite" aria-label="Your word"></button>'+
    '<div class="llrow"><div class="llwheel" tabindex="0" role="application" aria-label="Letters '+L.join(' ')+'. Type a word and press Enter"><svg viewBox="0 0 100 100" aria-hidden="true"><polyline/></svg>'+
    L.map((ch,i)=>'<span class="lll" data-l="'+i+'">'+ch+'</span>').join('')+'<button class="llmix" data-r="mix" aria-label="Shuffle letters"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.8 0 3-1.2 4-2.7M13 9.7C14 8.2 15.2 7 17 7h3M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/></svg></button></div></div></div>';
  const wheel=el.querySelector('.llwheel'), line=el.querySelector('polyline'), letters=[...el.querySelectorAll('.lll')];
  const seat=i=>spot(order.indexOf(i));
  function wheelDraw(){ letters.forEach((b,i)=>{ const [x,y]=seat(i); b.style.left=x+'%'; b.style.top=y+'%'; b.classList.toggle('on',sel.includes(i)); });
    line.setAttribute('points',sel.map(i=>seat(i).join(',')).concat(tip&&sel.length?[tip.join(',')]:[]).join(' '));
    const w=$('#llw'); w.textContent=sel.map(i=>L[i]).join(''); w.classList.toggle('on',sel.length>0); w.classList.toggle('tap',tapping&&sel.length>1); }
  function draw(msg,kind){
    el.querySelectorAll('.llq').forEach(b=>{ const on=shown.has(b.dataset.k); if(on&&!b.textContent){ b.textContent=grid.get(b.dataset.k); b.classList.add('on'); } });
    $('#llc').textContent=words.filter(x=>x.done).length; $('#llx').textContent=extra.size; $('#llm').innerHTML=gMsg(msg,kind);
    el.querySelector('.llg').setAttribute('aria-label','Crossword. '+words.map(x=>x.w.length+' letters: '+(x.cells.map((k,i)=>shown.has(k)?x.w[i]:'blank').join(' '))).join('. '));
  }
  /* words also count once crossing words or hints have filled them in */
  function tally(){ words.forEach(x=>{ if(!x.done&&x.cells.every(k=>shown.has(k))) x.done=true; });
    if(!words.every(x=>x.done)) return false;
    busy=true; draw('Crossword complete','ok'); sfx('good');
    const score=100-Math.min(30,Math.max(0,misses-3-extra.size)*3)-hints*6;
    gLater(()=>stageClear('✓ Every word found',words.length+' words'+(extra.size?' · '+extra.size+' bonus':''),()=>showResult(Math.max(30,Math.round(score)))),800); return true; }
  function glow(x,cls){ x.cells.forEach((k,i)=>{ const b=el.querySelector('.llq[data-k="'+k+'"]'); b.classList.remove('a-pop','seen'); void b.offsetWidth; b.style.animationDelay=i*45+'ms'; b.classList.add(cls); }); }
  function submit(){
    const w=sel.map(i=>L[i]).join(''); sel=[]; tip=null; tapping=false; wheelDraw(); if(w.length<2||busy) return;
    const x=words.find(q=>q.w===w);
    if(x&&!x.done){ x.done=true; x.cells.forEach(k=>shown.add(k)); if(!tally()){ draw(pick2(),'ok'); sfx('good'); } glow(x,'a-pop'); }
    else if(x){ glow(x,'seen'); draw(w+' is already in'); sfx('tap'); }
    else if(extra.has(w)) draw(w+' already counted');
    else if(w.length>2&&bonus.has(w)){ extra.add(w); draw(w+' is a bonus word!','ok'); sfx('good'); }
    else { if(w.length>2) misses++; draw(w.length>2?w+' isn’t in this one':'Words have 3 letters or more','bad'); sfx('bad'); }
  }
  let praise=0; const pick2=()=>['Nice!','Found it!','Great word!','Lovely!'][praise++%4];
  const at=(x,y)=>{ const b=wheel.getBoundingClientRect(); return [(x-b.left)/b.width*100,(y-b.top)/b.height*100]; };
  /* the letter whose circle the stroke from a to b passes through, so a fast swipe skips nothing */
  function crossed(a,b,R){ const dx=b[0]-a[0], dy=b[1]-a[1], q=dx*dx+dy*dy, out=[];
    letters.forEach((_,i)=>{ const [x,y]=seat(i), t=q?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/q)):0; if(Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y)<R) out.push([t,i]); });
    return out.sort((u,v)=>u[0]-v[0]).map(v=>v[1]); }
  function touch(i){ if(sel[sel.length-1]===i) return; if(sel.length>1&&sel[sel.length-2]===i){ sel.pop(); sfx('tap'); } else if(!sel.includes(i)){ sel.push(i); sfx('tap'); } }
  el.onpointerdown=e=>{
    if(busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.llwheel')||e.target.closest('[data-r]')) return;
    let p=at(e.clientX,e.clientY); const i0=crossed(p,p,13)[0]; if(i0===undefined) return;
    const ses=gSession, before=sel.slice(), had=tapping; e.preventDefault(); holdPointer(el,e.pointerId);
    if(!had) sel=[]; const n0=sel.length; let slid=false; touch(i0); wheelDraw();
    const end=ok=>{ untrack(); gestureStop=null; if(ses!==gSession) return; tip=null; if(!ok){ sel=[]; tapping=false; wheelDraw(); return; }
      if(slid){ submit(); return; }
      /* single taps build a word too: it goes in by itself when it fits, or tap the word to try it */
      tapping=true; if(had&&before[before.length-1]===i0) sel.pop(); wheelDraw();
      const w=sel.map(i=>L[i]).join(''); if(words.some(x=>x.w===w&&!x.done)||sel.length===n&&sel.length>n0) submit(); else if(!sel.length) tapping=false; };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return end(false); ev.preventDefault();
      const q=at(ev.clientX,ev.clientY); for(const i of crossed(p,q,10.5)) if(i!==sel[sel.length-1]){ if(!slid&&had){ sel=[i0]; } slid=true; touch(i); } p=q; tip=q; wheelDraw(); },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  el.onclick=e=>{ if(busy) return; if(e.target.closest('#llw')){ if(tapping) submit(); return; }
    if(e.target.closest('[data-r="mix"]')){ sel=[]; tapping=false; const o=order.join(); for(let t=0;t<9&&order.join()===o;t++) order=shuffle(order); sfx('tap'); wheelDraw(); } };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
    if(/^[a-z]$/i.test(e.key)){ const i=L.findIndex((ch,k)=>ch===e.key.toUpperCase()&&!sel.includes(k)); if(i>=0){ tapping=true; sel.push(i); sfx('tap'); wheelDraw(); } }
    else if(e.key==='Backspace'&&sel.length){ e.preventDefault(); sel.pop(); wheelDraw(); }
    else if(e.key==='Enter'&&sel.length&&!(e.target.closest&&e.target.closest('button'))){ e.preventDefault(); submit(); }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{
    if(busy) return null;
    const x=words.filter(q=>!q.done).sort((a,b)=>b.cells.filter(k=>shown.has(k)).length-a.cells.filter(k=>shown.has(k)).length||a.w.length-b.w.length)[0]; if(!x) return null;
    return ()=>{ const k=x.cells.find(c=>!shown.has(c)); hints++; shown.add(k); if(!tally()){ draw(); hintShow(el,'One letter is in.','.llq[data-k="'+k+'"]'); } };
  });
  wheelDraw(); draw('Swipe the letters to spell a word');
};
