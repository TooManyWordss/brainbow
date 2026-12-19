'use strict';
/* ---------- "Introducing Brainbow": a scroll story ----------
   Plays once on first launch (main.js) and again from any data-act="intro" button (header, Profile).
   The idea: the logo's 8 coloured dots are the prism of the 8 intelligences, always in SPECTRUM order (red → violet).
     1 hero   the wordmark rises and the dots drop in; scrolling fans them into a rainbow arc
     2 wheel  the arc swirls shut into the intelligence wheel, then each intelligence lights up in turn
     3 games  a puzzle for each: the real logos wave in, grouped by intelligence; five difficulty levels
     4 grow   a sample wheel fills while the mind score and a streak count up
     5 start  Start, Skip or Escape: the dots fly home into the header logo and the overlay fades away
   The markup is a readable static page, which is what reduced motion gets. When motion is allowed the class
   bi-motion turns scenes 1–2 and 4 into CSS sticky stages inside tall tracks, each driven by one scrubbed
   timeline on the overlay's own scroller. Only transforms and opacity move. */
const BI_DESC={linguistic:'Words, meaning and wordplay.',logical:'Patterns, numbers and step-by-step reasoning.',
  interpersonal:'Reading people and what they need.',intrapersonal:'Knowing your own mind and moods.',
  musical:'Rhythm, pitch and melody.',spatial:'Shapes and space, turned in your head.',
  naturalistic:'Spotting kinds, groups and small differences.',kinaesthetic:'Timing, speed and quick hands.'};
/* sample levels for "watch your mind grow"; the score comes from the real formula (recomputeIQ in state.js) */
const BI_SAMPLE=[86,72,90,68,80,88,74,82];
const BI_SCORE=Math.round(70+BI_SAMPLE.reduce((a,b)=>a+b,0)/8*.6);
const BI_STREAK=7;
/* the row of 8 the dots start in (the header prism, made big), in px around the wheel's centre, just under the wordmark */
const BI_PITCH=22, BI_DROP=8;
const BI_SUN='<svg class="bi-sun" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="3.4"/><path d="M8 .8v2.2M8 13v2.2M.8 8H3M13 8h2.2M2.9 2.9l1.6 1.6M11.5 11.5l1.6 1.6M2.9 13.1l1.6-1.6M11.5 4.5l1.6-1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
let bi=null; /* the open intro: {el, sc (its scroller), mm, first, prev (focus to return), bodyOv, y, closing} */

/* ---- SVG wheel path helpers (used by the intro wheel) ---- */
function pol(cx,cy,r,a){ a=a*Math.PI/180; return [cx+r*Math.cos(a), cy+r*Math.sin(a)]; }
function sectorPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+cx+' '+cy+' L'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' Z'; }
function arcPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1); }

