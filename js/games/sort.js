'use strict';
/* Sort It — tap the group each item belongs to */
IMPL.sort=function(el){
  /* sorting themes: bins and their items */
  const THEMES=[
    {t:'Where does it live?',b:[
      ['🌊','Water',[['🐟','Fish'],['🐙','Octopus'],['🦀','Crab'],['🐋','Whale'],['🪼','Jellyfish'],['🦭','Seal']]],
      ['🌳','Land',[['🐘','Elephant'],['🦊','Fox'],['🐇','Rabbit'],['🦒','Giraffe'],['🐍','Snake'],['🐻','Bear']]],
      ['☁️','Mostly flying',[['🦅','Eagle'],['🦇','Bat'],['🦋','Butterfly'],['🐝','Bee'],['🦉','Owl'],['🕊️','Dove']]]
    ]},
    {t:'What kind of animal?',b:[
      ['🐾','Mammal',[['🐕','Dog'],['🐋','Whale'],['🦇','Bat'],['🐄','Cow'],['🐒','Monkey'],['🐬','Dolphin']]],
      ['🪶','Bird',[['🐧','Penguin'],['🦆','Duck'],['🦜','Parrot'],['🦩','Flamingo'],['🐓','Rooster'],['🦚','Peacock']]],
      ['🦎','Reptile',[['🐊','Crocodile'],['🐢','Turtle'],['🦎','Lizard'],['🐍','Snake'],['🦕','Gecko']]],
      ['🐟','Fish',[['🦈','Shark'],['🐠','Clownfish'],['🐡','Pufferfish'],['🐟','Salmon'],['🎣','Trout']]]
    ]},
    {t:'Which part of the plant do we eat?',b:[
      ['🍎','Fruit',[['🍎','Apple'],['🍅','Tomato'],['🥒','Cucumber'],['🫑','Pepper'],['🍌','Banana'],['🍇','Grape']]],
      ['🥕','Root',[['🥕','Carrot'],['🍠','Sweet potato'],['🫚','Parsnip'],['🥗','Radish'],['🟣','Beetroot']]],
      ['🥬','Leaf',[['🥬','Lettuce'],['🌿','Basil'],['🥗','Spinach'],['🥦','Kale'],['🥬','Cabbage']]],
      ['🌾','Seed',[['🌽','Corn'],['🍚','Rice'],['🌻','Sunflower seed'],['🫛','Pea'],['🥜','Almond']]]
    ]},
    {t:'Which bin?',b:[
      ['📄','Paper',[['📰','Newspaper'],['📦','Cardboard box'],['✉️','Envelope'],['📚','Old book'],['🛍️','Paper bag']]],
      ['🧴','Plastic',[['🧴','Shampoo bottle'],['🛍️','Plastic bag'],['🪥','Toothbrush'],['🥤','Plastic cup'],['🍼','Water bottle']]],
      ['🫙','Glass',[['🫙','Jam jar'],['🍾','Glass bottle'],['🥛','Milk glass'],['🏺','Glass vase']]],
      ['🥫','Metal',[['🥫','Tin can'],['🥤','Soda can'],['🔑','Old key'],['📎','Paperclip'],['🪙','Scrap coin']]]
    ]},
    {t:'Which season?',b:[
      ['☀️','Summer',[['🏖️','Beach day'],['🍉','Watermelon'],['🌻','Sunflowers'],['🍦','Ice cream'],['🕶️','Sunglasses']]],
      ['❄️','Winter',[['⛄','Snowman'],['🧤','Mittens'],['🧣','Scarf'],['🎿','Skiing'],['🧊','Icicle']]],
      ['🍂','Autumn',[['🍁','Falling leaves'],['🎃','Pumpkin'],['🌰','Chestnuts'],['🍂','Acorn'],['🥧','Harvest pie']]],
      ['🌸','Spring',[['🌷','Tulips'],['🐣','Chicks'],['🌱','Seedlings'],['🌸','Cherry blossom'],['🦋','First butterfly']]]
    ]},
    {t:'Which habitat?',b:[
      ['🌊','Ocean',[['🐋','Whale'],['🐙','Octopus'],['🪸','Coral'],['🦈','Shark'],['🐢','Sea turtle']]],
      ['🏜️','Desert',[['🐫','Camel'],['🌵','Cactus'],['🦂','Scorpion'],['🐍','Rattlesnake'],['☀️','Sand dune']]],
      ['🧊','Polar ice',[['🐻‍❄️','Polar bear'],['🐧','Penguin'],['🦭','Walrus'],['❄️','Glacier'],['🏔️','Iceberg']]],
      ['🌲','Forest',[['🦌','Deer'],['🦉','Owl'],['🌳','Oak tree'],['🍄','Mushroom'],['🐿️','Squirrel']]]
    ]},
    {t:'How does it travel?',b:[
      ['🛣️','Road',[['🚗','Car'],['🚌','Bus'],['🚲','Bicycle'],['🚚','Truck'],['🛵','Scooter']]],
      ['🚆','Rail',[['🚆','Train'],['🚋','Tram'],['🚇','Subway'],['🚂','Steam engine']]],
      ['⚓','Water',[['⛵','Sailboat'],['🛶','Canoe'],['⛴️','Ferry'],['🚤','Speedboat'],['🛳️','Cruise ship']]],
      ['✈️','Air',[['✈️','Airplane'],['🚁','Helicopter'],['🎈','Hot-air balloon'],['🚀','Rocket'],['🛩️','Glider']]]
    ]},
    {t:'What kind of food?',b:[
      ['🍓','Fruit',[['🥭','Mango'],['🍑','Peach'],['🍓','Strawberry'],['🍍','Pineapple'],['🥝','Kiwi']]],
      ['🥦','Vegetable',[['🥦','Broccoli'],['🧅','Onion'],['🥕','Carrot'],['🍆','Eggplant'],['🥔','Potato']]],
      ['🧀','Dairy',[['🧀','Cheese'],['🥛','Milk'],['🧈','Butter'],['🍦','Ice cream'],['🥣','Yogurt']]],
      ['🍞','Grain',[['🍞','Bread'],['🍚','Rice'],['🍝','Pasta'],['🥐','Croissant'],['🥨','Pretzel']]]
    ]},
    {t:'Which instrument family?',b:[
      ['🎸','Strings',[['🎸','Guitar'],['🎻','Violin'],['🪕','Banjo'],['🎼','Harp'],['🎵','Cello']]],
      ['🎺','Wind',[['🎺','Trumpet'],['🎷','Saxophone'],['📯','French horn'],['🪗','Accordion'],['🎶','Flute']]],
      ['🥁','Percussion',[['🥁','Drum'],['🪘','Bongos'],['🔔','Bell'],['🪇','Maracas'],['🛎️','Chime']]]
    ]},
    {t:'Earth, sea, sky or space?',b:[
      ['🪐','Space',[['🪐','Saturn'],['☄️','Comet'],['🌌','Galaxy'],['🌕','Moon'],['🌠','Meteor']]],
      ['☁️','Sky',[['☁️','Cloud'],['🌈','Rainbow'],['⚡','Lightning'],['🌪️','Tornado'],['🌤️','Sunbeam']]],
      ['🌊','Sea',[['🌊','Wave'],['🐚','Seashell'],['🪸','Reef'],['🐙','Octopus'],['⛵','Sailboat']]],
      ['🏔️','Earth',[['🏔️','Mountain'],['🌋','Volcano'],['🪨','Boulder'],['🏜️','Canyon'],['🌲','Pine forest']]]
    ]},
    {t:'What state of matter?',b:[
      ['🪨','Solid',[['🪨','Rock'],['🧊','Ice cube'],['🧱','Brick'],['🪵','Wood'],['💎','Diamond']]],
      ['💧','Liquid',[['💧','Water'],['🥛','Milk'],['🍯','Honey'],['🧃','Juice'],['🫖','Tea']]],
      ['💨','Gas',[['💨','Wind'],['🎈','Helium'],['♨️','Steam'],['🫧','Oxygen'],['🌫️','Water vapour']]]
    ]},
    {t:'What does it eat?',b:[
      ['🌿','Plants only',[['🐄','Cow'],['🦒','Giraffe'],['🐇','Rabbit'],['🐼','Panda'],['🐨','Koala']]],
      ['🥩','Meat only',[['🦁','Lion'],['🦈','Shark'],['🦅','Eagle'],['🐊','Crocodile'],['🐺','Wolf']]],
      ['🍽️','Plants & meat',[['🐻','Bear'],['🦝','Raccoon'],['🐖','Pig'],['🐒','Monkey'],['🦔','Hedgehog']]]
    ]},
    {t:'Which room at home?',b:[
      ['🍳','Kitchen',[['🍳','Frying pan'],['🫖','Kettle'],['🔪','Chef knife'],['🥣','Mixing bowl'],['🧊','Fridge']]],
      ['🛏️','Bedroom',[['🛏️','Bed'],['⏰','Alarm clock'],['🧸','Teddy bear'],['🪞','Mirror'],['🛋️','Pillow']]],
      ['🛁','Bathroom',[['🪥','Toothbrush'],['🧼','Soap'],['🛁','Bathtub'],['🧻','Toilet roll'],['🧽','Sponge']]],
      ['🌻','Garden',[['🪴','Flowerpot'],['🌻','Sunflower'],['🌱','Seedlings'],['🏡','Birdhouse'],['🚿','Garden hose']]]
    ]},
    {t:'Which kind of sport?',b:[
      ['⚽','Ball sports',[['⚽','Football'],['🏀','Basketball'],['🎾','Tennis'],['🏐','Volleyball'],['⚾','Baseball']]],
      ['🌊','Water sports',[['🏊','Swimming'],['🏄','Surfing'],['🚣','Rowing'],['🤿','Diving'],['🤽','Water polo']]],
      ['❄️','Winter sports',[['⛷️','Skiing'],['🏂','Snowboarding'],['⛸️','Ice skating'],['🛷','Sledding'],['🏒','Ice hockey']]],
      ['🏃','Track & combat',[['🏃','Sprinting'],['🤸','Gymnastics'],['🥊','Boxing'],['🥋','Judo'],['🤺','Fencing']]]
    ]},
    {t:'What is it made from?',b:[
      ['🪵','Wood',[['🪑','Chair'],['🎻','Violin'],['✏️','Pencil'],['🛶','Canoe'],['🚪','Door']]],
      ['🔩','Metal',[['🔑','Key'],['🪙','Coin'],['⚓','Anchor'],['📎','Paperclip'],['🔧','Wrench']]],
      ['🧵','Cloth',[['👕','T-shirt'],['🧦','Socks'],['🧣','Scarf'],['🎒','Backpack'],['🧢','Cap']]],
      ['📄','Paper',[['📖','Book'],['📰','Newspaper'],['✉️','Envelope'],['🗺️','Map'],['🎟️','Ticket']]]
    ]},
    {t:'Where is it famous from?',b:[
      ['🏯','Asia',[['🐼','Giant panda'],['🍣','Sushi'],['🏯','Pagoda'],['🐅','Bengal tiger'],['🎋','Bamboo']]],
      ['🌍','Africa',[['🦒','Giraffe'],['🦁','Lion'],['🦓','Zebra'],['🐫','Camel'],['🦛','Hippo']]],
      ['🌎','Americas',[['🦙','Llama'],['🦅','Bald eagle'],['🌮','Taco'],['🍁','Maple leaf'],['🌵','Saguaro']]],
      ['🏰','Europe',[['🥐','Croissant'],['🍕','Pizza'],['🏰','Castle'],['🌷','Dutch tulip'],['🥨','Pretzel']]]
    ]},
    {t:'What does it taste like?',b:[
      ['🍯','Sweet',[['🍯','Honey'],['🍰','Cake'],['🍓','Strawberry'],['🍫','Chocolate'],['🍩','Donut']]],
      ['🍋','Sour',[['🍋','Lemon'],['🍏','Green apple'],['🥒','Pickle'],['🍊','Grapefruit'],['🍒','Tart cherry']]],
      ['🥨','Salty',[['🥨','Pretzel'],['🍟','Fries'],['🍿','Popcorn'],['🥓','Bacon'],['🫒','Olive']]],
      ['🌶️','Spicy',[['🌶️','Chili pepper'],['🧄','Raw garlic'],['🫚','Ginger'],['🍛','Hot curry'],['🥫','Hot sauce']]]
    ]},
    {t:'Which school subject?',b:[
      ['📐','Maths',[['📐','Triangle'],['🧮','Abacus'],['📏','Ruler'],['🔢','Numbers'],['📊','Bar chart']]],
      ['🔬','Science',[['🔬','Microscope'],['🧪','Test tube'],['🧲','Magnet'],['🧬','DNA'],['🔭','Telescope']]],
      ['🎨','Arts',[['🎨','Palette'],['🖌️','Paintbrush'],['🎸','Guitar'],['🎭','Drama mask'],['🎹','Piano']]],
      ['🌍','Geography',[['🌍','Globe'],['🧭','Compass'],['🗺️','Atlas'],['🏔️','Topography'],['🚩','Country flag']]]
    ]},
    {t:'How big is it?',b:[
      ['🐜','Tiny',[['🐜','Ant'],['🐝','Bee'],['🐞','Ladybird'],['🪙','Coin'],['📎','Paperclip']]],
      ['✋','Hand-sized',[['🍎','Apple'],['📱','Phone'],['☕','Mug'],['📖','Book'],['🍐','Pear']]],
      ['🧍','Human-sized',[['🚲','Bicycle'],['🚪','Door'],['🦌','Deer'],['🛋️','Sofa'],['🎹','Piano']]],
      ['🐋','Giant',[['🐋','Blue whale'],['✈️','Airliner'],['🏔️','Mountain'],['🛳️','Cruise ship'],['🐘','Elephant']]]
    ]},
    {t:'Where does this food come from?',b:[
      ['🌳','From a tree',[['🍎','Apple'],['🍊','Orange'],['🥥','Coconut'],['🍑','Peach'],['🍒','Cherry']]],
      ['🌱','From the ground',[['🥕','Carrot'],['🥔','Potato'],['🧅','Onion'],['🥜','Peanut'],['🍠','Sweet potato']]],
      ['🐄','From land animals',[['🥛','Milk'],['🥚','Egg'],['🧀','Cheese'],['🍯','Honey'],['🧈','Butter']]],
      ['🌊','From the sea',[['🐟','Salmon'],['🦐','Shrimp'],['🦀','Crab'],['🦪','Oyster'],['🦞','Lobster']]]
    ]},
    {t:'Which sense notices it most?',b:[
      ['👀','Sight',[['🌈','Rainbow'],['🎆','Fireworks'],['🎨','Painting'],['🌠','Meteor'],['🌅','Sunset']]],
      ['👂','Hearing',[['🔔','Bell'],['🥁','Drum'],['🎵','Melody'],['⚡','Thunder'],['🐦','Birdsong']]],
      ['👃','Smell',[['🌹','Rose'],['☕','Fresh coffee'],['🧄','Garlic'],['🌲','Pine needles'],['🍞','Warm bread']]],
      ['✋','Touch',[['🌵','Prickly cactus'],['🧊','Cold ice'],['🪶','Soft feather'],['🧶','Cozy wool'],['🪨','Rough stone']]]
    ]},
    {t:'Who uses this gear?',b:[
      ['👨‍🍳','Chef',[['🍳','Frying pan'],['🔪','Chef knife'],['🧁','Baking tin'],['🧂','Spice jar'],['🍲','Stockpot']]],
      ['🩺','Doctor',[['🩺','Stethoscope'],['🩹','Bandage'],['💊','Medicine'],['🌡️','Thermometer'],['🩻','X-ray']]],
      ['🧑‍🌾','Gardener',[['🪴','Flowerpot'],['🌱','Seed packet'],['🌻','Trowel'],['🧤','Garden gloves'],['🧺','Harvest basket']]],
      ['🧭','Explorer',[['🧭','Compass'],['🗺️','Trail map'],['⛺','Tent'],['🔦','Flashlight'],['🎒','Backpack']]]
    ]}
  ];
  /* bins per round, items per round, rounds */
  const CFG=byDiff([{b:2,n:6,r:2},{b:2,n:8,r:2},{b:3,n:9,r:2},{b:3,n:11,r:3},{b:4,n:12,r:3}]);
  const chosen=shuffle(THEMES.filter(t=>t.b.length>=CFG.b)).slice(0,CFG.r);
  const rounds=chosen.map(T=>{
    const bins=shuffle(T.b).slice(0,CFG.b); const items=[];
    let k=0; const pools=bins.map(b=>shuffle(b[2]));
    while(items.length<CFG.n&&pools.some(p=>p.length)){ const bi=k%bins.length; k++; const it=pools[bi].pop(); if(it) items.push({e:it[0],n:it[1],bin:bi}); }
    return {t:T.t,bins:bins.map(b=>({e:b[0],n:b[1]})),items:shuffle(items)}; });
  let ri=0,placed={},wrong=0,total=0,busy=false,sel=null,lastPlaced=null;
  const per=100/CFG.r;
  function firstUnplaced(){ const k=rounds[ri].items.findIndex((_,i)=>placed[i]==null); return k>=0?k:null; }
  function setMsg(msg,kind){
    const m=el.querySelector('.gmsg'); if(!m) return;
    m.className='gmsg'+(kind?' '+kind:'');
    m.innerHTML=msg?'<span class="a-fade">'+esc(msg)+'</span>':'';
  }
  function syncSel(){
    el.querySelectorAll('.sitem2').forEach(b=>{
      const on=+b.dataset.k===sel;
      b.classList.toggle('sel',on);
      b.setAttribute('aria-pressed',on?'true':'false');
    });
  }
  function start(){ placed={}; wrong=0; busy=false; lastPlaced=null; sel=firstUnplaced(); draw(); }
  function draw(msg,kind){
    pips(ri,rounds.length);
    const R=rounds[ri], cols=R.bins.length===4?2:R.bins.length;
    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">'+esc(R.t)+'</div>'+
      '<div class="bins" style="grid-template-columns:repeat('+cols+',1fr)">'+R.bins.map((b,i)=>'<button class="tac bin" data-b="'+i+'"'+(busy?' disabled':'')+'><span class="bhead"><span class="em">'+b.e+'</span>'+esc(b.n)+'</span><span class="bitems">'+
        R.items.map((it,k)=>placed[k]===i?'<span class="bit'+(lastPlaced===k?' a-pop':'')+'" title="'+esc(it.n)+'">'+it.e+'</span>':'').join('')+'</span></button>').join('')+'</div>'+
      '<div class="sortitems">'+R.items.map((it,k)=>placed[k]!=null?'':'<button class="tac sitem2'+(sel===k?' sel':'')+'" data-k="'+k+'" aria-pressed="'+(sel===k?'true':'false')+'"'+(busy?' disabled':'')+'><span class="em">'+it.e+'</span><span>'+esc(it.n)+'</span></button>').join('')+'</div>'+
      gMsg(msg,kind)+'</div>';
  }
  function drop(k,b){
    const R=rounds[ri]; if(busy||k==null||placed[k]!=null||b<0||b>=R.bins.length) return;
    const it=R.items[k];
    if(it.bin===b){ placed[k]=b; lastPlaced=k; sel=firstUnplaced(); tone(520+Object.keys(placed).length*25,.06);
      if(Object.keys(placed).length===R.items.length){ busy=true; const pts=Math.max(per*.3,per-wrong*per*.1); total+=pts; draw('All sorted!','ok');
        gLater(()=>stageClear('Sorted!','+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),400); return; }
      draw();
    } else {
      wrong++; sfx('bad');
      const bn=el.querySelector('.bin[data-b="'+b+'"]');
      if(bn){ bn.classList.remove('bad','shake'); void bn.offsetWidth; bn.classList.add('bad','shake');
        gLater(()=>{ if(bn.isConnected) bn.classList.remove('bad','shake'); },380); }
      setMsg(it.n+' doesn’t go in '+R.bins[b].n,'bad');
    }
  }
  el.onclick=e=>{ if(busy) return; const it=e.target.closest('.sitem2'), bin=e.target.closest('.bin');
    if(it&&!it.disabled){ sel=+it.dataset.k; sfx('tap'); syncSel(); setMsg('',''); return; }
    if(bin&&!bin.disabled){ if(sel==null) sel=firstUnplaced(); drop(sel,+bin.dataset.b); } };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key>='1'&&e.key<='4'){
      const b=+e.key-1;
      if(b<rounds[ri].bins.length){ e.preventDefault(); if(sel==null) sel=firstUnplaced(); drop(sel,b); }
    }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{ if(busy) return null; const R=rounds[ri], k=(sel!=null&&placed[sel]==null)?sel:firstUnplaced(); if(k==null) return null;
    return ()=>{ sel=k; lastPlaced=null; draw(); hintShow(el,R.items[k].n+' goes in '+R.bins[R.items[k].bin].n,'.sitem2[data-k="'+k+'"],.bin[data-b="'+R.items[k].bin+'"]'); }; });
  start();
};
