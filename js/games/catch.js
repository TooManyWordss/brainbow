'use strict';
/* Quick Catch — targets pop up around the field; tap them before they vanish. Don't tap the bombs. */
IMPL.catch=function(el){
  /* seconds, ms between pops, ms a target stays, share of bombs, target size px */
  const CFG=byDiff([{sec:20,gap:900,life:1500,bomb:0,sz:64},{sec:20,gap:780,life:1250,bomb:.12,sz:58},{sec:20,gap:650,life:1050,bomb:.2,sz:52},{sec:20,gap:540,life:900,bomb:.25,sz:48},{sec:20,gap:440,life:760,bomb:.3,sz:48}]);
  const SZ=Math.max(48,CFG.sz);
  const GOOD=['⭐','🍎','🎈','💎','🦋','🍩'];
  const ses=gSession;
  let hits=0,boom=0,spawned=0,running=false,started=false,id=0,tEnd=0,raf=0,pauseT=0,lastTimeStr='';
  let hitsEl=null, timeEl=null, progEl=null, areaEl=null;
  const liveTargets=new Map();

  function draw(){
    lastTimeStr=CFG.sec.toFixed(1)+'s';
    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill num" id="chits">Caught 0</span>'+
        '<span class="gpill num" id="ctime">'+lastTimeStr+'</span>'+
      '</div>'+
      '<div class="prog"><i id="cprog" style="width:100%;transform-origin:left center;transform:scaleX(1);will-change:transform"></i></div>'+
      '<div class="catcharea" id="carea"><button class="btn catchgo" id="cgo">Start</button></div></div>';
    hitsEl=$('#chits'); timeEl=$('#ctime'); progEl=$('#cprog'); areaEl=$('#carea');
  }

  function stat(){
    if(hitsEl){
      hitsEl.textContent='Caught '+hits;
      hitsEl.classList.toggle('good',hits>0);
    }
  }

  function spawn(){
    if(!running) return;
    if(gNow()+CFG.life*0.7>=tEnd) return;
    const A=areaEl; if(!A) return;
    const W=Math.max(0,A.clientWidth-SZ), H=Math.max(0,A.clientHeight-SZ), bomb=rand()<CFG.bomb, k=++id;
    const minD=SZ*1.25;
    let bx=0, by=0, bestMin=-1;
    for(let tries=0;tries<16;tries++){
      const cx=Math.round(rand()*W), cy=Math.round(rand()*H);
      let dMin=Infinity;
      for(const it of liveTargets.values()){
        const d=Math.hypot(cx-it.x,cy-it.y);
        if(d<dMin) dMin=d;
      }
      if(dMin>=minD){ bx=cx; by=cy; break; }
      if(dMin>bestMin){ bestMin=dMin; bx=cx; by=cy; }
    }
    const b=document.createElement('button'); b.className='ctgt a-pop'+(bomb?' bomb':''); b.dataset.k=k; b.dataset.bomb=bomb?1:0;
    b.style.cssText='left:'+bx+'px;top:'+by+'px;width:'+SZ+'px;height:'+SZ+'px;font-size:'+Math.round(SZ*.55)+'px';
    b.textContent=bomb?'💣':pick(GOOD); A.appendChild(b);
    liveTargets.set(b,{x:bx,y:by,bomb});
    if(!bomb) spawned++;
    gLater(()=>{
      if(b.isConnected&&!b.dataset.done){
        b.dataset.done=1;
        liveTargets.delete(b);
        b.classList.add('gone');
        gLater(()=>b.remove(),200);
      }
    },CFG.life);
    const delay=CFG.gap*(.75+rand()*.5);
    if(gNow()+delay+CFG.life*0.7<tEnd) gLater(spawn,delay);
  }

  function checkResume(){
    pauseT=0;
    if(ses!==gSession||!running) return;
    if(gPaused){ pauseT=setTimeout(checkResume,100); return; }
    raf=requestAnimationFrame(loop);
  }

  function loop(){
    raf=0;
    if(ses!==gSession||!running) return;
    if(gPaused){
      if(!pauseT) pauseT=setTimeout(checkResume,100);
      return;
    }
    const rem=Math.max(0,tEnd-gNow());
    if(progEl) progEl.style.transform='scaleX('+Math.max(0,Math.min(1,rem/(CFG.sec*1000))).toFixed(4)+')';
    const tStr=(rem/1000).toFixed(1)+'s';
    if(tStr!==lastTimeStr){
      lastTimeStr=tStr;
      if(timeEl) timeEl.textContent=tStr;
    }
    if(rem<=0){ end(); return; }
    raf=requestAnimationFrame(loop);
  }

  function end(){
    running=false;
    cancelAnimationFrame(raf); raf=0;
    clearTimeout(pauseT); pauseT=0;
    for(const [b,info] of liveTargets){
      if(!info.bomb) spawned=Math.max(hits,spawned-1);
      b.remove();
    }
    liveTargets.clear();
    if(areaEl) areaEl.textContent='';
    const sc=Math.max(0,Math.min(100,Math.round(100*hits/Math.max(1,spawned)-boom*10)));
    showResult(sc,hits+' of '+spawned+' caught'+(boom?' · '+boom+' bomb'+(boom>1?'s':'')+' tapped':''));
  }

  function startGame(){
    if(started) return;
    started=true;
    const go=$('#cgo'); if(go) go.remove();
    running=true;
    tEnd=gNow()+CFG.sec*1000;
    stat();
    spawn();
    raf=requestAnimationFrame(loop);
  }

  function tapTarget(b){
    if(!b||!running||b.dataset.done) return;
    b.dataset.done=1;
    const info=liveTargets.get(b);
    liveTargets.delete(b);
    if(b.dataset.bomb==='1'){
      boom++; sfx('bad'); b.classList.add('boom');
      if(areaEl){
        if(areaEl.classList.contains('shake')){
          areaEl.classList.remove('shake');
          requestAnimationFrame(()=>{ if(ses===gSession&&areaEl) areaEl.classList.add('shake'); });
        } else {
          areaEl.classList.add('shake');
        }
        const fl=document.createElement('span');
        fl.className='cpen a-pop';
        fl.textContent='−10';
        fl.style.left=((info?info.x:parseFloat(b.style.left)||0)+SZ/2)+'px';
        fl.style.top=((info?info.y:parseFloat(b.style.top)||0)+SZ/2)+'px';
        areaEl.appendChild(fl);
        gLater(()=>fl.remove(),550);
      }
    } else {
      hits++; tone(600+Math.min(hits,20)*20,.05); b.classList.add('hit');
    }
    stat(); gLater(()=>b.remove(),180);
  }

  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(!started){
      if(e.target.closest('#carea')){ e.preventDefault(); startGame(); }
      return;
    }
    const b=e.target.closest('.ctgt'); if(!b||!running||b.dataset.done) return;
    e.preventDefault();
    tapTarget(b);
  };

  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    if(!started){
      if(e.target.closest('#carea')) startGame();
      return;
    }
    const b=e.target.closest('.ctgt');
    if(b&&running&&!b.dataset.done) tapTarget(b);
  };

  function onKey(e){
    if(gPaused||e.repeat) return;
    if(!started&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); startGame(); }
  }
  gOn(document,'keydown',onKey);
  gOn(document,'click',()=>{
    if(pauseT){
      setTimeout(()=>{
        if(ses===gSession&&running&&!gPaused&&pauseT){
          clearTimeout(pauseT); pauseT=0;
          if(!raf) raf=requestAnimationFrame(loop);
        }
      },0);
    }
  });
  gClean(()=>{
    cancelAnimationFrame(raf); raf=0;
    clearTimeout(pauseT); pauseT=0;
    liveTargets.clear();
  });

  gHint(()=>CFG.bomb?'Watch the center so you catch every pop — skip the bombs':'Watch the center so you catch every pop');
  draw();
};
