'use strict';
/* --- live --- */
function myRank(rows){ if(!UID||!rows) return -1; return rows.findIndex(r=>r.id===UID); }
/* the last place this device showed the player, per board. Moving up since then is said once: the row climbs past the
   players it overtook (js/motion.js), and an arrow with the number of places stays beside it for a minute */
const rankSeen=(()=>{ try{ return JSON.parse(localStorage.getItem('brainbow-ranks'))||{}; }catch(e){ return {}; } })();
let climbed=null;
function noteRank(scope,rank){
  const key=UID+'|'+scope+(scope==='country'?S.flag:''), was=rankSeen[key];
  if(was!==rank){
    climbed=was&&rank<was?{key,n:was-rank,at:Date.now()}:null;
    rankSeen[key]=rank; try{ localStorage.setItem('brainbow-ranks',JSON.stringify(rankSeen)); }catch(e){}
  }
  if(climbed&&Date.now()-climbed.at>60e3) climbed=null;
  return climbed&&climbed.key===key?climbed.n:0;
}
const upHTML=n=>'<span class="up" data-n="'+n+'"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.6l4 6.2H1z" fill="currentColor"/></svg><span class="sr">up </span>'+n+'</span>';
const CROWN='<svg class="crown" viewBox="0 0 32 26" aria-hidden="true"><path class="k2" d="M4.6 7.6L10.6 13.4L16 3.6L21.4 13.4L27.4 7.6L25.2 22.4H6.8Z"/><circle class="k2" cx="16" cy="3.4" r="2.4"/><circle class="k2" cx="4.2" cy="7" r="2.1"/><circle class="k2" cx="27.8" cy="7" r="2.1"/>'+
  '<path class="k1" d="M6.2 19.4h19.6l-.6 3.9a1.7 1.7 0 0 1-1.7 1.4h-15a1.7 1.7 0 0 1-1.7-1.4z"/><path class="k3" d="M16 10.4l2.6 3.4-2.6 3.4-2.6-3.4z"/></svg>';
