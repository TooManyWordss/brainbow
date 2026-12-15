'use strict';
/* ---------- motion: GSAP scenes for the main views, tab transitions, the nav indicator and header counters ----------
   Each rendered view gets one gsap.matchMedia() scoped to #view (it is a gsap.context): leave() reverts it before
   renderView() swaps the HTML, enter() builds the next one. Entrances play only on navigation (tab change, first boot);
   re-renders from calendar taps, sync updates or edits show the final state straight away.
   Content is visible by default in CSS. From-states are set in the same task as the new HTML, so nothing flashes,
   and under prefers-reduced-motion nothing is set at all. Only transform/opacity move. */
gsap.registerPlugin(ScrollTrigger, Flip);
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

  const SCENES={
    /* Today: the spectrum fills left to right, the calendar ripples out from today, tiles rise as they scroll in */
    daily(root,nav){
      if(!nav) return;
      from($$('.lspec i',root),{scaleX:0,transformOrigin:'0% 50%',duration:.32,ease:'power2.out',stagger:.02,clearProps:'transform'});
      const heat=root.querySelector('.heat');
      if(heat){
        /* weekday labels and leading blanks share the grid, so place each day by its slot, not by GSAP's auto grid */
        const cells=Array.from(heat.children).slice(7), days=cells.filter(c=>c.classList.contains('hday'));
        const pos=days.map(d=>{ const n=cells.indexOf(d); return [n%7,Math.floor(n/7)]; });
        const o=days.findIndex(d=>d.classList.contains('today')), f=o>=0?o:Math.max(0,days.findIndex(d=>d.classList.contains('on')));
        const dist=pos.map(p=>Math.hypot(p[0]-pos[f][0],p[1]-pos[f][1]));
        from(days,{autoAlpha:0,scale:.55,duration:.32,ease:'back.out(2)',stagger:i=>dist[i]*.035,clearProps:CLEAR});
      }
      reveal($$('.lt, .mt',root),{opacity:0,y:18,scale:.97});
    },
    /* Ranks: the podium rises (2nd, 1st, 3rd as laid out), the first rows follow, your own row glows once.
       The board usually arrives after the tab opens, so it also plays the first time rows show up. */
    live(root,nav){
      const pods=$$('.pod',root), rows=$$('.lbrow',root), has=pods.length+rows.length>0;
      if(!has||(!nav&&seen.board)) return;
      seen.board=true;
      from(pods,{y:28,autoAlpha:0,duration:.5,ease:'back.out(1.5)',stagger:.09,clearProps:CLEAR});
      from(rows.slice(0,12),{y:10,autoAlpha:0,duration:.34,ease:'power2.out',stagger:.035,delay:pods.length?.2:0,clearProps:CLEAR});
      const me=root.querySelector('.lbrow.me');
      if(me){ const [r,g,b]=gsap.utils.splitColor(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
        gsap.from(me,{backgroundColor:'rgba('+r+','+g+','+b+',.42)',duration:1.1,ease:'power2.out',delay:.45,clearProps:'backgroundColor'}); }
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
    /* Profile: a light fade-up of the cards; the 3D avatar stage is left alone so dragging it always works */
    profile(root,nav){
      if(!nav) return;
      reveal($$('.statgrid .stat, .packs .pack',root).concat($$('.card',root).filter(c=>c.parentNode===root&&!c.classList.contains('avcard'))),{opacity:0,y:12});
    }
  };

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
      mm=gsap.matchMedia(root);
      mm.add(OK,()=>{
        if(isNav) gsap.from(root,{autoAlpha:0,x:dir*14,duration:.22,ease:'power2.out',clearProps:CLEAR});
        if(SCENES[view]) SCENES[view](root,isNav);
      });
      refresh();
    },
    /* the tab indicator slides between tabs (instantly the first time and under reduced motion) */
    nav(el,i){
      if(!navX) navX=gsap.quickTo(el,'xPercent',{duration:.34,ease:'power3.out'});
      if(navIdx<0||calm()) gsap.set(el,{xPercent:i*100}); else navX(i*100);
      navIdx=i;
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
