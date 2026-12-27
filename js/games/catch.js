'use strict';
/* Quick Catch — targets pop up around the field; tap them before they vanish. Don't tap the bombs. */
(function(){
  /* seconds, ms between pops, ms a target stays, share of bombs, target size px. Both times tighten by a further quarter by the final
     second. Pops come 2.8x as often on Omega as on Easy and stay half as long, on smaller targets with more bombs. */
  const CFGS=[{sec:20,gap:880,life:1400,bomb:0,sz:66},{sec:20,gap:660,life:1120,bomb:.12,sz:60},{sec:20,gap:500,life:960,bomb:.2,sz:54},{sec:20,gap:390,life:810,bomb:.25,sz:50},{sec:20,gap:315,life:680,bomb:.3,sz:46}];

  GEN.catch=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const c=CFGS[lvl];
    const waveSeed=((rnd(0x7fffffff)^(Math.imul(lvl+1,2654435761)))>>>0)||1;
    return {sec:c.sec,gap:c.gap,life:c.life,bomb:c.bomb,sz:c.sz,waveSeed};
  };

  IMPL.catch=function(el,preset){
    const CFG=preset&&typeof preset.sec==='number'&&typeof preset.gap==='number'&&typeof preset.life==='number'
      ? {sec:preset.sec,gap:preset.gap,life:preset.life,bomb:preset.bomb||0,sz:preset.sz||54,waveSeed:preset.waveSeed||1}
      : GEN.catch(diffLv());
    const SZ=CFG.sz;
    const GOOD=['⭐','🍎','🎈','💎','🦋','🍩'], TINT={'⭐':'#F5A524','🍎':'#E5484D','🎈':'#A163DB','💎':'#2F7CF6','🦋':'#0FB5AE','🍩':'#E8590C'};
    let ws=(CFG.waveSeed>>>0)||1;
    const wrand=()=>{
      ws=(ws+0x6D2B79F5)|0;
      let t=Math.imul(ws^(ws>>>15),1|ws);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
    const wpick=a=>a[Math.floor(wrand()*a.length)];
    const ses=gSession;
    let hits=0,boom=0,spawned=0,running=false,started=false,id=0,tEnd=0,raf=0,pauseT=0,lastTimeStr='',nextAt=0,quick=0;
    const pace=()=>1-.25*Math.min(1,Math.max(0,1-(tEnd-gNow())/(CFG.sec*1000)));
    let hitsEl=null, timeEl=null, progEl=null, areaEl=null;
    const liveTargets=new Map();

    function draw(){
      lastTimeStr=CFG.sec.toFixed(1)+'s';
      el.innerHTML='<div class="gwrap">'+
        '<div class="ghud">'+
          '<span class="gpill num" id="chits">Caught <b>0</b></span>'+
          '<span class="gpill num" id="ctime"><b>'+lastTimeStr+'</b></span>'+
        '</div>'+
        '<div class="prog"><i id="cprog" style="width:100%;transform-origin:left center;transform:scaleX(1);will-change:transform"></i></div>'+
        '<div class="catcharea" id="carea"><button class="btn primary catchgo" id="cgo">Start</button></div></div>';
      hitsEl=$('#chits'); timeEl=$('#ctime b'); progEl=$('#cprog'); areaEl=$('#carea');
    }

    function stat(){
      if(hitsEl){
        hitsEl.firstElementChild.textContent=hits;
        hitsEl.classList.toggle('good',hits>0);
      }
    }

    function spawn(){
      if(!running) return;
      const A=areaEl; if(!A) return;
      const W=Math.max(0,A.clientWidth-SZ), H=Math.max(0,A.clientHeight-SZ), bomb=wrand()<CFG.bomb, k=++id;
      const minD=SZ*1.25;
      let bx=0, by=0, bestMin=-1;
      for(let tries=0;tries<16;tries++){
        const cx=Math.round(wrand()*W), cy=Math.round(wrand()*H);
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
      const what=bomb?'💣':wpick(GOOD); b.innerHTML=pic(what); b.setAttribute('aria-label',bomb?'Bomb':'Target'); if(!bomb) b.style.setProperty('--t',TINT[what]);
      A.appendChild(b);
      liveTargets.set(b,{x:bx,y:by,bomb});
      if(!bomb) spawned++;
      const life=CFG.life*pace(); b.dataset.at=gNow(); b.dataset.life=life;
      gLater(()=>{
        if(b.isConnected&&!b.dataset.done){
          b.dataset.done=1;
          liveTargets.delete(b);
          b.classList.add('gone');
          gLater(()=>b.remove(),200);
        }
      },life);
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
      /* pops never stop before the clock does, and an empty field refills almost at once */
      const now=gNow();
      if(liveTargets.size===0) nextAt=Math.min(nextAt,now+90);
      if(now>=nextAt&&now<tEnd){ spawn(); nextAt=now+CFG.gap*pace()*(.75+wrand()*.5); }
      const rem=Math.max(0,tEnd-now);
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
      showResult(sc,hits+' of '+spawned+' caught'+(boom?' · '+boom+' bomb'+(boom>1?'s':'')+' tapped':''),
        hits?(900-quick/hits)/500:0); /* speed points: average reaction time — full under 0.4 s, none past 0.9 s, the same on every tier */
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
        hits++; quick+=gNow()-b.dataset.at; tone(600+Math.min(hits,20)*20,.05); b.classList.add('hit');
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
})();