/* ---- markup ---- */
const biDot=k=>'<i data-flip-id="dot-'+k+'" style="background:'+INTEL[k].c+'"></i>';
const biDots=cls=>'<div class="bi-dots '+cls+'" aria-hidden="true">'+SPECTRUM.map(biDot).join('')+'</div>';
/* the wheel's eight sectors, drawn full size around 0,0 (so scaling them grows them from the centre) */
const biSectors=(cls,attr)=>SPECTRUM.map((k,i)=>'<path class="'+cls+'" d="'+sectorPath(0,0,88,-90+i*45+1.5,-90+(i+1)*45-1.5)+'" fill="'+INTEL[k].c+'"'+(attr?attr(i):'')+'/>').join('');
function biHTML(){
  const word=[...'brainbow'].map(c=>'<span class="bi-ch">'+c+'</span>').join('');
  const caps=SPECTRUM.map(k=>{ const I=INTEL[k];
    return '<li class="bi-cap" style="--c:'+I.c+'"><span class="bi-cn"><i></i>'+I.n+'</span><span class="bi-cs">'+I.s+'</span>'+
      '<span class="bi-cd">'+BI_DESC[k]+'</span><span class="bi-cg">'+GAMES.filter(g=>g.intel===k).map(g=>esc(g.name)).join(' · ')+'</span></li>'; }).join('');
  const groups=PLAYABLE.map(k=>{ const I=INTEL[k];
    return '<div class="bi-grp"><div class="bi-gh" style="--c:'+I.c+'"><i></i><b>'+I.n+'</b><span>'+I.s+'</span></div><div class="bi-tiles">'+
      GAMES.filter(g=>g.intel===k).map(g=>'<div class="bi-tile" style="--c:'+g.c+'">'+logoHTML(g,'sm')+'</div>').join('')+'</div></div>'; }).join('');
  const steps=DIFFS.map((d,i)=>'<li class="bi-step"><span class="bi-col" style="--c:'+d.c+';--bd:'+(i*0.32).toFixed(2)+'s;height:'+(38+i*18)+'px">'+diffBars(i)+'</span>'+
    '<b>'+d.n+'</b><span class="bi-gx"><span class="coinic" aria-hidden="true"></span>×'+d.gold+'<span class="bi-sr"> gold</span></span></li>').join('');
  return '<div class="bi-bar"><span class="bi-prog" aria-hidden="true"><i></i></span><button class="bi-skip" data-act="introskip">Skip</button></div>'+
  '<div class="bi-scroll" tabindex="-1">'+
    '<section class="bi-track bi-a"><div class="bi-stage">'+
      '<div class="bi-hero">'+
        '<h1 class="bi-word" aria-label="brainbow"><span aria-hidden="true">'+word+'</span></h1>'+
        biDots('bi-dots-hero')+
        '<p class="bi-tag"><b>'+BOARD_MAX+' daily puzzles.</b> <span>8 ways to be smart.</span></p>'+
        '<div class="bi-cue" aria-hidden="true">Scroll<i></i></div>'+
      '</div>'+
      '<p class="bi-arcline">Every colour is a different kind of smart.</p>'+
      '<div class="bi-wheelwrap">'+
        '<h2 class="bi-h2 bi-wh">Eight ways to be smart</h2>'+
        '<div class="bi-ring"><svg class="bi-wheel" viewBox="-100 -100 200 200" aria-hidden="true">'+biSectors('bi-sec')+'<circle r="15" fill="var(--bg)"/></svg>'+
          '<div class="bi-orbit" aria-hidden="true">'+SPECTRUM.map(k=>'<span class="bi-od">'+biDot(k)+'</span>').join('')+'</div></div>'+
        '<ol class="bi-caps">'+caps+'</ol>'+
      '</div>'+
    '</div></section>'+
    '<section class="bi-games">'+
      '<h2 class="bi-h2">A puzzle for each</h2>'+
      '<p class="bi-lead">'+GAMES.length+' kinds of puzzle, each aimed at one of the eight. A fresh mix of '+BOARD_MAX+' every day.</p>'+
      groups+
      '<div class="bi-diff"><h3 class="bi-h3">Five levels, rolled daily</h3>'+
        '<p class="bi-lead">Each puzzle gets a new difficulty every day. Harder days pay more gold.</p>'+
        '<ol class="bi-steps">'+steps+'</ol></div>'+
    '</section>'+
    '<section class="bi-track bi-c"><div class="bi-stage"><div class="bi-grow">'+
      '<h2 class="bi-h2">Watch your mind grow</h2>'+
      '<p class="bi-lead">Every puzzle you finish feeds the sides it trains. Keep a streak going and the wheel fills in.</p>'+
      '<svg class="bi-gwheel" viewBox="-100 -100 200 200" role="img" aria-label="A sample mind wheel, filled in after some play">'+
        [22,44,66,88].map(r=>'<circle r="'+r+'" fill="none" stroke="var(--line)"/>').join('')+
        SPECTRUM.map((k,i)=>'<path d="'+arcPath(0,0,93,-90+i*45+2,-90+(i+1)*45-2)+'" fill="none" stroke="'+INTEL[k].c+'" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>').join('')+
        biSectors('bi-gsec',i=>' data-v="'+BI_SAMPLE[i]/100+'" transform="scale('+BI_SAMPLE[i]/100+')"')+
        '<circle r="14" fill="var(--card)" stroke="var(--line)"/></svg>'+
      '<div class="bi-stats">'+
        '<div class="card bi-stat"><span class="bi-sl">Mind score</span><b class="num bi-score">'+BI_SCORE+'</b><span class="chip bi-tier">'+tier(BI_SCORE)+'</span></div>'+
        '<div class="card bi-stat"><span class="bi-sl">Day streak</span><b class="num bi-strk">'+BI_SUN+'<span class="bi-streak">'+BI_STREAK+'</span></b>'+
          '<span class="bi-week" aria-hidden="true">'+'<i><b></b></i>'.repeat(BI_STREAK)+'</span></div>'+
      '</div>'+
    '</div></div></section>'+
    '<section class="bi-end">'+
      biDots('bi-dots-end')+
      '<h2 class="bi-h2">Ready when you are</h2>'+
      '<p class="bi-lead">'+BOARD_MAX+' colourful puzzles every day, in any order. Solve them to collect gleaming gold stars and light up your full rainbow.</p>'+
      '<button class="btn primary bi-go" data-act="introgo">Start today’s puzzles</button>'+
      '<p class="bi-note">Replay this intro any time from Profile.</p>'+
    '</section>'+
  '</div>';
}

