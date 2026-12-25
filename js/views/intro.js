'use strict';
/* ---------- welcome ----------
   One screen, shown once on first launch (main.js) and again from any data-act="intro" button (header, Settings).
   The name, what the game is, how a score works, one button, and a rainbow made of today's own puzzle bands rising
   from the bottom edge: the same shape and colours the player meets on Today a moment later.
   The markup is complete without motion; GSAP only brings it in when motion is allowed. */
let bi=null; /* the open welcome: {el, first, prev (focus to return), bodyOv, y, closing} */

function biHTML(first){
  /* five of today's puzzles spread over the board, so their colours run from red to violet */
  const b=dayBoard(todayStr()), pick=[0,1,2,3,4].map(i=>b[Math.round(i*(b.length-1)/4)]);
  const pc=(a,c)=>(a/c*100).toFixed(3)+'%';
  return (first?'':'<button class="xbtn bi-x" data-act="introskip" aria-label="Close">'+XIC+'</button>')+
    '<div class="bi-top">'+
      '<h1 class="bi-word">brainbow</h1>'+
      '<p class="bi-tag">'+BOARD_MAX+' new puzzles every day</p>'+
      '<p class="bi-lead">Words, numbers, shapes and places. Up to '+SKILL_MAX+' points for solving, '+SPEED_MAX+' more for speed.</p>'+
      '<button class="btn primary bi-go" data-act="introgo">Start playing</button>'+
    '</div>'+
    '<div class="bi-art" aria-hidden="true"><div class="rainbow" style="--rbs:'+pc(RB_S,RB_W)+';--rbt:'+pc(RB_T,RB_H)+'">'+
      pick.map((g,i)=>'<span class="rb" style="--c:'+g.c+';z-index:'+(9-i)+'"><svg class="rb-arc" viewBox="0 0 '+RB_W+' '+RB_H+'"><path d="'+RB_PATH+'"/></svg>'+
        '<span class="rb-mark">'+wordmarkSVG(g.id,g.name)+'</span></span>').join('')+
    '</div></div>';
}
const biCalm=()=>!matchMedia('(prefers-reduced-motion: no-preference)').matches;

/* Escape closes; Tab stays inside the dialog */
function biKey(e){
  if(!bi) return;
  if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeIntro(false); return; }
  if(e.key!=='Tab') return;
  const f=$$('button',bi.el), i=f.indexOf(document.activeElement);
  e.preventDefault(); f[(i+(e.shiftKey?f.length-1:1))%f.length].focus();
}
function openIntro(o){
  if(bi) return;
  const first=!!(o&&o.first), el=document.createElement('div');
  el.id='intro'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Welcome to Brainbow'); el.tabIndex=-1;
  el.innerHTML=biHTML(first);
  bi={el,first,prev:document.activeElement,bodyOv:document.body.style.overflow,y:window.scrollY,closing:false};
  document.body.appendChild(el);
  /* the page behind stays put and out of reach */
  document.body.style.overflow='hidden';
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=true; });
  if(!biCalm()){
    gsap.from($$('.rb',el),{y:180,opacity:0,duration:.8,ease:'power3.out',stagger:.07,clearProps:'transform,opacity'});
    gsap.from($$('.bi-top>*',el),{y:14,opacity:0,duration:.5,ease:'power3.out',stagger:.06,delay:.12,clearProps:'transform,opacity'});
  }
  document.addEventListener('keydown',biKey,true);
  el.focus({preventScroll:true});
}
/* go = Start playing: land on today's puzzles. Close and Escape return to where the player was. */
function closeIntro(go){
  if(!bi||bi.closing) return;
  const b=bi; b.closing=true;
  S.prefs.seenIntro=true; save();
  document.removeEventListener('keydown',biKey,true);
  b.needAuth=!S.prefs.seenAuth && !(typeof REST_CLOUD!=='undefined'&&REST_CLOUD.getToken()) && typeof openAuth==='function';
  document.body.style.overflow=b.bodyOv;
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=false; });
  if(go){ goDate(todayStr()); window.scrollTo(0,0); } else window.scrollTo(0,b.y);
  /* the first time, the lobby was built behind the welcome: let it come in now */
  if(!b.needAuth && (go||b.first)) MOTION.enter(cur,true);
  if(biCalm()){ biFinish(b); return; }
  gsap.to(b.el,{autoAlpha:0,duration:.26,ease:'power2.in',onComplete:()=>biFinish(b)});
}
function biFinish(b){
  b.el.remove();
  if(bi===b) bi=null;
  MOTION.refresh();
  if(b.needAuth){ openAuth({mode:'signup',afterIntro:true}); return; }
  if(b.prev&&b.prev.isConnected&&b.prev.focus) b.prev.focus({preventScroll:true});
}
onAct({intro:()=>openIntro(), introskip:()=>closeIntro(false), introgo:()=>closeIntro(true)});
