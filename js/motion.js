'use strict';
/* ---------- motion: GSAP scenes for the main views, tab transitions, the nav indicator and header counters ----------
   Each rendered view gets one gsap.matchMedia() scoped to #view (it is a gsap.context): leave() reverts it before
   renderView() swaps the HTML, enter() builds the next one. Entrances play only on navigation (tab change, first boot);
   re-renders from calendar taps, sync updates or edits show the final state straight away.
   Content is visible by default in CSS. From-states are set in the same task as the new HTML, so nothing flashes,
   and under prefers-reduced-motion nothing is set at all. Only transform/opacity move. */
/* ScrollTrigger keeps an empty requestAnimationFrame loop running forever (_rafBugFix, a Firefox repaint workaround).
   Elsewhere it only wakes the page ~60-120 times a second for nothing, so outside Firefox that one loop is dropped. */
if(!/Firefox\//.test(navigator.userAgent)){
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>(cb&&cb.name==='_rafBugFix')?0:raf(cb);
}
gsap.registerPlugin(ScrollTrigger, Flip);
ScrollTrigger.config({ignoreMobileResize:true});

const MOTION=(()=>{
  const OK='(prefers-reduced-motion: no-preference)';
  const calm=()=>!matchMedia(OK).matches;
  /* pressable tiles and buttons use CSS :active transforms, so every entrance hands transform back to CSS */
  const CLEAR='transform,opacity,visibility';
  let mm=null, lastView=null, navAt=0, seen={}, refreshT=null, navX=null, navIdx=-1, calShown=false;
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

  /* ---- the signature moment: "gold star & rainbow ignition" ----
     Back on Today after a puzzle's first solve of the day, a golden-prism beam sweeps across the colourful tile,
     its gold stars stamp in one by one, and its segment in the day's rainbow + header bar pops. */
  function ignite(root){
    const j=justLit; if(!j) return;
    if(j.date!==playDate||Date.now()-j.at>15*60e3){ justLit=null; return; }
    const t=root.querySelector('.lt[data-g="'+j.id+'"]'); if(!t) return;
    justLit=null;
    const r=t.getBoundingClientRect(); if(r.bottom<80||r.top>innerHeight-80) t.scrollIntoView({block:'center'});
    const beam=document.createElement('span'); beam.className='ignite'; beam.setAttribute('aria-hidden','true'); t.appendChild(beam);
    const tl=gsap.timeline({delay:.16,onComplete:()=>beam.remove()});
    tl.fromTo(t,{scale:.95},{scale:1,duration:.6,ease:'back.out(2.2)',clearProps:'transform'},0)
      .fromTo(beam,{xPercent:-130,opacity:1},{xPercent:130,opacity:0,duration:.95,ease:'power2.inOut'},.04)
      .from(t.querySelectorAll('.ltok'),{scale:.4,autoAlpha:0,duration:.42,ease:'back.out(2.4)',clearProps:CLEAR},.22)
      .from(t.querySelectorAll('.ltstars .gstar.on'),{scale:2.1,rotation:-24,autoAlpha:0,duration:.45,ease:'back.out(2.4)',stagger:.09,clearProps:CLEAR},.3);
    const seg=root.querySelector('.lspec .lseg[data-seg="'+j.id+'"]');
    if(seg) tl.fromTo(seg,{scaleY:2.6},{scaleY:1,duration:.55,ease:'power3.out',clearProps:'transform'},.2);
    const dot=document.querySelector('#dot8 i[data-k="'+j.intel+'"]');
    if(dot) tl.fromTo(dot,{scale:2.2},{scale:1,duration:.6,ease:'power3.out',clearProps:'transform'},.28);
  }

  /* ---- pointer-driven 3D specular tilt + cursor spotlight for .lt & .hero cards ---- */
  function bindTilt(root){
    if(!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let active=null;
    const clear=el=>{
      if(!el) return;
      el.classList.remove('tilting');
      el.style.transform='';
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };
    const onMove=e=>{
      if(e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen') return;
      const card=e.target.closest('.lt, .hero');
      if(!card||!root.contains(card)){ if(active){ clear(active); active=null; } return; }
      if(active&&active!==card) clear(active);
      active=card;
      const r=card.getBoundingClientRect();
      if(!r.width||!r.height) return;
      const px=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      const py=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
      const isHero=card.classList.contains('hero');
      const max=isHero?4.5:7;
      const rx=((0.5-py)*max).toFixed(2);
      const ry=((px-0.5)*max).toFixed(2);
      card.style.setProperty('--mx',(px*100).toFixed(1)+'%');
      card.style.setProperty('--my',(py*100).toFixed(1)+'%');
      card.classList.add('tilting');
      card.style.transform='perspective(720px) rotateX('+rx+'deg) rotateY('+ry+'deg) translateY(-3px)';
    };
    const onOut=e=>{
      if(!active) return;
      const rel=e.relatedTarget;
      if(!rel||!active.contains(rel)){ clear(active); active=null; }
    };
    const onDown=()=>{ if(active){ clear(active); active=null; } };
    root.addEventListener('pointermove',onMove);
    root.addEventListener('pointerout',onOut);
    root.addEventListener('pointerleave',onDown);
    root.addEventListener('pointerdown',onDown);
    return ()=>{
      if(active){ clear(active); active=null; }
      root.removeEventListener('pointermove',onMove);
      root.removeEventListener('pointerout',onOut);
      root.removeEventListener('pointerleave',onDown);
      root.removeEventListener('pointerdown',onDown);
    };
  }

  const SCENES={
    /* Today: the spectrum fills left to right, the calendar ripples out from today, tiles rise as they scroll in */
    daily(root,nav){
      const cleanup=bindTilt(root);
      ignite(root);
      /* the calendar ripples out from today when it is opened (or arrives open), not on every re-render inside it */
      const heat=root.querySelector('.heat'), opened=!!heat&&(nav||!calShown); calShown=!!heat;
      if(opened){
        /* weekday labels and leading blanks share the grid, so place each day by its slot, not by GSAP's auto grid */
        const cells=Array.from(heat.children).slice(7), days=cells.filter(c=>c.classList.contains('hday'));
        const pos=days.map(d=>{ const n=cells.indexOf(d); return [n%7,Math.floor(n/7)]; });
        const o=days.findIndex(d=>d.classList.contains('today')), f=o>=0?o:Math.max(0,days.findIndex(d=>d.classList.contains('on')));
        const dist=pos.map(p=>Math.hypot(p[0]-pos[f][0],p[1]-pos[f][1]));
        from(days,{autoAlpha:0,scale:.55,duration:.4,ease:'power3.out',stagger:i=>dist[i]*.03,clearProps:CLEAR});
      }
      let popped=false;
      if(typeof filterPop!=='undefined' && filterPop){
        filterPop=false; popped=true;
        from($$('.lt',root),{y:14,scale:.95,autoAlpha:0,duration:.36,ease:'back.out(1.6)',stagger:.04,clearProps:CLEAR});
      }
      if(!nav) return cleanup;
      from($$('.lspec .lseg',root),{scaleX:0,transformOrigin:'0% 50%',duration:.32,ease:'power2.out',stagger:.02,clearProps:'transform'});
      /* the "up next" card settles in, then the first mosaic tiles pop in cleanly (no below-the-fold hidden tiles) */
      from($$('.hero',root),{y:14,autoAlpha:0,duration:.5,ease:'power3.out',delay:.08,clearProps:CLEAR});
      if(!popped) from($$('.lt',root).slice(0,9),{y:16,scale:.97,autoAlpha:0,duration:.42,ease:'power3.out',stagger:.03,delay:.12,clearProps:CLEAR});
      return cleanup;
    },
    /* Ranks: the podium rises (2nd, 1st, 3rd as laid out), the first rows follow, your own row glows once.
       The board usually arrives after the tab opens, so it also plays the first time rows show up. */
    live(root,nav){
      const pods=$$('.pod',root), rows=$$('.lbrow',root), has=pods.length+rows.length>0;
      if(!has||(!nav&&seen.board)) return;
      seen.board=true;
      from(pods,{y:28,autoAlpha:0,duration:.5,ease:'power3.out',stagger:.07,clearProps:CLEAR});
      from(rows.slice(0,12),{y:10,autoAlpha:0,duration:.34,ease:'power2.out',stagger:.035,delay:pods.length?.2:0,clearProps:CLEAR});
      const me=root.querySelector('.lbrow.me');
      /* your row warms once with the streak sun's colour, then settles into its inset pad */
      if(me){ const [r,g,b]=gsap.utils.splitColor(getComputedStyle(document.documentElement).getPropertyValue('--sun').trim());
        gsap.from(me,{backgroundColor:'rgba('+r+','+g+','+b+',.28)',duration:1.2,ease:'power3.out',delay:.45,clearProps:'backgroundColor'}); }
    },
    /* Mind: sectors grow from the wheel's centre, self-ratings draw in, the score counts up, bars fill on scroll */
    mind(root,nav){
      if(!nav) return;
      from($$('.wsec',root),{scale:0,svgOrigin:'200 180',duration:.6,ease:'power3.out',stagger:.06});
      from($$('.wdraw',root),{strokeDashoffset:1,duration:.6,ease:'power2.inOut',stagger:.06,delay:.3});
      const n=root.querySelector('.iqnum');
      if(n){ const to=S.iq, o={v:Math.round(to*.6)}; n.textContent=o.v;
        gsap.to(o,{v:to,duration:.9,ease:'power2.out',onUpdate:()=>{ n.textContent=Math.round(o.v); }}); }
      const bars=$$('.tbar i',root);
      if(bars.length){ gsap.set(bars,{scaleX:0});
        ScrollTrigger.batch(bars,{start:'top 95%',once:true,
          onEnter:b=>gsap.to(b,{scaleX:(i,el)=>Number(el.dataset.v)||0,duration:.6,ease:'power3.out',stagger:.05})}); }
    },
    /* Profile: crisp fade-up of top cards without hiding lower settings cards off-screen */
    profile(root,nav){
      if(!nav) return;
      from($$('.statgrid .stat',root),{y:10,autoAlpha:0,duration:.36,ease:'power3.out',stagger:.04,clearProps:CLEAR});
    }
  };

  /* playful header micro-interactions: rainbow dot wave on wordmark tap & sun spin on streak pill tap */
  let sunRot=0;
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
    },
    streakinfo:()=>{
      if(typeof sfx==='function') sfx('tap');
      if(!calm()){
        const sun=$('.hstat.streak svg');
        if(sun){
          sunRot+=180;
          gsap.to(sun,{rotation:sunRot,duration:.55,ease:'back.out(1.7)',overwrite:'auto'});
        }
      }
      if(typeof toast==='function'){
        toast(S.streakN?S.streakN+'-day streak! Solve any puzzle tomorrow to keep it glowing.':'Solve your first puzzle today to start a streak!');
      }
    }
  });

  return {
    refresh,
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
      /* reduced motion skips the ignition & filter pop: the view is simply shown */
      if(calm()){ justLit=null; if(typeof filterPop!=='undefined') filterPop=false; }
      mm=gsap.matchMedia(root);
      mm.add(OK,()=>{
        if(isNav) gsap.from(root,{autoAlpha:0,x:dir*18,y:dir?0:6,duration:.34,ease:'power3.out',clearProps:CLEAR});
        return SCENES[view]?SCENES[view](root,isNav):undefined;
      });
      refresh();
    },
    /* the tab pad slides to the active tab (instantly the first time and under reduced motion). It measures the tab,
       so the same code serves the bottom bar and the desktop left rail; a resize re-places it */
    nav(el,i){
      const bar=el.parentNode, btn=bar&&bar.querySelectorAll('.navbtn')[i]; if(!btn) return;
      const place=animate=>{
        const rail=matchMedia('(min-width:1024px)').matches;
        const to={x:btn.offsetLeft,y:rail?btn.offsetTop+6:0,width:btn.offsetWidth};
        if(!animate||calm()) gsap.set(el,to); else gsap.to(el,Object.assign({duration:.42,ease:'power3.out',overwrite:true},to));
      };
      place(navIdx>=0&&navIdx!==i);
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
      const parts=Array.from(el.parentNode.children);
      gsap.timeline().to(parts,{scale:1.12,duration:.12,ease:'power2.out'}).to(parts,{scale:1,duration:.4,ease:'back.out(3)',clearProps:'transform'});
    }
  };
})();

