'use strict';
/* Quick Catch — targets pop up around the field; tap them before they vanish. Don't tap the bombs. */
IMPL.catch=function(el){
  /* seconds, ms between pops, ms a target stays, share of bombs, target size px. Both times tighten by a further quarter by the final
     second. Pops come 2.8x as often on Omega as on Easy and stay half as long, on smaller targets with more bombs. */
  const CFG=byDiff([{sec:20,gap:880,life:1400,bomb:0,sz:66},{sec:20,gap:660,life:1120,bomb:.12,sz:60},{sec:20,gap:500,life:960,bomb:.2,sz:54},{sec:20,gap:390,life:810,bomb:.25,sz:50},{sec:20,gap:315,life:680,bomb:.3,sz:46}]);
  const SZ=CFG.sz;
  const GOOD=['⭐','🍎','🎈','💎','🦋','🍩'];
  const ses=gSession;
  let hits=0,miss=0,boom=0,spawned=0,running=false,started=false,id=0,tEnd=0,raf=0,nextAt=0,quick=0;
  const pace=()=>1-.25*Math.min(1,Math.max(0,1-(tEnd-gNow())/(CFG.sec*1000)));
  let hitsEl=null, timeEl=null, progEl=null, areaEl=null;

  function draw(){
    el.innerHTML='<div class="gwrap">'+
      '<div class="ghud">'+
        '<span class="gpill num" id="chits">Caught 0</span>'+
        '<span class="gpill num" id="ctime">'+CFG.sec.toFixed(1)+'s</span>'+
      '</div>'+
      '<div class="prog"><i id="cprog" style="width:100%"></i></div>'+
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
    const A=areaEl; if(!A) return;
    const W=Math.max(0,A.clientWidth-SZ), H=Math.max(0,A.clientHeight-SZ), bomb=rand()<CFG.bomb, k=++id;
    const live=A.querySelectorAll('.ctgt:not([data-done])');
    const minD=SZ*1.15;
    let bx=0, by=0, bestMin=-1;
    for(let tries=0;tries<6;tries++){
      const cx=Math.round(rand()*W), cy=Math.round(rand()*H);
      let dMin=Infinity;
      for(let i=0;i<live.length;i++){
        const ox=parseFloat(live[i].style.left)||0, oy=parseFloat(live[i].style.top)||0;
        const d=Math.hypot(cx-ox,cy-oy);
        if(d<dMin) dMin=d;
      }
      if(dMin>=minD){ bx=cx; by=cy; break; }
      if(dMin>bestMin){ bestMin=dMin; bx=cx; by=cy; }
    }
    const b=document.createElement('button'); b.className='ctgt a-pop'+(bomb?' bomb':''); b.dataset.k=k; b.dataset.bomb=bomb?1:0;
    b.style.cssText='left:'+bx+'px;top:'+by+'px;width:'+SZ+'px;height:'+SZ+'px;font-size:'+Math.round(SZ*.55)+'px';
    b.textContent=bomb?'💣':pick(GOOD); A.appendChild(b); if(!bomb) spawned++;
    const life=CFG.life*pace(); b.dataset.at=gNow(); b.dataset.life=life;
    gLater(()=>{
      if(b.isConnected&&!b.dataset.done){
        b.dataset.done=1;
        if(!bomb){ miss++; stat(); }
        b.classList.add('gone');
        gLater(()=>b.remove(),200);
      }
    },life);
  }

  function loop(){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(!running) return;
    if(gPaused){ raf=requestAnimationFrame(loop); return; }
    /* pops never stop before the clock does, and an empty field refills almost at once */
    const now=gNow(); if(!areaEl.querySelector('.ctgt:not([data-done])')) nextAt=Math.min(nextAt,now+90);
    if(now>=nextAt&&now<tEnd){ spawn(); nextAt=now+CFG.gap*pace()*(.75+rand()*.5); }
    const rem=Math.max(0,tEnd-now);
    if(progEl) progEl.style.width=(rem/(CFG.sec*1000)*100).toFixed(2)+'%';
    if(timeEl) timeEl.textContent=(rem/1000).toFixed(1)+'s';
    if(rem<=0){ end(); return; }
    raf=requestAnimationFrame(loop);
  }

  function end(){
    running=false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown',onKey);
    if(areaEl){
      areaEl.querySelectorAll('.ctgt').forEach(b=>{
        if(!b.dataset.done&&b.dataset.bomb!=='1') spawned=Math.max(hits,spawned-1);
        b.remove();
      });
    }
    const sc=Math.max(0,Math.min(100,Math.round(100*hits/Math.max(1,spawned)-boom*10)));
    showResult(sc,hits+' of '+spawned+' caught'+(boom?' · '+boom+' bomb'+(boom>1?'s':'')+' tapped':''),
      hits?(1-quick/hits)/.4:0); /* speed points: how soon each one was caught after it appeared */
  }

  function startGame(){
    if(started) return;
    started=true;
    const go=$('#cgo'); if(go) go.remove();
    running=true;
    tEnd=gNow()+CFG.sec*1000;
    stat(); nextAt=gNow();
    raf=requestAnimationFrame(loop);
  }

  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(!started){
      if(e.target.closest('#carea')){ e.preventDefault(); startGame(); }
      return;
    }
    const b=e.target.closest('.ctgt'); if(!b||!running||b.dataset.done) return;
    e.preventDefault(); b.dataset.done=1;
    if(b.dataset.bomb==='1'){
      boom++; sfx('bad'); b.classList.add('boom');
      if(areaEl){
        areaEl.classList.remove('shake'); void areaEl.offsetWidth; areaEl.classList.add('shake');
        const fl=document.createElement('span');
        fl.className='cpen a-pop';
        fl.textContent='−10';
        fl.style.left=(parseFloat(b.style.left)+SZ/2)+'px';
        fl.style.top=(parseFloat(b.style.top)+SZ/2)+'px';
        areaEl.appendChild(fl);
        gLater(()=>fl.remove(),550);
      }
    } else {
      hits++; quick+=Math.min(1,(gNow()-b.dataset.at)/b.dataset.life); tone(600+Math.min(hits,20)*20,.05); b.classList.add('hit');
    }
    stat(); gLater(()=>b.remove(),180);
  };

  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.repeat) return;
    if(!started&&(e.key===' '||e.key==='Enter')){ e.preventDefault(); startGame(); }
  }
  document.addEventListener('keydown',onKey);

  gHint(()=>CFG.bomb?'Watch the center so you catch every pop — skip the bombs':'Watch the center so you catch every pop');
  draw();
};