function lbRowHTML(r,i,up){
  const me = UID && r.id===UID;
  return '<div class="lbrow'+(me?' me':'')+'"'+(me?' data-me':'')+'><span class="rk num">'+(i<0?'–':i+1)+(up?upHTML(up):'')+'</span>'+avatarHTML(r.avatar,'',r.premium)+
    '<span class="lbwho"><span class="lbname">'+esc(r.name||'Player')+' <span class="flag">'+flagIcon(r.flag)+'</span></span>'+
    '<span class="lbsub num">'+(me?'<b>You</b> · ':'')+'Mind '+(r.iq||100)+'</span></span>'+
    '<span class="lbpts num"><b>'+(r.points||0).toLocaleString()+'</b> <span class="muted small">pts</span></span></div>';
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
/* offline, empty or failed: the player's own avatar, what is happening, one next action */
function lbStateCard(title,sentence,retry){
  return '<div class="statecard" role="status">'+avatarHTML(S.avatar,'big',S.premium)+
    '<h2>'+title+'</h2><p>'+sentence+'</p>'+
    (retry?'<button class="btn primary" data-act="lbretry">Try again</button>':'<button class="btn primary" data-act="nav" data-v="daily">Play today’s puzzles</button>')+'</div>';
}
/* loading: the podium and rows in their real shape, so nothing jumps when they arrive */
function lbSkeleton(msg){
  const row=w=>'<div class="skelrow"><span class="sk c"></span><span style="flex:1;display:grid;gap:6px"><span class="sk" style="width:'+w+'%"></span><span class="sk" style="width:34%;height:10px"></span></span><span class="sk" style="width:44px"></span></div>';
  const pod=c=>'<div class="pod '+c+'"><div class="podwho"><span class="sk ava"></span><span class="sk" style="width:56px;margin:12px 0 18px"></span></div><div class="step"></div></div>';
  return '<div role="status" aria-label="'+esc(msg)+'" aria-busy="true"><div class="podium skel">'+pod('second')+pod('first')+pod('third')+'</div>'+
    '<div class="card lbcard">'+row(52)+row(64)+row(44)+row(58)+'</div></div><p class="lbnote">'+esc(msg)+'</p>';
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
  const countryLbl=(S.flag&&S.flag!=='🌐')?flagIcon(S.flag)+'Country':'Country';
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
  /* a new name or look shows here at once; the board itself catches up a few seconds later */
  if(Array.isArray(rows)&&UID) rows=rows.map(r=>r.id===UID?Object.assign({},r,{name:S.name,flag:S.flag,avatar:S.avatar}):r);
  let body='';
  if(!dbTried){ body=lbSkeleton('Connecting to the leaderboard'); }
  else if(!DBNS||!UID){
    body=lbStateCard('You’re playing offline','Your progress is saved on this device. Puzzles you open while online count for Ranks.');
  } else if(lbErr==='slow' && !lbLoaded){
    body=lbSkeleton('Still trying to reach the leaderboard');
  } else if(lbErr && !lbRows){
    body=lbStateCard('Ranks didn’t load','Your scores are safe on this device.',true);
  } else if(!rows){
    body=lbSkeleton('Loading the leaderboard');
  } else if(rows.length===0){
    const emptyTitle=scope==='country'?'No players from your country yet':
      scope==='weekly'?'No scores this week yet':'No one is on the board yet';
    const emptySent=scope==='weekly'?'Solve a puzzle today to take first place.':
      'Solve a puzzle today and yours will be the first name here.';
    body=lbStateCard(emptyTitle,emptySent);
  } else {
    const top=rows.slice(0,3); const rest=rows.slice(3);
    const mine=myRank(rows), up=mine>=0&&lbLive?noteRank(scope,mine+1):0;
    const podOrder=[1,0,2].filter(i=>top[i]), cls=['first','second','third'];
    /* a podium: the three stand on steps, and the steps stand on the list */
    body = '<div class="podium">'+podOrder.map(i=>{
      const r=top[i], me=UID&&r.id===UID; return '<div class="pod '+cls[i]+'"'+(me?' data-me':'')+'><div class="podwho">'+(i===0?CROWN:'')+avatarHTML(r.avatar,'',r.premium)+
        '<div class="lbname">'+esc(r.name||'Player')+' <span class="flag">'+flagIcon(r.flag)+'</span></div><div class="pts num"><b>'+(r.points||0).toLocaleString()+'</b> pts</div></div>'+
        '<div class="step num">'+(i+1)+(me?'<small>You'+(up?upHTML(up):'')+'</small>':'')+'</div></div>';
    }).join('')+'</div>'+
    '<div class="card lbcard">'+rest.map((r,i)=>lbRowHTML(r,i+3,i+3===mine?up:0)).join('')+(rest.length? '':'<div class="lbmore">More players will appear here as they join.</div>')+'</div>';
    const mr=myRank(rows);
    if(mr<0){
      const exactRank=(typeof lbMe!=='undefined'&&lbMe&&lbMe.rank>0)?Number(lbMe.rank):null;
      const myIdx=exactRank?exactRank-1:-1;
      const myMsg=S.rankHidden?'This account is hidden from Ranks.':exactRank
        ?(scope==='country'?'Your rank among players from your country.':scope==='weekly'?'Your rank over the last 7 days.':'Your global rank across all players.')
        :pending?'Your latest scores are uploading.'
        :(scope==='weekly'?'Solve a puzzle this week to claim your spot.':'Solve a puzzle to claim your spot.');
      body = '<div class="card lbcard" style="margin-bottom:var(--s3)">'+lbRowHTML(meRow(), myIdx)+'<div class="lbmore" style="padding-top:var(--s1)">'+myMsg+'</div></div>'+body;
    }
  }
  const liveNote=pending?'Your latest scores are uploading.':scope==='country'?(S.flag&&S.flag!=='🌐'?'Showing the top players from your country.':'Pick your country in Profile to see its players.'):
    scope==='weekly'?(isRest?'Points earned over the last 7 days.':'Weekly rankings require cloud sync; showing worldwide scores.'):
    'Counts puzzles opened while online.';
  const note = S.prefs.needSignIn?'<p class="lbnote">Sign in again in Profile to count for Ranks.</p>':
    syncBlocked?'<p class="lbnote">You are viewing as a guest. Your scores stay on this device.</p>':
    (lbLive?'<p class="lbnote">'+liveNote+'</p>':'');
  const ask=isRest&&UID&&rows&&unnamed()&&!S.rankHidden?'<div class="lbask"><span>You show up here as “Player”</span><button class="btn sm primary" data-act="setplayer">Choose a name</button></div>':'';
  return scopeSeg+ask+(lbErr&&!lbRows?'':lbChase(rows,scope))+body+note;
}
/* ask for the board again after a failed load */
function lbRetry(){
  if(lbUnsub){ try{ lbUnsub(); }catch(e){} lbUnsub=null; }
  lbErr=null; lbLoaded=false; lbRows=null; startLB(); renderView();
}
if(typeof onAct==='function') onAct({
  lbretry:()=>lbRetry(),
  lbscope:(d)=>{ if(typeof setLeaderboardScope==='function'){ setLeaderboardScope(d.k); if(typeof sfx==='function') sfx('tap'); } renderView(); }
});
