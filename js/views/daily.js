'use strict';
/* --- today (daily): vibrant rainbow mosaic of all 22 games --- */
const fmtDay=(d,o)=>parseDay(d).toLocaleDateString(undefined,o||{weekday:'short',month:'short',day:'numeric'});
const starsFor=sc=>sc==null?0:(sc>=90?3:sc>=60?2:1);

const DAY_ICONS={
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  right:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  star:'<svg class="star-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2c.45 0 .85.24 1.05.64l2.45 4.96 5.48.8c.9.13 1.26 1.24.6 1.88l-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38l-4.96 2.58c-.8.42-1.75-.26-1.6-1.16l.94-5.46-3.96-3.86c-.66-.64-.3-1.75.6-1.88l5.48-.8 2.45-4.96c.2-.4.6-.64 1.05-.64z"/><path class="star-sh" d="M12 12.6l5.62-2.96-3.96 3.86.94 5.46c.15.9-.79 1.58-1.6 1.16L12 18.38V12.6z" fill="#D97700" opacity=".38"/><path class="star-hi" d="M12 3.3l-2.1 4.28-4.72.69 3.4 3.31L12 10.6l.95-5.75L12 3.3z" fill="#FFFDE0" opacity=".78"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  die:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg>',
  share:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>'
};

const CAL_AR=['M15 5l-7 7 7 7','M9 5l7 7-7 7'].map(d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>');

/* Iconic asymmetric rainbow mosaic: w = wide feature banner, t3 = tall showcase card, t2 = chunky square tile. */
/* the board's game order: the up-next puzzle is lifted out into the featured tile, the rest flow through SHAPES */
const LOBBY=['ripple','link','anagram','forge','pairs','tumble','path','locks','catnap','rotate','odd','safari','catch','trail','slip','pipes','globe','loop','chain','stack','plots','spill'];
/* geometric bento on a 3-column grid of short rows. Read in order beside the 2x6 featured tile, each run packs to a flat edge:
   sq 1x2 + tall 1x4 | wide 2x3 + box 1x3 | box + wide | pill 3x2 | post 1x5 + wide + sq + sq | cut 2x4 + sq + sq | box x3 | wide + box | box + wide | box x3
   (24 tiles for 25 games; adding or removing a game means rebalancing this list) */
const SHAPES=['sq','tall','wide','box','box','wide','pill','post','wide','sq','sq','cut','sq','sq','box','box','box','wide','box','box','wide','box','box','box'].map(k=>'b-'+k);
/* a played puzzle's tile turns this slate grey (its wordmark cutouts follow, since they paint with --c) */
const SOLVED_GREY='#3A3650';

let calMonth=null;
let calOpen=false;

/* time left until the next day's puzzles (they change at local midnight), kept current while Today is open */
function nextIn(){ const n=new Date(), m=Math.max(1,Math.ceil((new Date(n.getFullYear(),n.getMonth(),n.getDate()+1)-n)/60000)), h=Math.floor(m/60);
  return h?h+'h '+(m%60)+'m':m+'m'; }
setInterval(()=>{ if(!document.hidden) $$('.nextin').forEach(e=>{ e.textContent=nextIn(); }); },20000);

onAct({
  caltoggle:()=>{ calOpen=!calOpen; sfx('tap'); renderView(); },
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
      ' aria-label="'+esc(fmtDay(ds,{weekday:'long',month:'long',day:'numeric'}))+(lv?', played about '+Math.max(1,mins)+' min':', no play')+(locked?', locked':'')+'">'+d+'</button>';
  }
  return '<section class="card calcard" id="daycal" aria-label="Activity calendar">'+
    '<div class="calnav"><b>'+esc(first.toLocaleDateString(undefined,{month:'short',year:'numeric'}))+'</b>'+
      '<div class="calq">'+quick.map(([l,d])=>{
        const ql=typeof isDateLocked==='function'&&isDateLocked(d);
        return '<button class="qd'+(d===playDate?' on':'')+'" data-act="godate" data-d="'+d+'"'+(ql?' data-locked="1" style="opacity:0.55"':'')+' aria-label="'+{d:'A day',w:'A week',m:'A month',y:'A year'}[l[1]]+' ago'+(ql?', locked':'')+'">'+l+'</button>';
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
  /* no stars any more: a solved game shows only its score */
  return '<span class="ltok" aria-hidden="true"><b class="num">'+sc+'</b></span>';
}

function heroHTML(next, n, totalStars){
  if(!next){
    return '<section class="hero hero-full" aria-label="Full rainbow complete! All '+n+' puzzles solved">'+
      '<div class="hero-kicker"><span class="hero-tag">'+(isToday()?'Full rainbow':'Archive complete')+'</span>'+
        '<span class="hero-cat num">'+n+' / '+n+'</span></div>'+
      '<h2 class="hero-name">All '+n+' puzzles solved!</h2>'+
      '<p class="hero-sub"><span>'+(isToday()?'New puzzles in <span class="nextin num">'+nextIn()+'</span>':'Every puzzle from this day is solved.')+'</span></p>'+
      '<div class="hero-acts">'+
        '<button class="btn hero-mind" data-act="nav" data-v="live">See rankings</button>'+
        '<button class="btn sm hero-rand" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share</button>'+
      '</div>'+
    '</section>';
  }
  return '<section class="hero lt-hero" style="--c:'+next.c+'" aria-label="Up next: '+esc(next.name)+'">'+
    '<div class="hero-kicker"><span class="hero-tag">Up next</span></div>'+
    '<div class="hero-mark" aria-hidden="true">'+wordmarkSVG(next.id,next.name)+'</div>'+
    '<div class="hero-acts">'+
      '<button class="btn hero-play" data-act="open" data-g="'+next.id+'" aria-label="Play '+esc(next.name)+'">Play'+DAY_ICONS.play+'</button>'+
      '<button class="btn sm hero-rand" data-act="open" data-g="?" aria-label="Play a random puzzle">'+DAY_ICONS.die+'</button>'+
    '</div>'+
  '</section>';
}

function gameTile(g, size, done, idx){
  const sc=done[g.id], solved=sc!=null, st=starsFor(sc);
  const label=(solved?'Solved ':'Play ')+g.name+(solved?', score '+sc+'. Tap to play again':'');
  /* staggered cascading delay so a rhythmic wave of white shine glides across the mosaic while idling */
  const sd=((idx||0)*0.28).toFixed(2)+'s';
  return '<button class="lt '+size+(solved?' solved':'')+'" style="--c:'+(solved?SOLVED_GREY:g.c)+';--sd:'+sd+'"'+(solved?' data-lit=""':'')+' data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
    (solved?tileStarsHTML(st,sc):'')+
    '<span class="lt-mark" aria-hidden="true">'+wordmarkSVG(g.id,g.name)+'</span>'+
  '</button>';
}

/* ---------- the Today board is a rainbow: one curved band per game, nested like the arcs of a real rainbow ----------
   Two games per colour (its two shades), red outside to violet inside; past 14 games the colours start again at red. Every band is the same shape and size and the stack simply
   scrolls when it is taller than the screen; on phones the bands run edge to edge. A played puzzle's band goes slate grey. */
/* the rainbow board shows 14 games a day: seven colours, two games each */
const BOARD_MAX=14;
/* Which games are on the board rotates daily, the same for everyone on a date. Every kind of smart that has a puzzle gets at
   least one (the daily bonus needs them all); the other places go to the kinds with the most games waiting. */
const BOARD_SEATS=(()=>{
  const kinds=PLAYABLE.map(k=>({ids:GAMES.filter(g=>g.intel===k).map(g=>g.id),q:1}));
  for(let left=Math.min(BOARD_MAX,GAMES.length)-kinds.length;left>0;left--)
    kinds.filter(k=>k.q<k.ids.length).sort((a,b)=>(a.q+1)/a.ids.length-(b.q+1)/b.ids.length)[0].q++;
  return kinds;
})();
function boardShuffle(a,seed){ a=a.slice(); let s=seed|0; for(let i=a.length-1;i>0;i--){ s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; const j=((t^t>>>14)>>>0)%(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
/* the games on a date's board, in LOBBY order (a deleted game is skipped, a new one joins at the end) */
function dayBoard(date){
  const day=Math.round(Date.parse(date+'T00:00:00Z')/864e5), done=dayDone(date), on=new Set();
  BOARD_SEATS.forEach(({ids,q},k)=>{
    /* deal q games a day from a shuffled deck; the round ends when every game has come up equally often, then reshuffle */
    const n=ids.length; let g=n, r=q; while(r) [g,r]=[r,g%r];
    const len=n/g, round=Math.floor(day/len), deck=boardShuffle(ids,round*31+k*7919), at=(day-round*len)*q;
    const today=Array.from({length:q},(_,i)=>deck[(at+i)%n]);
    /* a game already played that day keeps its place, so past days still show what was solved */
    const extra=ids.filter(id=>done[id]!=null&&!today.includes(id));
    for(let i=today.length-1;i>=0&&extra.length;i--) if(done[today[i]]==null) today[i]=extra.pop();
    today.concat(extra).forEach(id=>on.add(id));
  });
  return LOBBY.concat(GAMES.map(g=>g.id).filter(id=>!LOBBY.includes(id))).filter(id=>on.has(id)).map(id=>GAMES.find(g=>g.id===id));
}
const RAINBOW=['#D92D2D','#A81F2A','#E2631A','#B4480E','#C98A00','#94650A','#1E8637','#13652A',
  '#1A73D8','#1257A8','#4A4FD6','#3238A6','#7A42D8','#5A2DA8'];
/* band geometry in a 360-wide box: the top edge peaks at y=0 and meets the sides at y=RB_S; each band is RB_T thick */
const RB_W=360, RB_S=60, RB_T=92, RB_H=RB_S+RB_T;
const RB_PATH='M0 '+RB_S+'Q'+(RB_W/2)+' '+(-RB_S)+' '+RB_W+' '+RB_S+'V'+RB_H+'Q'+(RB_W/2)+' '+(RB_T-RB_S)+' 0 '+RB_H+'Z';
/* each game on the day's board takes its band's colour as its own colour (g.c), so the game screen, its logo, how-to sheet
   and progress bar all match the band you tapped: two games per colour, red outside to violet inside. The board rotates
   daily, so this runs for the date being shown; games off the board go back to their own colour, kept in g.c0. */
function paintBoard(board){
  GAMES.forEach(g=>{ if(g.c0==null) g.c0=g.c; g.c=g.c0; });
  board.forEach((g,i)=>{ g.c=RAINBOW[i%RAINBOW.length]; });
}
try{ paintBoard(dayBoard(todayStr())); }catch(e){}

function rainbowHTML(list, done){
  const N=list.length;
  const bands=list.map((g,i)=>{
    const sc=done[g.id], solved=sc!=null, st=starsFor(sc);
    const col=solved?SOLVED_GREY:g.c;
    const label=(solved?'Solved ':'Play ')+g.name+(solved?', score '+sc+'. Tap to play again':'');
    return '<button class="rb'+(solved?' solved':'')+'" style="--c:'+col+';z-index:'+(N-i)+'" data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
      '<svg class="rb-arc" viewBox="0 0 '+RB_W+' '+RB_H+'" aria-hidden="true"><path d="'+RB_PATH+'"/></svg>'+
      '<span class="rb-mark" aria-hidden="true">'+wordmarkSVG(g.id,g.name)+'</span>'+
      (solved?tileStarsHTML(st,sc):'')+
    '</button>';
  }).join('');
  return '<div class="rainbow" style="--rbs:'+(RB_S/RB_W*100).toFixed(3)+'%;--rbh:'+(RB_H/RB_W*100).toFixed(3)+'%;--rbt:'+(RB_T/RB_H*100).toFixed(3)+'%">'+bands+'</div>';
}

function vDaily(){
  freshToday();
  const today=todayStr();
  const done=dayDone(playDate);
  const board=(typeof adminAll==='function'&&adminAll())?allGamesBoard():dayBoard(playDate);
  paintBoard(board);
  const n=board.filter(g=>done[g.id]!=null).length;
  const totalStars=board.reduce((a,g)=>a+starsFor(done[g.id]),0);
  const next=board.find(g=>done[g.id]==null)||null;
  const showYear=playDate.slice(0,4)!==today.slice(0,4);
  const dateLabel=fmtDay(playDate, showYear?{weekday:'short',month:'short',day:'numeric',year:'numeric'}:{weekday:'short',month:'short',day:'numeric'});

  /* the up-next puzzle leads the bento as the big featured tile; with everything solved the first game takes that slot */
  /* LOBBY sets the order; a game missing from GAMES (deleted) is skipped, a game missing from LOBBY (new) joins at the end */
  const boardHTML=rainbowHTML(board,done);

  /* the rainbow progress lines were removed: the board itself shows what is left */

  return '<h1 class="sr">'+(isToday()?'Today':'Puzzles for '+esc(dateLabel))+'</h1><div class="daybar">'+
      '<button class="dtbtn" data-act="caltoggle" aria-expanded="'+(calOpen?'true':'false')+'"'+(calOpen?' aria-controls="daycal"':'')+' aria-label="'+esc(dateLabel)+', '+(calOpen?'hide':'show')+' activity calendar">'+
        DAY_ICONS.cal+'<span class="dtlbl">'+esc(dateLabel)+'</span><span class="dtchv">'+DAY_ICONS.chev+'</span>'+
      '</button>'+
      '<div class="daymeta">'+
        (adminAll()?'<button class="btn sm" data-act="nav" data-v="profile" aria-label="Admin view: all '+board.length+' games. Change in Profile">Admin · all '+board.length+'</button>':'')+
        (isToday()?'':'<button class="btn sm backtoday" data-act="godate" data-d="'+today+'">Today</button>')+
        /* today's stars and solved count live on Profile now: the Today screen keeps only the games */
      '</div>'+
    '</div>'+
    (calOpen?calendarHTML():'')+
    (next?'':heroHTML(next, n, totalStars))+
    boardHTML+
    (n>0&&next?'<div style="display:flex;justify-content:center;margin-top:var(--s4)"><button class="btn sm" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share '+(isToday()?'today’s':'this day’s')+' results</button></div>':'')+
    '<p class="dayfoot muted small"><span class="num">'+n+'</span> of <span class="num">'+board.length+'</span> solved'+
      (isToday()&&next?' · New puzzles in <span class="nextin num">'+nextIn()+'</span>':'')+'</p>';
}

function goDate(d){
  const today=todayStr(); if(d>today) d=today;
  if(typeof isDateLocked==='function'&&isDateLocked(d)){
    sfx('tap');
    if(shopMode()==='none') toast('You can go back 7 days');
    else { toast('Past 7 days are free. Join Brainbow Plus for the full 12-month archive.'); openPaywall(); }
    return;
  }
  playDate=d; calMonth=d.slice(0,7);
  if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.ensureDay) DAILY_FEED.ensureDay(d);
  if(cur!=='daily') setView('daily'); else renderView();
}
