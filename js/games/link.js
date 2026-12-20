'use strict';
/* Link Logic — tap the three clues that share a hidden answer, then name it */
IMPL.link=function(el){
  /* puzzle pool: three clue words that all pair with the answer, plus decoys and wrong answers */
  const POOL=[
    {c:[['🐝','BEE'],['♟️','CHESS'],['👑','CROWN']],a:'QUEEN',d:[['🌳','TREE'],['🎸','GUITAR'],['🍞','BREAD']],w:['ROYAL','HONEY','KING','BOARD','GOLD']},
    {c:[['🎬','MOVIE'],['🐠','FISH'],['💥','BURST']],a:'STAR',d:[['🌙','MOON'],['🧀','CHEESE'],['🚲','BIKE']],w:['LIGHT','FIRE','GOLD','SHOW','SEA']},
    {c:[['🎹','PIANO'],['🚪','DOOR'],['🗺️','MAP']],a:'KEY',d:[['👟','SHOE'],['🍌','BANANA'],['☁️','CLOUD']],w:['LOCK','NOTE','CODE','HANDLE','BOARD']},
    {c:[['🧠','BRAIN'],['❄️','SNOW'],['⚡','THUNDER']],a:'STORM',d:[['🍕','PIZZA'],['🦒','GIRAFFE'],['📏','RULER']],w:['RAIN','CLOUD','WIND','FREEZE','POWER']},
    {c:[['☀️','SUN'],['🌙','MOON'],['🕯️','CANDLE']],a:'LIGHT',d:[['🐟','FISH'],['🍩','DONUT'],['🧦','SOCK']],w:['STAR','NIGHT','WAX','SHINE','BEAM']},
    {c:[['🍎','APPLE'],['👪','FAMILY'],['🎄','CHRISTMAS']],a:'TREE',d:[['🚗','CAR'],['🥛','MILK'],['🔔','BELL']],w:['PIE','ROOT','GIFT','JUICE','NAME']},
    {c:[['🌳','TREE'],['💡','LIGHT'],['🐶','DOG']],a:'HOUSE',d:[['🍋','LEMON'],['✏️','PENCIL'],['🧢','CAP']],w:['HOME','BONE','BULB','BARK','LEAF']},
    {c:[['🦶','FOOT'],['🧺','BASKET'],['⛄','SNOW']],a:'BALL',d:[['🪑','CHAIR'],['🦷','TOOTH'],['📮','MAIL']],w:['GAME','SHOE','WHITE','NET','GOAL']},
    {c:[['🏕️','CAMP'],['🎆','WORKS'],['🚒','TRUCK']],a:'FIRE',d:[['🐧','PENGUIN'],['🎂','CAKE'],['🧲','MAGNET']],w:['SMOKE','HEAT','TENT','ENGINE','BURN']},
    {c:[['🍳','COOK'],['📝','NOTE'],['✋','HAND']],a:'BOOK',d:[['🥕','CARROT'],['🎺','TRUMPET'],['🧊','ICE']],w:['PAGE','READ','PEN','CHEF','PAPER']},
    {c:[['📰','NEWS'],['🧻','TOILET'],['🏖️','SAND']],a:'PAPER',d:[['🦁','LION'],['🍇','GRAPE'],['⏰','CLOCK']],w:['PRINT','ROLL','BEACH','STORY','WIPE']},
    {c:[['⌚','WATCH'],['🌭','HOT'],['⬇️','UNDER']],a:'DOG',d:[['🎻','VIOLIN'],['🍓','BERRY'],['🛶','CANOE']],w:['CAT','BARK','PUPPY','TIME','SAUSAGE']},
    {c:[['🍉','MELON'],['⬇️','FALL'],['🛡️','PROOF']],a:'WATER',d:[['🥁','DRUM'],['🧦','SOCK'],['🦓','ZEBRA']],w:['JUICE','RAIN','RIVER','SWEET','SPLASH']},
    {c:[['🐠','FISH'],['🏃','RUSH'],['🏅','MEDAL']],a:'GOLD',d:[['🥦','BROCCOLI'],['🧤','GLOVE'],['🚂','TRAIN']],w:['SILVER','COIN','PRIZE','MINE','SHINE']},
    {c:[['🦋','FLY'],['🥛','MILK'],['🏆','CUP']],a:'BUTTER',d:[['⚓','ANCHOR'],['🌵','CACTUS'],['🎻','VIOLIN']],w:['CREAM','BREAD','TOAST','SWEET','YELLOW']},
    {c:[['❄️','FLAKE'],['🧍','MAN'],['🏂','BOARD']],a:'SNOW',d:[['🥭','MANGO'],['🔑','KEY'],['🐙','OCTOPUS']],w:['ICE','COLD','FROST','WINTER','WHITE']},
    {c:[['🌍','ZONE'],['🪑','TABLE'],['💊','CAPSULE']],a:'TIME',d:[['🐢','TURTLE'],['🧀','CHEESE'],['🥾','BOOT']],w:['CLOCK','HOUR','SPACE','DATE','ALARM']},
    {c:[['🤝','SHAKE'],['👜','BAG'],['🤸','STAND']],a:'HAND',d:[['🍍','PINEAPPLE'],['☁️','CLOUD'],['🦊','FOX']],w:['FINGER','PALM','ARM','GRIP','WAVE']},
    {c:[['🌻','FLOWER'],['🕶️','GLASSES'],['🌅','RISE']],a:'SUN',d:[['🎸','GUITAR'],['🐧','PENGUIN'],['🧁','MUFFIN']],w:['DAY','LIGHT','SHINE','SUMMER','HEAT']},
    {c:[['🥁','BEAT'],['💔','BREAK'],['😣','ACHE']],a:'HEART',d:[['🛶','CANOE'],['🥕','CARROT'],['🧱','BRICK']],w:['LOVE','PULSE','CHEST','SOUL','BLOOD']},
    {c:[['🍦','CREAM'],['🧊','CUBE'],['🏔️','BERG']],a:'ICE',d:[['🦩','FLAMINGO'],['🎺','TRUMPET'],['🌻','DAISY']],w:['SNOW','COLD','FROST','MELT','WATER']},
    {c:[['🥊','BOXING'],['💍','WEDDING'],['🔔','BELL']],a:'RING',d:[['🍉','MELON'],['🚂','TRAIN'],['🌵','CACTUS']],w:['GOLD','ROUND','BAND','FINGER','SOUND']},
    {c:[['🌈','BOW'],['🧥','COAT'],['💧','DROP']],a:'RAIN',d:[['🦁','LION'],['🎹','PIANO'],['🥨','PRETZEL']],w:['STORM','CLOUD','WATER','DRIP','WIND']},
    {c:[['🏫','BOARD'],['🫐','BERRY'],['🕳️','HOLE']],a:'BLACK',d:[['🍌','BANANA'],['⛵','BOAT'],['🦜','PARROT']],w:['DARK','NIGHT','INK','SHADOW','COAL']},
    {c:[['🫐','BERRY'],['🖨️','PRINT'],['🐋','WHALE']],a:'BLUE',d:[['🌮','TACO'],['🥁','DRUM'],['🐪','CAMEL']],w:['OCEAN','SKY','NAVY','WATER','COLOR']},
    {c:[['🏠','HOUSE'],['🍵','TEA'],['👍','THUMB']],a:'GREEN',d:[['🚀','ROCKET'],['🎻','VIOLIN'],['🍕','PIZZA']],w:['LEAF','GRASS','PLANT','GARDEN','MINT']},
    {c:[['🧶','CARPET'],['➕','CROSS'],['🐼','PANDA']],a:'RED',d:[['⏰','CLOCK'],['🥑','AVOCADO'],['⚓','ANCHOR']],w:['ROSE','RUBY','BRIGHT','BLOOD','CRIMSON']},
    {c:[['👣','PRINT'],['🪜','STEP'],['👟','WEAR']],a:'FOOT',d:[['🐙','OCTOPUS'],['🍇','GRAPE'],['🔔','BELL']],w:['SHOE','WALK','TOE','LEG','PATH']},
    {c:[['🎧','PHONES'],['📰','LINE'],['🎀','BAND']],a:'HEAD',d:[['🦀','CRAB'],['🍍','PINEAPPLE'],['🪑','CHAIR']],w:['BRAIN','HAT','EAR','HAIR','CROWN']},
    {c:[['✈️','PLANE'],['⚓','PORT'],['🎒','BAG']],a:'AIR',d:[['🍓','BERRY'],['🐢','TURTLE'],['🕯️','CANDLE']],w:['SKY','WIND','FLIGHT','WING','CLOUD']},
    {c:[['🐚','SHELL'],['🐎','HORSE'],['🍤','FOOD']],a:'SEA',d:[['✏️','PENCIL'],['🦒','GIRAFFE'],['🍩','DONUT']],w:['OCEAN','WAVE','FISH','SALT','BEACH']},
    {c:[['🧁','CAKE'],['🚪','BOARD'],['🍵','TEA']],a:'CUP',d:[['🦅','EAGLE'],['🎸','GUITAR'],['🌋','VOLCANO']],w:['MUG','BOWL','SPOON','DRINK','SAUCER']},
    {c:[['🪥','BRUSH'],['🧴','PASTE'],['🧚','FAIRY']],a:'TOOTH',d:[['🚂','TRAIN'],['🌶️','CHILI'],['🦉','OWL']],w:['SMILE','MOUTH','BITE','WHITE','DENTIST']},
    {c:[['🚪','ROOM'],['⏰','TIME'],['🐞','BUG']],a:'BED',d:[['🍌','BANANA'],['⛵','SAIL'],['🎺','TRUMPET']],w:['SLEEP','PILLOW','NIGHT','SHEET','DREAM']},
    {c:[['🍳','PAN'],['🧀','CHEESE'],['☕','CUP']],a:'CAKE',d:[['🦓','ZEBRA'],['🧭','COMPASS'],['🛶','CANOE']],w:['PIE','SWEET','BAKE','BREAD','FROST']},
    {c:[['🏄','SURF'],['🎯','DART'],['🏫','CHALK']],a:'BOARD',d:[['🍐','PEAR'],['🐧','PENGUIN'],['🕯️','CANDLE']],w:['WOOD','GAME','DECK','TABLE','FLAT']},
    {c:[['🚪','DOOR'],['🐄','COW'],['🏋️','DUMB']],a:'BELL',d:[['🥑','AVOCADO'],['🚀','ROCKET'],['🦊','FOX']],w:['RING','CHIME','SOUND','BRASS','TOWER']},
    {c:[['📬','MAIL'],['🥪','LUNCH'],['🎵','MUSIC']],a:'BOX',d:[['🦒','GIRAFFE'],['🍉','MELON'],['⚓','ANCHOR']],w:['CASE','CRATE','PACK','LID','GIFT']},
    {c:[['🚶','WALK'],['🔦','BEAM'],['🌕','FULL']],a:'MOON',d:[['🌮','TACO'],['🥁','DRUM'],['🥦','BROCCOLI']],w:['STAR','NIGHT','SUN','GLOW','ORBIT']},
    {c:[['🐴','MARE'],['🦉','OWL'],['👗','GOWN']],a:'NIGHT',d:[['🍋','LEMON'],['🚲','BIKE'],['🧲','MAGNET']],w:['DARK','MOON','SLEEP','EVENING','DREAM']},
    {c:[['🏫','CLASS'],['🍄','MUSH'],['💃','BALL']],a:'ROOM',d:[['🦈','SHARK'],['🎺','TRUMPET'],['🌵','CACTUS']],w:['HALL','DOOR','HOUSE','SPACE','FLOOR']},
    {c:[['🏠','HOME'],['🤝','TEAM'],['⏰','CLOCK']],a:'WORK',d:[['🍓','BERRY'],['🦩','FLAMINGO'],['⛵','BOAT']],w:['JOB','TASK','LABOR','CRAFT','DUTY']},
    {c:[['🚀','SPACE'],['🤝','FRIEND'],['🛳️','CRUISE']],a:'SHIP',d:[['🥕','CARROT'],['🎹','PIANO'],['🦉','OWL']],w:['BOAT','SAIL','CREW','SEA','PORT']},
    {c:[['🥚','EGG'],['🌊','SEA'],['🥜','NUT']],a:'SHELL',d:[['🎸','GUITAR'],['🚂','TRAIN'],['🧀','CHEESE']],w:['CRAB','HARD','BEACH','PEARL','COVER']},
    {c:[['😢','TEAR'],['🌧️','RAIN'],['🌿','DEW']],a:'DROP',d:[['🦁','LION'],['🪑','CHAIR'],['🥨','PRETZEL']],w:['FALL','DRIP','WATER','SPLASH','LIQUID']},
    {c:[['📮','POST'],['🚒','FIRE'],['🪨','CAVE']],a:'MAN',d:[['🍍','PINEAPPLE'],['🎻','VIOLIN'],['🐢','TURTLE']],w:['HERO','PERSON','CHIEF','WORKER','CAPTAIN']},
    {c:[['🛞','WHEEL'],['💪','ARM'],['⬆️','HIGH']],a:'CHAIR',d:[['🐙','OCTOPUS'],['🍇','GRAPE'],['⚡','BOLT']],w:['SEAT','STOOL','BENCH','SOFA','DESK']},
    {c:[['⏳','HOUR'],['🕵️','SPY'],['🍷','WINE']],a:'GLASS',d:[['🐪','CAMEL'],['🥁','DRUM'],['🌽','CORN']],w:['CUP','MIRROR','CLEAR','WINDOW','CRYSTAL']},
    {c:[['🛣️','MILE'],['🎂','BIRTH'],['💎','GEM']],a:'STONE',d:[['🦜','PARROT'],['🥐','CROISSANT'],['🛶','CANOE']],w:['ROCK','PEBBLE','MARBLE','HARD','JEWEL']},
    {c:[['🏁','FINISH'],['✈️','AIR'],['👕','CLOTHES']],a:'LINE',d:[['🐸','FROG'],['🍕','PIZZA'],['🧲','MAGNET']],w:['ROPE','WIRE','ROW','TRACK','STRIPE']},
    {c:[['⬆️','HIGH'],['🚇','SUB'],['🥛','MILKY']],a:'WAY',d:[['🦉','OWL'],['🎻','VIOLIN'],['🍋','LEMON']],w:['ROAD','PATH','STREET','TRAIL','ROUTE']},
    {c:[['🎒','PACK'],['🦴','BONE'],['🏡','YARD']],a:'BACK',d:[['🦈','SHARK'],['🎺','TRUMPET'],['🍉','MELON']],w:['FRONT','SIDE','SPINE','REAR','TURN']},
    {c:[['🤨','BROW'],['👁️','LASH'],['⚽','BALL']],a:'EYE',d:[['🚂','TRAIN'],['🥕','CARROT'],['🔔','BELL']],w:['LOOK','SIGHT','FACE','WINK','VISION']},
    {c:[['🪼','JELLY'],['⚔️','SWORD'],['🥇','GOLD']],a:'FISH',d:[['🪑','CHAIR'],['🍌','BANANA'],['⏰','CLOCK']],w:['SHARK','SEA','FIN','SWIM','SCALE']},
    {c:[['🍵','TEA'],['🌸','FLOWER'],['🃏','JACK']],a:'POT',d:[['🦒','GIRAFFE'],['✈️','PLANE'],['🧤','GLOVE']],w:['PAN','JAR','BOWL','KETTLE','CLAY']},
    {c:[['🏠','HOME'],['🎭','PLAY'],['✨','WONDER']],a:'LAND',d:[['🐙','OCTOPUS'],['🧀','CHEESE'],['🥁','DRUM']],w:['WORLD','EARTH','ISLAND','PLACE','GROUND']},
    {c:[['🩹','RUBBER'],['🎸','ROCK'],['👖','WAIST']],a:'BAND',d:[['🥑','AVOCADO'],['🐧','PENGUIN'],['🕯️','CANDLE']],w:['MUSIC','STRAP','RING','GROUP','BELT']},
    {c:[['💧','WATER'],['🪂','FREE'],['🌧️','RAIN']],a:'FALL',d:[['🦓','ZEBRA'],['🎹','PIANO'],['🥨','PRETZEL']],w:['DROP','AUTUMN','SLIP','LEAF','JUMP']},
    {c:[['🃏','WILD'],['📮','POST'],['📋','REPORT']],a:'CARD',d:[['🐢','TURTLE'],['🌽','CORN'],['⚓','ANCHOR']],w:['GAME','DECK','NOTE','TICKET','PAPER']},
    {c:[['📍','ZIP'],['📡','MORSE'],['🍫','BAR']],a:'CODE',d:[['🦩','FLAMINGO'],['🍓','BERRY'],['🛶','CANOE']],w:['KEY','LOCK','SECRET','CIPHER','SIGNAL']},
    {c:[['🦁','LION'],['♟️','CHESS'],['🐍','COBRA']],a:'KING',d:[['🥐','CROISSANT'],['🚲','BIKE'],['🔔','BELL']],w:['QUEEN','CROWN','ROYAL','PRINCE','THRONE']},
    {c:[['🌊','DRIFT'],['🔥','FIRE'],['🌲','RED']],a:'WOOD',d:[['🐙','OCTOPUS'],['🎻','VIOLIN'],['🧀','CHEESE']],w:['TREE','LOG','BARK','FOREST','TIMBER']},
    {c:[['📖','BOOK'],['❓','QUESTION'],['🎂','BIRTH']],a:'MARK',d:[['🐪','CAMEL'],['🍉','MELON'],['🥁','DRUM']],w:['SIGN','SPOT','POINT','CHECK','NOTE']},
    {c:[['🧪','LAB'],['🌧️','RAIN'],['🐻','FUR']],a:'COAT',d:[['🚀','ROCKET'],['🍌','BANANA'],['🎹','PIANO']],w:['JACKET','CLOAK','WARM','WEAR','SLEEVE']}
  ];
  const NR=byDiff([3,3,4,4,5]), ND=byDiff([1,1,2,2,3]), NO=byDiff([3,4,4,6,6]), EMO=diffLv()<=2;
  const rounds=shuffle(POOL).slice(0,NR).map(P=>({
    cards:shuffle(P.c.map(x=>[x[0],x[1],1]).concat(shuffle(P.d).slice(0,ND).map(x=>[x[0],x[1],0]))),
    opts:shuffle([P.a].concat(shuffle(P.w).slice(0,NO-1))), ans:P.a }));
  const LOCKP=Math.round(55/NR), ANSP=Math.round(45/NR), MAXP=NR*(LOCKP+ANSP);
  let ri=0,sel=[],stage=1,total=0,roundPts=0,busy=false,locked=false,picked=null,enter=true;
  let advFn=null,advCanSkip=false,advT1=null,advT2=null;
  function clearAdvance(){
    gCancel(advT1); gCancel(advT2);
    advT1=null; advT2=null; advFn=null; advCanSkip=false;
  }
  function triggerAdvance(){
    if(!advFn) return;
    const fn=advFn;
    clearAdvance();
    fn();
  }
  function waitAdvance(fn,ms){
    clearAdvance();
    advFn=fn; advCanSkip=false;
    const wrap=el.querySelector('.gwrap'); if(wrap) wrap.classList.add('busy');
    advT1=gLater(()=>{ advCanSkip=true; },180);
    advT2=gLater(triggerAdvance,ms||600);
  }
  function card(c){ return (EMO?'<span class="em">'+c[0]+'</span>':'')+'<span class="lw">'+c[1]+'</span>'; }
  function setMsg(msg,kind){
    const m=el.querySelector('.gmsg'); if(!m) return;
    m.className='gmsg'+(kind?' '+kind:'');
    m.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri];
    let h='<div class="gwrap'+(busy?' busy':'')+'">';
    if(stage===1){
      h+='<div class="ghud"><span class="gcue">Pick the 3 linked clues</span><span class="gpill'+(sel.length===3?' gold':'')+'" data-cnt>'+sel.length+' / 3 selected</span></div>';
      if(locked){
        h+='<div class="cards4">'+R.cards.map((c,i)=>{ const s=sel.includes(i);
          const cls=c[2]?(s?' good':' sel'):(s?' bad shake':' decoy');
          return '<div class="tac lcard'+cls+'">'+card(c)+'</div>'; }).join('')+'</div>'+gMsg(msg,kind);
      } else {
        h+='<div class="cards4'+(enter?' a-slide':'')+'">'+R.cards.map((c,i)=>{ const s=sel.includes(i);
          return '<button class="tac lcard'+(s?' sel':'')+'" data-i="'+i+'" aria-pressed="'+(s?'true':'false')+'" aria-label="'+c[1]+'"><span class="lchk" aria-hidden="true"'+(s?'':' hidden')+'>✓</span>'+card(c)+'</button>';
        }).join('')+'</div>'+
          gMsg(msg,kind)+
          '<button class="btn primary" data-r="lockcards"'+(sel.length===3?'':' disabled')+'>Confirm 3</button>';
      }
    } else {
      h+='<div class="cards4 three ltrio a-fade">'+R.cards.filter(c=>c[2]).map(c=>'<div class="tac lcard lchip">'+card(c)+'</div>').join('')+'</div>'+
        '<div class="gcue">What word links all 3?</div>'+
        '<div class="optrow">'+R.opts.map(o=>{ let cls='';
          if(picked){ if(o===R.ans) cls=' good a-pop'; else if(o===picked) cls=' bad shake'; }
          return '<button class="tac opt'+cls+'" data-o="'+o+'"'+(picked?' disabled':'')+'>'+o+'</button>'; }).join('')+'</div>'+gMsg(msg,kind);
    }
    el.innerHTML=h+'</div>'; enter=false;
  }
  function toggle(i){
    const has=sel.includes(i);
    if(!has){
      if(sel.length>=3){ sfx('tap'); setMsg('3 already selected — tap one to swap',''); return; }
      sel.push(i);
    } else {
      sel=sel.filter(x=>x!==i);
    }
    sfx('tap');
    const on=!has;
    const btn=el.querySelector('.lcard[data-i="'+i+'"]');
    if(btn){
      btn.classList.toggle('sel',on);
      btn.setAttribute('aria-pressed',on?'true':'false');
      const chk=btn.querySelector('.lchk'); if(chk) chk.hidden=!on;
    }
    const cnt=el.querySelector('[data-cnt]');
    if(cnt){ cnt.textContent=sel.length+' / 3 selected'; cnt.classList.toggle('gold',sel.length===3); }
    const cf=el.querySelector('[data-r="lockcards"]');
    if(cf) cf.disabled=sel.length!==3;
    setMsg('','');
  }
  function lockCards(){
    if(busy||stage!==1||sel.length!==3) return;
    const R=rounds[ri]; const right=R.cards.every((c,i)=>(c[2]===1)===sel.includes(i));
    roundPts+=right?LOCKP:0; locked=true; busy=true;
    sfx(right?'good':'bad'); draw(right?'Spot on — that’s the trio':'The decoy fooled you',right?'ok':'bad');
    waitAdvance(()=>{ stage=2; locked=false; busy=false; draw(); },600);
  }
  function answer(o){
    if(busy||stage!==2||picked) return;
    const R=rounds[ri]; const right=o===R.ans; picked=o; if(right) roundPts+=ANSP; busy=true;
    sfx(right?'good':'bad');
    el.querySelectorAll('.opt').forEach(b=>{
      b.disabled=true;
      if(b.dataset.o===R.ans) b.classList.add('good','a-pop');
      else if(b.dataset.o===picked) b.classList.add('bad','shake');
    });
    setMsg(right?'Linked! It was '+R.ans:'It was '+R.ans,right?'ok':'bad');
    waitAdvance(nextRound,600);
  }
  function nextRound(){
    clearAdvance();
    total+=roundPts; roundPts=0; ri++; sel=[]; stage=1; locked=false; picked=null; busy=false; enter=true;
    if(ri<rounds.length) draw();
    else showResult(MAXP>0?Math.min(100,Math.round(total*100/MAXP)):0);
  }
  el.onpointerdown=e=>{
    if(gPaused||!busy||!advCanSkip||e.button!==0||!e.isPrimary) return;
    e.preventDefault();
    triggerAdvance();
  };
  el.onclick=e=>{
    if(gPaused) return;
    if(busy){ if(advCanSkip) triggerAdvance(); return; }
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.i!=null && stage===1){ toggle(+b.dataset.i); return; }
    if(b.dataset.r==='lockcards'){ lockCards(); return; }
    if(b.dataset.o) answer(b.dataset.o);
  };
  function onKey(e){
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(advCanSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); triggerAdvance(); }
      return;
    }
    if(e.key>='1'&&e.key<='6'){
      const idx=+e.key-1, R=rounds[ri];
      if(stage===1&&idx<R.cards.length){ e.preventDefault(); toggle(idx); }
      else if(stage===2&&!picked&&idx<R.opts.length){ e.preventDefault(); answer(R.opts[idx]); }
    } else if(e.key==='Enter'&&stage===1&&sel.length===3){
      e.preventDefault(); lockCards();
    }
  }
  gOn(document,'keydown',onKey);
  gHint(()=>{
    if(busy) return null; const R=rounds[ri];
    if(stage===1){
      if(sel.length===3&&R.cards.every((c,i)=>(c[2]===1)===sel.includes(i))){
        return 'All 3 selected are already the linked trio — tap Confirm 3!';
      }
      const ds=R.cards.map((c,i)=>c[2]?-1:i).filter(i=>i>=0);
      return ()=>{ sel=sel.filter(i=>!ds.includes(i)); draw(); hintShow(el,ds.map(i=>R.cards[i][1]).join(' and ')+(ds.length>1?' are decoys':' is the decoy')+' — the other three share the link',ds.map(i=>'[data-i="'+i+'"]').join(',')); };
    }
    if(!picked) return ()=>{ hintShow(el,'The link is '+R.ans,'[data-o="'+R.ans+'"]'); };
    return null;
  });
  draw();
};
