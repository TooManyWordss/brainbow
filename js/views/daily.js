'use strict';
/* --- daily: a start screen of live tiles, one solid color per puzzle --- */
const TILE_ICONS={
  surprise:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4"/><circle cx="11" cy="11" r="1.6" fill="currentColor" stroke="none"/><circle cx="21" cy="21" r="1.6" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/><circle cx="21" cy="11" r="1.6" fill="currentColor" stroke="none"/><circle cx="11" cy="21" r="1.6" fill="currentColor" stroke="none"/></svg>',
  mind:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="16" cy="16" r="11"/><path d="M16 5v22M5 16h22M8.2 8.2l15.6 15.6M23.8 8.2L8.2 23.8"/></svg>',
  past:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="22" height="20" rx="3"/><path d="M5 13h22M11 4v5M21 4v5"/><path d="M16 17v4l3 2"/></svg>',
  ranks:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 27h12M16 21v6"/><path d="M8 5h16v6a8 8 0 0 1-16 0z"/><path d="M8 8H5a3 3 0 0 0 3 5M24 8h3a3 3 0 0 1-3 5"/></svg>',
  quiz:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="6" y="5" width="20" height="23" rx="3"/><path d="M11 12h10M11 17h10M11 22h6"/></svg>'
};
const fmtDay=(d,o)=>parseDay(d).toLocaleDateString(undefined,o||{weekday:'short',month:'short',day:'numeric'});

/* lobby tiles: w = full width, t2 / t3 = one column, two or three rows tall */
/* each band below a wide tile fills both columns to the same height: [t2,t3,t3,t2] or [t2,t2,t2,t2] */
const LOBBY=[['ripple','w'],
  ['link','t2'],['anagram','t3'],['forge','t3'],['pairs','t2'],
  ['tumble','w'],
  ['sequence','t2'],['path','t3'],['kind','t3'],['gift','t2'],
  ['locks','t2'],['echo','t2'],['sure','t2'],['breath','t2'],
  ['holdback','w'],
  ['pitch','t2'],['beat','t3'],['rotate','t3'],['odd','t2'],
  ['sort','t2'],['catch','t2'],['mood','t2'],['trail','t2']];
