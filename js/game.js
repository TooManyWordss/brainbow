'use strict';
/* ---------- game flow ---------- */
let curGame=null, gSession=0;
/* Timers tied to the open puzzle: they are dropped when it closes or another one opens. */
function gLater(fn,ms){ const s=gSession; return setTimeout(()=>{ if(s===gSession) fn(); },ms); }
/* Puzzles come from a seeded generator, so a given day + game + difficulty is always the same puzzle
   (that is what lets you go back and play an earlier day). */
let rngS=null;
function seedRng(str){ let h=1779033703^str.length; for(let i=0;i<str.length;i++){ h=Math.imul(h^str.charCodeAt(i),3432918353); h=h<<13|h>>>19; } rngS=h>>>0; }
function rand(){ if(rngS===null) return Math.random();
  rngS=(rngS+0x6D2B79F5)|0; let t=Math.imul(rngS^rngS>>>15,1|rngS); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
const rnd=n=>Math.floor(rand()*n);
const pick=a=>a[rnd(a.length)];
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
/* pick a per-difficulty value: byDiff([easy,medium,hard,super,omega]) */
const byDiff=arr=>arr[diffLv()];
const reducedMotion=()=>!!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* shared puzzle UI pieces */
function pips(cur,n){ let s='<span class="pips" aria-label="Stage '+Math.min(cur+1,n)+' of '+n+'">';
  for(let i=0;i<n;i++) s+='<i class="'+(i<cur?'done':i===cur?'now':'')+'"></i>'; return s+'</span>'; }
function gMsg(msg,kind){ return '<div class="gmsg'+(kind?' '+kind:'')+'" role="status">'+(msg?'<span class="a-fade">'+msg+'</span>':'')+'</div>'; }
function burst(n){
  const box=document.createElement('div'); box.className='confetti'; box.setAttribute('aria-hidden','true');
  const cols=IORDER.map(k=>INTEL[k].c); let h='';
  for(let i=0;i<(n||48);i++){ const a=Math.random()*Math.PI*2, d=80+Math.random()*150;
    h+='<i style="background:'+cols[i%8]+';--x:'+(Math.cos(a)*d).toFixed(0)+'px;--y:'+(Math.sin(a)*d-90).toFixed(0)+'px;--r:'+(Math.random()*720-360).toFixed(0)+'deg;--d:'+(1+Math.random()*.7).toFixed(2)+'s"></i>'; }
  box.innerHTML=h; document.body.appendChild(box); setTimeout(()=>box.remove(),2000);
}
/* Short "stage cleared" card between rounds, then continue. */
function stageClear(title,sub,next){
  const c=document.createElement('div'); c.className='clear';
  c.innerHTML='<div class="cbox" role="status"><div class="cbig">'+title+'</div>'+(sub?'<div class="cpts num">'+sub+'</div>':'')+'</div>';
  $('#gameovl').appendChild(c); sfx('good');
  gLater(()=>{ c.remove(); next(); },1000);
}
function clearFx(){ document.querySelectorAll('.clear,.confetti,.dragghost').forEach(e=>e.remove()); }

/* ---------- drag & drop (mouse + touch) ----------
   Games redraw with innerHTML, so everything is delegated on the game body.
   gDrag(el,{src,drop,onDrop,ghost}) — src/drop are selectors; onDrop(data,target) gets a copy of the
   source's dataset and the drop target under the pointer (or null). Taps still reach el.onclick. */
let dragSwallow=false;
document.addEventListener('click',e=>{ if(dragSwallow){ dragSwallow=false; e.stopPropagation(); e.preventDefault(); } },true);
function swallowClick(){ dragSwallow=true; setTimeout(()=>{ dragSwallow=false; },0); }
function gDrag(el,o){
  el.onpointerdown=e=>{
    if(e.button>0) return;
    const s=e.target.closest(o.src); if(!s||!el.contains(s)||s.disabled) return;
    const x0=e.clientX, y0=e.clientY, ses=gSession, data=Object.assign({},s.dataset);
    let ghost=null, gx=0, gy=0, over=null;
    const begin=()=>{
      const r=s.getBoundingClientRect();
      const g=o.ghost?o.ghost(s,data,x0,y0):null;
      if(g){ ghost=g.node; gx=g.ox; gy=g.oy; }
      else { ghost=s.cloneNode(true); ghost.removeAttribute('id');
        ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; gx=x0-r.left; gy=y0-r.top; }
      ghost.classList.add('dragghost'); ghost.classList.remove('a-pop','a-slide','a-flip','shake');
      $('#gameovl').appendChild(ghost); s.classList.add('dragsrc'); sfx('tap');
    };
    const target=(x,y)=>{ const t=document.elementFromPoint(x,y); const d=t&&t.closest(o.drop); return d&&el.contains(d)?d:null; };
    const move=ev=>{
      if(ses!==gSession) return end();
      if(!ghost){ if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<7) return; begin(); }
      ev.preventDefault();
      ghost.style.transform='translate('+(ev.clientX-gx)+'px,'+(ev.clientY-gy)+'px)';
      const t=target(ev.clientX,ev.clientY);
      if(t!==over){ if(over) over.classList.remove('dropover'); over=t; if(over) over.classList.add('dropover'); }
    };
    const end=ev=>{
      window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',end); window.removeEventListener('pointercancel',end);
      if(!ghost) return;
      ghost.remove(); s.classList.remove('dragsrc'); if(over) over.classList.remove('dropover');
      swallowClick();
      if(ev && ev.type==='pointerup' && ses===gSession) o.onDrop(data,target(ev.clientX,ev.clientY));
    };
    window.addEventListener('pointermove',move,{passive:false}); window.addEventListener('pointerup',end); window.addEventListener('pointercancel',end);
  };
}
/* Trace mode: press on a cell and slide across others; onCell(cellEl,first) fires for each new cell. */
function gTrace(el,sel,onCell){
  el.onpointerdown=e=>{
    if(e.button>0) return;
    const c=e.target.closest(sel); if(!c||!el.contains(c)) return;
    const ses=gSession; let last=c.dataset.rc;
    onCell(c,true);
    const move=ev=>{ if(ses!==gSession) return end();
      ev.preventDefault();
      const t=document.elementFromPoint(ev.clientX,ev.clientY); const d=t&&t.closest(sel);
      if(d&&el.contains(d)&&d.dataset.rc!==last){ last=d.dataset.rc; onCell(d,false); } };
    const end=()=>{ window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',end); window.removeEventListener('pointercancel',end); swallowClick(); };
    window.addEventListener('pointermove',move,{passive:false}); window.addEventListener('pointerup',end); window.addEventListener('pointercancel',end);
  };
}

/* ---------- hints (cost gold) ----------
   Each game registers gHint(fn). fn() returns a function that reveals the hint, or a string / null
   when no hint applies right now (nothing is charged then). */
const HINT_COST=5;
let hintFn=null;
function gHint(fn){ hintFn=fn; const b=$('#hintbtn'); if(b) b.hidden=!fn; }
function useHint(){
  if(!hintFn||!curGame) return;
  const r=hintFn();
  if(typeof r!=='function'){ toast(r||'No hint needed right now'); return; }
  if(S.coins<HINT_COST){ toast('A hint costs '+HINT_COST+' gold — solve puzzles to earn more'); openGold(); return; }
  S.coins-=HINT_COST; S.updated=Date.now(); save(); syncUp(); renderHeader();
  r(); toast('Hint used · −'+HINT_COST+' gold');
}
/* show a hint message in the game's status line and make matching elements glow */
function hintShow(el,msg,sel){
  const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg hint'; m.innerHTML='<span class="a-fade">💡 '+msg+'</span>'; }
  if(sel) el.querySelectorAll(sel).forEach(x=>x.classList.add('hintglow'));
}

/* time spent playing counts towards the day it happens on (for the activity calendar) */
let playT0=null;
function flushTime(){ if(playT0===null||playT0<0){ playT0=null; return; } const s=Math.min(1800,(Date.now()-playT0)/1000); playT0=null;
  if(s>1){ const d=todayStr(); S.time[d]=Math.round((S.time[d]!=null?S.time[d]:Object.keys(dayDone(d)).length*120)+s); save(); } }
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(playT0!==null){ flushTime(); playT0=-1; } } else if(playT0===-1) playT0=Date.now(); });
function openGame(id){
  if(id==='?') id=GAMES[Math.floor(Math.random()*GAMES.length)].id;
  const g=GAMES.find(x=>x.id===id); if(!g) return;
  gSession++; clearFx(); curGame=g;
  flushTime(); curDiff=dayDiff(playDate,id);
  const ov=$('#gameovl'), I=INTEL[g.intel];
  ov.style.setProperty('--c',g.c);
  const when=isToday()?'':' · '+parseDay(playDate).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  $('#gtitle').innerHTML='<span class="gtitle">'+gameIcon(g)+'<span><span class="gi">'+I.n+' · <span class="dtag">'+DIFFS[diffLv()].n+'</span>'+when+'</span><span class="gn">'+esc(g.name)+'</span></span></span>';
  seedRng(playDate+'|'+id+'|'+diffLv());
  playT0=Date.now();
  ov.hidden=false; document.body.style.overflow='hidden';
  const body=$('#gbody'); body.onclick=null; body.onpointerdown=null; body.innerHTML='';
  gHint(null);
  IMPL[id](body);
  ov.scrollTop=0;
}
function closeGame(){ flushTime(); gSession++; clearFx(); $('#gameovl').hidden=true; document.body.style.overflow=''; $('#gbody').innerHTML=''; $('#gbody').onclick=null; $('#gbody').onpointerdown=null; gHint(null); curGame=null; renderView(); }
function finishGame(score){
  score=Math.max(0,Math.min(100,Math.round(score)));
  const g=curGame; if(!g) return 0;
  flushTime();
  S.best[g.id]=Math.max(S.best[g.id]||0,score);
  S.solved++;
  const dd=S.days[playDate]=S.days[playDate]||{}; dd[g.id]=Math.max(dd[g.id]||0,score);
  const today=todayStr();
  /* only today's puzzles count towards today's list and the streak */
  if(playDate===today){
    const t=freshToday(); if(!t.ids.includes(g.id)) t.ids.push(g.id);
    if(S.streakLast!==today){ S.streakN=(S.streakLast===addDays(today,-1))?S.streakN+1:1; S.streakLast=today; }
  }
  const reward=Math.round((Math.round(score/10)+3)*DIFFS[diffLv()].gold)*(S.premium?2:1);
  /* intelligence points for every intelligence this game trains */
  const w=gameIntels(g), gains={};
  Object.keys(w).forEach(k=>{ const before=intelLevel(S.xp[k]); const add=xpGain(score,diffLv(),w[k]); S.xp[k]=(S.xp[k]||0)+add; gains[k]={add,before,after:intelLevel(S.xp[k])}; });
  S.coins+=reward; S.points+=score; S.updated=Date.now();
  recomputeIQ(); save(); syncUp(); renderHeader();
  return {reward,gains};
}

