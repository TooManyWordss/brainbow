'use strict';
/* Gift Guess — read about each friend and drag the gift they'd love onto them */
IMPL.gift=function(el){
  /* e: easy clue, h: subtle clue (harder levels), g: gifts that fit */
  const LIKES=[
    {e:'Loves cooking',h:'Always trying a new recipe on Sundays',g:[['🍳','Frying pan'],['🧂','Spice set']]},
    {e:'Loves music',h:'Hums all day and knows every lyric',g:[['🎧','Headphones'],['🎸','Guitar picks']]},
    {e:'Loves reading',h:'Never leaves home without a paperback',g:[['📚','New novel'],['🔖','Bookmark']]},
    {e:'Loves gardening',h:'Spends weekends with dirt under their nails',g:[['🌱','Seed packets'],['🪴','Potted plant']]},
    {e:'Loves football',h:'Never misses a match, home or away',g:[['⚽','Football'],['🧣','Team scarf']]},
    {e:'Loves painting',h:'Their notebook margins are full of doodles',g:[['🎨','Paint set'],['🖌️','Brushes']]},
    {e:'Loves video games',h:'Up late beating “just one more level”',g:[['🎮','Controller'],['🕹️','Arcade token']]},
    {e:'Loves travelling',h:'Has a map with pins in it on their wall',g:[['🧳','Suitcase'],['🗺️','World map']]},
    {e:'Loves their dog',h:'Shows you photos of their puppy daily',g:[['🦴','Chew toy'],['🦮','New leash']]},
    {e:'Loves coffee',h:'Can’t start the day before the first cup',g:[['☕','Fancy mug'],['🫘','Coffee beans']]},
    {e:'Loves photography',h:'Stops every walk to catch the light',g:[['📷','Camera'],['🖼️','Photo frame']]},
    {e:'Loves camping',h:'Happiest sleeping under the stars',g:[['⛺','Tent'],['🔦','Torch']]},
    {e:'Loves baking',h:'Brings homemade cookies to every party',g:[['🧁','Cupcake tray'],['🥄','Whisk']]},
    {e:'Loves the beach',h:'Counts the days until summer',g:[['🩴','Flip-flops'],['🕶️','Sunglasses']]},
    {e:'Loves stargazing',h:'Knows every constellation in the night sky',g:[['🔭','Telescope'],['🪐','Star chart']]},
    {e:'Loves cycling',h:'Rides to work rain or shine',g:[['🚲','Bike bell'],['🛞','Repair kit']]},
    {e:'Loves knitting',h:'Makes cosy sweaters for the whole family',g:[['🧶','Yarn ball'],['🪡','Knitting needles']]},
    {e:'Loves swimming',h:'Does fifty laps before breakfast',g:[['🥽','Swim goggles'],['🩱','Swimsuit']]},
    {e:'Loves chess',h:'Always thinking four moves ahead',g:[['♟️','Chess set'],['⏱️','Chess clock']]},
    {e:'Loves tea',h:'Has a whole cupboard of herbal blends',g:[['🫖','Teapot'],['🍵','Matcha bowl']]},
    {e:'Loves skateboarding',h:'Practises ollies at the park after school',g:[['🛹','Skateboard'],['🧢','Skate cap']]},
    {e:'Loves movies',h:'Can quote every classic film line',g:[['🎬','Cinema pass'],['🍿','Popcorn bowl']]},
    {e:'Loves basketball',h:'Shoots hoops until the streetlights come on',g:[['🏀','Basketball'],['👟','Court shoes']]},
    {e:'Loves boxing',h:'Trains on the heavy bag three nights a week',g:[['🥊','Boxing gloves'],['🪢','Jump rope']]},
    {e:'Loves woodworking',h:'Built their own bookshelf from scrap pine',g:[['🔨','Mallet'],['🪚','Hand saw']]},
    {e:'Loves running',h:'Signed up for another half-marathon',g:[['🎽','Running vest'],['⌚','Pace watch']]},
    {e:'Loves skiing',h:'Checks the mountain snow report every week',g:[['🎿','Ski wax'],['🧤','Snow gloves']]},
    {e:'Loves sailing',h:'Always watching which way the wind blows',g:[['⛵','Sailing log'],['⚓','Knot guide']]},
    {e:'Loves journaling',h:'Writes down thoughts every evening before bed',g:[['📓','Leather journal'],['🖋️','Fountain pen']]},
    {e:'Loves their cat',h:'Never moves if a kitten falls asleep on their lap',g:[['🐱','Catnip toy'],['🐟','Kitty treats']]},
    {e:'Loves board games',h:'Hosts tabletop game night every Friday',g:[['🎲','Dice set'],['🃏','Card deck']]},
    {e:'Loves fishing',h:'Wakes up at dawn to sit quietly by the lake',g:[['🎣','Fishing rod'],['🪝','Lure box']]},
    {e:'Loves roller skating',h:'Spins around the rink to disco beats',g:[['🛼','Roller skates'],['🧦','High socks']]},
    {e:'Loves yoga',h:'Starts every morning with a calm stretch',g:[['🧘','Yoga mat'],['🕯️','Calm candle']]},
    {e:'Loves paper crafts',h:'Folds tiny cranes out of spare receipts',g:[['✂️','Craft scissors'],['📐','Folding ruler']]},
    {e:'Loves jigsaw puzzles',h:'Always has a thousand-piece box spread on the table',g:[['🧩','Jigsaw box'],['🔍','Magnifier']]},
    {e:'Loves bowling',h:'Celebrates every strike with a little dance',g:[['🎳','Bowling bag'],['🏆','League pin']]},
    {e:'Loves baseball',h:'Keeps a scorecard at every stadium game',g:[['⚾','Baseball'],['🥎','Catching mitt']]},
    {e:'Loves golf',h:'Spends sunny Sundays on the green',g:[['⛳','Golf tees'],['🏌️','Putting mat']]},
    {e:'Loves drumming',h:'Taps complex rhythms on every desk',g:[['🥁','Drumsticks'],['🪘','Hand drum']]},
    {e:'Loves archery',h:'Steady hands and sharp eyes on the range',g:[['🏹','Quiver'],['🎯','Target board']]},
    {e:'Loves science',h:'Always testing how things work up close',g:[['🔬','Microscope'],['🧪','Lab kit']]},
    {e:'Loves sewing',h:'Mends and alters every jacket to fit just right',g:[['🧵','Thread kit'],['🧷','Pin cushion']]},
    {e:'Loves magic tricks',h:'Can pull a coin from behind anyone’s ear',g:[['🎩','Magician hat'],['🪄','Magic wand']]}
  ];
  const NAMES=['Ava','Leo','Mia','Kai','Zoe','Sam','Noor','Raj','Ivy','Ben','Omar','Hana','Toby','Priya','Eli','Yuki','Mateo','Lina','Dante','Kira','Soren','Maya','Tariq','Chloe'];
  /* friends per round, rounds, decoy gifts, subtle clues */
  const CFG=byDiff([{f:2,r:3,x:0,h:0},{f:3,r:3,x:0,h:0},{f:3,r:3,x:1,h:1},{f:4,r:3,x:1,h:1},{f:4,r:3,x:2,h:1}]);
  const rounds=Array.from({length:CFG.r},()=>{ const L=shuffle(LIKES).slice(0,CFG.f+CFG.x), names=shuffle(NAMES);
    const friends=L.slice(0,CFG.f).map((l,i)=>({n:names[i],clue:CFG.h?l.h:l.e,gift:pick(l.g)}));
    const dec=L.slice(CFG.f).map(l=>pick(l.g));
    return {friends,gifts:shuffle(friends.map(f=>f.gift).concat(dec))}; });
  let ri=0,given={},wrong=0,total=0,busy=false,sel=null;
  const per=100/CFG.r;
  function start(){ given={}; wrong=0; busy=false; sel=null; draw(); }
  function draw(msg,kind){
    const R=rounds[ri], out=Object.values(given);
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Object.keys(given).length+'/'+R.friends.length+' · '+wrong+' wrong</span></div>'+
      '<div class="ghint">Drag each gift to the friend who’d love it most.'+(CFG.x?' Not every gift fits someone.':'')+'</div>'+
      '<div class="friends">'+R.friends.map(f=>'<div class="friend card'+(given[f.n]?' ok':'')+'" data-f="'+f.n+'"><div class="fav">'+f.n[0]+'</div><div><b>'+f.n+'</b><div class="muted small">'+esc(f.clue)+'</div></div>'+
        (given[f.n]?'<span class="fgift a-pop">'+given[f.n]+'</span>':'<span class="fgift empty">🎁</span>')+'</div>').join('')+'</div>'+
      '<div class="gifts">'+R.gifts.map((g,i)=>'<button class="tac giftb'+(out.includes(g[0])?' gone':' drg')+(sel===i?' sel':'')+'" data-g="'+i+'"'+(out.includes(g[0])?' disabled':'')+'><span class="em">'+g[0]+'</span><span>'+g[1]+'</span></button>').join('')+'</div>'+
      gMsg(msg,kind)+gBar()+'</div>';
  }
  function give(gi,fn){
    const R=rounds[ri], f=R.friends.find(x=>x.n===fn), g=R.gifts[gi]; if(busy||!f||!g||given[fn]) return;
    if(f.gift[0]===g[0]){ given[fn]=g[0]; sfx('good');
      if(Object.keys(given).length===R.friends.length){ busy=true; const pts=Math.max(per*.3,per-wrong*per*.15); total+=pts; draw('Everyone’s happy!','ok');
        gLater(()=>stageClear('🎁 Perfect gifts','+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),400); return; }
      draw(fn+' loves it!','ok');
    } else { wrong++; sfx('bad'); draw(fn+' wouldn’t be thrilled with the '+g[1].toLowerCase(),'bad'); }
  }
  el.onclick=e=>{ if(busy) return; const g=e.target.closest('.giftb'), f=e.target.closest('.friend');
    if(g&&!g.disabled){ sel=+g.dataset.g; sfx('tap'); draw(); return; }
    if(f&&sel!=null){ const s=sel; sel=null; give(s,f.dataset.f); } };
  gDrag(el,{src:'.giftb.drg',drop:'.friend',onDrop:(d,t)=>{ if(t) give(+d.g,t.dataset.f); }});
  gHint(()=>{ if(busy) return null; const R=rounds[ri], f=R.friends.find(x=>!given[x.n]); if(!f) return null; const gi=R.gifts.findIndex(g=>g[0]===f.gift[0]);
    return ()=>{ sel=null; draw(); hintShow(el,f.n+' would love the '+f.gift[1].toLowerCase(),'.friend[data-f="'+f.n+'"],.giftb[data-g="'+gi+'"]'); }; });
  start();
};
