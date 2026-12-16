'use strict';
/* ---------- views ---------- */
let cur='daily';
const VIEWS=['daily','live','mind','profile'];
const NAVICONS={
  daily:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  live:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 21h8M12 17v4M5 4h14v4a7 7 0 0 1-14 0z"/><path d="M5 6H3a2 2 0 0 0 2 4M19 6h2a2 2 0 0 1-2 4"/></svg>',
  mind:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/></svg>',
  profile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1.6-3.4 4.3-5 7.5-5s5.9 1.6 7.5 5"/></svg>'
};
/* the accent bar under the active tab is one element that slides between tabs (MOTION.nav); it survives re-renders */
let navInd=null;
function renderNav(){
  const nb=$('#navbar');
  nb.innerHTML = VIEWS.map(v=>'<button class="navbtn'+(v===cur?' on':'')+'" data-act="nav" data-v="'+v+'">'+NAVICONS[v]+'<span>'+(v==='daily'?'Today':v==='live'?'Ranks':v==='mind'?'Mind':'Profile')+'</span></button>').join('');
  if(!navInd){ navInd=document.createElement('span'); navInd.className='navind'; navInd.setAttribute('aria-hidden','true'); navInd.innerHTML='<i></i>'; navInd.style.setProperty('--n',VIEWS.length); }
  nb.appendChild(navInd); MOTION.nav(navInd,VIEWS.indexOf(cur));
}
/* the header's streak and gold: count up when they change. While a puzzle covers the header the old numbers stay,
   so the count plays when the player comes back to the lobby (closeGame re-renders the view, which calls this). */
let hdrPainted=false;
function renderHeader(){
  const d8=$('#dot8'); if(d8 && !d8.childElementCount){ d8.innerHTML=IORDER.map(k=>'<i data-flip-id="dot-'+k+'" style="background:'+INTEL[k].c+'"></i>').join(''); }
  if(hdrPainted && !$('#gameovl').hidden) return;
  MOTION.count($('#streakN'),S.streakN,hdrPainted); MOTION.count($('#coinN'),S.coins,hdrPainted);
  hdrPainted=true;
}
function setView(v){ if(!VIEWS.includes(v)) v='daily';
  if(v!=='profile'&&typeof avLeave==='function') avLeave();
  cur=v;
  if(('#'+v)!==location.hash){ try{ location.hash=v; }catch(e){} }
  /* scroll first, so the new view's scroll triggers measure from the top */
  renderNav(); window.scrollTo(0,0); renderView(true); }
window.addEventListener('hashchange',()=>{ const h=location.hash.replace('#',''); if(VIEWS.includes(h)&&h!==cur) setView(h); });

/* isNav: a tab change or first boot, the only renders that play the view's entrance (js/motion.js) */
function renderView(isNav){
  MOTION.leave();
  const el=$('#view');
  if(cur==='daily') el.innerHTML=vDaily();
  else if(cur==='live') el.innerHTML=vLive();
  else if(cur==='mind') el.innerHTML=vMind();
  else el.innerHTML=vProfile();
  if(cur==='profile') wireProfile();
  renderHeader();
  AV3D.hydrate();
  MOTION.enter(cur,!!isNav);
}
