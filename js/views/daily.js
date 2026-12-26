'use strict';
/* --- today (daily): the date in the header, the calendar, and the day's puzzles as a rainbow --- */
const fmtDay=(d,o)=>parseDay(d).toLocaleDateString(undefined,o||{weekday:'short',month:'short',day:'numeric'});

const DAY_ICONS={
  chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>'
};

const CAL_AR=['M15 5l-7 7 7 7','M9 5l7 7-7 7'].map(d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>');

/* the board's game order */
const LOBBY=['ripple','link','anagram','forge','pairs','tumble','path','locks','catnap','rotate','odd','safari','catch','trail','slip','pipes','globe','loop','chain','stack','plots','spill','sour','bee','hue'];
/* a played puzzle's band turns this slate grey (its wordmark cutouts follow, since they paint with --c) */
const SOLVED_GREY='#3A3650';

let calMonth=null;
let calOpen=false;
/* Today lists the day's 14, or every game with those 14 first; it goes back to the 14 when the app is reopened */
let showAll=false;

/* time left until the next day's puzzles (they change at local midnight), kept current while Today is open */
function nextIn(){ const n=new Date(), m=Math.max(1,Math.ceil((new Date(n.getFullYear(),n.getMonth(),n.getDate()+1)-n)/60000)), h=Math.floor(m/60);
  return h?h+'h '+(m%60)+'m':m+'m'; }
setInterval(()=>{ if(!document.hidden) $$('.nextin').forEach(e=>{ e.textContent=nextIn(); }); },20000);

onAct({
  dayview:d=>{
    const all=d.k==='all'; if(all===showAll) return;
    showAll=all; sfx('tap'); renderView(); MOTION.day();
    const b=$('.dayview [data-k="'+d.k+'"]'); if(b) b.focus({preventScroll:true});
  },
  /* opening the calendar or changing its month only touches the calendar: the games below are moved, never redrawn */
  caltoggle:()=>{ calOpen=!calOpen; sfx('tap'); paintDateBtn(); MOTION.calendar(calOpen?calendarHTML():''); },
  calm:d=>{
    const k=Number(d.k); calMonth=addMonths(calMonth+'-01',k).slice(0,7); sfx('tap');
    const had=document.activeElement&&document.activeElement.closest('#daycal'); MOTION.month(calendarHTML(),k);
    /* an arrow that had the focus keeps it, or passes it to its neighbour when there is no further month */
    if(!had) return; const b=$('#daycal .ar[data-k="'+k+'"]:not(:disabled)')||$('#daycal .ar:not(:disabled)'); if(b) b.focus({preventScroll:true});
  },
});

function heatLv(d){ const m=dayMinutes(d); return m<=0?0:m<5?1:m<15?2:m<30?3:4; }

function calendarHTML(){
  const today=todayStr(); if(!calMonth) calMonth=playDate.slice(0,7);
  const [y,m]=calMonth.split('-').map(Number), first=new Date(y,m-1,1), nd=new Date(y,m,0).getDate(), lead=(first.getDay()+6)%7;
  const minMonth=addMonths(today,-12).slice(0,7), canBack=calMonth>minMonth, canFwd=calMonth<today.slice(0,7);
  let cells=''; for(let i=0;i<lead;i++) cells+='<span aria-hidden="true"></span>';
  for(let d=1;d<=nd;d++){
    const ds=calMonth+'-'+String(d).padStart(2,'0'), fut=ds>today, lv=fut?0:heatLv(ds), mins=Math.round(dayMinutes(ds));
    const locked=!fut&&typeof isDateLocked==='function'&&isDateLocked(ds);
    cells+='<button class="hday h'+lv+(ds===today?' today':'')+(ds===playDate?' on':'')+'" data-act="godate" data-d="'+ds+'"'+(fut?' disabled':'')+(locked?' data-locked="1"':'')+
      ' aria-label="'+esc(fmtDay(ds,{weekday:'long',month:'long',day:'numeric'}))+(lv?', played about '+Math.max(1,mins)+' min':', no play')+(locked?', locked':'')+'">'+d+'</button>';
  }
  return '<section class="card calcard" id="daycal" aria-label="Activity calendar">'+
    '<div class="calnav"><b>'+esc(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))+'</b>'+
      '<div class="cala">'+
        '<button class="ar" data-act="calm" data-k="-1" aria-label="Previous month"'+(canBack?'':' disabled')+'>'+CAL_AR[0]+'</button>'+
        '<button class="ar" data-act="calm" data-k="1" aria-label="Next month"'+(canFwd?'':' disabled')+'>'+CAL_AR[1]+'</button>'+
      '</div>'+
    '</div>'+
    '<div class="heat">'+['M','T','W','T','F','S','S'].map(x=>'<span class="cdw" aria-hidden="true">'+x+'</span>').join('')+cells+'</div>'+
    '<div class="hlegend" aria-hidden="true"><span>Less play</span><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>More</span></div>'+
  '</section>';
}

