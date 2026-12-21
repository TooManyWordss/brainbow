'use strict';
/* Word Pairs — tap a word on either side, then tap its partner: same meaning, or opposite meaning */
(function(){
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
  const CFGS=[{n:4,r:[['same',SAME1],['opp',OPP1]],x:0},{n:5,r:[['same',SAME1],['opp',OPP1]],x:0},{n:5,r:[['same',SAME2],['opp',OPP1]],x:1},
    {n:6,r:[['same',SAME2],['opp',OPP2]],x:1},{n:7,r:[['same',SAME2],['opp',OPP2]],x:2}];
  /* words close enough in meaning that two pairs (or a pair and a decoy) from one group would give two fair answers */
  const CLASH=['BRIGHT RADIANT VIVID VIBRANT','NIMBLE AGILE RAPID SWIFT','SHY TIMID HUMBLE MODEST','GLOOMY DISMAL DULL TEDIOUS',
    'EXACT PRECISE SHARP ACUTE CLEAR','STRICT STERN','REFUSE FORBID','DRY ARID DAMP HUMID','RARE SCARCE','BRAVE VALIANT BOLD'];
  const GID=new Map(); CLASH.forEach((g,i)=>g.split(' ').forEach(w=>GID.set(w,i)));

  GEN.pairs=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L]||CFGS[0];
    /* one board a day: the day picks whether it is a "same meaning" or an "opposite" board */
    const idx=(opts&&opts.pickRandom)?rnd(CFG.r.length):(((dayNo()%CFG.r.length)+CFG.r.length)%CFG.r.length);
    const [kind,list]=CFG.r[idx];
    const ps=[], gUsed=new Set();
    for(const p of shuffle(list)){
      if(ps.length>=CFG.n+CFG.x) break;
      const g=p.map(w=>GID.get(w)).filter(x=>x!=null);
      if(g.some(x=>gUsed.has(x))) continue;
      g.forEach(x=>gUsed.add(x)); ps.push(p);
    }
    const used=ps.slice(0,CFG.n), dec=ps.slice(CFG.n).map(p=>p[1]);
    return {kind,left:used.map(p=>p[0]),ans:Object.fromEntries(used.map(p=>[p[0],p[1]])),right:shuffle(used.map(p=>p[1]).concat(dec))};
  };

  IMPL.pairs=function(el,preset){
    const src=(preset&&typeof preset==='object')?preset:GEN.pairs(diffLv());
    const rounds=[{kind:src.kind,left:(src.left||[]).slice(),ans:Object.assign({},src.ans||{}),right:(src.right||[]).slice()}];
  let ri=0,done={},wrong=0,hints=0,total=0,busy=false,sel=null;
  let leftBtns=[],rightBtns=[],leftMap=new Map(),rightMap=new Map(),msgEl=null;
  let badTimer=null,badNodes=[],shakeRaf=0;
  const per=100/rounds.length;

  function clearBad(){
    if(badTimer){ gCancel(badTimer); badTimer=null; }
    if(shakeRaf){ cancelAnimationFrame(shakeRaf); shakeRaf=0; }
    badNodes.forEach(n=>{ if(n&&n.isConnected) n.classList.remove('bad','shake'); });
    badNodes=[];
  }
  gClean(clearBad);

  function setMsg(msg,kind){
    if(!msgEl) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function clearHints(){
    leftBtns.forEach(b=>b.classList.remove('hintglow'));
    rightBtns.forEach(b=>b.classList.remove('hintglow'));
  }
  function syncSel(){
    leftBtns.forEach(b=>{
      const on=!!(sel&&sel.side==='l'&&sel.val===b.dataset.w);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
    rightBtns.forEach(b=>{
      const on=!!(sel&&sel.side==='r'&&sel.val===b.dataset.r);
      b.classList.toggle('sel',on);
      if(!b.disabled) b.setAttribute('aria-pressed',on?'true':'false');
    });
  }
  function buildBoard(){
    pips(ri,rounds.length);
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">'+(R.kind==='same'?'Same':'Opposite')+'</div>'+
      '<div class="pcols"><div class="pcol">'+R.left.map(w=>
        '<button class="tac pleft" data-w="'+w+'" aria-pressed="false"><b>'+w+'</b></button>'
      ).join('')+'</div>'+
      '<div class="pcol">'+R.right.map(w=>
        '<button class="tac pright" data-r="'+w+'" aria-pressed="false">'+w+'</button>'
      ).join('')+'</div></div>'+
      gMsg('')+'</div>';
    leftBtns=[...el.querySelectorAll('.pleft')];
    rightBtns=[...el.querySelectorAll('.pright')];
    leftMap=new Map(leftBtns.map(b=>[b.dataset.w,b]));
    rightMap=new Map(rightBtns.map(b=>[b.dataset.r,b]));
    msgEl=el.querySelector('.gmsg');
  }
  function start(){ clearBad(); done={}; wrong=0; hints=0; busy=false; sel=null; buildBoard(); }

  function patchMatch(l,r){
    const lb=leftMap.get(l), rb=rightMap.get(r);
    if(lb){
      lb.classList.remove('sel','bad','shake','hintglow');
      lb.classList.add('ok');
      lb.disabled=true;
      lb.removeAttribute('aria-pressed');
      lb.setAttribute('aria-label',l+', matched with '+r);
      const sp=document.createElement('span');
      sp.className='pmatch a-pop';
      sp.textContent=r;
      lb.appendChild(sp);
    }
    if(rb){
      rb.classList.remove('sel','bad','shake','hintglow');
      rb.classList.add('gone');
      rb.disabled=true;
      rb.removeAttribute('aria-pressed');
    }
  }

  function tryPair(l,r){
    const R=rounds[ri]; if(busy||done[l]) return;
    clearBad();
    clearHints();
    if(R.ans[l]===r){
      done[l]=r; sfx('good');
      patchMatch(l,r);
      if(Object.keys(done).length===R.left.length){
        busy=true;
        const pts=Math.max(per*.3,per-wrong*per*.12-hints*per*.15); total+=pts;
        setMsg('All matched!','ok');
        gLater(()=>stageClear('Matched!',gPts(pts),()=>{
          ri++; if(ri<rounds.length) start(); else showResult(Math.round(total));
        },480),220);
        return;
      }
      setMsg('','');
    } else {
      wrong++; sfx('bad');
      const lb=leftMap.get(l), rb=rightMap.get(r);
      badNodes=[lb,rb].filter(Boolean);
      badNodes.forEach(n=>{ n.classList.add('bad'); });
      shakeRaf=requestAnimationFrame(()=>{ shakeRaf=0; badNodes.forEach(n=>{ if(n.isConnected) n.classList.add('shake'); }); });
      setMsg('Not a match','bad');
      badTimer=gLater(()=>{ badTimer=null; clearBad(); },360);
    }
  }

  function pickLeft(w){
    if(busy||done[w]) return;
    clearBad();
    clearHints();
    if(sel&&sel.side==='r'){ const rw=sel.val; sel=null; syncSel(); tryPair(w,rw); return; }
    sel=(sel&&sel.side==='l'&&sel.val===w)?null:{side:'l',val:w};
    sfx('tap'); syncSel(); setMsg('','');
  }
  function pickRight(w){
    if(busy||Object.values(done).includes(w)) return;
    clearBad();
    clearHints();
    if(sel&&sel.side==='l'){ const lw=sel.val; sel=null; syncSel(); tryPair(lw,w); return; }
    sel=(sel&&sel.side==='r'&&sel.val===w)?null:{side:'r',val:w};
    sfx('tap'); syncSel(); setMsg('','');
  }

  el.onclick=e=>{
    if(busy||gPaused) return;
    const r=e.target.closest('.pright'), l=e.target.closest('.pleft');
    if(r&&!r.disabled){ pickRight(r.dataset.r); return; }
    if(l&&!l.disabled){ pickLeft(l.dataset.w); }
  };

  function onKey(e){
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Escape'){
      if(sel){ e.preventDefault(); sel=null; sfx('tap'); syncSel(); setMsg('',''); }
      return;
    }
    if(e.key>='1'&&e.key<='9'){
      const idx=+e.key-1, R=rounds[ri];
      if(sel&&sel.side==='l'){
        if(idx<R.right.length&&!Object.values(done).includes(R.right[idx])){ e.preventDefault(); pickRight(R.right[idx]); }
      } else {
        if(idx<R.left.length&&!done[R.left[idx]]){ e.preventDefault(); pickLeft(R.left[idx]); }
      }
      return;
    }
    if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const act=document.activeElement;
      const inL=leftBtns.indexOf(act), inR=rightBtns.indexOf(act);
      const activeL=leftBtns.filter(b=>!b.disabled), activeR=rightBtns.filter(b=>!b.disabled);
      if(!activeL.length&&!activeR.length) return;
      e.preventDefault();
      if(e.key==='ArrowLeft'){
        const list=activeL.length?activeL:activeR;
        const pos=inR>=0?Math.min(Math.max(0,activeR.indexOf(act)),list.length-1):0;
        list[pos].focus({preventScroll:true});
      } else if(e.key==='ArrowRight'){
        const list=activeR.length?activeR:activeL;
        const pos=inL>=0?Math.min(Math.max(0,activeL.indexOf(act)),list.length-1):0;
        list[pos].focus({preventScroll:true});
      } else {
        const list=(inR>=0&&activeR.length)?activeR:(activeL.length?activeL:activeR);
        const curIdx=list.indexOf(act);
        const dir=e.key==='ArrowDown'?1:-1;
        const nextIdx=curIdx<0?0:(curIdx+dir+list.length)%list.length;
        list[nextIdx].focus({preventScroll:true});
      }
    }
  }
  gOn(document,'keydown',onKey);

  gHint(()=>{
    if(busy) return null;
    const R=rounds[ri], l=R.left.find(w=>!done[w]);
    if(!l) return null;
    return ()=>{
      hints++; clearBad(); clearHints(); sel=null; syncSel();
      hintShow(el,l+' goes with '+R.ans[l],'.pleft[data-w="'+l+'"],.pright[data-r="'+R.ans[l]+'"]');
    };
  });
  start();
};
})();