/* results: stars, counting score, and the intelligence bar growing */
const STAR='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5-4.8-4.5 6.5-.8z"/></svg>';
function countUp(el,to,ms){
  if(!el) return; if(reducedMotion()){ el.textContent=to; return; }
  let t0=null, done=false; const s=gSession;
  const f=t=>{ if(s!==gSession||done) return; if(t0===null) t0=t; const k=Math.max(0,Math.min(1,(t-t0)/ms)); el.textContent=Math.round(to*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
  gLater(()=>{ done=true; el.textContent=to; },ms+150); /* guarantees the final value even if frames are throttled */
}
function showResult(score,sub){
  const g=curGame; if(!g) return;
  const prevBest=S.best[g.id]||0, iqBefore=S.iq;
  const {reward,gains}=finishGame(score);
  score=Math.max(0,Math.min(100,Math.round(score)));
  const st=score>=90?3:score>=60?2:1;
  const body=$('#gbody'); body.onclick=null; body.onpointerdown=null; gHint(null);
  body.innerHTML='<div class="card resultbox a-pop">'+
    '<div class="stars" aria-label="'+st+' of 3 stars">'+[0,1,2].map(i=>'<span class="'+(i<st?'on':'')+'" style="animation-delay:'+(0.25+i*0.15)+'s">'+STAR+'</span>').join('')+'</div>'+
    '<div class="muted small">'+(sub?esc(sub):'Puzzle complete')+'</div>'+
    '<div class="bigscore num" id="rscore">'+score+'</div>'+
    (prevBest>0&&score>prevBest?'<span class="chip a-pop" style="background:color-mix(in srgb,var(--good) 18%,var(--card));animation-delay:.7s">New best!</span>':'')+
    '<div class="chip" style="font-size:14px"><span class="coinic"></span>&nbsp;+'+reward+' gold'+(S.premium?' (2× Plus)':'')+'</div>'+
    '<div class="muted small">'+DIFFS[diffLv()].n+' difficulty'+(DIFFS[diffLv()].gold>1?' · '+DIFFS[diffLv()].gold+'× gold':'')+'</div>'+
    '<div class="rgains">'+Object.keys(gains).map(k=>{ const G=gains[k];
      return '<div class="rgain"><div class="lbl"><span>'+INTEL[k].n+' <span class="plus num">+'+G.add+'</span></span><span class="num">'+(G.after!==G.before?G.before+' → ':'')+G.after+'</span></div>'+
        '<div class="bar"><i style="width:'+G.before+'%;background:'+INTEL[k].c+'" data-to="'+G.after+'"></i></div></div>'; }).join('')+'</div>'+
    '<div class="muted small">Best: '+S.best[g.id]+' · mind score '+(S.iq!==iqBefore?iqBefore+' → ':'')+S.iq+'</div>'+
    '<div class="rowbtns" style="justify-content:center;margin-top:8px"><button class="btn" data-act="replay" data-g="'+g.id+'">Play again</button><button class="btn primary" data-act="closegame">Done</button></div></div>';
  countUp($('#rscore'),score,750);
  gLater(()=>{ body.querySelectorAll('.rgain .bar i').forEach(b=>{ b.style.width=b.dataset.to+'%'; }); },60);
  if(st>=2) burst(st===3?64:36);
  sfx('win');
}

/* ---------- game implementations ---------- */
const IMPL={};
