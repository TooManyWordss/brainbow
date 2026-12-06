'use strict';
/* --- daily: a start screen of live tiles, one solid color per puzzle --- */
const TILE_ICONS={
  surprise:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4"/><circle cx="11" cy="11" r="1.6" fill="currentColor" stroke="none"/><circle cx="21" cy="21" r="1.6" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/><circle cx="21" cy="11" r="1.6" fill="currentColor" stroke="none"/><circle cx="11" cy="21" r="1.6" fill="currentColor" stroke="none"/></svg>',
  past:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="22" height="20" rx="3"/><path d="M5 13h22M11 4v5M21 4v5"/><path d="M16 17v4l3 2"/></svg>',
  ranks:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 27h12M16 21v6"/><path d="M8 5h16v6a8 8 0 0 1-16 0z"/><path d="M8 8H5a3 3 0 0 0 3 5M24 8h3a3 3 0 0 1-3 5"/></svg>',
  quiz:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="6" y="5" width="20" height="23" rx="3"/><path d="M11 12h10M11 17h10M11 22h6"/></svg>'
};
/* tile sizes: m = 2×2, w = 4×2, s = 1×1 (the grid is 4 columns; the order fills it with no gaps) */
const TILE_LAYOUT=[['ripple','m'],['link','m'],['tumble','w'],['forge','m'],['path','s'],['locks','s'],['echo','s'],['mood','s'],
  ['trail','m'],['?','s'],['past','s'],['ranks','s'],['quiz','s']];
const fmtDay=(d,o)=>parseDay(d).toLocaleDateString(undefined,o||{weekday:'short',month:'short',day:'numeric'});

function gameTile(g,size,done){
  const sc=done[g.id];
  const solved=sc!=null;
  const label=(solved?'Solved':'Play')+' '+g.name+(solved?', score '+sc+'. Tap to play again':'');
  return '<button class="mt '+size+(solved?' done':'')+'" style="--c:'+g.c+'" data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
    '<span class="mtic">'+glyphSVG(g.id)+'</span>'+
    (size==='w'?'<span class="mtx"><b>'+esc(g.name)+'</b><span>'+esc(g.tag)+' · '+DIFFS[diffLv()].n+'</span></span>':'<span class="mtn">'+esc(g.name)+'</span>')+
    (solved?'<span class="mtb num">✓ '+sc+'</span>':'')+'</button>';
}
function utilTile(k){
  const T={'?':['Surprise','open','data-g="?"','surprise'],past:['Past days','archive','','past'],ranks:['Ranks','nav','data-v="live"','ranks'],quiz:['Self-check','quiz','','quiz']}[k];
  return '<button class="mt s u-'+T[3]+'" data-act="'+T[1]+'" '+T[2]+' aria-label="'+T[0]+'"><span class="mtic">'+TILE_ICONS[T[3]]+'</span><span class="mtn">'+T[0]+'</span></button>';
}
function vDaily(){
  freshToday();
  const done=dayDone(playDate), n=GAMES.filter(g=>done[g.id]!=null).length, today=isToday();
  const head=today
    ? '<div class="todaybar"><div><div class="eyebrow">'+esc(fmtDay(playDate))+'</div><div class="vtitle">Today</div></div><div class="dcount num">'+n+'<small>/'+GAMES.length+'</small></div></div>'
    : '<div class="pastbar"><div><div class="eyebrow">Past puzzles</div><div class="vtitle">'+esc(fmtDay(playDate,{weekday:'long',month:'long',day:'numeric'}))+'</div><div class="sub">'+n+' of '+GAMES.length+' solved that day</div></div>'+
      '<button class="btn sm" data-act="godate" data-d="'+todayStr()+'">Back to today</button></div>';
  return head+
    '<div class="diffbar" role="radiogroup" aria-label="Difficulty">'+DIFFS.map((d,i)=>'<button role="radio" aria-checked="'+(i===diffLv())+'" class="dchip'+(i===diffLv()?' on':'')+'" style="--dc:'+d.c+'" data-act="diff" data-k="'+i+'">'+d.n+'</button>').join('')+'</div>'+
    '<div class="metro">'+TILE_LAYOUT.map(([k,sz])=>{ const g=GAMES.find(x=>x.id===k); return g?gameTile(g,sz,done):utilTile(k); }).join('')+'</div>'+
    '<p class="muted small" style="text-align:center;margin-top:14px">Solved tiles turn grey for the day · '+DIFFS[diffLv()].n+(DIFFS[diffLv()].gold>1?' pays '+DIFFS[diffLv()].gold+'× gold':'')+'</p>';
}

/* --- archive: pick any earlier day --- */
let archMonth=null;
function openArchive(){ if(!archMonth) archMonth=playDate.slice(0,7); drawArchive(); }
function drawArchive(){
  const today=todayStr(), [y,m]=archMonth.split('-').map(Number);
  const first=new Date(y,m-1,1), days=new Date(y,m,0).getDate(), lead=(first.getDay()+6)%7; /* weeks start on Monday */
  const minMonth=addMonths(today,-12).slice(0,7), canBack=archMonth>minMonth, canFwd=archMonth<today.slice(0,7);
  const quick=[['Yesterday',addDays(today,-1)],['A week ago',addDays(today,-7)],['A month ago',addMonths(today,-1)]];
  let cells=''; for(let i=0;i<lead;i++) cells+='<span></span>';
  for(let d=1;d<=days;d++){
    const ds=archMonth+'-'+String(d).padStart(2,'0'), fut=ds>today, k=Object.keys(dayDone(ds)).length;
    cells+='<button class="calday'+(ds===today?' today':'')+(ds===playDate?' on':'')+'" data-act="godate" data-d="'+ds+'"'+(fut?' disabled':'')+
      ' aria-label="'+esc(fmtDay(ds,{weekday:'long',month:'long',day:'numeric'}))+(k?', '+k+' solved':'')+'"><span>'+d+'</span>'+
      (k?'<i style="--p:'+(k/GAMES.length*100).toFixed(0)+'%"></i>':'')+'</button>';
  }
  openSheet(sheetHead('Past puzzles')+
    '<p class="muted small" style="margin:-4px 0 12px">Every day has its own set of puzzles. Pick a day to play it.</p>'+
    '<div class="quickd">'+quick.map(([l,d])=>'<button class="btn" data-act="godate" data-d="'+d+'"><b>'+l+'</b><span class="muted small">'+esc(fmtDay(d,{month:'short',day:'numeric'}))+'</span></button>').join('')+'</div>'+
    '<div class="calhead"><button class="xbtn" data-act="archm" data-k="-1" aria-label="Previous month"'+(canBack?'':' disabled')+'>‹</button>'+
      '<b>'+first.toLocaleDateString(undefined,{month:'long',year:'numeric'})+'</b>'+
      '<button class="xbtn" data-act="archm" data-k="1" aria-label="Next month"'+(canFwd?'':' disabled')+'>›</button></div>'+
    '<div class="cal">'+['M','T','W','T','F','S','S'].map(x=>'<span class="cdw">'+x+'</span>').join('')+cells+'</div>'+
    '<p class="muted small" style="margin-top:10px">The bar under a day shows how many of its puzzles you solved.</p>');
}
function goDate(d){
  const today=todayStr(); if(d>today) d=today;
  playDate=d; archMonth=d.slice(0,7); closeSheet(); if(cur!=='daily') setView('daily'); else renderView(); window.scrollTo(0,0);
}
