'use strict';
/* --- live --- */
function myRank(rows){ if(!UID||!rows) return -1; return rows.findIndex(r=>r.id===UID); }
function lbRowHTML(r,i){
  const me = UID && r.id===UID;
  return '<div class="lbrow'+(me?' me':'')+'"'+(me?' data-me':'')+'><span class="rk num">'+(i+1)+'</span>'+avatarHTML(r.avatar,'sm',r.premium)+
    '<span class="lbname">'+esc(r.name||'Player')+' <span style="font-weight:400">'+esc(r.flag||'')+'</span>'+(me?' <span class="muted small">(you)</span>':'')+'</span>'+
    '<span style="margin-left:auto" class="num"><b>'+(r.points||0)+'</b> <span class="muted small">pts</span></span>'+
    '<span class="chip num" title="Mind score">'+(r.iq||100)+'</span></div>';
}
/* "Live" only while the leaderboard listener is connected and showing fresh data */
function lbChip(){
  const st=lbLive&&!lbErr&&navigator.onLine!==false?['Live','var(--good)']:
    (!dbTried||(DBNS&&UID&&!lbLoaded&&(!lbErr||lbErr==='slow')&&navigator.onLine!==false))?['Connecting','var(--gold)']:['Offline','var(--mut)'];
  return '<span class="chip" data-lb="'+st[0].toLowerCase()+'"><span class="idot" style="background:'+st[1]+'"></span>'+st[0]+'</span>';
}
function meRow(){ return {id:UID,name:S.name,flag:S.flag,avatar:S.avatar,points:S.points,iq:S.iq,premium:S.premium}; }
function vLive(){
  let body='';
  if(!dbTried){ body='<div class="card muted">Connecting to the leaderboard…</div>'; }
  else if(!DBNS||!UID){
    body='<div class="card"><b>Playing offline.</b><div class="muted small" style="margin-top:4px">Progress is saved on this device and joins the worldwide board when you’re connected.</div></div>'+
      '<div class="card" style="margin-top:12px">'+lbRowHTML(meRow(),0)+'</div>';
  } else if(lbErr==='slow' && !lbLoaded){
    body='<div class="card muted">The leaderboard can’t be reached yet — still trying…</div>';
  } else if(lbErr && !lbRows){
    body='<div class="card muted">The leaderboard is unavailable right now. Your scores are safe and will count once the connection returns.</div>';
  } else if(!lbRows){
    body='<div class="card muted">Loading the leaderboard…</div>';
  } else if(lbRows.length===0){
    body='<div class="card"><b>No one on the board yet.</b><div class="muted small" style="margin-top:4px">Solve any puzzle today and yours will be the first name here.</div></div>';
  } else {
    const rows=lbRows; const top=rows.slice(0,3); const rest=rows.slice(3);
    const podOrder=[1,0,2].filter(i=>top[i]);
    body = '<div class="podium">'+podOrder.map(i=>{
      const r=top[i]; return '<div class="pod'+(i===0?' first':'')+'"'+(UID&&r.id===UID?' data-me':'')+'><div class="place">'+(i+1)+(i===0?'st':i===1?'nd':'rd')+'</div>'+avatarHTML(r.avatar,'',r.premium)+'<div class="lbname small" style="margin-top:6px">'+esc(r.name||'Player')+'</div><div class="num small"><b>'+(r.points||0)+'</b> pts '+esc(r.flag||'')+'</div></div>';
    }).join('')+'</div>'+
    '<div class="card" style="padding:8px 12px">'+rest.map((r,i)=>lbRowHTML(r,i+3)).join('')+(rest.length? '':'<div class="muted small" style="padding:8px 2px">More players will appear here as they join.</div>')+'</div>';
    const mr=myRank(rows);
    if(mr<0) body = '<div class="card" style="margin-bottom:12px">'+lbRowHTML(meRow(), rows.length)+'<div class="muted small" style="padding:0 4px 4px">Solve a puzzle to claim your spot.</div></div>'+body;
  }
  const note = syncBlocked?'<p class="muted small" style="text-align:center;margin-top:12px">You’re viewing as a guest — your scores stay on this device.</p>':
    (lbLive?'<p class="muted small" style="text-align:center;margin-top:12px">Updates as players around the world solve puzzles.</p>':'');
  return '<div class="todaybar"><div><div class="eyebrow">Worldwide · all-time points</div><div class="vtitle">Leaderboard</div></div>'+lbChip()+'</div>'+body+note;
}