/* every puzzle of the day solved: the day's total, and the way on to Ranks */
function dayDoneHTML(board, done){
  const pts=board.reduce((a,g)=>a+(done[g.id]||0),0);
  return '<section class="daydone"><h2>All '+board.length+' solved</h2>'+
    '<p><b class="num">'+pts.toLocaleString()+'</b> points'+(isToday()?' · New puzzles in <span class="nextin num">'+nextIn()+'</span>':'')+'</p>'+
    '<div class="btns"><button class="btn primary" data-act="nav" data-v="live">See Ranks</button>'+
      '<button class="btn" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share</button></div></section>';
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
/* Up to this date the only way to have played a game was to find it on the board, so one that the rotation no longer deals
   still belongs there. Later days have the All view: a game played from it must not push one of the day's 14 off. */
const SWAP_UNTIL='2026-12-26';
/* the games on a date's board, in LOBBY order (a deleted game is skipped, a new one joins at the end) */
function dayBoard(date){ return dealBoard(date,date<=SWAP_UNTIL?dayDone(date):{}); }
/* Ranks only counts the games the rotation deals (the server checks the same list) */
const isRanked=(date,id)=>dealBoard(date,{}).some(g=>g.id===id);
function dealBoard(date,done){
  const day=Math.round(Date.parse(date+'T00:00:00Z')/864e5), on=new Set();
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
    const sc=done[g.id], solved=sc!=null;
    const col=solved?SOLVED_GREY:g.c;
    const label=(solved?'Solved ':'Play ')+g.name+(solved?', score '+sc+'. Tap to play again':'');
    return '<button class="rb'+(solved?' solved':'')+'" style="--c:'+col+';z-index:'+(N-i)+'" data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
      '<svg class="rb-arc" viewBox="0 0 '+RB_W+' '+RB_H+'" aria-hidden="true"><path d="'+RB_PATH+'"/></svg>'+
      '<span class="rb-mark" aria-hidden="true">'+wordmarkSVG(g.id,g.name)+'</span>'+
      (solved?'<span class="ltok" aria-hidden="true"><b class="num">'+sc+'</b></span>':'')+
    '</button>';
  }).join('');
  return '<div class="rainbow" style="--rbs:'+(RB_S/RB_W*100).toFixed(3)+'%;--rbh:'+(RB_H/RB_W*100).toFixed(3)+'%;--rbt:'+(RB_T/RB_H*100).toFixed(3)+'%">'+bands+'</div>';
}

/* the All view: every game as a small tile, the day's own games first, so the whole list is a short scroll */
function gridHTML(board, more, done){
  const tiles=list=>'<div class="ggrid">'+list.map(g=>{
    const sc=done[g.id], solved=sc!=null;
    const label=(solved?'Solved ':'Play ')+g.name+(solved?', score '+sc+'. Tap to play again':'');
    return '<button class="gt'+(solved?' solved':'')+'" style="--c:'+(solved?SOLVED_GREY:g.c)+'" data-act="open" data-g="'+g.id+'" aria-label="'+esc(label)+'">'+
      '<span class="rb-mark" aria-hidden="true">'+wordmarkSVG(g.id,g.name)+'</span>'+
      (solved?'<span class="ltok" aria-hidden="true"><b class="num">'+sc+'</b></span>':'')+
    '</button>';
  }).join('')+'</div>';
  return '<section class="ggroup"><h2>'+(isToday()?'Today’s ':'That day’s ')+board.length+'</h2><p class="muted small">These count for Ranks.</p>'+tiles(board)+'</section>'+
    '<section class="ggroup"><h2>More games</h2><p class="muted small">Play these for gold and practice. They don’t count for Ranks.</p>'+tiles(more)+'</section>';
}

