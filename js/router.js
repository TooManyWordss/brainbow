'use strict';
/* ---------- views ---------- */
let cur='daily';
const VIEWS=['daily','live','profile'];
/* chunky game-style bottom nav icons: solid silhouettes whose cutouts are real holes (masks), so the glass bar shows through.
   A mask sits on the part it cuts, so the hole moves with that part when the tab animates (TAB in js/motion.js). */
function navIcon(v){
  const cut=(id,shapes)=>'<mask id="'+id+'" maskUnits="userSpaceOnUse" x="-2" y="-2" width="32" height="32"><path d="M-2-2h32v32h-32z" fill="#fff"/>'+shapes+'</mask>';
  if(v==='daily'){
    return '<svg class="nav-ic" viewBox="0 0 28 28" aria-hidden="true">'+
      '<g mask="url(#ncp)" fill="currentColor"><rect x="2.2" y="8" width="17.8" height="17.8" rx="3.8"/>'+
      '<circle cx="11.1" cy="5.4" r="3.4"/><rect x="9.1" y="5.8" width="4" height="3"/>'+
      '<circle cx="22.6" cy="16.9" r="3.4"/><rect x="19.2" y="14.9" width="3" height="4"/></g>'+
      cut('ncp','<circle cx="3.1" cy="16.9" r="2.9"/><circle cx="11.1" cy="24.9" r="2.9"/>')+
    '</svg>';
  }
  if(v==='live'){
    return '<svg class="nav-ic" viewBox="0 0 28 28" aria-hidden="true">'+
      '<path d="M9.4 9.5L8.4 4.8l3.2 2.1L14 3.5l2.4 3.4 3.2-2.1-1 4.7z" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>'+
      '<rect x="2.2" y="15.2" width="6.4" height="9.6" rx="2" fill="currentColor"/>'+
      '<rect x="10.2" y="11.2" width="7.6" height="13.6" rx="2.2" fill="currentColor" mask="url(#ncr)"/>'+
      '<rect x="19.4" y="18" width="6.4" height="6.8" rx="2" fill="currentColor"/>'+
      cut('ncr','<path d="M13.1 15.8l1.1-.8v6" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')+
    '</svg>';
  }
  return '<svg class="nav-ic" viewBox="0 0 28 28" aria-hidden="true">'+
    '<g mask="url(#nch)" fill="currentColor"><path d="M10.2 5.4c.7-2.4 3.6-3.4 5.8-1.9-1.1.2-1.8.9-2 1.9z"/>'+
      '<rect x="6.9" y="4.6" width="14.2" height="12.2" rx="5.7"/></g>'+
    '<path d="M4.6 23.8c.4-3.8 3.9-6.2 9.4-6.2s9 2.4 9.4 6.2a1.4 1.4 0 0 1-1.4 1.5H6a1.4 1.4 0 0 1-1.4-1.5z" fill="currentColor" mask="url(#ncb)"/>'+
    cut('nch','<rect x="10.5" y="9" width="2" height="3" rx="1"/><rect x="15.5" y="9" width="2" height="3" rx="1"/>'+
      '<path d="M12 13.6q2 1.7 4 0" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round"/>')+
    cut('ncb','<path d="M11.4 18.2l2.6 2.5 2.6-2.5" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>')+
  '</svg>';
}
/* the active tab's icon sits in a raised circle and the glass bar curves around it; between tabs it sinks
   into a flat pill, glides along the bar and rises again (MOTION.nav). On the desktop rail it is a plain pill. */
let navInd=null;
function renderNav(){
  const nb=$('#navbar');
  nb.innerHTML = VIEWS.map(v=>'<button class="navbtn'+(v===cur?' on':'')+'" data-act="nav" data-v="'+v+'"><i class="ni">'+navIcon(v)+'</i><span>'+(v==='daily'?'Today':v==='live'?'Ranks':'Profile')+'</span></button>').join('');
  if(!navInd){ navInd=document.createElement('span'); navInd.className='navind'; navInd.setAttribute('aria-hidden','true'); navInd.innerHTML='<i></i>'; navInd.style.setProperty('--n',VIEWS.length);
    /* the bar's own shape: the glass, and a drawing of its edge and shadow (MOTION.nav sets both outlines) */
    nb.insertAdjacentHTML('beforebegin','<div class="navglass" aria-hidden="true"></div><svg class="navedge" aria-hidden="true"><defs>'+
      '<linearGradient id="nvr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rim)"/><stop offset=".6" style="stop-color:var(--rim-2)"/></linearGradient>'+
      '<filter id="nvs" x="-10%" y="-40%" width="120%" height="220%"><feGaussianBlur in="SourceAlpha" stdDeviation="9"/><feOffset dy="7"/><feComposite in2="SourceAlpha" operator="out" result="s"/><feFlood style="flood-color:var(--glass-sh)"/><feComposite in2="s" operator="in"/></filter>'+
      '</defs><path filter="url(#nvs)"/><path fill="none" stroke="url(#nvr)"/></svg>'); }
  navInd.style.setProperty('--tc','var(--accent)'); /* one active colour for every tab */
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
  paintStreakPill(); MOTION.count($('#streakN'),streakInfo().n,hdrPainted); MOTION.count($('#coinN'),S.coins,hdrPainted);
  hdrPainted=true;
  /* the little plus means "buy gold": only where something is for sale */
  const shop=shopMode()!=='none', plus=$('#coinPill .hplus'); if(plus) plus.hidden=!shop;
  $('#coinPill').setAttribute('aria-label',S.coins+' gold. '+(shop?'Get gold':'How gold works'));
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
  /* a save finishing in the background redraws the view: a name being typed in Profile carries on in the new box */
  const ni=$('#nameInput'), typing=ni&&document.activeElement===ni?{v:ni.value,at:ni.selectionStart}:null; if(ni) ni.onblur=null;
  document.body.dataset.view=cur; /* header stats show on Profile only (css/base.css) */
  if(cur==='daily') el.innerHTML=vDaily();
  else if(cur==='live') el.innerHTML=vLive();
  else el.innerHTML=vProfile();
  if(cur==='profile') wireProfile(typing);
  /* one header row per screen: the wordmark and the date on Today, the screen's name and its status elsewhere */
  $('#vhead').hidden=cur==='daily'; $('#vhead').textContent=cur==='live'?'Ranks':'Profile';
  $('#hdate').innerHTML=cur==='daily'?dateBarHTML():cur==='live'?lbChip():'';
  renderHeader();
  AV3D.hydrate();
  MOTION.enter(cur,!!isNav);
}
