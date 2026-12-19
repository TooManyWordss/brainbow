'use strict';
/* Word Pairs — tap a word on either side, then tap its partner: same meaning, or opposite meaning */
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
  /* a word used in one round never comes back in a later round of the same puzzle (Omega reuses a list) */
  const usedW=new Set();
  const rounds=CFG.r.map(([kind,L])=>{ const ps=shuffle(L.filter(p=>!usedW.has(p[0])&&!usedW.has(p[1]))).slice(0,CFG.n+CFG.x); ps.forEach(p=>{ usedW.add(p[0]); usedW.add(p[1]); });
    const used=ps.slice(0,CFG.n), dec=ps.slice(CFG.n).map(p=>p[1]);
    return {kind,left:used.map(p=>p[0]),ans:Object.fromEntries(used.map(p=>[p[0],p[1]])),right:shuffle(used.map(p=>p[1]).concat(dec))}; });
  let ri=0,done={},wrong=0,total=0,busy=false,sel=null,lastMatch=null;
  const per=100/rounds.length;
  function setMsg(msg,kind){
    const m=el.querySelector('.gmsg'); if(!m) return;
    m.className='gmsg'+(kind?' '+kind:'');
    m.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function syncSel(){
    el.querySelectorAll('.pleft').forEach(b=>{
      const on=!!(sel&&sel.side==='l'&&sel.val===b.dataset.w);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
    el.querySelectorAll('.pright').forEach(b=>{
      const on=!!(sel&&sel.side==='r'&&sel.val===b.dataset.r);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
  }
  function start(){ done={}; wrong=0; busy=false; sel=null; lastMatch=null; draw(); }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri], placed=Object.values(done);
    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">'+(R.kind==='same'?'Same':'Opposite')+'</div>'+
      '<div class="pcols"><div class="pcol">'+R.left.map(w=>{
        const ok=!!done[w], on=!!(sel&&sel.side==='l'&&sel.val===w);
        return '<button class="tac pleft'+(ok?' ok':'')+(on?' sel':'')+'" data-w="'+w+'"'+(ok?' disabled aria-label="'+w+', matched with '+done[w]+'"':' aria-pressed="'+(on?'true':'false')+'"')+'><b>'+w+'</b>'+(ok?'<span class="pmatch'+(lastMatch===w?' a-pop':'')+'">'+done[w]+'</span>':'')+'</button>';
      }).join('')+'</div>'+
      '<div class="pcol">'+R.right.map(w=>{
        const gone=placed.includes(w), on=!!(sel&&sel.side==='r'&&sel.val===w);
        return '<button class="tac pright'+(gone?' gone':'')+(on?' sel':'')+'" data-r="'+w+'"'+(gone?' disabled':' aria-pressed="'+(on?'true':'false')+'"')+'>'+w+'</button>';
      }).join('')+'</div></div>'+
      gMsg(msg,kind)+'</div>';
  }
  function tryPair(l,r){
    const R=rounds[ri]; if(busy||done[l]) return;
    if(R.ans[l]===r){ done[l]=r; lastMatch=l; sfx('good');
      if(Object.keys(done).length===R.left.length){ busy=true; const pts=Math.max(per*.3,per-wrong*per*.12); total+=pts; draw('All matched!','ok');
        gLater(()=>stageClear('Matched!','+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),350); return; }
      draw();
    } else {
      wrong++; sfx('bad');
      const lb=el.querySelector('.pleft[data-w="'+l+'"]'), rb=el.querySelector('.pright[data-r="'+r+'"]');
      [lb,rb].forEach(n=>{ if(!n) return; n.classList.remove('bad','shake'); void n.offsetWidth; n.classList.add('bad','shake'); });
      setMsg('Not a match','bad');
      gLater(()=>{ [lb,rb].forEach(n=>{ if(n&&n.isConnected) n.classList.remove('bad','shake'); }); },380);
    }
  }
  el.onclick=e=>{ if(busy) return;
    const r=e.target.closest('.pright'), l=e.target.closest('.pleft');
    if(r&&!r.disabled){
      const w=r.dataset.r;
      if(sel&&sel.side==='l'){ const lw=sel.val; sel=null; syncSel(); tryPair(lw,w); return; }
      sel=(sel&&sel.side==='r'&&sel.val===w)?null:{side:'r',val:w};
      sfx('tap'); syncSel(); setMsg('',''); return;
    }
    if(l&&!l.disabled){
      const w=l.dataset.w;
      if(sel&&sel.side==='r'){ const rw=sel.val; sel=null; syncSel(); tryPair(w,rw); return; }
      sel=(sel&&sel.side==='l'&&sel.val===w)?null:{side:'l',val:w};
      sfx('tap'); syncSel(); setMsg('','');
    }
  };
  gHint(()=>{ if(busy) return null; const R=rounds[ri], l=R.left.find(w=>!done[w]); if(!l) return null;
    return ()=>{ sel=null; lastMatch=null; draw(); hintShow(el,l+' goes with '+R.ans[l],'.pleft[data-w="'+l+'"],.pright[data-r="'+R.ans[l]+'"]'); }; });
  start();
};
