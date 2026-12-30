'use strict';
/* Link Logic — three of the cards all pair with one hidden word. Find them among the decoys; the word is shown at the end. */
let linkRival;
(function(){
  /* answer: its three clues (with a picture for Easy) | lookalike decoys: they fit the clues' theme but do not pair with the answer */
  const POOL=('QUEEN:🐝BEE ♟️CHESS 👑CROWN|HIVE PAWN ROOK THRONE STING JEWEL PALACE;STAR:🎬MOVIE 🐠FISH 💥BURST|ACTOR BUBBLE POPCORN TICKET POND CAMERA HOOK;'+
    'KEY:🎹PIANO 🚪DOOR 🗺️MAP|ROAD TUNE WINDOW ORGAN FLOOR LEGEND ATLAS;STORM:🧠BRAIN ❄️SNOW ⚡THUNDER|THOUGHT SLEET FROST SKULL PUDDLE MIND UMBRELLA;'+
    'LIGHT:☀️SUN 🌙MOON 🕯️CANDLE|WAX ORBIT TIDE WICK HEAT FLAME PLANET;TREE:🍎APPLE 👪FAMILY 🎄CHRISTMAS|COUSIN GIFT SANTA UNCLE JUICE REINDEER CORE;'+
    'HOUSE:🌳TREE 💡LIGHT 🐶DOG|BARK LEAF BULB PUPPY SWITCH TAIL BRANCH;BALL:🦶FOOT 🧺BASKET ⛄SNOW|TOE WICKER SLED ANKLE PICNIC HEEL ICICLE;'+
    'FIRE:🏕️CAMP 🎆WORKS 🚒TRUCK|TENT LORRY FACTORY HIKE OFFICE ROAD TRAILER;BOOK:🍳COOK 📝NOTE ✋HAND|CHEF FINGER LETTER OVEN PALM MEMO WRIST;'+
    'PAPER:📰NEWS 🧻TOILET 🏖️SAND|STORY BEACH SINK DESERT FLUSH SOAP DUNE;DOG:⌚WATCH 🌭HOT ⬇️UNDER|WARM BELOW COLD TIME BENEATH STRAP ALARM;'+
    'WATER:🍉MELON 🍂FALL 🛡️PROOF|AUTUMN EVIDENCE TUMBLE THEORY TRIP HONEYDEW OCTOBER;GOLD:🐠FISH 🏃RUSH 🏅MEDAL|HURRY BADGE HOOK WINNER QUICK PODIUM SCALE;'+
    'BUTTER:🦋FLY 🥛MILK 🏆CUP|WING SAUCER MOTH COW TROPHY SPOON BUZZ;SNOW:❄️FLAKE 🧍MAN 🏂BOARD|CEREAL WOMAN CHESS PLANK LADY CHIP OAK;'+
    'TIME:🌍ZONE 🪑TABLE 💊CAPSULE|AREA DESK PILL CHAIR SECTOR ROCKET BENCH;HAND:🤝SHAKE 👜BAG 🧍STAND|TREMBLE PURSE SIT RATTLE WALLET LEAN SUITCASE;'+
    'SUN:🌻FLOWER 🕶️GLASSES 🌅RISE|PETAL LENSES YEAST VASE STEM LADDER THORN;HEART:🥁BEAT 💔BREAK 😣ACHE|RHYTHM SNAP BRUISE SHATTER DRUM FEVER TEMPO;'+
    'ICE:🍦CREAM 🧊CUBE 🏔️BERG|DICE TITANIC WHIP SQUARE LOTION ISLAND ROOT;RING:🥊BOXING 💍WEDDING 🔔BELL|PUNCH BRIDE CHURCH VEIL GROOM REFEREE KNOCKOUT;'+
    'RAIN:🎀BOW 🧥COAT 💧DROP|ARROW PARKA ZIP SPILL RIBBON BUTTON KNOT;BLACK:🏫BOARD 🫐BERRY 🕳️HOLE|SCHOOL FRUIT TUNNEL PLANK DIG STRAW LESSON;'+
    'BLUE:🫐BERRY 🖨️PRINT 🐋WHALE|TYPE STAMP JAM SPOUT PLANKTON STENCIL HARPOON;GREEN:🏠HOUSE 🍵TEA 👍THUMB|HOTEL COFFEE NAIL VILLA MUG PALM CABIN;'+
    'RED:🧶CARPET ➕CROSS 🐼PANDA|RUG BAMBOO MAT TICK ZOO FLOOR ANGRY;FOOT:🖨️PRINT 🪜STEP 👕WEAR|INK STAIR CLOTHES LADDER SHIRT LEAP NEWSPAPER;'+
    'HEAD:🎧PHONES 📏LINE 🎸BAND|CALL QUEUE ORCHESTRA TEXT ROPE ELASTIC STRING;AIR:✈️PLANE ⚓PORT 🎒BAG|GLIDER HARBOR PURSE DOCK LUGGAGE RUNWAY SACK;'+
    'SEA:🥚SHELL 🐎HORSE 🍤FOOD|YOLK SADDLE MEAL PONY NUT DINNER STABLE;CUP:🧁CAKE 🪵BOARD 🍵TEA|ICING PLANK KETTLE CANDLE SLICE SHELF LEAF;'+
    'TOOTH:🪥BRUSH 🧴PASTE 🧚FAIRY|GLUE WAND PAINT ELF HAIR WINGS BROOM;BED:🚪ROOM ⏰TIME 🐞BUG|HALL CLOCK ANT HOUR INSECT DOOR MINUTE;'+
    'CAKE:🍳PAN 🧀CHEESE ☕CUP|POT MOUSE CRACKER SKILLET SAUCER GOAT GRATER;BOARD:🏄SURF 🎯DART 🖍️CHALK|WAVE ARROW TEACHER TARGET OCEAN ERASER BULLSEYE;'+
    'BELL:🚪DOOR 🐄COW 🏋️DUMB|KNOB FARM MILK SILLY HANDLE CLEVER GYM;BOX:📬MAIL 🥪LUNCH 🎵MUSIC|STAMP DINNER ENVELOPE SOUP MELODY NOON ADDRESS;'+
    'MOON:🚶WALK 🔦BEAM 🥛FULL|STROLL LASER EMPTY JOG RAY PARTIAL HIKE;NIGHT:🐴MARE 🦉OWL 👗GOWN|FOAL CROW STALLION VEIL SILK FEATHER TUXEDO;'+
    'ROOM:🏫CLASS 🥣MUSH 💃BALL|LESSON TOAD DANCER FUNGUS WALTZ PUPIL STEW;WORK:🏠HOME 🤝TEAM ⏰CLOCK|GARDEN PLAYER ALARM COACH TICK MATCH DIAL;'+
    'SHIP:🚀SPACE 🤝FRIEND 🛳️CRUISE|PLANET BUDDY HOLIDAY ORBIT PAL ASTRONAUT TOUR;SHELL:🥚EGG 🌊SEA 🥜NUT|OMELET ALMOND TIDE ACORN BACON SQUIRREL WHISK;'+
    'DROP:😢TEAR 🌧️RAIN 🌿DEW|CRY PUDDLE GRASS SOB MORNING MIST DRIZZLE;MAN:📮POST 🚒FIRE 🪨CAVE|ENVELOPE STAMP BOULDER SMOKE PARCEL FLAME DEN;'+
    'CHAIR:🛞WHEEL 💪ARM ⬆️HIGH|TIRE LEG SHOULDER ELBOW SPOKE TALL AXLE;GLASS:⏳HOUR 🕵️SPY 🍷WINE|MINUTE AGENT GRAPE SECRET DAY CORK MONTH;'+
    'STONE:🛣️MILE 🎂BIRTH 💎GEM|JOURNEY METER PARTY BABY INCH CRADLE BALLOON;LINE:🏁FINISH ✈️AIR 👕CLOTHES|WIN CLOUD SHIRT RACE TROUSERS IRON MEDAL;'+
    'WAY:⬆️HIGH 🚇SUB 🥛MILKY|TALL CEREAL CREAMY SANDWICH TUNNEL GALAXY CHOCOLATE;BACK:🎒PACK 🦴BONE 🏡YARD|SKELETON LAWN PARCEL RIB METER WOLF SKULL;'+
    'EYE:🤨BROW 😉LASH ⚽BALL|FOREHEAD NOSE GOAL PITCH CHEEK TENNIS WHIP;FISH:🍓JELLY ⚔️SWORD 🥇GOLD|TOAST SHIELD BRONZE JAM KNIGHT PUDDING TREASURE;'+
    'POT:🍵TEA 🌸FLOWER 🃏JACK|SUGAR CARD VASE LEAF PUMPKIN PETAL MUG;LAND:🏠HOME 🎭PLAY ✨WONDER|THEATER MAGIC ROOF STAGE SURPRISE PUPPET ADDRESS;'+
    'BAND:🩹RUBBER 🪨ROCK 👖WAIST|TIRE PEBBLE TROUSERS ERASER HIP CLIFF SHIRT;FALL:💧WATER 🪂FREE 🌧️RAIN|RIVER CLOUD COUPON PUDDLE CAGE THIRST TICKET;'+
    'CARD:🃏WILD 📮POST 📋REPORT|FOREST LETTER NEWSPAPER TIGER JUNGLE HEADLINE STAMP;CODE:📍ZIP 📡MORSE 🍫BAR|ZIPPER TELEGRAPH CHOCOLATE BUTTON CANDY FASTENER PUB;'+
    'KING:🦁LION ♟️CHESS 🐍COBRA|PANTHER PAWN MANE VIPER ROAR VENOM PRIDE;WOOD:🌊DRIFT 🔥FIRE 🌲RED|SCARLET SMOKE SLED RIVER TOMATO FLAME FLOAT;'+
    'MARK:📖BOOK ❓QUESTION 🎂BIRTH|NOVEL ANSWER PARTY LIBRARY CRADLE BALLOON RIDDLE;COAT:🧪LAB 🌧️RAIN 🐻FUR|MOUSE PUDDLE SCIENCE BEAR MICROSCOPE UMBRELLA BEAKER')
    .split(';').map(s=>{ const [a,rest]=s.split(':'), [c,d]=rest.split('|'); return {a,c:c.split(' ').map(x=>{ const k=x.search(/[A-Z]/); return [x.slice(0,k),x.slice(k)]; }),d:d.split(' ')}; });
  /* decoys from nowhere near the theme, and the few that would pair with an answer after all */
  const PLAIN=('🎸GUITAR 🍌BANANA 🍕PIZZA 🦒GIRAFFE 🍩DONUT 🧦SOCK 🍋LEMON ✏️PENCIL 🐧PENGUIN 🧲MAGNET 🥕CARROT 🎺TRUMPET 🦁LION 🍇GRAPE 🎻VIOLIN 🛶CANOE 🦓ZEBRA 🥦BROCCOLI 🧤GLOVE 🌵CACTUS '+
    '🥭MANGO 🐙OCTOPUS 🐢TURTLE 🍍PINEAPPLE 🦩FLAMINGO 🥨PRETZEL 🦜PARROT 🌮TACO 🐪CAMEL 🥑AVOCADO 🌋VOLCANO 🧭COMPASS 🍐PEAR 🥐CROISSANT 🐸FROG').split(' ').map(x=>{ const k=x.search(/[A-Z]/); return [x.slice(0,k),x.slice(k)]; });
  const AVOID={TREE:'FROG LEMON BANANA PEAR MANGO AVOCADO',GREEN:'TURTLE GRAPE FROG',SEA:'TURTLE LION',PAPER:'LION',CAKE:'BANANA CARROT LEMON PINEAPPLE MANGO DONUT',BOARD:'PIZZA',RED:'GRAPE LION',WATER:'LEMON',
    BLUE:'PARROT PENGUIN',SHELL:'TACO TURTLE',HEART:'LION',KING:'PENGUIN LION',FISH:'PARROT LION TACO FROG',AIR:'GUITAR',DROP:'LEMON',RING:'DONUT',FOOT:'SOCK',BOX:'PIZZA GLOVE',HOUSE:'LION',TOOTH:'LION',STAR:'GUITAR',LIGHT:'VOLCANO'};
  /* rounds, cards on the table, how many of the decoys are lookalikes */
  const CFGS=[{r:1,n:5,near:0},{r:1,n:5,near:1},{r:1,n:6,near:3},{r:1,n:7,near:4},{r:1,n:8,near:5}];

  /* another word that three of the cards go with, besides the answer and its own three; '' when the puzzle has one solution */
  linkRival=function(answer,cards){
    const hits=new Map(), own=cards.filter(c=>c.ok).map(c=>c.w);
    for(const c of cards) for(const w of new Set([...WORD_DICT.nextOf(c.w),...WORD_DICT.prevOf(c.w)])) hits.set(w,(hits.get(w)||[]).concat(c.w));
    for(const [w,cs] of hits) if(cs.length>=3&&w!==answer&&!(cs.length===3&&cs.every(x=>own.includes(x)))) return w;
    return '';
  };

  GEN.link=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L]||CFGS[0], emo=L===0;
    const P=(opts&&opts.pickRandom)?POOL[rnd(POOL.length)]:daily(POOL,5,'link')[0];
    /* a decoy must not go with the answer, before or after it: AVOID lists loose pairings, WORD_DICT every compound */
    const loose=((AVOID[P.a]||'')+' '+P.a).split(' ');
    const fair=w=>!loose.includes(w)&&!WORD_DICT.hasCompound(w,P.a)&&!WORD_DICT.hasCompound(P.a,w);
    const nearAll=P.d.filter(fair), farAll=PLAIN.filter(x=>fair(x[1])&&!P.d.includes(x[1])&&!P.c.some(c=>c[1]===x[1]));
    let cards;
    /* deal again if three of the cards happen to share some other word. Every tenth try leaves out one more lookalike:
       when they are all needed, dealing again only gives the same cards (HOUSE had SWITCH, TAIL and BULB, all LIGHT) */
    for(let t=0;t<30;t++){
      const near=shuffle(nearAll).slice(0,Math.max(0,CFG.near-Math.floor(t/10))), far=shuffle(farAll).slice(0,CFG.n-3-near.length);
      cards=shuffle(P.c.map(x=>({e:x[0],w:x[1],ok:true})).concat(near.map(w=>({e:'',w,ok:false})),far.map(x=>({e:x[0],w:x[1],ok:false}))));
      if(!linkRival(P.a,cards)) break;
    }
    return {n:CFG.n,emo,a:P.a,cards};
  };

  IMPL.link=function(el,preset){
    /* a puzzle saved with the old, bigger table is dealt again */
    const want=(CFGS[diffLv()]||CFGS[0]).n;
    const src=(preset&&Array.isArray(preset.cards)&&preset.cards.length===want)?preset:GEN.link(diffLv());
    const N=src.n||(src.cards?src.cards.length:(CFGS[diffLv()]||CFGS[0]).n);
    const EMO=typeof src.emo==='boolean'?src.emo:diffLv()===0, TRIES=2;
    const rounds=[{a:src.a,cards:(src.cards||[]).map(c=>({e:c.e||'',w:c.w,ok:!!c.ok}))}];
    const per=100/rounds.length;
    let ri=0,sel=[],total=0,tries=0,hints=0,out=new Set(),busy=false,canSkip=false,advT=null,skipT=null,shakeRaf=0;
    gClean(()=>{ if(shakeRaf){ cancelAnimationFrame(shakeRaf); shakeRaf=0; } });
    function draw(msg,kind){
      const R=rounds[ri]; pips(ri,rounds.length);
      el.innerHTML='<div class="gwrap"><div class="ghud"><span class="gcue">Find 3 that share a word</span><span class="gpill num" data-cnt></span></div>'+
        '<div class="lkgrid'+(N===8||N>12?' many':'')+'">'+R.cards.map((c,i)=>'<button class="tac lkc" data-i="'+i+'">'+(EMO&&R.cards.every(x=>x.e||!x.ok)&&c.e?'<span class="em">'+pic(c.e)+'</span>':'')+'<span class="lw'+(c.w.length>8?' long':'')+'">'+c.w+'</span></button>').join('')+'</div>'+
        '<div class="lkmsg">'+gMsg(msg,kind)+'</div><button class="btn primary" data-r="ok">Check these 3</button></div>';
      paint();
    }
  function say(msg,kind){ el.querySelector('.lkmsg').innerHTML=gMsg(msg,kind); }
  function paint(){
    el.querySelectorAll('.lkc').forEach((b,i)=>{ const on=sel.includes(i); b.classList.toggle('sel',on); b.classList.toggle('out',out.has(i)); b.disabled=busy||out.has(i); b.setAttribute('aria-pressed',on); });
    const c=el.querySelector('[data-cnt]'); c.innerHTML='<b>'+sel.length+'</b> / 3'; el.querySelector('[data-r="ok"]').disabled=busy||sel.length!==3;
  }
  function advance(){
    if(!busy) return;
    gCancel(advT); gCancel(skipT); advT=null; skipT=null; canSkip=false;
    ri++; sel=[]; tries=0; hints=0; out=new Set(); busy=false;
    if(ri<rounds.length) draw(); else showResult(Math.round(total));
  }
  function toggle(i){
    if(busy||gPaused||out.has(i)) return;
    if(sel.includes(i)) sel=sel.filter(x=>x!==i); else if(sel.length<3) sel.push(i); else { say('Tap a chosen card to let it go first'); return; }
    sfx('tap'); paint();
  }
  function check(){
    if(busy||gPaused||sel.length!==3) return;
    const R=rounds[ri], right=sel.filter(i=>R.cards[i].ok).length;
    if(right<3&&++tries<TRIES){
      sfx('bad');
      const bs=[...el.querySelectorAll('.lkc.sel')];
      bs.forEach(b=>b.classList.remove('shake'));
      if(shakeRaf) cancelAnimationFrame(shakeRaf);
      shakeRaf=requestAnimationFrame(()=>{ shakeRaf=0; bs.forEach(b=>{ if(b.isConnected) b.classList.add('shake'); }); });
      say((right===2?'Two of those belong together':right?'Only one of those belongs':'None of those')+'. One more try','bad');
      return;
    }
    busy=true; canSkip=false; const won=right===3; if(won) total+=Math.max(per*.25,per*(tries?.5:1)-hints*per*.2);
    paint(); sfx(won?'good':'bad');
    el.querySelectorAll('.lkc').forEach((b,i)=>{ b.classList.remove('sel'); b.classList.add(R.cards[i].ok?'good':'dim'); });
    say((won?'Yes! ':'')+'They all go with '+R.a,won?'ok':'bad');
    skipT=gLater(()=>{ canSkip=true; },180);
    advT=gLater(advance,won?850:1450);
  }
  el.onclick=e=>{
    if(gPaused) return;
    if(busy){ if(canSkip) advance(); return; }
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.i!=null) toggle(+b.dataset.i); else if(b.dataset.r==='ok') check();
  };
  gOn(document,'keydown',e=>{
    if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){ if(canSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); } return; }
    if(e.key==='Enter'&&sel.length===3){ e.preventDefault(); check(); }
  });
  /* hint: clear away half of the decoys that are left */
  gSolve(()=>({a:rounds.map(R=>R.cards.filter(c=>c.ok).map(c=>c.w).join(', ')+' all go with '+R.a),
    s:rounds.flatMap(R=>['Say a word before or after each card until one word fits three of them.'].concat(R.cards.filter(c=>c.ok).map(c=>c.w+' pairs with '+R.a),['The others do not pair with '+R.a+': '+R.cards.filter(c=>!c.ok).map(c=>c.w).join(', ')]))}));
  gHint(()=>{
    if(busy) return null;
    const R=rounds[ri];
    if(sel.length===3&&sel.every(i=>R.cards[i].ok)) return 'Your 3 selected cards are already the right group — tap Check!';
    const left=R.cards.map((c,i)=>c.ok||out.has(i)?-1:i).filter(i=>i>=0); if(!left.length) return 'Only the right three are left';
    return ()=>{ hints++; const go=shuffle(left).slice(0,Math.ceil(left.length/2)); go.forEach(i=>out.add(i)); sel=sel.filter(i=>!out.has(i)); paint(); hintShow(el,go.length+(go.length===1?' decoy':' decoys')+' cleared away'); };
  });
  draw();
};
})();
