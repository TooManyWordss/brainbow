'use strict';
/* --- today (daily): vibrant rainbow mosaic of all 23 games, looping white shine & gleaming gold stars --- */
const fmtDay=(d,o)=>parseDay(d).toLocaleDateString(undefined,o||{weekday:'short',month:'short',day:'numeric'});
const starsFor=sc=>sc==null?0:(sc>=90?3:sc>=60?2:1);

const DAY_ICONS={
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  right:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  star:'<svg class="star-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2c.45 0 .85.24 1.05.64l2.45 4.96 5.48.8c.9.13 1.26 1.24.6 1.88l-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38l-4.96 2.58c-.8.42-1.75-.26-1.6-1.16l.94-5.46-3.96-3.86c-.66-.64-.3-1.75.6-1.88l5.48-.8 2.45-4.96c.2-.4.6-.64 1.05-.64z"/><path class="star-sh" d="M12 12.6l5.62-2.96-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38V12.6z" fill="#D97700" opacity=".38"/><path class="star-hi" d="M12 3.3l-2.1 4.28-4.72.69 3.4 3.31L12 10.6l.95-5.75L12 3.3z" fill="#FFFDE0" opacity=".78"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  die:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg>',
  quiz:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/></svg>',
  share:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>'
};

const CAL_AR=['M15 5l-7 7 7 7','M9 5l7 7-7 7'].map(d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>');

/* Iconic asymmetric rainbow mosaic: w = wide feature banner, t3 = tall showcase card, t2 = chunky square tile. */
const LOBBY=[
  ['ripple','w'],
  ['link','t2'],['anagram','t3'],['forge','t3'],['pairs','t2'],
  ['tumble','w'],
  ['sequence','t2'],['path','t3'],['kind','t3'],['gift','t2'],
  ['locks','t2'],['echo','t2'],['sure','t2'],['breath','t2'],
  ['holdback','w'],
  ['pitch','t2'],['beat','t3'],['rotate','t3'],['odd','t2'],
  ['sort','t2'],['catch','t2'],['mood','t2'],['trail','t2']
];

let calMonth=null;
let calOpen=false;
let dayFilter='all';
let filterPop=false;

onAct({
  caltoggle:()=>{ calOpen=!calOpen; sfx('tap'); renderView(); },
  dayfilter:d=>{
    const next=d.k||'all';
    if(next===dayFilter) return;
    const bar=$('#view .fbar'), sl=bar?bar.scrollLeft:0;
    dayFilter=next; filterPop=true; sfx('tap'); renderView();
    const nbar=$('#view .fbar');
    if(nbar){
      nbar.scrollLeft=sl;
      const active=nbar.querySelector('.fpill.on');
      if(active){
        const l=active.offsetLeft-nbar.offsetLeft, r=l+active.offsetWidth;
        if(l<nbar.scrollLeft+12) nbar.scrollLeft=Math.max(0,l-12);
        else if(r>nbar.scrollLeft+nbar.clientWidth-12) nbar.scrollLeft=r-nbar.clientWidth+12;
      }
    }
  },
  starinfo:()=>{
    const done=dayDone(playDate), st=GAMES.reduce((a,g)=>a+starsFor(done[g.id]),0);
    const spec=typeof dailySpectrumCount==='function'?dailySpectrumCount(playDate):0;
    sfx('star1');
    toast(st+' of '+(GAMES.length*3)+' gold stars · '+spec+'/8 intelligences trained');
  }
});

function spectrumGroups(){
  return SPECTRUM.map(k=>({k, I:INTEL[k], list:GAMES.filter(g=>g.intel===k)}));
}

function pickUpNext(groups, done){
  const perf=perfByType();
  let best=null, bestTrained=2, bestLv=Infinity;
  for(let i=0;i<groups.length;i++){
    const gList=groups[i].list;
    const trainedToday=gList.some(g=>done[g.id]!=null)?1:0;
    for(let j=0;j<gList.length;j++){
      const g=gList[j];
      if(done[g.id]!=null) continue;
      const lv=perf[g.intel]||0;
      if(trainedToday<bestTrained || (trainedToday===bestTrained && (lv<bestLv || (lv===bestLv && dayDiff(playDate,g.id)<dayDiff(playDate,best.id))))){
        best=g; bestTrained=trainedToday; bestLv=lv;
      }
    }
  }
  return best;
}

function heatLv(d){ const m=dayMinutes(d); return m<=0?0:m<5?1:m<15?2:m<30?3:4; }

function calendarHTML(){
  const today=todayStr(); if(!calMonth) calMonth=playDate.slice(0,7);
  const [y,m]=calMonth.split('-').map(Number), first=new Date(y,m-1,1), nd=new Date(y,m,0).getDate(), lead=(first.getDay()+6)%7;
  const minMonth=addMonths(today,-12).slice(0,7), canBack=calMonth>minMonth, canFwd=calMonth<today.slice(0,7);
  const quick=[['1d',addDays(today,-1)],['1w',addDays(today,-7)],['1m',addMonths(today,-1)],['1y',addMonths(today,-12)]];
  let cells=''; for(let i=0;i<lead;i++) cells+='<span aria-hidden="true"></span>';
  for(let d=1;d<=nd;d++){
    const ds=calMonth+'-'+String(d).padStart(2,'0'), fut=ds>today, lv=fut?0:heatLv(ds), mins=Math.round(dayMinutes(ds));
    const locked=!fut&&typeof isDateLocked==='function'&&isDateLocked(ds);
    cells+='<button class="hday h'+lv+(ds===today?' today':'')+(ds===playDate?' on':'')+'" data-act="godate" data-d="'+ds+'"'+(fut?' disabled':'')+(locked?' data-locked="1" style="opacity:0.55"':'')+
      ' aria-label="'+esc(fmtDay(ds,{weekday:'long',month:'long',day:'numeric'}))+(lv?', played about '+Math.max(1,mins)+' min':', no play')+(locked?', Brainbow Plus archive':'')+'">'+d+'</button>';
  }
  return '<section class="card calcard" id="daycal" aria-label="Activity calendar">'+
    '<div class="calnav"><b>'+esc(first.toLocaleDateString(undefined,{month:'short',year:'numeric'}))+'</b>'+
      '<div class="calq">'+quick.map(([l,d])=>{
        const ql=typeof isDateLocked==='function'&&isDateLocked(d);
        return '<button class="qd'+(d===playDate?' on':'')+'" data-act="godate" data-d="'+d+'"'+(ql?' data-locked="1" style="opacity:0.55"':'')+' aria-label="'+{d:'A day',w:'A week',m:'A month',y:'A year'}[l[1]]+' ago'+(ql?', Brainbow Plus archive':'')+'">'+l+'</button>';
      }).join('')+'</div>'+
      '<div class="cala">'+
        '<button class="ar" data-act="calm" data-k="-1" aria-label="Previous month"'+(canBack?'':' disabled')+'>'+CAL_AR[0]+'</button>'+
        '<button class="ar" data-act="calm" data-k="1" aria-label="Next month"'+(canFwd?'':' disabled')+'>'+CAL_AR[1]+'</button>'+
      '</div>'+
    '</div>'+
    '<div class="heat">'+['M','T','W','T','F','S','S'].map(x=>'<span class="cdw" aria-hidden="true">'+x+'</span>').join('')+cells+'</div>'+
    '<div class="hlegend" aria-hidden="true"><span>Less</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>More</span></div>'+
  '</section>';
}

function tileStarsHTML(st, sc){
  return '<span class="ltok" aria-hidden="true"><span class="ltstars">'+
    [0,1,2].map(i=>'<i class="gstar'+(i<st?' on':'')+'" style="--si:'+i+'">'+DAY_ICONS.star+'</i>').join('')+
    '</span><b class="num">'+sc+'</b></span>';
}

function heroHTML(next, n, totalStars){
  if(!next){
    return '<section class="hero hero-full" aria-label="Full rainbow complete! All '+GAMES.length+' puzzles solved">'+
      '<div class="hero-kicker"><span class="hero-tag">'+(isToday()?'Full rainbow':'Archive complete')+'</span>'+
        '<span class="hero-cat num">'+n+' / '+GAMES.length+' · '+totalStars+' stars</span></div>'+
      '<div class="hero-stars" aria-hidden="true">'+DAY_ICONS.star+DAY_ICONS.star+DAY_ICONS.star+'</div>'+
      '<h2 class="hero-name">All '+GAMES.length+' puzzles solved!</h2>'+
      '<p class="hero-sub">Every intelligence trained and '+totalStars+' gold stars collected. See how your Mind map grew.</p>'+
      '<div class="hero-acts">'+
        '<button class="btn hero-mind" data-act="nav" data-v="mind">See your Mind map</button>'+
        '<button class="btn sm hero-rand" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share</button>'+
      '</div>'+
    '</section>';
  }
  const I=INTEL[next.intel], dv=dayDiff(playDate,next.id);
  const spec=typeof dailySpectrumCount==='function'?dailySpectrumCount(playDate):0;
  const kickerTag=spec<8?'Up next · '+esc(I.n)+' ('+spec+'/8)':'Spectrum 8/8 · '+esc(I.n);
  return '<section class="hero" style="--c:'+next.c+'" aria-label="Up next: '+esc(next.name)+'">'+
    '<span class="hero-wm" aria-hidden="true">'+glyphSVG(next.id)+'</span>'+
    '<div class="hero-kicker"><span class="hero-tag">'+kickerTag+'</span><span class="hero-cat">'+esc(next.tag)+'</span></div>'+
    '<div class="hero-main">'+
      '<span class="hero-ic" aria-hidden="true">'+glyphSVG(next.id)+'</span>'+
      '<div class="hero-tx">'+
        '<h2 class="hero-name">'+esc(next.name)+'</h2>'+
        '<p class="hero-sub">Trains your '+esc(I.n.toLowerCase())+' side <span class="hdiff">'+diffBars(dv)+esc(DIFFS[dv].n)+'</span></p>'+
      '</div>'+
    '</div>'+
    '<div class="hero-acts">'+
      '<button class="btn hero-play" data-act="open" data-g="'+next.id+'" aria-label="Play '+esc(next.name)+', '+esc(DIFFS[dv].n)+'">'+DAY_ICONS.play+'Play puzzle</button>'+
      '<button class="btn sm hero-rand" data-act="open" data-g="?" aria-label="Play a random puzzle">'+DAY_ICONS.die+'Surprise</button>'+
    '</div>'+
  '</section>';
}

function gameTile(g, size, done, idx){
  const sc=done[g.id], dv=dayDiff(playDate,g.id), solved=sc!=null, st=starsFor(sc);
  const I=INTEL[g.intel];
  const label=(solved?'Solved ':'Play ')+g.name+', '+I.n+', '+DIFFS[dv].n+(solved?', '+st+' gold '+(st===1?'star':'stars')+', score '+sc+'. Tap to play again':'');
  const logoCls=size==='w'?'wlogo':size==='t3'?'md stack':'sm stack';
  /* staggered cascading delay so a rhythmic wave of white shine glides across the mosaic while idling */
  const sd=((idx||0)*0.28).toFixed(2)+'s';
  return '<button class="lt '+size+(solved?' solved':'')+'" style="--c:'+g.c+';--sd:'+sd+'"'+(solved?' data-lit=""':'')+' data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
    '<span class="lt-wm" aria-hidden="true">'+glyphSVG(g.id)+'</span>'+
    '<span class="ltd">'+diffBars(dv)+esc(DIFFS[dv].n)+'</span>'+
    (solved?tileStarsHTML(st,sc):'')+
    logoHTML(g,logoCls)+
    (size!=='t2'?'<span class="lttag">'+esc(g.tag)+'</span>':'')+
  '</button>';
}

function filterBarHTML(groups, done, n){
  const allOn=dayFilter==='all';
  return '<div class="fbar" role="tablist" aria-label="Filter puzzles by intelligence">'+
    '<button role="tab" aria-selected="'+allOn+'" class="fpill fpill-all'+(allOn?' on':'')+'" data-act="dayfilter" data-k="all">'+
      '<span class="frain" aria-hidden="true"></span>All <b class="num">'+n+'/'+GAMES.length+'</b></button>'+
    groups.map(({k,I,list})=>{
      const on=dayFilter===k, solvedN=list.filter(g=>done[g.id]!=null).length;
      return '<button role="tab" aria-selected="'+on+'" class="fpill'+(on?' on':'')+'" style="--fc:'+I.c+'" data-act="dayfilter" data-k="'+k+'">'+
        '<i class="idot" style="background:'+I.c+'" aria-hidden="true"></i>'+esc(I.n)+
        (solvedN?' <b class="num">'+solvedN+'/'+list.length+'</b>':'')+'</button>';
    }).join('')+
  '</div>';
}

function vDaily(){
  freshToday();
  const today=todayStr();
  const done=dayDone(playDate);
  const groups=spectrumGroups();
  const ordered=groups.flatMap(b=>b.list);
  const n=ordered.filter(g=>done[g.id]!=null).length;
  const totalStars=ordered.reduce((a,g)=>a+starsFor(done[g.id]),0);
  const maxStars=GAMES.length*3;
  const next=pickUpNext(groups, done);
  const showYear=playDate.slice(0,4)!==today.slice(0,4);
  const dateLabel=fmtDay(playDate, showYear?{weekday:'short',month:'short',day:'numeric',year:'numeric'}:{weekday:'short',month:'short',day:'numeric'});

  let boardHTML='';
  if(dayFilter==='all'){
    boardHTML='<div class="lobby">'+LOBBY.map(([id,sz],idx)=>{
      const g=GAMES.find(x=>x.id===id);
      return g?gameTile(g,sz,done,idx):'';
    }).join('')+'</div>';
  } else {
    const grp=groups.find(b=>b.k===dayFilter)||groups[0];
    const szs=grp.list.length===2?['t2','t2']:['w','t2','t2'];
    boardHTML='<div class="band-head" style="--ic:'+grp.I.c+'"><div class="band-title"><i class="idot" style="background:'+grp.I.c+'" aria-hidden="true"></i>'+
      '<h2 class="band-name">'+esc(grp.I.n)+'</h2><span class="band-sub">'+esc(grp.I.s)+'</span></div>'+
      '<button class="btn sm ghost" data-act="dayfilter" data-k="all">Show all '+GAMES.length+'</button></div>'+
      '<div class="lobby lobby-filt'+(grp.list.length===2?' lobby-filt-2':'')+'">'+grp.list.map((g,i)=>gameTile(g,szs[i]||'t2',done,i)).join('')+'</div>';
  }

  /* interactive 23-segment rainbow progress bar: tap any segment to jump straight to that puzzle */
  const specBar='<div class="lspec" role="group" aria-label="Daily rainbow progress">'+ordered.map(g=>{
    const sc=done[g.id], solved=sc!=null, st=starsFor(sc);
    const tip=g.name+(solved?' · '+'★'.repeat(st)+' '+sc:' · '+DIFFS[dayDiff(playDate,g.id)].n);
    return '<button class="lseg'+(solved?' on':'')+'" data-act="open" data-g="'+g.id+'" data-seg="'+g.id+'" data-intel="'+g.intel+'" style="--c:'+g.c+'" title="'+esc(tip)+'" aria-label="Open '+esc(tip)+'"></button>';
  }).join('')+'</div>';

  return '<h1 class="sr">'+(isToday()?'Today':'Puzzles for '+esc(dateLabel))+'</h1><div class="daybar">'+
      '<button class="dtbtn" data-act="caltoggle" aria-expanded="'+(calOpen?'true':'false')+'"'+(calOpen?' aria-controls="daycal"':'')+' aria-label="'+esc(dateLabel)+', '+(calOpen?'hide':'show')+' activity calendar">'+
        DAY_ICONS.cal+'<span class="dtlbl">'+esc(dateLabel)+'</span><span class="dtchv">'+DAY_ICONS.chev+'</span>'+
      '</button>'+
      '<div class="daymeta">'+
        (isToday()?'':'<button class="btn sm backtoday" data-act="godate" data-d="'+today+'">Today</button>')+
        '<button class="daystars num" data-act="starinfo" aria-label="'+totalStars+' of '+maxStars+' gold stars earned '+(isToday()?'today':'that day')+'">'+DAY_ICONS.star+'<b>'+totalStars+'</b><small>/'+maxStars+'</small></button>'+
        '<span class="daycnt num"><b>'+n+'</b>/'+GAMES.length+'</span>'+
      '</div>'+
    '</div>'+
    (calOpen?calendarHTML():'')+
    specBar+
    heroHTML(next, n, totalStars)+
    filterBarHTML(groups, done, n)+
    boardHTML+
    '<button class="quizrow" data-act="quiz">'+
      '<span class="quizrow-ic" aria-hidden="true">'+DAY_ICONS.quiz+'</span>'+
      '<span class="quizrow-tx">Rate yourself on the eight intelligences</span>'+
      '<span class="quizrow-ar" aria-hidden="true">'+DAY_ICONS.right+'</span>'+
    '</button>'+
    (n>0&&next?'<div style="display:flex;justify-content:center;margin-top:var(--s4)"><button class="btn sm" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share '+(isToday()?'today’s':'this day’s')+' spectrum</button></div>':'')+
    '<p class="dayfoot muted small">Train all 8 intelligences to complete your Daily Spectrum, or solve all '+GAMES.length+' for a Full Rainbow.</p>';
}

function goDate(d){
  const today=todayStr(); if(d>today) d=today;
  if(typeof isDateLocked==='function'&&isDateLocked(d)){
    sfx('tap');
    toast('Past 7 days are free. Join Brainbow Plus for the full 12-month archive.');
    if(typeof openPaywall==='function') openPaywall();
    return;
  }
  playDate=d; calMonth=d.slice(0,7); if(cur!=='daily') setView('daily'); else renderView();
}
