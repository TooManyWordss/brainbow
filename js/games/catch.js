'use strict';
/* Quick Catch — targets pop up around the field; tap them before they vanish. Don't tap the bombs. */
(function(){
  /* What makes a level harder: gap = ms between pops, life = ms a target stays, bomb = chance that a pop is a bomb, sz = target size in px.
     gap and life both shrink by a further quarter over the round. */
  const SEC=20, CFGS=[{gap:760,life:1300,bomb:.12,sz:66},{gap:640,life:1150,bomb:.17,sz:62},{gap:540,life:1020,bomb:.22,sz:59},{gap:450,life:890,bomb:.27,sz:56},{gap:370,life:760,bomb:.32,sz:53}];
  const FADE=200;     /* ms a target takes to fade out: it can still be caught while you can see it */
  const REACH=16;     /* a touch this many px outside a target still catches it */
  const ARM=350;      /* a bomb does nothing until it has finished popping up */
  const CLEAR=900;    /* for this many ms, no bomb pops up where you just tapped or where a target just left */
  const FULL=.9;      /* catching nine in ten earns every solving point */
  const paceAt=t=>1-.25*Math.min(1,Math.max(0,t/(SEC*1000)));

  GEN.catch=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv)), c=CFGS[lvl];
    const waveSeed=((rnd(0x7fffffff)^(Math.imul(lvl+1,2654435761)))>>>0)||1;
    return {sec:SEC,gap:c.gap,life:c.life,bomb:c.bomb,sz:c.sz,waveSeed};
  };

  IMPL.catch=function(el,preset){
    /* the level always sets the pace; the day only brings its seed */
    const CFG={sec:SEC,...CFGS[diffLv()],waveSeed:(preset&&preset.waveSeed)||GEN.catch(diffLv()).waveSeed};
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
    /* every pop is fixed before the clock starts, so everyone gets the same number of targets and bombs however they play.
       Never a bomb first, never two in a row, and the last target leaves as the clock runs out */
    const waves=[];
    for(let t=0;t<SEC*1000-CFG.life*.75-FADE;t+=CFG.gap*paceAt(t)*(.75+wrand()*.5)) waves.push({t,bomb:waves.length>1&&!waves[waves.length-1].bomb&&wrand()<CFG.bomb});
    const total=waves.filter(w=>!w.bomb).length;
    let hits=0,boom=0,next=0,running=false,started=false,tStart=0,tEnd=0,raf=0,pauseT=0,lastTimeStr='',quick=0;
    let recent=[]; /* where the finger and the last targets have just been */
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
        const net=Math.max(0,hits-boom);
        hitsEl.firstElementChild.textContent=net;
        hitsEl.classList.toggle('good',net>0);
      }
    }

    function spawn(bomb){
      const A=areaEl; if(!A) return;
      const W=Math.max(0,A.clientWidth-SZ), H=Math.max(0,A.clientHeight-SZ), now=gNow();
      recent=recent.filter(r=>now-r.t<CLEAR);
      /* room = how far a spot is from trouble, where 1 is far enough */
      let bx=0, by=0, best=-1;
      for(let tries=0;tries<30&&best<1;tries++){
        const x=Math.round(wrand()*W), y=Math.round(wrand()*H);
        let room=1;
        for(const it of liveTargets.values()) room=Math.min(room,Math.hypot(x-it.x,y-it.y)/(SZ*1.4));
        if(bomb) for(const r of recent) room=Math.min(room,Math.hypot(x-r.x,y-r.y)/(SZ*1.4));
        if(room>best){ best=room; bx=x; by=y; }
      }
      const b=document.createElement('button'); b.className='ctgt a-pop'+(bomb?' bomb':''); b.dataset.bomb=bomb?1:0;
      b.style.cssText='left:'+bx+'px;top:'+by+'px;width:'+SZ+'px;height:'+SZ+'px;font-size:'+Math.round(SZ*.55)+'px';
      const what=bomb?'💣':wpick(GOOD); b.innerHTML=pic(what); b.setAttribute('aria-label',bomb?'Bomb':'Target'); if(!bomb) b.style.setProperty('--t',TINT[what]);
      A.appendChild(b);
      liveTargets.set(b,{x:bx,y:by,bomb,at:now});
      gLater(()=>{
        if(b.dataset.done) return;
        b.classList.add('gone');
        gLater(()=>{ if(b.dataset.done) return; b.dataset.done=1; liveTargets.delete(b); if(!bomb) recent.push({x:bx,y:by,t:gNow()}); b.remove(); },FADE);
      },CFG.life*paceAt(now-tStart));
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
      const now=gNow();
      while(next<waves.length&&now-tStart>=waves[next].t) spawn(waves[next++].bomb);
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
      liveTargets.clear();
      if(areaEl) areaEl.textContent='';
      /* a bomb takes back one catch, so it weighs the same however many targets a level has */
      const sc=Math.max(0,Math.min(100,Math.round(100*(hits-boom)/Math.max(1,total*FULL))));
      showResult(sc,hits+' of '+total+' caught'+(boom?' · '+boom+' bomb'+(boom>1?'s':'')+' tapped':''),
        hits?(1100-quick/hits)/600:0); /* speed points: average reaction time — full under 0.5 s, none past 1.1 s, the same on every tier */
    }

    function startGame(){
      if(started) return;
      started=true;
      const go=$('#cgo'); if(go) go.remove();
      running=true;
      tStart=gNow(); tEnd=tStart+CFG.sec*1000;
      stat();
      raf=requestAnimationFrame(loop);
    }

    function tapTarget(b){
      const info=b&&liveTargets.get(b);
      if(!info||!running||b.dataset.done||(info.bomb&&gNow()-info.at<ARM)) return;
      b.dataset.done=1; b.classList.remove('gone','a-pop');
      liveTargets.delete(b);
      if(info.bomb){
        boom++; sfx('bad'); b.classList.add('boom');
        areaEl.classList.remove('shake'); requestAnimationFrame(()=>{ if(ses===gSession&&areaEl) areaEl.classList.add('shake'); });
        mark('cpen a-pop','−1',info.x+SZ/2,info.y+SZ/2,550);
      } else {
        hits++; quick+=gNow()-info.at; tone(600+Math.min(hits,20)*20,.05); b.classList.add('hit');
      }
      stat(); gLater(()=>b.remove(),180);
    }
    /* something drawn on the field for a moment */
    function mark(cls,text,x,y,ms){
      const m=document.createElement('span'); m.className=cls; m.textContent=text; m.style.left=x+'px'; m.style.top=y+'px';
      areaEl.appendChild(m); gLater(()=>m.remove(),ms);
    }
    /* what a touch means: the nearest target within reach. A bomb only counts when the touch is on the bomb itself */
    function touchAt(e){
      const r=areaEl.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
      let hit=null, near=Infinity;
      for(const [b,it] of liveTargets){
        const d=Math.hypot(x-it.x-SZ/2,y-it.y-SZ/2);
        if(d<near&&d<=(it.bomb?SZ/2*.9:SZ/2+REACH)){ near=d; hit=b; }
      }
      recent.push({x:x-SZ/2,y:y-SZ/2,t:gNow()});
      if(hit) tapTarget(hit); else mark('cmiss','',x,y,320); /* a ring shows the touch did register; a miss costs nothing */
    }

    el.onpointerdown=e=>{
      if(e.button>0||gPaused||!e.target.closest('#carea')) return;
      e.preventDefault();
      if(!started) startGame(); else if(running) touchAt(e);
    };

    el.onclick=e=>{
      if(e.detail!==0||gPaused) return;
      if(!started){
        if(e.target.closest('#carea')) startGame();
        return;
      }
      const b=e.target.closest('.ctgt');
      if(b) tapTarget(b);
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

    gHint(()=>'Watch the center so you catch every pop — skip the bombs');
    draw();
  };
})();