/* Idle shine. One short wave every few seconds sweeps the tiles on screen, the hero, the top ribbon and the streak
   sun (CSS: .shine ...). It replaces ~30 endless CSS loops that kept a mid-range phone's main thread ~90% busy while
   the player was only looking at Today; between waves the page is idle. Skipped while hidden, in a game or a sheet,
   and never runs under reduced motion. */
const SHINE=(()=>{
  const root=document.documentElement, EVERY=6500;
  const rm=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  let timer=0, endT=0, io=null;
  function watch(){
    const fresh=$$('#view .lt:not([data-io]),#view .hero:not([data-io])'); if(!fresh.length) return;
    if(!('IntersectionObserver' in window)){ fresh.forEach(e=>{ e.dataset.io='1'; e.classList.add('inview'); }); return; }
    if(!io) io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('inview',e.isIntersecting)));
    io.disconnect(); /* forget tiles from earlier renders so their detached nodes can be collected */
    $$('#view .lt,#view .hero').forEach(e=>{ e.dataset.io='1'; io.observe(e); });
  }
  function wave(){
    clearTimeout(timer); timer=setTimeout(wave,EVERY);
    if(rm.matches||document.hidden) return;
    const ov=$('#gameovl'), sw=$('#sheetwrap'); if((ov&&!ov.hidden)||(sw&&!sw.hidden)||$('#auth')||$('#intro')) return;
    watch();
    const vis=$$('#view .lt.inview').map(e=>[e,e.getBoundingClientRect()]).sort((a,b)=>(a[1].top+a[1].left*.6)-(b[1].top+b[1].left*.6));
    vis.forEach(([e],i)=>e.style.setProperty('--sd',(i*.11).toFixed(2)+'s'));
    root.classList.add('shine'); clearTimeout(endT);
    endT=setTimeout(()=>root.classList.toggle('shine',false),1700+vis.length*110);
  }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) root.classList.toggle('shine',false); });
  timer=setTimeout(wave,1800);
  return {watch,wave};
})();
