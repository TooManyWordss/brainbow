'use strict';
/* ---------- views ---------- */
let cur='daily';
const VIEWS=['daily','live','profile'];
/* each tab carries its own vivid Brainbow colour (AA-safe under white icon in both light & dark themes) */
const TAB_COLORS={daily:'#D44406',live:'#B07200',profile:'#0A826D'};
const NAVICONS={
  daily:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  live:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 21h8M12 17v4M5 4h14v4a7 7 0 0 1-14 0z"/><path d="M5 6H3a2 2 0 0 0 2 4M19 6h2a2 2 0 0 1-2 4"/></svg>',
  profile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1.6-3.4 4.3-5 7.5-5s5.9 1.6 7.5 5"/></svg>'
};
/* the coloured pill behind the active tab slides between tabs (MOTION.nav) and shifts hue per tab */
let navInd=null;
function renderNav(){
  const nb=$('#navbar');
  nb.innerHTML = VIEWS.map(v=>'<button class="navbtn'+(v===cur?' on':'')+'" data-act="nav" data-v="'+v+'">'+NAVICONS[v]+'<span>'+(v==='daily'?'Today':v==='live'?'Ranks':'Profile')+'</span></button>').join('');
  if(!navInd){ navInd=document.createElement('span'); navInd.className='navind'; navInd.setAttribute('aria-hidden','true'); navInd.innerHTML='<i></i>'; navInd.style.setProperty('--n',VIEWS.length); }
  navInd.style.setProperty('--tc',TAB_COLORS[cur]||'#4D3DD8');
  nb.appendChild(navInd); MOTION.nav(navInd,VIEWS.indexOf(cur));
}
/* the header's streak and gold: count up when they change. While a puzzle covers the header the old numbers stay,
   so the count plays when the player comes back to the lobby (closeGame re-renders the view, which calls this). */
let hdrPainted=false;
function renderHeader(){
  /* the prism beside the wordmark: a dot per intelligence, red → violet, lit once you solve one of its puzzles today */
  const d8=$('#dot8'); if(d8){
    if(!d8.childElementCount) d8.innerHTML=SPECTRUM.map((k,i)=>'<i data-flip-id="dot-'+k+'" data-k="'+k+'" style="--c:'+INTEL[k].c+';--i:'+i+'"></i>').join('');
    const done=dayDone(todayStr()), lit=new Set(GAMES.filter(g=>done[g.id]!=null).map(g=>g.intel));
    const full=lit.size===PLAYABLE.length; /* a type with no puzzles lights up along with the last of the others */
    $$('i',d8).forEach(i=>i.classList.toggle('on',lit.has(i.dataset.k)||(full&&!PLAYABLE.includes(i.dataset.k))));
    d8.classList.toggle('full',full);
    d8.setAttribute('role','img'); d8.setAttribute('aria-label',lit.size+' of '+PLAYABLE.length+' intelligences trained today');
  }
  if(hdrPainted && !$('#gameovl').hidden) return;
  MOTION.count($('#streakN'),S.streakN,hdrPainted); MOTION.count($('#coinN'),S.coins,hdrPainted);
  hdrPainted=true;
}
function setView(v){ if(!VIEWS.includes(v)) v='daily';
  if(v!==cur&&typeof sfx==='function') sfx('nav');
  if(v!=='profile'&&typeof avLeave==='function') avLeave();
  if(cur==='live'&&v!=='live'&&typeof onLeaveLeaderboard==='function') onLeaveLeaderboard();
  cur=v;
  if(v==='live'&&typeof onEnterLeaderboard==='function') onEnterLeaderboard();
  if(('#'+v)!==location.hash){ try{ location.hash=v; }catch(e){} }
  /* scroll first, so the new view's scroll triggers measure from the top */
  renderNav(); window.scrollTo(0,0); renderView(true); }
window.addEventListener('hashchange',()=>{ const h=location.hash.replace('#',''); if(VIEWS.includes(h)&&h!==cur) setView(h); });

/* isNav: a tab change or first boot, the only renders that play the view's entrance (js/motion.js) */
function renderView(isNav){
  MOTION.leave();
  const el=$('#view');
  document.body.dataset.view=cur; /* header stats show on Profile only (css/base.css) */
  if(cur==='daily') el.innerHTML=vDaily();
  else if(cur==='live') el.innerHTML=vLive();
  else el.innerHTML=vProfile();
  if(cur==='profile') wireProfile();
  renderHeader();
  AV3D.hydrate();
  MOTION.enter(cur,!!isNav);
  if(typeof SHINE!=='undefined') SHINE.watch(); /* new tiles join the idle shine wave */
}
