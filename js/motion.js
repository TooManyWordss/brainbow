'use strict';
/* ---------- motion: GSAP scenes for the main views, tab transitions, the nav indicator and header counters ----------
   Each rendered view gets one gsap.matchMedia() scoped to #view (it is a gsap.context): leave() reverts it before
   renderView() swaps the HTML, enter() builds the next one. Entrances play only on navigation (tab change, first boot);
   re-renders from sync updates or edits show the final state straight away. The calendar on Today uses the browser's own
   animations instead (calendar, month and day below), which stay smooth while scripts are busy.
   Content is visible by default in CSS. From-states are set in the same task as the new HTML, so nothing flashes,
   and under prefers-reduced-motion nothing is set at all. Only transform/opacity move. */
/* ScrollTrigger keeps an empty requestAnimationFrame loop running forever (_rafBugFix, a Firefox repaint workaround).
   Elsewhere it only wakes the page ~60-120 times a second for nothing, so outside Firefox that one loop is dropped. */
if(!/Firefox\//.test(navigator.userAgent)){
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>(cb&&cb.name==='_rafBugFix')?0:raf(cb);
}
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ignoreMobileResize:true});

const MOTION=(()=>{
  const OK='(prefers-reduced-motion: no-preference)';
  const calm=()=>!matchMedia(OK).matches;
  /* pressable tiles and buttons use CSS :active transforms, so every entrance hands transform back to CSS */
  const CLEAR='transform,opacity,visibility';
  let mm=null, lastView=null, navAt=0, seen={}, refreshT=null, navX=null, navIdx=-1;
  const counting=new Map();

  /* ScrollTrigger positions go stale when fonts, images or views change: refresh once things settle, never per frame */
  /* reading the window scroll first matters: refresh() restores the scroll it caches, and after a tab change
     (scrollTo(0,0) with no trigger reading it) that cache still holds the old view's position */
  function refresh(){ clearTimeout(refreshT); refreshT=setTimeout(()=>{ ScrollTrigger.getScrollFunc(window)(); ScrollTrigger.refresh(); },160); }
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(refresh);

  /* empty lists are normal (no self-rating yet, an empty board): skip them instead of tweening nothing */
  const from=(t,v)=>t.length&&gsap.from(t,v);
  /* a batch of items that fade up as they scroll into view, a few at a time.
     Opacity only, not autoAlpha: visibility:hidden would drop below-the-fold items out of Tab order and screen readers */
  function reveal(items,from,vars){
    if(!items.length) return;
    gsap.set(items,from);
    ScrollTrigger.batch(items,{start:'top 92%',once:true,batchMax:8,
      onEnter:b=>gsap.to(b,Object.assign({opacity:1,x:0,y:0,scale:1,duration:.45,ease:'power2.out',stagger:.05,overwrite:true,clearProps:CLEAR},vars))});
  }

  /* ---- back on Today after a puzzle's first solve of the day ----
     Its band drains from its rainbow colour to the solved grey while the score counts up, so the solve lands on the board. */
  function ignite(root){
    const j=justLit; if(!j) return;
    if(j.date!==playDate||Date.now()-j.at>15*60e3){ justLit=null; return; }
    const t=root.querySelector('.rb[data-g="'+j.id+'"],.gt[data-g="'+j.id+'"]'), g=GAMES.find(x=>x.id===j.id); if(!t||!g) return;
    justLit=null;
    const last=isToday()&&!!root.querySelector('.daydone');
    const r=t.getBoundingClientRect();
    if(last) scrollTo(0,0); else if(r.bottom<80||r.top>innerHeight-80) t.scrollIntoView({block:'center'});
    const tok=t.querySelector('.ltok'), num=tok&&tok.querySelector('b'), to=num?Number(num.textContent):0, o={v:0};
    const tl=gsap.timeline({delay:.3});
    tl.fromTo(t,{'--c':g.c},{'--c':SOLVED_GREY,duration:.7,ease:'power2.inOut'},0);
    if(tok) tl.from(tok,{scale:.6,autoAlpha:0,duration:.35,ease:'power3.out',clearProps:CLEAR},.35);
    if(num){ num.textContent='0'; tl.to(o,{v:to,duration:.6,ease:'power2.out',onUpdate:()=>{ num.textContent=Math.round(o.v); }},.35); }
    /* the last puzzle of the day: every band shows its own colour once more, one after the other, then rests */
    if(last){
      tl.add(()=>sfx('wave'),1);
      $$('.rb,.gt',root).forEach((b,i)=>{
        const x=GAMES.find(q=>q.id===b.dataset.g); if(!x) return;
        tl.to(b,{'--c':x.c,duration:.22,ease:'power1.out'},1+i*.07).to(b,{'--c':SOLVED_GREY,duration:.9,ease:'power1.inOut'},1.8+i*.07);
      });
    }
  }

  /* the picked tab's icon does what it stands for as it lands: the piece turns, the podium pumps, the player nods.
     Every move starts and ends at rest, because the icon is already in view when it plays */
  const nudge=(t,k,o)=>gsap.to(t,Object.assign({keyframes:k,duration:.44,ease:'power2.out',clearProps:'transform'},o));
  const TAB={
    daily:ic=>nudge(ic,{rotation:[0,-16,0]}),
    live:(ic,p)=>{ nudge([p[3],p[1],p[2]],{scaleY:[1,.72,1]},{transformOrigin:'50% 100%',stagger:.05}); nudge(p[0],{y:[0,-3.5,0]},{delay:.06}); },
    profile:(ic,p)=>nudge(p[0],{y:[0,2.6,0]})
  };

  /* the bar's outline: a rounded bar with a smooth dip at cx that leaves an even gap around the raised circle.
     lift 1 = the full dip, 0 = a flat top; in between the dip closes evenly, like a liquid surface */
  const NOTCH={r:26,R:34,f:11,cy:3}; /* corner radius, dip radius, its rounded shoulders, the circle's centre below the top edge */
  function notch(nav,cx,lift){
    const g=nav.querySelector('.navglass'), W=nav.offsetWidth, H=nav.offsetHeight, {r,R,f}=NOTCH, cy=Math.max(-R,-R+(NOTCH.cy+R)*lift); if(!g||!W) return;
    const dx=Math.sqrt(Math.max(0,(R+f)**2-(f-cy)**2)), k=R/(R+f), tx=dx*k, ty=cy+(f-cy)*k, n=v=>v.toFixed(2);
    const d='M'+r+' 0H'+n(cx-dx)+'A'+f+' '+f+' 0 0 1 '+n(cx-tx)+' '+n(ty)+'A'+R+' '+R+' 0 0 0 '+n(cx+tx)+' '+n(ty)+'A'+f+' '+f+' 0 0 1 '+n(cx+dx)+' 0H'+(W-r)+
      'A'+r+' '+r+' 0 0 1 '+W+' '+r+'V'+(H-r)+'A'+r+' '+r+' 0 0 1 '+(W-r)+' '+H+'H'+r+'A'+r+' '+r+' 0 0 1 0 '+(H-r)+'V'+r+'A'+r+' '+r+' 0 0 1 '+r+' 0Z';
    g.style.clipPath='path("'+d+'")'; nav.querySelectorAll('.navedge>path').forEach(p=>p.setAttribute('d',d));
  }

  /* the marker behind the active tab. At rest it is a circle raised out of the bar; between tabs it is a flat pill inside
     the bar, a little longer while it moves. One state draws the marker, the bar's outline and the icons, so they stay one shape:
     lead and trail are its two ends, lift is how far each tab's icon has risen */
  const PILL={w:64,h:37,y:22.5}, RING={w:56,h:56,y:3}, RISE=19.5;
  const mark={lead:0,trail:0,lift:[]}; let markTl=null;
  function paintMark(el,rest){
    const bar=el.parentNode, btns=Array.from(bar.querySelectorAll('.navbtn')), k=Math.max(0,...mark.lift), mix=(a,b)=>a+(b-a)*k;
    const w=mix(PILL.w,RING.w), h=mix(PILL.h,RING.h), l=Math.min(mark.lead,mark.trail)-w/2, r=Math.max(mark.lead,mark.trail)+w/2;
    gsap.set(el,{x:l,y:mix(PILL.y,RING.y)-h/2,width:r-l,height:h});
    notch(bar.parentNode,bar.offsetLeft+(l+r)/2,k);
    const ink=rest?'':getComputedStyle(btns[0]).color;
    btns.forEach((b,i)=>{
      const n=b.firstElementChild; if(rest){ n.style.transform=n.style.color=''; return; } /* at rest the stylesheet takes over */
      /* an icon is white exactly while the marker is behind it */
      const c=b.offsetLeft+b.offsetWidth/2, on=Math.min(1,Math.max(0,(Math.min(c-l,r-c)+4)/16));
      n.style.transform='translateY('+(-RISE*(mark.lift[i]||0)).toFixed(2)+'px)'; n.style.color=gsap.utils.interpolate(ink,'#ffffff',on);
    });
  }
  function moveMark(el,i,animate,landed){
    const btns=Array.from(el.parentNode.querySelectorAll('.navbtn')), to=btns[i].offsetLeft+btns[i].offsetWidth/2;
    if(markTl){ markTl.kill(); markTl=null; }
    if(!animate){ mark.lead=mark.trail=to; mark.lift=btns.map((b,n)=>n===i?1:0); paintMark(el,true); return; }
    paintMark(el); /* the tabs were just redrawn: show them where the marker still is */
    const down={}, tl=markTl=gsap.timeline({paused:true,onUpdate:()=>paintMark(el),onComplete:()=>{ markTl=null; paintMark(el,true); }});
    btns.forEach((b,n)=>{ down[n]=0; });
    tl.to(mark.lift,Object.assign({duration:.17,ease:'power2.inOut'},down),0)
      .to(mark,{lead:to,duration:.25,ease:'power2.inOut'},.08)
      .to(mark,{trail:to,duration:.32,ease:'power2.inOut'},.08)
      .to(mark.lift,{[i]:1,duration:.3,ease:'back.out(1.5)'},.33)
      .add(landed,.36);
    /* drawing the new screen takes a moment: start after it, so the first part is not skipped */
    requestAnimationFrame(()=>requestAnimationFrame(()=>tl.play()));
  }

  const SCENES={
    /* Today: the last solve lands on its band, the first bands rise in */
    daily(root,nav){
      ignite(root);
      if(!nav) return;
      /* the rainbow arrives band by band from the top (only the first screen's bands, so nothing below stays hidden) */
      from($$('.daydone>*',root),{y:12,autoAlpha:0,duration:.45,ease:'power3.out',stagger:.05,clearProps:CLEAR});
      from($$('.rb',root).slice(0,8),{y:22,autoAlpha:0,duration:.45,ease:'power3.out',stagger:.035,clearProps:CLEAR});
    },
    /* Ranks: the podium rises (2nd, 1st, 3rd as laid out), the first rows follow, your own row glows once.
       The board usually arrives after the tab opens, so it also plays the first time rows show up. */
    live(root,nav){
      const pods=$$('.podium:not(.skel) .pod',root), rows=$$('.lbrow',root), has=pods.length+rows.length>0;
      if(!has||(!nav&&seen.board)) return;
      seen.board=true;
      /* the steps grow out of the list, third place first and the winner last */
      const order=['.third','.second','.first'].map(c=>root.querySelector('.pod'+c)).filter(Boolean);
      from(order.map(p=>p.querySelector('.step')),{scaleY:0,transformOrigin:'50% 100%',duration:.45,ease:'power3.out',stagger:.1,clearProps:CLEAR});
      from(order.map(p=>p.querySelector('.podwho')),{y:24,opacity:0,duration:.45,ease:'power3.out',stagger:.1,clearProps:CLEAR});
      from($$('.crown',root),{y:-26,rotation:-14,opacity:0,duration:.5,ease:'back.out(1.8)',delay:.55,clearProps:CLEAR});
      /* moved up since last time: your row starts where it was and climbs past the players it overtook */
      const me=root.querySelector('.lbrow.me'), up=root.querySelector('[data-me] .up'), at=rows.indexOf(me);
      const k=me&&up?Math.min(Number(up.dataset.n),5,rows.length-1-at):0, passed=rows.slice(at+1,at+1+k), moving=k>0?[me].concat(passed):[];
      from(rows.slice(0,12).filter(r=>!moving.includes(r)),{y:10,autoAlpha:0,duration:.34,ease:'power2.out',stagger:.035,delay:pods.length?.2:0,clearProps:CLEAR});
      if(k>0){
        const h=me.offsetHeight, go={duration:.35+k*.13,ease:'power3.inOut',delay:.75,clearProps:'transform'};
        from(moving,{opacity:0,duration:.34,ease:'power2.out',delay:.2,clearProps:'opacity'});
        from([me],Object.assign({y:h*k},go)); from(passed,Object.assign({y:-h},go));
      }
      if(up) from([up],{scale:0,opacity:0,duration:.4,ease:'back.out(2.4)',delay:k>0?1.1+k*.13:.7,clearProps:CLEAR});
      /* your row warms once with the streak's colour, then settles into its inset pad */
      if(me){ const sun=getComputedStyle(document.documentElement).getPropertyValue('--sun').trim();
        /* mixed, not see-through: the row passes over others while it climbs */
        gsap.from(me,{backgroundColor:gsap.utils.interpolate(getComputedStyle(me).backgroundColor,sun,.26),duration:1.2,ease:'power3.out',delay:k>0?1.1+k*.13:.45,clearProps:'backgroundColor'}); }
    },
    /* Profile: crisp fade-up of top cards without hiding lower settings cards off-screen */
    profile(root,nav){
      if(!nav) return;
      from($$('.statgrid .stat',root),{y:10,autoAlpha:0,duration:.36,ease:'power3.out',stagger:.04,clearProps:CLEAR});
    }
  };

  /* ---- Today's calendar: a drawer under the header ----
     The layout changes once, then the calendar and the games slide together as two layers, so no frame has to lay out
     or repaint the page. A tap in the middle turns the drawer around from where it is. */
  const GLIDE='cubic-bezier(.36,.06,.12,1)'; /* long travel: gets going gently, where --ease would leap on its first frames */
  const glide=(el,a,b,ms)=>el.animate([a,b],{duration:ms,easing:GLIDE,fill:'both'});
  const shift=y=>'translateY('+y+'px)';
  let drawer=null;
  function calendar(html){
    const slot=$('.calslot'), board=$('.dayboard'); if(!slot||!board) return;
    const run=drawer&&drawer.board===board?drawer:null, cs=run&&getComputedStyle(slot.firstElementChild);
    const at=run&&{y:new DOMMatrix(cs.transform).m42,o:Number(cs.opacity)};
    if(run) run.stop(); drawer=null;
    if(calm()){ slot.innerHTML=html; return; }
    if(html) slot.innerHTML=html;
    const card=slot.firstElementChild; if(!card) return;
    const h=board.offsetTop-slot.offsetTop, y0=at?at.y:html?-h:0, y1=html?0:-h, ms=html?460:360;
    slot.classList.add('moving'); card.inert=!html;
    const a=[glide(board,{transform:shift(y0)},{transform:shift(y1)},ms),
      glide(card,{transform:shift(y0),opacity:at?at.o:html?0:1},{transform:shift(y1),opacity:html?1:0},ms)];
    const me=drawer={board,stop(){ a[0].onfinish=null; a.forEach(x=>x.cancel()); slot.classList.remove('moving'); }};
    a[0].onfinish=()=>{ if(!html) slot.innerHTML=''; me.stop(); if(drawer===me) drawer=null; refresh(); };
  }
  /* another month: its days come in from the side of the arrow, and the games make room when it has more or fewer weeks */
  function month(html,dir){
    const slot=$('.calslot'), board=$('.dayboard'); if(!slot||!board) return;
    if(drawer){ drawer.stop(); drawer=null; }
    const was=board.offsetTop; slot.innerHTML=html;
    if(calm()) return;
    const d=was-board.offsetTop;
    if(d) board.animate([{transform:shift(d)},{transform:'none'}],{duration:320,easing:GLIDE});
    $$('.heat,.calnav b',slot).forEach(e=>e.animate([{transform:'translateX('+dir*24+'px)',opacity:0},{transform:'none',opacity:1}],{duration:280,easing:GLIDE}));
  }
  /* another day: its games fade in where the old ones were */
  function day(){ const b=$('.dayboard'); if(b&&!calm()) b.animate([{opacity:.2},{opacity:1}],{duration:260,easing:'ease-out'}); }

  /* tapping the wordmark goes back to Today */
  if(typeof onAct==='function') onAct({
    brandwave:()=>{
      if(typeof cur!=='undefined'&&cur!=='daily'&&typeof setView==='function') setView('daily');
      if(typeof sfx==='function') sfx('wave');
      if(!calm()){
        const dots=$$('#dot8 i');
        if(dots.length){
          gsap.killTweensOf(dots);
          gsap.timeline()
            .to(dots,{y:-6,scaleY:1.85,duration:.16,ease:'power2.out',stagger:.038})
            .to(dots,{y:0,scaleY:1,duration:.38,ease:'elastic.out(1.1,.45)',stagger:.038,clearProps:'transform'},.14);
        }
      }
    }
  });

  return {
    refresh, calendar, month, day,
    /* opening a puzzle: its wordmark travels from the band that was tapped to the start screen, so the two screens read
       as one move. markAt() notes where the drawing is now; markFrom() starts the new one from there. The start screen
       can be used straight away: nothing waits for the movement */
    markAt(el){ const s=el&&el.querySelector&&el.querySelector('.rb-mark svg'), m=s&&!calm()&&s.getScreenCTM(); return m?{k:m.a,x:m.e,y:m.f}:null; },
    markFrom(at){
      const box=$('#gbody .imark'), s=box&&box.querySelector('svg'); if(!at||!s) return;
      box.closest('.intro').classList.add('fly');
      const n=s.getScreenCTM(), r=s.getBoundingClientRect(), k=at.k/n.a;
      gsap.from(s,{x:at.x-r.left-k*(n.e-r.left),y:at.y-r.top-k*(n.f-r.top),scale:k,transformOrigin:'0 0',duration:.46,ease:'power3.out',clearProps:'transform,transformOrigin'});
    },
    /* a puzzle's board settles in when it starts. Opacity, not visibility, so a game can still focus its first box */
    board(){ if(calm()) return; const b=$('#gbody').children; if(b.length) gsap.from(b,{y:14,opacity:0,duration:.34,ease:'power3.out',clearProps:'transform,opacity'}); },
    /* the top bar's icons show that their action happened: Reset turns once, the hint bulb lights up */
    icon(kind){
      const s=$(kind==='reset'?'#preset svg':'#phint svg'); if(!s||calm()) return;
      if(kind==='reset') gsap.fromTo(s,{rotation:0},{rotation:-360,duration:.6,ease:'power3.out',overwrite:true,clearProps:'transform'});
      else gsap.fromTo(s,{color:'#F5B014',scale:1.25},{color:getComputedStyle(s.parentNode).color,scale:1,duration:1.1,ease:'power2.out',overwrite:true,clearProps:'transform,color'});
    },
    /* gold moved: the coin turns over twice and lands face up */
    coin(el){ if(el&&!calm()) gsap.fromTo(el,{rotationY:0},{rotationY:720,duration:.95,ease:'power3.out',overwrite:true,clearProps:'transform'}); },
    /* before the view's HTML is replaced */
    leave(){ if(mm){ mm.revert(); mm=null; } },
    /* after the new HTML is in; isNav = a tab change or first boot */
    enter(view,isNav){
      const now=performance.now();
      /* a re-render a moment after a tab change (sync finishing at boot) replaces HTML nobody has seen yet */
      if(!isNav && view===lastView && now-navAt<350) isNav=true;
      if(isNav){ navAt=now; seen={}; }
      const root=$('#view'), was=VIEWS.indexOf(lastView), dir=isNav&&was>=0&&lastView!==view?Math.sign(VIEWS.indexOf(view)-was):0;
      lastView=view;
      this.leave();
      /* reduced motion skips the ignition: the view is simply shown */
      if(calm()){ justLit=null; }
      mm=gsap.matchMedia(root);
      mm.add(OK,()=>{
        if(isNav) gsap.from(root,{autoAlpha:0,x:dir*18,y:dir?0:6,duration:.34,ease:'power3.out',clearProps:CLEAR});
        return SCENES[view]?SCENES[view](root,isNav):undefined;
      });
      refresh();
    },
    /* the marker goes to the active tab (instantly the first time and under reduced motion). On the desktop rail it is a plain
       pill that slides down the list; a resize re-places it */
    nav(el,i){
      const bar=el.parentNode, btn=bar&&bar.querySelectorAll('.navbtn')[i]; if(!btn) return;
      const moved=navIdx>=0&&navIdx!==i&&!calm(), ic=btn.querySelector('svg');
      /* the tab you picked answers with its own icon */
      const landed=()=>{ if(ic.isConnected&&TAB[btn.dataset.v]) TAB[btn.dataset.v](ic,Array.from(ic.children)); };
      if(matchMedia('(min-width:1024px)').matches){
        if(markTl){ markTl.kill(); markTl=null; }
        const to={x:btn.offsetLeft,y:btn.offsetTop+6,width:btn.offsetWidth}; el.style.height='';
        if(moved){ gsap.to(el,Object.assign({duration:.42,ease:'power3.out',overwrite:true},to)); landed(); } else { gsap.killTweensOf(el); gsap.set(el,to); }
      } else { gsap.killTweensOf(el); moveMark(el,i,moved,landed); }
      navIdx=i;
      if(!navX){ navX=true; let t=null; addEventListener('resize',()=>{ clearTimeout(t); t=setTimeout(()=>{ const b=document.querySelector('.navbtn.on'); if(b) MOTION.nav(el,Array.from(b.parentNode.querySelectorAll('.navbtn')).indexOf(b)); },120); }); }
    },
    /* header numbers count from what is shown to the new value and pop, so a streak or gold change is noticed */
    count(el,to,animate){
      if(!el) return;
      const busy=counting.get(el); if(busy) busy.kill();
      const from=Number(el.textContent);
      if(!animate||isNaN(from)||from===to||calm()){ el.textContent=to; return; }
      const o={v:from};
      counting.set(el,gsap.to(o,{v:to,duration:Math.min(1.1,.35+Math.abs(to-from)*.02),ease:'power2.out',
        onUpdate:()=>{ el.textContent=Math.round(o.v); },onComplete:()=>{ el.textContent=to; counting.delete(el); }}));
      const coin=el.parentNode.querySelector('.coinic'), parts=Array.from(el.parentNode.children).filter(x=>x!==coin);
      this.coin(coin);
      gsap.timeline().to(parts,{scale:1.12,duration:.12,ease:'power2.out'}).to(parts,{scale:1,duration:.4,ease:'back.out(3)',clearProps:'transform'});
    }
  };
})();