function gameTile(g,size,done){
  const sc=done[g.id], dv=dayDiff(playDate,g.id), solved=sc!=null;
  const label=(solved?'Solved':'Play')+' '+g.name+', '+DIFFS[dv].n+(solved?', score '+sc+'. Tap to play again':'');
  return '<button class="lt '+size+(solved?' done':'')+'" style="--c:'+g.c+'" data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
    '<span class="ltd">'+diffBars(dv)+DIFFS[dv].n+'</span>'+
    (solved?'<span class="ltok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><b class="num">'+sc+'</b></span>':'')+
    logoHTML(g,size==='w'?'':size==='t3'?'md stack':'sm stack')+'</button>';
}
function utilTile(k){
  const T={'?':['Surprise','open','data-g="?"','surprise'],mind:['Mind map','nav','data-v="mind"','mind'],ranks:['Ranks','nav','data-v="live"','ranks'],quiz:['Self-check','quiz','','quiz']}[k];
  return '<button class="mt s u-'+T[3]+'" data-act="'+T[1]+'" '+T[2]+' aria-label="'+T[0]+'"><span class="mtic">'+TILE_ICONS[T[3]]+'</span><span class="mtn">'+T[0]+'</span></button>';
}
/* --- activity calendar: today's date, the month's days shaded by how long you played, tap a day to play it --- */
let calMonth=null;
const CAL_AR=['M15 5l-7 7 7 7','M9 5l7 7-7 7'].map(d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>');
/* 0 = no play; 1 (darkest green, a little play) … 4 (lightest green, a lot of play) */
function heatLv(d){ const m=dayMinutes(d); return m<=0?0:m<5?1:m<15?2:m<30?3:4; }
function calendarHTML(){
  const today=todayStr(); if(!calMonth) calMonth=playDate.slice(0,7);
  const [y,m]=calMonth.split('-').map(Number), first=new Date(y,m-1,1), nd=new Date(y,m,0).getDate(), lead=(first.getDay()+6)%7;
  const minMonth=addMonths(today,-12).slice(0,7), canBack=calMonth>minMonth, canFwd=calMonth<today.slice(0,7);
  const T=parseDay(today), n=Object.keys(dayDone(playDate)).filter(k=>GAMES.some(g=>g.id===k)).length;
  const quick=[['1d',addDays(today,-1)],['1w',addDays(today,-7)],['1m',addMonths(today,-1)],['1y',addMonths(today,-12)]];
  let cells=''; for(let i=0;i<lead;i++) cells+='<span></span>';
  for(let d=1;d<=nd;d++){
    const ds=calMonth+'-'+String(d).padStart(2,'0'), fut=ds>today, lv=fut?0:heatLv(ds), mins=Math.round(dayMinutes(ds));
    cells+='<button class="hday h'+lv+(ds===today?' today':'')+(ds===playDate?' on':'')+'" data-act="godate" data-d="'+ds+'"'+(fut?' disabled':'')+
      ' aria-label="'+esc(fmtDay(ds,{weekday:'long',month:'long',day:'numeric'}))+(lv?', played about '+Math.max(1,mins)+' min':', no play')+'">'+d+'</button>';
  }
  return '<section class="calcard" aria-label="Activity calendar">'+
    '<div class="calsum">'+
      '<div class="datebox" aria-label="Today is '+esc(fmtDay(today,{weekday:'long',month:'long',day:'numeric'}))+'"><span>'+T.toLocaleDateString(undefined,{month:'short'})+'</span><b class="num">'+T.getDate()+'</b><span>'+T.toLocaleDateString(undefined,{weekday:'short'})+'</span></div>'+
      '<div class="calinfo">'+
        '<div class="vtitle">'+esc(isToday()?'Today':fmtDay(playDate,{weekday:'short',month:'short',day:'numeric',year:playDate.slice(0,4)!==today.slice(0,4)?'numeric':undefined}))+'</div>'+
        '<div class="sub">'+n+' of '+GAMES.length+' solved'+(isToday()?'':' that day')+'</div></div>'+
      (isToday()?'':'<button class="btn sm" data-act="godate" data-d="'+today+'">Today</button>')+
    '</div>'+
    '<div class="calnav"><b>'+first.toLocaleDateString(undefined,{month:'short',year:'numeric'})+'</b>'+
      quick.map(([l,d])=>'<button class="qd'+(d===playDate?' on':'')+'" data-act="godate" data-d="'+d+'" aria-label="'+{d:'A day',w:'A week',m:'A month',y:'A year'}[l[1]]+' ago">'+l+'</button>').join('')+
      '<button class="ar" data-act="calm" data-k="-1" aria-label="Previous month"'+(canBack?'':' disabled')+'>'+CAL_AR[0]+'</button>'+
      '<button class="ar" data-act="calm" data-k="1" aria-label="Next month"'+(canFwd?'':' disabled')+'>'+CAL_AR[1]+'</button></div>'+
    '<div class="heat">'+['M','T','W','T','F','S','S'].map(x=>'<span class="cdw">'+x+'</span>').join('')+cells+'</div>'+
    '<div class="hlegend"><span>Less</span><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>More</span></div>'+
  '</section>';
}
function vDaily(){
  freshToday();
  const done=dayDone(playDate), n=GAMES.filter(g=>done[g.id]!=null).length;
  return calendarHTML()+
    '<div class="sect"><span class="eyebrow">'+(isToday()?'Today’s puzzles':'Puzzles that day')+'</span><span class="sub num">'+n+' of '+GAMES.length+' solved</span></div>'+
    '<div class="lspec" aria-hidden="true">'+GAMES.map(g=>'<i'+(done[g.id]!=null?' class="on"':'')+' style="--c:'+g.c+'"></i>').join('')+'</div>'+
    '<div class="lobby">'+LOBBY.map(([k,sz])=>gameTile(GAMES.find(x=>x.id===k),sz,done)).join('')+'</div>'+
    '<div class="sect"><span class="eyebrow">More ways to play</span></div>'+
    '<div class="metro">'+['?','mind','ranks','quiz'].map(utilTile).join('')+'</div>'+
    '<p class="muted small" style="text-align:center;margin-top:14px">Each game gets a random difficulty every day — harder ones pay more gold. Solved puzzles turn grey for the day.</p>';
}
function goDate(d){
  const today=todayStr(); if(d>today) d=today;
  playDate=d; calMonth=d.slice(0,7); if(cur!=='daily') setView('daily'); else renderView();
}
