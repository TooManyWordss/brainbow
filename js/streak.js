'use strict';
/* ---------- the streak: its flame, what state it is in, the sheet behind it, and the moment it grows ----------
   The flame is three flat shapes of about ten curves each. It can really burn: FLAME.burn() bends every point with a wave
   that travels up the flame, stronger towards the tips, then lets it settle exactly back into the icon's resting shape.
   It never loops: it burns when something happened, and rests otherwise. */
const FLAME=(()=>{
  const D=['M14.4 1.2C18.2 2.9 21.4 6.4 21.4 12C21.4 13.8 23.1 13.5 23.8 11.4C24.1 10.5 25 10.5 25.5 11.4C26.9 13.9 27.7 16.6 27.7 19.4C27.7 26 22.6 31 16 31C9.4 31 4.4 26 4.4 19.4C4.4 15.6 6.3 12.9 9.1 10.2C12 7.4 13.6 5.3 13.1 2.4C12.9 1.3 13.6 .8 14.4 1.2Z',
    'M14.9 11.5C17.2 12.9 18.9 15.4 18.9 18.7C18.9 20.4 20.6 20.2 21.4 18.7C21.8 17.9 22.6 18 23 18.9C23.6 20.2 23.9 21.8 23.9 23.2C23.9 27.7 20.4 31 16 31C11.6 31 8.1 27.7 8.1 23.2C8.1 20.4 9.6 18.7 11.4 17C13.2 15.2 14 14.1 13.9 12.3C13.9 11.4 14.2 11.1 14.9 11.5Z',
    'M14.6 20.6C15.2 20.2 15.6 20.4 15.6 21.2C15.5 23.3 16 24.6 17.4 24.6C18.1 24.6 18.5 24.3 18.8 23.9C19.2 23.4 19.6 23.5 19.8 24C20.2 24.9 20.4 25.7 20.4 26.6C20.4 29.1 18.4 31 16 31C13.5 31 11.5 29.1 11.5 26.6C11.5 24.2 12.8 22 14.6 20.6Z'];
  const BASE=31, PTS=D.map(d=>d.match(/-?\d*\.?\d+/g).map(Number));
  /* every layer is one move and then curves, so its points can be written straight back */
  const path=n=>{ let s='M'+n[0]+' '+n[1]; for(let i=2;i<n.length;i+=6) s+='C'+n.slice(i,i+6).join(' '); return s+'Z'; };
  function bend(svg,t,a){
    const ps=svg.children;
    PTS.forEach((p,l)=>{
      const out=new Array(p.length);
      for(let i=0;i<p.length;i+=2){
        const h=(BASE-p[i+1])/30, w=a*Math.pow(h>0?h:0,1.45);
        out[i]=(p[i]+w*(2.9*Math.sin(h*3.4-t*8+l*.7)+1*Math.sin(h*5.4-t*12.5+l*1.7))).toFixed(2);
        out[i+1]=(p[i+1]-w*(1.5+2*Math.sin(t*7.3-l*1.1))).toFixed(2);
      }
      ps[l].setAttribute('d',path(out));
    });
  }
  const rest=svg=>D.forEach((d,l)=>svg.children[l].setAttribute('d',d));
  return {
    /* state: '' burning colours, 'out' unlit (nothing solved yet today), 'ice' a day covered by a freeze */
    svg:(state,cls)=>'<svg class="flame'+(state?' '+state:'')+(cls?' '+cls:'')+'" viewBox="0 0 32 32" aria-hidden="true">'+D.map((d,i)=>'<path class="f'+(i+1)+'" d="'+d+'"/>').join('')+'</svg>',
    /* one-colour outline, for rows of line icons */
    line:()=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linejoin="round" aria-hidden="true"><path d="'+D[0]+'"/><path d="'+D[2]+'"/></svg>',
    burn(svg,secs,power){
      if(!svg||!svg.isConnected||matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
      if(svg._burn) svg._burn.kill();
      const o={a:0}, p=power||1, s=secs||1.4;
      const tl=svg._burn=gsap.timeline({
        onUpdate(){ if(!svg.isConnected){ tl.kill(); return; } bend(svg,tl.time(),o.a); },
        onComplete(){ rest(svg); svg._burn=null; }
      });
      tl.to(o,{a:p,duration:Math.min(.3,s*.25),ease:'power2.out'}).to(o,{a:0,duration:s*.6,ease:'sine.inOut'},s*.4);
      return tl;
    }
  };
})();

/* The streak as it stands now. It is still alive if the last solve was yesterday, or the day before with a freeze to spend;
   after that the saved number is history and shows as 0. */
function streakInfo(){
  const t=todayStr(), last=S.streakLast||'', lit=last>=t&&!!last;
  const thaw=!lit&&last===addDays(t,-2)&&(S.streakFreezes||0)>0;
  return {n:lit||thaw||last===addDays(t,-1)?(S.streakN||0):0, lit, thaw};
}
/* the days the current run is made of: date -> 'lit' or 'ice' */
function streakDays(){
  const ice=new Set(Array.isArray(S.frozenDates)?S.frozenDates:[]), m={};
  let d=S.streakLast, n=S.streakN||0, guard=0;
  while(d&&n>0&&guard++<400){ if(ice.has(d)) m[d]='ice'; else{ m[d]='lit'; n--; } d=addDays(d,-1); }
  return m;
}

/* the header pill: the flame is lit once a puzzle is solved today, and grey while the day is still open */
function paintStreakPill(){
  const b=$('.hstat.streak'), i=streakInfo(); if(!b) return;
  let f=b.querySelector('.flame'); if(!f){ b.insertAdjacentHTML('afterbegin',FLAME.svg()); f=b.querySelector('.flame'); }
  const was=f.classList.contains('out');
  f.classList.toggle('out',!i.lit); b.classList.toggle('out',!i.lit);
  b.setAttribute('aria-label',(i.n?i.n+'-day streak. ':'No streak yet. ')+(i.lit?'Today is done':'Not solved today'));
  if(was&&i.lit) FLAME.burn(f,1.4,1);
}

function openStreak(){
  const i=streakInfo(), t=todayStr(), run=streakDays(), fz=S.streakFreezes||0;
  const say=i.lit?'Today is done. Solve one tomorrow to make it '+(i.n+1)+'.'
    :i.thaw?'You missed yesterday. Solve one today and a freeze covers it.'
    :i.n?'Solve one puzzle today to keep it.':'Solve one puzzle today to start a streak.';
  const week=Array.from({length:7},(_,k)=>{
    const d=addDays(t,k-6), st=run[d]||'';
    return '<li class="'+(st||'none')+(d===t?' now':'')+'"><span class="sr">'+esc(fmtDay(d,{weekday:'long'}))+(st==='lit'?', solved':st==='ice'?', covered by a freeze':', not solved')+'</span>'+
      FLAME.svg(st==='lit'?'':st==='ice'?'ice':'out')+'<span aria-hidden="true">'+(d===t?'Today':esc(fmtDay(d,{weekday:'short'})))+'</span></li>';
  }).join('');
  openSheet(sheetHead('Streak')+
    '<div class="stk"><button class="stk-f" data-act="stoke" aria-label="Stoke the flame">'+FLAME.svg(i.lit?'':'out')+'</button>'+
      '<b class="stk-n num">'+i.n+'</b><span class="stk-l">'+(i.n===1?'day':'days')+' in a row</span><p>'+say+'</p></div>'+
    '<ol class="stk-w">'+week+'</ol>'+
    '<div class="stk-z">'+FLAME.svg(fz?'ice':'out')+'<span><b>'+fz+' streak '+(fz===1?'freeze':'freezes')+'</b><span class="muted small">A freeze covers one missed day by itself.</span></span></div>'+
    (i.lit?'':'<button class="btn primary block" data-act="streakplay">Play today’s puzzles</button>'),{label:'Streak'});
  if(i.lit) FLAME.burn($('.stk-f .flame'),1.8,.8);
}
onAct({
  streakinfo:()=>{ sfx('tap'); openStreak(); },
  stoke:(_,el)=>{ const f=el.querySelector('.flame'); if(f.classList.contains('out')) return; sfx('tap'); FLAME.burn(f,1.5,1.1); },
  streakplay:()=>{ closeSheet(); setView('daily'); }
});

/* ---------- the day's first solve ----------
   Over the results, once the score has landed: the flame catches in the middle of the screen, burns while the number turns
   over, then flies to its place in the results row and settles there as the small icon. A streak saved by a freeze starts
   as ice and thaws. It never blocks: the buttons stay in reach the whole time, and a tap hurries it along. */
function streakMoment(res,n,saved){
  const slot=res.querySelector('.rst.streak'), icon=slot&&slot.querySelector('.flame'); if(!icon||reducedMotion()) return;
  /* until it lands, the row shows where the day started: an unlit flame and the old number */
  const num=slot.querySelector('.sn'); icon.classList.add('out'); num.textContent=n-1;
  gLater(()=>{
    if(!res.isConnected) return;
    const top=res.querySelector('.itop'), btns=res.querySelector('.ibtns'), R=res.getBoundingClientRect();
    const m=document.createElement('div'); m.className='smo'; m.setAttribute('aria-hidden','true');
    m.style.top=(top.getBoundingClientRect().bottom-R.top)+'px'; m.style.bottom=(R.bottom-btns.getBoundingClientRect().top)+'px';
    m.innerHTML='<i class="smo-bg"></i><div class="smo-f">'+'<i class="em"></i>'.repeat(5)+FLAME.svg(saved?'ice':'')+'</div>'+
      '<b class="smo-n num">'+(n>1?'<span>'+(n-1)+'</span>':'')+'<span>'+n+'</span></b><span class="smo-l">day streak</span>';
    res.appendChild(m);
    const bg=m.querySelector('.smo-bg'), f=m.querySelector('.smo-f'), svg=f.querySelector('svg'), nums=m.querySelectorAll('.smo-n span'), now=nums[nums.length-1], old=nums[1]&&nums[0];
    const lit=saved?.95:.3, out=saved?2.75:2.2, tl=gsap.timeline({onComplete:()=>m.remove()});
    gClean(()=>{ tl.kill(); if(svg._burn) svg._burn.kill(); m.remove(); });
    m.onclick=()=>{ tl.timeScale(3); };
    tl.from(bg,{opacity:0,duration:.25,ease:'power1.out'},0)
      .from(f,{scale:0,duration:.6,ease:'back.out(1.7)'},.1)
      .from([m.querySelector('.smo-n'),m.querySelector('.smo-l')],{y:14,opacity:0,duration:.35,ease:'power3.out',stagger:.05},.25)
      .add(()=>{ svg.classList.remove('ice'); sfx('streak'); FLAME.burn(svg,3.1,1.15); },lit)
      .fromTo(m.querySelectorAll('.em'),{y:0,x:k=>(k-2)*13,scale:1,opacity:0},{keyframes:{opacity:[0,1,1,0]},y:k=>-96-(k*37%5)*13,x:k=>(k-2)*21+(k%2?9:-9),scale:.3,duration:1,ease:'power1.out',stagger:.09},lit+.1);
    if(old) tl.to(old,{yPercent:-100,opacity:0,duration:.4,ease:'power3.inOut'},lit+.25).from(now,{yPercent:100,opacity:0,duration:.4,ease:'power3.inOut'},lit+.25);
    tl.to([m.querySelector('.smo-n'),m.querySelector('.smo-l')],{opacity:0,y:-6,duration:.2,ease:'power2.in'},out)
      .to(bg,{opacity:0,duration:.4,ease:'power1.inOut'},out+.12)
      .add(()=>{
        const a=svg.getBoundingClientRect(), b=icon.getBoundingClientRect(); icon.style.opacity=0;
        gsap.to(f,{x:b.left+b.width/2-a.left-a.width/2,y:b.bottom-a.bottom,scale:b.height/a.height,duration:.55,ease:'power3.inOut'});
      },out+.1)
      .add(()=>{
        icon.classList.add('snap'); icon.classList.remove('out'); icon.style.opacity=''; num.textContent=n; f.style.visibility='hidden'; FLAME.burn(icon,1,.9);
        gsap.fromTo(slot.querySelector('b'),{scale:1.18},{scale:1,duration:.45,ease:'back.out(2.4)',clearProps:'transform'});
      },out+.65);
  },1250);
}
