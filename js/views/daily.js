'use strict';
/* --- daily --- */
const MORE_ICONS={
  ranks:'<svg viewBox="0 0 32 32" fill="none" stroke-width="2.4" stroke-linejoin="round"><path d="M10 27h12M16 21v6" stroke="var(--mut)" stroke-linecap="round"/><path d="M8 5h16v6a8 8 0 0 1-16 0z" fill="var(--gold)" stroke="var(--gold)"/><path d="M8 8H5a3 3 0 0 0 3 5M24 8h3a3 3 0 0 1-3 5" stroke="var(--gold)"/></svg>',
  quiz:'<svg viewBox="0 0 32 32" fill="none" stroke-width="2.4" stroke-linecap="round"><rect x="6" y="5" width="20" height="23" rx="4" stroke="var(--accent)"/><path d="M11 12h10M11 17h10M11 22h6" stroke="var(--accent)"/></svg>'
};
function vDaily(){
  const t=freshToday(); const done=t.ids.length;
  const date=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  const next=GAMES.find(g=>!t.ids.includes(g.id))||GAMES[0];
  const order=[next].concat(GAMES.filter(g=>g!==next));
  const spec='<div class="spec" style="width:126px;margin:0" aria-label="'+done+' of '+GAMES.length+' solved">'+
    GAMES.map(g=>'<i class="'+(t.ids.includes(g.id)?'on':'')+'" style="--c:'+INTEL[g.intel].c+'"></i>').join('')+'</div>';
  const tile=(g,wide)=>{ const played=t.ids.includes(g.id);
    return '<button class="ptile'+(wide?' wide':'')+(played?' done':'')+'" style="--c:'+INTEL[g.intel].c+'" data-act="open" data-g="'+g.id+'" aria-label="'+(played?'Replay ':'Play ')+esc(g.name)+(played?', best '+S.best[g.id]:'')+'">'+
      (wide&&!played?'<span class="ptag">Up next</span>':'')+
      (played?'<span class="pbadge num">✓ '+S.best[g.id]+'</span>':'')+
      logoHTML(g.id)+'</button>'; };
  return '<div class="todaybar"><div><div class="eyebrow">'+esc(date)+'</div><div class="vtitle">Today</div></div></div>'+
    '<div class="sect"><div><div class="eyebrow">Today’s puzzles</div><div class="sub">'+done+' of '+GAMES.length+' solved</div></div>'+spec+'</div>'+
    '<div class="diffbar" role="radiogroup" aria-label="Difficulty">'+DIFFS.map((d,i)=>'<button role="radio" aria-checked="'+(i===diffLv())+'" class="dchip'+(i===diffLv()?' on':'')+'" style="--dc:'+d.c+'" data-act="diff" data-k="'+i+'">'+d.n+'</button>').join('')+'</div>'+
    '<div class="ballwrap" id="ballhost"></div>'+
    '<div class="ballcap" id="ballcap" aria-live="polite"></div>'+
    '<p class="muted small" style="text-align:center;margin:4px 0 0">Spin the ball · tap a hexagon to pick it, tap again to play · '+DIFFS[diffLv()].n+(DIFFS[diffLv()].gold>1?' pays '+DIFFS[diffLv()].gold+'× gold':'')+'</p>'+
    '<div class="sect"><span class="eyebrow">More ways to play</span></div>'+
    '<div class="more">'+
      '<button class="mcard tall" data-act="nav" data-v="mind"><span class="mwheel" aria-hidden="true">'+IORDER.map(k=>'<i style="background:'+INTEL[k].c+'"></i>').join('')+'</span>Mind map</button>'+
      '<div class="stack"><button class="mcard" data-act="nav" data-v="live">'+MORE_ICONS.ranks+'Leaderboard</button>'+
      '<button class="mcard" data-act="quiz">'+MORE_ICONS.quiz+'Self-check</button></div>'+
    '</div>'+
    '<p class="muted small" style="text-align:center;margin-top:12px">Each solve earns gold and adds color to your mind profile.</p>';
}
