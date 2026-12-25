'use strict';
/* --- live --- */
function myRank(rows){ if(!UID||!rows) return -1; return rows.findIndex(r=>r.id===UID); }
function lbRowHTML(r,i){
  const me = UID && r.id===UID;
  return '<div class="lbrow'+(me?' me':'')+'"'+(me?' data-me':'')+'><span class="rk num">'+(i<0?'–':i+1)+'</span>'+avatarHTML(r.avatar,'',r.premium)+
    '<span class="lbwho"><span class="lbname">'+esc(r.name||'Player')+' <span style="font-weight:400">'+esc(r.flag||'')+'</span>'+(me?' <span class="muted small" style="font-weight:500">(you)</span>':'')+'</span>'+
    '<span class="lbsub num">Mind '+(r.iq||100)+'</span></span>'+
    '<span class="lbpts num"><b>'+(r.points||0)+'</b> <span class="muted small">pts</span></span></div>';
}
/* "Live" only while the leaderboard listener is connected and showing fresh data */
function lbChip(){
  const st=lbLive&&!lbErr&&navigator.onLine!==false?['Live','var(--good)']:
    (!dbTried||(DBNS&&UID&&!lbLoaded&&(!lbErr||lbErr==='slow')&&navigator.onLine!==false))?['Connecting','var(--gold)']:['Offline','var(--mut)'];
  return '<span class="chip" data-lb="'+st[0].toLowerCase()+'"><span class="idot" style="background:'+st[1]+'"></span>'+st[0]+'</span>';
}
/* points on Ranks: what the server confirmed, plus solves still uploading */
const pendingRank=()=>(Array.isArray(S.syncQueue)?S.syncQueue:[]).reduce((a,e)=>a+(e&&e.type==='run_completed'&&e.rank>0?e.rank:0),0);
function meRow(){ const rest=typeof CLOUD!=='undefined'&&CLOUD.mode==='rest';
  return {id:UID,name:S.name,flag:S.flag,avatar:S.avatar,points:rest?(S.rankPoints||0)+pendingRank():S.points,iq:S.iq,premium:S.premium}; }
