'use strict';
/* Quick Catch — targets pop up around the field; tap them before they vanish. Don't tap the bombs. */
IMPL.catch=function(el){
  /* seconds, ms between pops, ms a target stays, share of bombs, target size px */
  const CFG=byDiff([{sec:20,gap:900,life:1500,bomb:0,sz:64},{sec:20,gap:780,life:1250,bomb:.12,sz:58},{sec:20,gap:650,life:1050,bomb:.2,sz:52},{sec:20,gap:540,life:900,bomb:.25,sz:46},{sec:20,gap:440,life:760,bomb:.3,sz:40}]);
  const GOOD=['⭐','🍎','🎈','💎','🦋','🍩'];
  let hits=0,miss=0,boom=0,spawned=0,running=false,started=false,id=0,tEnd=0;
  function draw(){
    el.innerHTML='<div class="gwrap"><div class="gstatus"><span class="gstat num" id="ctime">'+CFG.sec+'s</span><span class="gstat num" id="cscore">0 caught</span></div>'+
      '<div class="ghint">Tap each target before it disappears.'+(CFG.bomb?' Leave the 💣 bombs alone!':'')+'</div>'+
      '<div class="catcharea" id="carea"><button class="btn catchgo" id="cgo">Start</button></div>'+gMsg('','')+'</div>';
  }
  function stat(){ const s=$('#cscore'); if(s) s.textContent=hits+' caught'+(miss?' · '+miss+' missed':'')+(boom?' · '+boom+' 💣':''); }
  function spawn(){
    if(!running) return; const A=$('#carea'); if(!A) return;
    const W=A.clientWidth-CFG.sz, H=A.clientHeight-CFG.sz, bomb=rand()<CFG.bomb, k=++id;
    const b=document.createElement('button'); b.className='ctgt a-pop'+(bomb?' bomb':''); b.dataset.k=k; b.dataset.bomb=bomb?1:0;
    b.style.cssText='left:'+Math.round(rand()*Math.max(0,W))+'px;top:'+Math.round(rand()*Math.max(0,H))+'px;width:'+CFG.sz+'px;height:'+CFG.sz+'px;font-size:'+Math.round(CFG.sz*.55)+'px';
    b.textContent=bomb?'💣':pick(GOOD); A.appendChild(b); if(!bomb) spawned++;
    gLater(()=>{ if(b.isConnected&&!b.dataset.done){ b.dataset.done=1; if(!bomb){ miss++; stat(); } b.classList.add('gone'); gLater(()=>b.remove(),200); } },CFG.life);
    if(Date.now()+CFG.gap<tEnd) gLater(spawn,CFG.gap*(.75+rand()*.5));
  }
  function tick(){ if(!running) return; const left=Math.max(0,Math.ceil((tEnd-Date.now())/1000)), t=$('#ctime'); if(t) t.textContent=left+'s';
    if(left<=0){ end(); return; } gLater(tick,250); }
  function end(){ running=false; const A=$('#carea'); if(A) A.querySelectorAll('.ctgt').forEach(b=>b.remove());
    const sc=Math.max(0,Math.min(100,Math.round(100*hits/Math.max(1,spawned)-boom*10)));
    showResult(sc,hits+' of '+spawned+' caught'+(boom?' · '+boom+' bomb'+(boom>1?'s':'')+' tapped':'')); }
  el.onpointerdown=e=>{
    if(e.target.closest('#cgo')){ if(started) return; started=true; e.target.closest('#cgo').remove(); running=true; tEnd=Date.now()+CFG.sec*1000; spawn(); tick(); return; }
    const b=e.target.closest('.ctgt'); if(!b||!running||b.dataset.done) return; e.preventDefault(); b.dataset.done=1;
    if(b.dataset.bomb==='1'){ boom++; sfx('bad'); b.classList.add('boom'); } else { hits++; tone(600+Math.min(hits,20)*20,.05); b.classList.add('hit'); }
    stat(); gLater(()=>b.remove(),180); };
  gHint(()=>CFG.bomb?'Watch the middle of the field so you see pops on every side — and skip anything with a fuse':'Keep your eyes on the middle so you notice pops on every side');
  draw();
};