/* ---- motion (only when prefers-reduced-motion allows it; runs inside the intro's gsap.matchMedia) ---- */
function biMotion(b){
  const el=b.el, sc=b.sc, q=s=>$$(s,el), one=s=>el.querySelector(s), RAD=Math.PI/180;
  el.classList.add('bi-motion');

  /* open: letters rise, the dots drop in under them, then the line and the scroll cue (plays once, not scroll-linked) */
  const holders=q('.bi-od'), dots=holders.map(h=>h.firstElementChild);
  gsap.timeline({delay:b.first?.25:.08,defaults:{ease:'expo.out'}})
    .from(q('.bi-ch'),{yPercent:70,autoAlpha:0,duration:.8,stagger:.045})
    .from(dots,{y:-48,autoAlpha:0,duration:.6,ease:'back.out(2.2)',stagger:.05},.3)
    .from(q('.bi-tag, .bi-cue'),{y:12,autoAlpha:0,duration:.6,stagger:.12},.65);

  /* scenes 1–2. Each dot's place blends (k) from its spot in the logo grid (px) to a polar spot: angle a, radius r
     in wheel radii. The timeline tweens those numbers; render() writes the transforms, with no layout reads. */
  const ring=one('.bi-ring'); let R=ring.offsetWidth/2;
  const arcA=i=>180+i*180/7, ringA=i=>292.5+i*45;  /* a rainbow over the top → the wheel's sector middles */
  const P=SPECTRUM.map((k,i)=>({k:0,a:arcA(i),r:.86,x:(i-3.5)*BI_PITCH,y:BI_DROP}));
  const setX=holders.map(h=>gsap.quickSetter(h,'x','px')), setY=holders.map(h=>gsap.quickSetter(h,'y','px'));
  const render=()=>P.forEach((p,i)=>{ const t=p.a*RAD; setX[i](p.x+(Math.cos(t)*p.r*R-p.x)*p.k); setY[i](p.y+(Math.sin(t)*p.r*R-p.y)*p.k); });
  render();
  const secs=q('.bi-sec'), caps=q('.bi-cap'), wh=one('.bi-wh');
  gsap.set(secs,{scale:0,svgOrigin:'0 0'});
  gsap.set(caps,{autoAlpha:0,y:16});
  gsap.set(wh,{autoAlpha:0,y:10});
  const arcLine=one('.bi-arcline'); gsap.set(arcLine,{autoAlpha:0,y:14});
  const tl=gsap.timeline({paused:true,defaults:{ease:'none',duration:.45},onUpdate:render});
  tl.to(one('.bi-hero'),{y:-36,autoAlpha:0,duration:.6,ease:'power1.in'},0)
    .to(P,{k:1,duration:1,ease:'power2.inOut',stagger:.03},0)
    .to(arcLine,{autoAlpha:1,y:0,duration:.5},.6)
    .addLabel('arc','+=.1')
    .to(arcLine,{autoAlpha:0,y:-10,duration:.35},'arc+=.25')
    .to(P,{a:i=>ringA(i),r:1.04,duration:1.2,ease:'power2.inOut'},'arc+=.25')
    .to(dots,{scale:.62,duration:.6},'<.6')
    .to(wh,{autoAlpha:1,y:0},'<')
    .to(secs,{scale:1,duration:.6,ease:'back.out(1.3)',stagger:.07},'<.1')
    .addLabel('wheel','+=.1');
  caps.forEach((c,i)=>{
    const at='s'+i; tl.addLabel(at,'+=.35')
      .to(secs,{opacity:j=>j===i?1:.26,scale:j=>j===i?1.07:1},at)
      .to(dots,{scale:j=>j===i?1.25:.62},at)
      /* the previous name leaves before the next arrives, so two captions never overlap mid-scroll */
      .to(c,{autoAlpha:1,y:0,duration:.27},i?at+'+=.18':at);
    if(i) tl.to(caps[i-1],{autoAlpha:0,y:-12,duration:.18},at);
    tl.addLabel('k'+i,at+'+=.45');
  });
  tl.addLabel('out','+=.4')
    .to(secs,{opacity:1,scale:1},'out').to(dots,{scale:.62},'out').to(caps[caps.length-1],{autoAlpha:0,y:-12,duration:.3},'out')
    .to({},{duration:.4});
  /* snap to the resting beats: the hero, the rainbow, then each intelligence. No inertia, so a flick moves one beat. */
  const stops=['arc'].concat(SPECTRUM.map((k,i)=>'k'+i)).map(l=>tl.labels[l]/tl.duration());
  ScrollTrigger.create({animation:tl,trigger:one('.bi-a'),scroller:sc,start:'top top',end:'bottom bottom',scrub:.6,
    snap:{snapTo:[0].concat(stops,1),duration:{min:.2,max:.6},delay:.1,inertia:false,ease:'power1.inOut'},
    onRefresh:()=>{ R=ring.offsetWidth/2; render(); }});

  /* scene 3: each intelligence's logos wave in as its group scrolls up; the difficulty columns rise like the tile bars */
  const groups=q('.bi-grp'), wave=g=>$$('.bi-gh, .bi-tile',g);
  gsap.set(groups.flatMap(wave),{autoAlpha:0,y:26});
  gsap.set(q('.bi-tile'),{rotation:-4,scale:.92});
  ScrollTrigger.batch(groups,{scroller:sc,start:'top 88%',once:true,
    onEnter:bt=>gsap.to(bt.flatMap(wave),{autoAlpha:1,y:0,rotation:0,scale:1,duration:.55,ease:'back.out(1.5)',stagger:.06,overwrite:true,clearProps:'transform,opacity,visibility'})});
  gsap.from(q('.bi-col'),{scaleY:0,transformOrigin:'50% 100%',duration:.5,ease:'back.out(1.6)',stagger:.08,
    scrollTrigger:{trigger:one('.bi-steps'),scroller:sc,start:'top 88%',once:true}});

  /* scene 4: the sectors fill to their sample levels, the score and the streak count up with the scroll */
  const score=one('.bi-score'), tierEl=one('.bi-tier'), streak=one('.bi-streak'), o={s:70,d:0};
  const show=()=>{ const s=Math.round(o.s); score.textContent=s; tierEl.textContent=tier(s); streak.textContent=Math.round(o.d); };
  show();
  gsap.timeline({defaults:{ease:'none'},onUpdate:show,
    scrollTrigger:{trigger:one('.bi-c'),scroller:sc,start:'top top',end:'bottom bottom',scrub:.6}})
    .fromTo(q('.bi-gsec'),{scale:.08,svgOrigin:'0 0'},{scale:(i,e)=>Number(e.dataset.v),svgOrigin:'0 0',duration:1.6,ease:'power2.out',stagger:.1},0)
    .to(o,{s:BI_SCORE,duration:2.2,ease:'power1.out'},0)
    .to(o,{d:BI_STREAK,duration:2},.3)
    .fromTo(q('.bi-week b'),{scale:0},{scale:1,duration:.25,ease:'back.out(2)',stagger:2/BI_STREAK},.3+2/BI_STREAK-.25)
    .fromTo(one('.bi-sun'),{rotation:-90},{rotation:90,transformOrigin:'50% 50%',duration:2.3},0)
    .to({},{duration:.3});

  /* scene 5: the dots drop into place above the call to action */
  gsap.from(q('.bi-dots-end i'),{y:-40,autoAlpha:0,duration:.55,ease:'back.out(2)',stagger:.05,
    scrollTrigger:{trigger:one('.bi-end'),scroller:sc,start:'top 78%',once:true}});

  /* a thin spectrum line along the top shows how much of the story is left */
  gsap.fromTo(one('.bi-prog i'),{scaleX:0},{scaleX:1,ease:'none',scrollTrigger:{scroller:sc,start:0,end:'max',scrub:true}});

  /* if reduced motion is switched on mid-story, show the static page with its real numbers */
  return ()=>{ el.classList.remove('bi-motion'); score.textContent=BI_SCORE; tierEl.textContent=tier(BI_SCORE); streak.textContent=BI_STREAK; };
}