/* offline, empty or failed: the player's own avatar and numbers, one sentence of what is happening, one next action */
function lbStateCard(rank,title,sentence){
  return '<div class="card statecard" role="status">'+avatarHTML(S.avatar,'big',S.premium)+
    '<div class="sname">'+esc(S.name)+' <span style="font-weight:400">'+esc(S.flag)+'</span></div>'+
    '<div class="srank">'+rank+'</div>'+
    '<div class="sstats"><div class="sstat"><b class="num">'+S.points+'</b><span>Points</span></div><div class="sstat"><b class="num">'+S.iq+'</b><span>Mind score</span></div></div>'+
    '<p><b>'+title+'</b>'+sentence+'</p>'+
    '<button class="btn primary" data-act="nav" data-v="daily">Play today’s puzzles</button></div>';
}
/* loading: three shimmering rows in the shape of the real ones */
function lbSkeleton(msg){
  const row=w=>'<div class="skelrow"><span class="sk c"></span><span style="flex:1;display:grid;gap:6px"><span class="sk" style="width:'+w+'%"></span><span class="sk" style="width:34%;height:10px"></span></span><span class="sk" style="width:44px"></span></div>';
  return '<div class="card lbcard" role="status" aria-label="'+esc(msg)+'" aria-busy="true">'+row(52)+row(64)+row(44)+'</div><p class="lbnote">'+esc(msg)+'</p>';
}
/* one line above the board: the next player to catch, your lead at #1, or what the top 100 still takes */
function lbChase(rows,scope){
  if(!UID||S.rankHidden||!Array.isArray(rows)||rows.length<2) return '';
  const p=r=>Number(r&&r.points)||0, n=v=>'<b class="num">'+v+' '+(v===1?'pt':'pts')+'</b>', i=myRank(rows);
  let t='';
  if(i>0) t=n(p(rows[i-1])-p(rows[i])+1)+' to pass '+esc(rows[i-1].name||'Player')+' for #'+i;
  else if(i===0){ const lead=p(rows[0])-p(rows[1]); t=lead>0?'You lead by '+n(lead):'Level with '+esc(rows[1].name||'Player')+' at the top'; }
  else if(scope!=='weekly'&&rows.length>=100){ const need=p(rows[rows.length-1])-p(meRow())+1; if(need>0) t=n(need)+' to reach the top '+rows.length; }
  return t?'<p class="lbchase">'+t+'</p>':'';
}
function vLive(){
  const scope=(typeof lbScope!=='undefined'&&lbScope)?lbScope:'global';
  const isRest=typeof CLOUD!=='undefined'&&CLOUD&&CLOUD.mode==='rest';
  const countryLbl=(S.flag&&S.flag!=='🌐')?esc(S.flag)+' Country':'Country';
  const scopeSeg='<div class="seg seg3" role="radiogroup" aria-label="Leaderboard scope" style="margin-bottom:var(--s3)">'+
    [['global','Worldwide'],['country',countryLbl],['weekly','This week']].map(([k,n])=>
      '<button role="radio" aria-checked="'+(scope===k)+'" class="'+(scope===k?'on':'')+'" data-act="lbscope" data-k="'+k+'">'+n+'</button>'
    ).join('')+'</div>';
  let rows=(Array.isArray(lbRows)&&!isRest&&scope==='country')?lbRows.filter(r=>r.flag===S.flag):lbRows;
  /* the board can be a few seconds behind this player (solves uploading, or a list from just before them):
     place them by the points they have now, instead of a stale or made-up rank */
  const pending=isRest&&!S.rankHidden&&pendingRank()>0;
  const mine=Array.isArray(rows)&&UID?rows.find(r=>r.id===UID):null;
  const placed=isRest&&!S.rankHidden&&scope!=='weekly'&&Array.isArray(rows)&&!!UID&&meRow().points>((mine&&mine.points)||0);
  if(placed) rows=rows.filter(r=>r.id!==UID).concat(meRow()).sort((a,b)=>(b.points||0)-(a.points||0)||(b.iq||0)-(a.iq||0)).slice(0,100);
  let body='';
  if(!dbTried){ body=lbSkeleton('Connecting to the leaderboard'); }
  else if(!DBNS||!UID){
    body=lbStateCard('Local #1 · On this device','Playing offline.','Your progress is saved on this device. Puzzles you open while online count for Ranks.');
  } else if(lbErr==='slow' && !lbLoaded){
    body=lbSkeleton('Still trying to reach the leaderboard');
  } else if(lbErr && !lbRows){
    body=lbStateCard('Local #1 · Not on the board yet','The leaderboard is unavailable right now.','Your scores are safe on this device. Try again in a moment.');
  } else if(!rows){
    body=lbSkeleton('Loading the leaderboard');
  } else if(rows.length===0){
    const emptyTitle=scope==='country'?'No players from '+esc(S.flag||'🌐')+' on the board yet.':
      scope==='weekly'?'No scores posted this week yet.':'No one is on the board yet.';
    const emptySent=scope==='weekly'?'Solve any puzzle today to claim the top spot this week.':
      'Solve any puzzle today and yours will be the first name here.';
    body=lbStateCard('You could be #1',emptyTitle,emptySent);
  } else {
    const top=rows.slice(0,3); const rest=rows.slice(3);
    const podOrder=[1,0,2].filter(i=>top[i]), cls=['first','second','third'];
    const goldStar='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4c.4 0 .8.2 1 .6l2.5 5.1 5.6.8c.9.1 1.2 1.2.6 1.8l-4.1 3.9 1 5.6c.2.9-.8 1.5-1.5 1.1L12 18.6l-5.1 2.7c-.8.4-1.7-.2-1.5-1.1l1-5.6-4.1-3.9c-.6-.6-.3-1.7.6-1.8l5.6-.8L11 3c.2-.4.6-.6 1-.6z"/></svg>';
    body = '<div class="podium">'+podOrder.map(i=>{
      const r=top[i]; return '<div class="pod '+cls[i]+'"'+(UID&&r.id===UID?' data-me':'')+'><div class="place num">'+(i===0?goldStar:'')+(i+1)+'</div>'+avatarHTML(r.avatar,'',r.premium)+
        '<div class="lbname">'+esc(r.name||'Player')+' '+esc(r.flag||'')+'</div><div class="pts num"><b>'+(r.points||0)+'</b> pts</div></div>';
    }).join('')+'</div>'+
    '<div class="card lbcard">'+rest.map((r,i)=>lbRowHTML(r,i+3)).join('')+(rest.length? '':'<div class="lbmore">More players will appear here as they join.</div>')+'</div>';
    const mr=myRank(rows);
    if(mr<0){
      const exactRank=(typeof lbMe!=='undefined'&&lbMe&&lbMe.rank>0)?Number(lbMe.rank):null;
      const myIdx=exactRank?exactRank-1:-1;
      const myMsg=S.rankHidden?'This account is hidden from Ranks.':exactRank
        ?(scope==='country'?'Your rank among players from '+esc(S.flag||'🌐')+'.':scope==='weekly'?'Your rank over the last 7 days.':'Your global rank across all players.')
        :pending?'Your latest scores are uploading.'
        :(scope==='weekly'?'Solve a puzzle this week to claim your spot.':'Solve a puzzle to claim your spot.');
      body = '<div class="card lbcard" style="margin-bottom:var(--s3)">'+lbRowHTML(meRow(), myIdx)+'<div class="lbmore" style="padding-top:var(--s1)">'+myMsg+'</div></div>'+body;
    }
  }
  const liveNote=pending?'Your latest scores are uploading.':scope==='country'?'Showing top players from '+esc(S.flag||'🌐')+'.':
    scope==='weekly'?(isRest?'Points earned over the last 7 days.':'Weekly rankings require cloud sync; showing worldwide scores.'):
    'Counts puzzles opened while online.';
  const note = S.prefs.needSignIn?'<p class="lbnote">Sign in again in Profile to count for Ranks.</p>':
    syncBlocked?'<p class="lbnote">You are viewing as a guest. Your scores stay on this device.</p>':
    (lbLive?'<p class="lbnote">'+liveNote+'</p>':'');
  return '<div class="todaybar"><h1 class="vtitle">Ranks</h1>'+lbChip()+'</div>'+scopeSeg+(lbErr&&!lbRows?'':lbChase(rows,scope))+body+note;
}
if(typeof onAct==='function') onAct({
  lbscope:(d)=>{ if(typeof setLeaderboardScope==='function'){ setLeaderboardScope(d.k); if(typeof sfx==='function') sfx('tap'); } renderView(); }
});
