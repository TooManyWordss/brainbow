'use strict';
/* Word Pairs — drag each word on the right onto its partner: same meaning, or opposite meaning */
IMPL.pairs=function(el){
  const SAME1=[
    ['BIG','LARGE'],['HAPPY','GLAD'],['FAST','QUICK'],['SMALL','TINY'],['BEGIN','START'],
    ['END','FINISH'],['SMART','CLEVER'],['ANGRY','MAD'],['SHUT','CLOSE'],['GIFT','PRESENT'],
    ['COLD','CHILLY'],['SICK','ILL'],['QUIET','SILENT'],['LOUD','NOISY'],['HELP','ASSIST'],
    ['LEAP','JUMP'],['FIX','REPAIR'],['BUY','PURCHASE'],['MAKE','CREATE'],['KEEP','SAVE'],
    ['SAD','GLOOMY'],['SCARED','AFRAID'],['BRAVE','BOLD'],['CLEAN','TIDY'],['DIRTY','MESSY'],
    ['EASY','SIMPLE'],['HARD','TOUGH'],['OLD','AGED'],['NEW','FRESH'],['TRUE','REAL'],
    ['WRONG','FALSE'],['STRANGE','WEIRD'],['NICE','KIND'],['MEAN','CRUEL'],['THIN','SLIM'],
    ['WET','DAMP'],['YELL','SHOUT'],['TRIP','JOURNEY'],['ROAD','PATH'],['STORY','TALE']
  ];
  const SAME2=[
    ['BRAVE','VALIANT'],['CALM','SERENE'],['RARE','SCARCE'],['HONEST','CANDID'],['TIRED','WEARY'],
    ['ODD','PECULIAR'],['HIDE','CONCEAL'],['SHOW','REVEAL'],['RICH','WEALTHY'],['KEEN','EAGER'],
    ['ANCIENT','ARCHAIC'],['FAMOUS','RENOWNED'],['BRIEF','CONCISE'],['BRIGHT','RADIANT'],['CLUMSY','AWKWARD'],
    ['CUNNING','CRAFTY'],['DULL','TEDIOUS'],['FIERCE','FEROCIOUS'],['FRAGILE','DELICATE'],['GLOOMY','DISMAL'],
    ['HUMBLE','MODEST'],['HUGE','COLOSSAL'],['STUBBORN','OBSTINATE'],['LOYAL','FAITHFUL'],['LUCKY','FORTUNATE'],
    ['NIMBLE','AGILE'],['POLITE','COURTEOUS'],['ARROGANT','HAUGHTY'],['RAPID','SWIFT'],['ROUGH','COARSE'],
    ['SHARP','ACUTE'],['SHY','TIMID'],['STRICT','STERN'],['STURDY','ROBUST'],['EXACT','PRECISE'],
    ['VIVID','VIBRANT'],['DRY','ARID'],['DAMP','HUMID'],['ENDLESS','ETERNAL'],['RISKY','PERILOUS']
  ];
  const OPP1=[
    ['HOT','COLD'],['UP','DOWN'],['OPEN','SHUT'],['EARLY','LATE'],['FULL','EMPTY'],
    ['LIGHT','DARK'],['WIN','LOSE'],['ALWAYS','NEVER'],['PUSH','PULL'],['BUY','SELL'],
    ['BIG','SMALL'],['FAST','SLOW'],['HARD','SOFT'],['WET','DRY'],['LOUD','QUIET'],
    ['CLEAN','DIRTY'],['HAPPY','SAD'],['TALL','SHORT'],['OLD','YOUNG'],['STRONG','WEAK'],
    ['RICH','POOR'],['TRUE','FALSE'],['GIVE','TAKE'],['START','STOP'],['IN','OUT'],
    ['LEFT','RIGHT'],['FRONT','BACK'],['FIRST','LAST'],['SWEET','SOUR'],['SHARP','BLUNT'],
    ['SMOOTH','ROUGH'],['WIDE','NARROW'],['DEEP','SHALLOW'],['NEAR','FAR'],['FRESH','STALE'],
    ['LAUGH','CRY'],['LOVE','HATE'],['FRIEND','ENEMY'],['AWAKE','ASLEEP'],['WILD','TAME']
  ];
  const OPP2=[
    ['GENEROUS','STINGY'],['ANCIENT','MODERN'],['EXPAND','SHRINK'],['TIMID','BOLD'],['VAGUE','PRECISE'],
    ['SCARCE','PLENTIFUL'],['ACCEPT','REFUSE'],['HUMBLE','PROUD'],['FRAGILE','STURDY'],['VICTORY','DEFEAT'],
    ['ARRIVE','DEPART'],['ASCEND','DESCEND'],['PRAISE','CONDEMN'],['CALM','FRANTIC'],['CHAOS','ORDER'],
    ['CONCEAL','REVEAL'],['CREATE','DESTROY'],['CRUEL','MERCIFUL'],['ARID','LUSH'],['DULL','VIVID'],
    ['EAGER','RELUCTANT'],['FICTION','REALITY'],['FOE','ALLY'],['GRADUAL','SUDDEN'],['GUILTY','INNOCENT'],
    ['REWARD','PENALTY'],['PROMPT','TARDY'],['TRIVIAL','VITAL'],['INCLUDE','EXCLUDE'],['PERMIT','FORBID'],
    ['WISDOM','FOLLY'],['LENIENT','STRICT'],['LOYAL','FICKLE'],['NOVICE','EXPERT'],['OPAQUE','CLEAR'],
    ['OPTIMIST','PESSIMIST'],['PERMANENT','TEMPORARY'],['PUBLIC','PRIVATE'],['RURAL','URBAN'],['THRIVE','WITHER']
  ];
  /* pairs per round, word lists for each round, extra decoy words on the right */
  const CFG=byDiff([{n:3,r:[['same',SAME1],['opp',OPP1]],x:0},{n:4,r:[['same',SAME1],['opp',OPP1]],x:0},{n:4,r:[['same',SAME2],['opp',OPP1]],x:1},
    {n:5,r:[['same',SAME2],['opp',OPP2]],x:1},{n:6,r:[['same',SAME2],['opp',OPP2],['same',SAME2]],x:2}]);
  const rounds=CFG.r.map(([kind,L])=>{ const ps=shuffle(L).slice(0,CFG.n+CFG.x);
    const used=ps.slice(0,CFG.n), dec=ps.slice(CFG.n).map(p=>p[1]);
    return {kind,left:used.map(p=>p[0]),ans:Object.fromEntries(used.map(p=>[p[0],p[1]])),right:shuffle(used.map(p=>p[1]).concat(dec))}; });
  let ri=0,done={},wrong=0,total=0,busy=false;
  const per=100/rounds.length;
  function start(){ done={}; wrong=0; busy=false; draw(); }
  function draw(msg,kind){
    const R=rounds[ri], placed=Object.values(done);
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,rounds.length)+'<span class="gstat num">'+Object.keys(done).length+'/'+R.left.length+' · '+wrong+' wrong</span></div>'+
      '<div class="ghint">Match words that mean <b>'+(R.kind==='same'?'the same':'the opposite')+'</b>. Drag each word on the right onto its partner, or tap it and then its partner'+(CFG.x?'. Some words have no partner.':'.')+'</div>'+
      '<div class="pcols"><div class="pcol">'+R.left.map(w=>'<div class="pleft'+(done[w]?' ok':'')+'" data-w="'+w+'"'+(done[w]?' aria-label="'+w+', matched with '+done[w]+'"':' role="button" tabindex="0" aria-label="'+w+': put the selected word here"')+'><b>'+w+'</b>'+(done[w]?'<span class="pmatch a-pop">'+done[w]+'</span>':'<span class="pdrop">drop here</span>')+'</div>').join('')+'</div>'+
      '<div class="pcol">'+R.right.map(w=>'<button class="tac pright'+(placed.includes(w)?' gone':' drg')+'" data-r="'+w+'"'+(placed.includes(w)?' disabled':'')+'>'+w+'</button>').join('')+'</div></div>'+
      gMsg(msg,kind)+gBar()+'</div>';
  }
  let sel=null;
  function tryPair(l,r){
    const R=rounds[ri]; if(busy||done[l]) return;
    if(R.ans[l]===r){ done[l]=r; sfx('good');
      if(Object.keys(done).length===R.left.length){ busy=true; const pts=Math.max(per*.3,per-wrong*per*.12); total+=pts; draw('All matched!','ok');
        gLater(()=>stageClear('Matched!','+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),350); return; }
      draw(l+' & '+r,'ok');
    } else { wrong++; sfx('bad'); draw(r+' doesn’t '+(R.kind==='same'?'mean the same as':'mean the opposite of')+' '+l,'bad'); }
  }
  el.onclick=e=>{ if(busy) return;
    const r=e.target.closest('.pright'), l=e.target.closest('.pleft');
    if(r&&!r.disabled){ sel=r.dataset.r; el.querySelectorAll('.pright').forEach(x=>x.classList.toggle('sel',x===r)); sfx('tap'); return; }
    if(l&&sel){ const s=sel; sel=null; tryPair(l.dataset.w,s); }
  };
  /* keyboard: the drop cards act like buttons, so Enter or Space places the selected word */
  el.onkeydown=e=>{ const l=(e.key==='Enter'||e.key===' ')&&e.target.closest('.pleft[role="button"]'); if(l){ e.preventDefault(); l.click(); } };
  gDrag(el,{src:'.pright.drg',drop:'.pleft',onDrop:(d,t)=>{ if(t) tryPair(t.dataset.w,d.r); }});
  gHint(()=>{ if(busy) return null; const R=rounds[ri], l=R.left.find(w=>!done[w]); if(!l) return null;
    return ()=>{ draw(); hintShow(el,l+' goes with '+R.ans[l],'.pleft[data-w="'+l+'"],.pright[data-r="'+R.ans[l]+'"]'); }; });
  start();
};