/* ---- open / close ---- */
/* Escape closes; Tab stays inside the dialog (Skip ⇄ Start) */
function biKey(e){
  if(!bi) return;
  if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeIntro(false); return; }
  if(e.key!=='Tab') return;
  const f=[bi.el.querySelector('.bi-skip'),bi.el.querySelector('.bi-go')], i=f.indexOf(document.activeElement);
  e.preventDefault(); f[e.shiftKey?(i<=0?1:0):(i===0?1:0)].focus();
}
function openIntro(o){
  if(bi) return;
  const el=document.createElement('div');
  el.id='intro'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Introducing Brainbow');
  el.innerHTML=biHTML();
  document.body.appendChild(el);
  bi={el,sc:el.querySelector('.bi-scroll'),first:!!(o&&o.first),prev:document.activeElement,bodyOv:document.body.style.overflow,y:window.scrollY,closing:false};
  /* the page behind stays put and out of reach while the story is open */
  document.body.style.overflow='hidden';
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=true; });
  bi.mm=gsap.matchMedia(el);
  bi.mm.add('(prefers-reduced-motion: no-preference)',()=>biMotion(bi));
  document.addEventListener('keydown',biKey,true);
  bi.sc.focus({preventScroll:true});
  MOTION.refresh();
}
/* go = the call to action: land on today's puzzles. Skip and Escape return to where the player was. */
function closeIntro(go){
  if(!bi||bi.closing) return;
  const b=bi; b.closing=true;
  S.prefs.seenIntro=true; save();
  document.removeEventListener('keydown',biKey,true);
  const needAuth=!S.prefs.seenAuth && !(typeof REST_CLOUD!=='undefined'&&REST_CLOUD.getToken()) && typeof openAuth==='function';
  b.needAuth=needAuth;
  /* the dots on screen right now (end of story, the wheel, or the hero) are the ones that fly home */
  const onScreen=d=>{ const r=d.getBoundingClientRect(), st=getComputedStyle(d);
    return r.width>0&&r.bottom>0&&r.top<innerHeight&&st.visibility!=='hidden'&&Number(st.opacity)>.5; };
  const src=['.bi-dots-end i','.bi-od i','.bi-dots-hero i'].map(s=>$$(s,b.el)).find(s=>s.length&&onScreen(s[0]));
  const flight=src&&Flip.getState(src);
  /* put the page back behind the overlay before it fades */
  document.body.style.overflow=b.bodyOv;
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=false; });
  if(go){ goDate(todayStr()); window.scrollTo(0,0); } else window.scrollTo(0,b.y);
  /* the first time, the lobby was built under the story: let it build in now, as the story hands off */
  if(!needAuth && (go||b.first)) MOTION.enter(cur,true);
  if(!matchMedia('(prefers-reduced-motion: no-preference)').matches){ biFinish(b); return; }
  const hd=$$('#dot8 i'), hr=hd.length&&hd[0].getBoundingClientRect();
  if(flight&&hr&&hr.bottom>0){
    gsap.set(src,{autoAlpha:0});
    Flip.from(flight,{targets:hd,scale:true,duration:.62,ease:'power3.inOut',stagger:.02,zIndex:58,
      onComplete:()=>gsap.set(hd,{clearProps:'transform,zIndex'})});
  }
  gsap.to(b.el,{autoAlpha:0,duration:.38,ease:'power2.in',onComplete:()=>biFinish(b)});
}
function biFinish(b){
  b.mm.revert(); b.el.remove();
  if(bi===b) bi=null;
  MOTION.refresh();
  if(b.needAuth && typeof openAuth==='function'){ openAuth({mode:'signup',afterIntro:true}); return; }
  if(b.prev&&b.prev.isConnected&&b.prev.focus) b.prev.focus({preventScroll:true});
}
onAct({intro:()=>openIntro(), introskip:()=>closeIntro(false), introgo:()=>closeIntro(true)});
