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
function renderNav(){
  $('#navbar').innerHTML = VIEWS.map(v=>'<button class="navbtn'+(v===cur?' on':'')+'" data-act="nav" data-v="'+v+'" aria-label="'+v+'">'+NAVICONS[v]+'<span>'+(v==='daily'?'Today':v==='live'?'Ranks':v==='mind'?'Mind':'Profile')+'</span></button>').join('');
}
function renderHeader(){
  $('#streakN').textContent=S.streakN; $('#coinN').textContent=S.coins;
  const d8=$('#dot8'); if(d8 && !d8.childElementCount){ d8.innerHTML=IORDER.map(k=>'<i style="background:'+INTEL[k].c+'"></i>').join(''); }
}
function setView(v){ if(!VIEWS.includes(v)) v='daily'; cur=v;
  if(('#'+v)!==location.hash){ try{ location.hash=v; }catch(e){} }
  renderNav(); renderView(); window.scrollTo(0,0); }
window.addEventListener('hashchange',()=>{ const h=location.hash.replace('#',''); if(VIEWS.includes(h)&&h!==cur) setView(h); });

function renderView(){
  const el=$('#view');
  if(cur==='daily') el.innerHTML=vDaily();
  else if(cur==='live') el.innerHTML=vLive();
  else if(cur==='mind') el.innerHTML=vMind();
  else el.innerHTML=vProfile();
  if(cur==='profile') wireProfile();
  if(cur==='daily') BALL.mount($('#ballhost'));
  renderHeader();
}