/* the date sits in the header row, across from the wordmark (router.js puts it there); tapping it opens the calendar */
function dateBarHTML(){
  const today=todayStr(), o={weekday:'short',month:'short',day:'numeric'};
  if(playDate.slice(0,4)!==today.slice(0,4)) o.year='numeric';
  const label=fmtDay(playDate,o);
  return (isToday()?'':'<button class="btn sm" data-act="godate" data-d="'+today+'">Today</button>')+
    '<button class="dtbtn" data-act="caltoggle" aria-expanded="'+calOpen+'"'+(calOpen?' aria-controls="daycal"':'')+' aria-label="'+esc(calBtnLabel(label))+'">'+
      '<span class="dtlbl">'+esc(label)+'</span><span class="dtchv">'+DAY_ICONS.chev+'</span></button>';
}
const calBtnLabel=label=>label+', '+(calOpen?'hide':'show')+' activity calendar';
/* the date button's state follows the calendar without redrawing the header */
function paintDateBtn(){
  const b=$('.dtbtn'); if(!b) return;
  b.setAttribute('aria-expanded',calOpen); b.setAttribute('aria-label',calBtnLabel(b.textContent));
  if(calOpen) b.setAttribute('aria-controls','daycal'); else b.removeAttribute('aria-controls');
}

function vDaily(){
  freshToday();
  const done=dayDone(playDate), all=typeof adminAll==='function'&&adminAll();
  const board=all?allGamesBoard():dayBoard(playDate);
  const more=showAll&&!all?allGamesBoard().filter(g=>!board.includes(g)):[];
  paintBoard(board.concat(more));
  const n=board.filter(g=>done[g.id]!=null).length, full=n===board.length;
  /* today's solved count and streak live on Profile: this screen keeps only the games */
  return '<h1 class="sr">'+(isToday()?'Today':'Puzzles for '+esc(fmtDay(playDate)))+'</h1>'+
    (all?'<div class="daybar"><button class="btn sm" data-act="nav" data-v="profile" aria-label="Admin view: all '+board.length+' games. Change in Profile">Admin · all '+board.length+'</button></div>':'')+
    /* the calendar's place, and everything below it as one piece, so opening it moves a single layer (MOTION.calendar) */
    (all?'':'<div class="seg dayview" role="group" aria-label="Games to show">'+[['day',(isToday()?'Today’s ':'That day’s ')+board.length],['all','All '+GAMES.length+' games']].map(([k,t])=>
      '<button class="'+((k==='all')===showAll?'on':'')+'" data-act="dayview" data-k="'+k+'" aria-pressed="'+((k==='all')===showAll)+'">'+t+'</button>').join('')+'</div>')+
    '<div class="calslot">'+(calOpen?calendarHTML():'')+'</div><div class="dayboard">'+
    (full?dayDoneHTML(board,done):'')+
    (more.length?gridHTML(board,more,done):rainbowHTML(board,done))+
    (n>0&&!full?'<div class="dayshare"><button class="btn sm" data-act="sharedaily" aria-label="Share your daily summary">'+DAY_ICONS.share+'Share '+(isToday()?'today’s':'this day’s')+' results</button></div>':'')+
    (full?'':'<p class="dayfoot muted small"><span class="num">'+n+'</span> of <span class="num">'+board.length+'</span> solved'+
      (isToday()?' · New puzzles in <span class="nextin num">'+nextIn()+'</span>':'')+'</p>')+'</div>';
}

function goDate(d){
  const today=todayStr(); if(d>today) d=today; sfx('tap');
  if(typeof isDateLocked==='function'&&isDateLocked(d)){
    if(shopMode()==='none') toast('You can go back 7 days');
    else { toast('Past 7 days are free. Join Brainbow Plus for the full 12-month archive.'); openPaywall(); }
    return;
  }
  playDate=d; calMonth=d.slice(0,7);
  if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.ensureDay) DAILY_FEED.ensureDay(d);
  if(cur!=='daily') setView('daily'); else { renderView(); MOTION.day(); }
}
