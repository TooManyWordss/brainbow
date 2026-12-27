'use strict';
/* Odd One Out — all but one belong to the same group in nature. Find the one that doesn't. */
(function(){
  /* g: group name, m: members, t: tricky outsiders (look like they belong but don't), why: told after */
  const SETS=[
    {g:'mammals',m:[['🐕','Dog'],['🐄','Cow'],['🐘','Elephant'],['🐒','Monkey'],['🐻','Bear'],['🐇','Rabbit'],['🐋','Whale'],['🦇','Bat'],['🐬','Dolphin']],
      t:[['🦈','Shark','A shark is a fish, not a mammal'],['🐧','Penguin','A penguin is a bird'],['🐊','Crocodile','A crocodile is a reptile'],['🐸','Frog','A frog is an amphibian']],e:[['🌻','Sunflower'],['🍄','Mushroom'],['🪨','Rock']]},
    {g:'birds',m:[['🦅','Eagle'],['🦉','Owl'],['🐧','Penguin'],['🦜','Parrot'],['🦆','Duck'],['🦩','Flamingo'],['🐓','Rooster'],['🦚','Peacock'],['🦢','Swan']],
      t:[['🦇','Bat','A bat flies, but it’s a mammal'],['🦋','Butterfly','A butterfly is an insect'],['🐝','Bee','A bee is an insect']],e:[['🐟','Fish'],['🌵','Cactus'],['🌋','Volcano']]},
    {g:'fish',m:[['🐟','Salmon'],['🐠','Clownfish'],['🦈','Shark'],['🐡','Pufferfish'],['🐟','Trout'],['🐟','Tuna'],['🐠','Goldfish']],
      t:[['🐬','Dolphin','A dolphin breathes air — it’s a mammal'],['🐋','Whale','A whale is a mammal'],['🦭','Seal','A seal is a mammal'],['🐙','Octopus','An octopus is a mollusc, not a fish']],e:[['🐎','Horse'],['🌲','Pine'],['🍌','Banana']]},
    {g:'insects',m:[['🐝','Bee'],['🐜','Ant'],['🦋','Butterfly'],['🐞','Ladybird'],['🦗','Cricket'],['🪲','Beetle'],['🪰','Fly'],['🦟','Mosquito']],
      t:[['🕷️','Spider','A spider has 8 legs — it’s an arachnid'],['🦂','Scorpion','A scorpion is an arachnid'],['🐌','Snail','A snail is a mollusc'],['🪱','Earthworm','An earthworm has no legs or exoskeleton']],e:[['🐸','Frog'],['🌷','Tulip'],['☁️','Cloud']]},
    {g:'reptiles',m:[['🐍','Snake'],['🦎','Lizard'],['🐢','Turtle'],['🐊','Crocodile'],['🦎','Gecko'],['🦎','Iguana'],['🐢','Tortoise']],
      t:[['🐸','Frog','A frog is an amphibian with moist skin'],['🦭','Seal','A seal is a warm-blooded mammal'],['🐟','Eel','An eel is a fish, not a reptile'],['🪱','Worm','A worm has no backbone']],e:[['🐦','Bird'],['🍎','Apple'],['❄️','Snow']]},
    {g:'fruits',m:[['🍎','Apple'],['🍌','Banana'],['🍇','Grapes'],['🍓','Strawberry'],['🍊','Orange'],['🍍','Pineapple'],['🍅','Tomato'],['🥑','Avocado'],['🥭','Mango']],
      t:[['🥕','Carrot','A carrot is an underground root'],['🥔','Potato','A potato is a tuber (a swollen stem)'],['🧅','Onion','An onion is a bulb'],['🥬','Lettuce','Lettuce is a leaf, not a fruit']],e:[['🐟','Fish'],['🌧️','Rain'],['🪨','Stone']]},
    {g:'trees',m:[['🌲','Pine'],['🌳','Oak'],['🎄','Fir'],['🍁','Maple'],['🌳','Birch'],['🌲','Cedar'],['🌸','Cherry tree']],
      t:[['🌵','Cactus','A cactus is a succulent, not a tree'],['🌻','Sunflower','A sunflower is a flowering herb'],['🍄','Mushroom','A mushroom is a fungus, not a plant'],['🎋','Bamboo','Bamboo is actually a giant grass']],e:[['🦊','Fox'],['❄️','Snow'],['🐙','Octopus']]},
    {g:'weather',m:[['🌧️','Rain'],['❄️','Snow'],['🌩️','Lightning'],['🌫️','Fog'],['🌪️','Tornado'],['🌈','Rainbow'],['💨','Wind'],['🌨️','Hail']],
      t:[['🌋','Volcano','A volcano is a landform, not weather'],['🌊','Ocean wave','A wave is moving seawater, not weather'],['🪨','Rock','A rock is part of the earth, not weather'],['☄️','Comet','A comet travels through outer space']],e:[['🐢','Turtle'],['🍋','Lemon'],['🎻','Violin']]},
    {g:'flowers',m:[['🌹','Rose'],['🌷','Tulip'],['🌻','Sunflower'],['🌺','Hibiscus'],['🌸','Cherry blossom'],['🪷','Lotus'],['🌼','Daisy'],['🪻','Hyacinth']],
      t:[['🌿','Fern','A fern reproduces with spores and never flowers'],['🍄','Mushroom','A mushroom is a fungus, not a flowering plant'],['🌲','Pine cone','Pine trees make cones instead of flowers']],e:[['🐬','Dolphin'],['🧀','Cheese'],['🚌','Bus']]},
    {g:'ocean invertebrates',m:[['🐙','Octopus'],['🦑','Squid'],['🪼','Jellyfish'],['🦀','Crab'],['🦞','Lobster'],['🦐','Shrimp'],['🦪','Oyster'],['🪸','Coral']],
      t:[['🦈','Shark','A shark is a fish with an internal skeleton'],['🐋','Whale','A whale is a mammal with a backbone'],['🐢','Sea turtle','A sea turtle is a reptile with a spine'],['🐟','Clownfish','A clownfish is a bony fish']],e:[['🌳','Oak'],['🍎','Apple'],['🦅','Eagle']]},
    {g:'wild cats',m:[['🦁','Lion'],['🐅','Tiger'],['🐆','Leopard'],['🐆','Cheetah'],['🐈‍⬛','Panther'],['🐅','Jaguar'],['🦁','Cougar']],
      t:[['🐺','Wolf','A wolf belongs to the dog family, not cats'],['🦊','Fox','A fox is a canine, not a cat'],['🐻','Bear','A bear belongs to its own ursid family'],['🦝','Raccoon','A raccoon is not a cat']],e:[['🍌','Banana'],['🌲','Pine'],['🦀','Crab']]},
    {g:'egg-laying animals',m:[['🐓','Chicken'],['🦆','Duck'],['🐢','Turtle'],['🦎','Lizard'],['🐧','Penguin'],['🐍','Snake'],['🐊','Crocodile'],['🦅','Eagle']],
      t:[['🐋','Whale','Whales are mammals that give birth to live calves'],['🦇','Bat','Bats are mammals that give live birth'],['🐬','Dolphin','Dolphins are mammals that give live birth'],['🦘','Kangaroo','Kangaroos give birth to tiny live joeys']],e:[['🌻','Sunflower'],['🌋','Volcano'],['🪨','Boulder']]},
    {g:'nocturnal animals',m:[['🦉','Owl'],['🦇','Bat'],['🦝','Raccoon'],['🦔','Hedgehog'],['🦡','Badger'],['🦊','Red fox'],['🦋','Luna moth'],['🪲','Firefly']],
      t:[['🦅','Eagle','Eagles rely on sharp daylight vision to hunt'],['🐝','Honeybee','Honeybees forage for nectar in sunlight'],['🐿️','Squirrel','Tree squirrels are active during the day'],['🦩','Flamingo','Flamingos wade and feed by day']],e:[['🍉','Watermelon'],['🏔️','Mountain'],['⚓','Anchor']]},
    {g:'cold-climate animals',m:[['🐻‍❄️','Polar bear'],['🐧','Penguin'],['🦭','Seal'],['🦭','Walrus'],['🦌','Reindeer'],['🦊','Arctic fox'],['🦉','Snowy owl']],
      t:[['🐫','Camel','Camels are adapted to hot, dry deserts'],['🦒','Giraffe','Giraffes live on warm African savannas'],['🦩','Flamingo','Flamingos prefer warm coastal wetlands'],['🦎','Iguana','Iguanas need warm tropical sun']],e:[['🍍','Pineapple'],['🌵','Cactus'],['🌻','Sunflower']]},
    {g:'landforms',m:[['🏔️','Mountain'],['🌋','Volcano'],['🏝️','Island'],['🏜️','Desert'],['⛰️','Hill'],['🏞️','Valley'],['🧊','Glacier'],['🪨','Canyon']],
      t:[['🌪️','Tornado','A tornado is spinning air, not land'],['🌈','Rainbow','A rainbow is sunlight bent by raindrops'],['☄️','Comet','A comet is an icy body in space'],['⚡','Lightning','Lightning is an electrical discharge in the sky']],e:[['🐕','Dog'],['🍓','Strawberry'],['🐝','Bee']]},
    {g:'space objects',m:[['☀️','Sun'],['🌕','Moon'],['☄️','Comet'],['🪐','Saturn'],['🌍','Earth'],['⭐','Star'],['🌌','Galaxy'],['🌠','Meteor']],
      t:[['☁️','Cloud','Clouds float inside Earth’s atmosphere'],['🌈','Rainbow','Rainbows only form in Earth’s rainy air'],['🌋','Volcano','A volcano is part of Earth’s rocky crust'],['🛰️','Satellite','A satellite is a human-made machine']],e:[['🐸','Frog'],['🥕','Carrot'],['🌳','Oak']]},
    {g:'pollinators',m:[['🐝','Honeybee'],['🦋','Butterfly'],['🪰','Hoverfly'],['🐝','Bumblebee'],['🦋','Moth'],['🪲','Flower beetle'],['🐝','Mason bee']],
      t:[['🕷️','Spider','Spiders spin webs to catch prey, not gather pollen'],['🪱','Earthworm','Earthworms aerate soil underground'],['🐌','Snail','Snails graze on leaves rather than pollinating flowers'],['🦈','Shark','Sharks live in the ocean, far from blossoms']],e:[['🏔️','Mountain'],['❄️','Snow'],['🪨','Rock']]},
    {g:'herbivores',m:[['🐄','Cow'],['🐘','Elephant'],['🦒','Giraffe'],['🐇','Rabbit'],['🦌','Deer'],['🐨','Koala'],['🐼','Panda'],['🐎','Horse']],
      t:[['🦁','Lion','A lion is a meat-eating carnivore'],['🦈','Shark','A shark hunts other sea animals'],['🦅','Eagle','An eagle is a meat-eating bird of prey'],['🐺','Wolf','A wolf hunts prey for meat']],e:[['🌋','Volcano'],['🍄','Mushroom'],['☁️','Cloud']]},
    {g:'carnivores',m:[['🦁','Lion'],['🐅','Tiger'],['🐺','Wolf'],['🦈','Shark'],['🦅','Eagle'],['🐊','Crocodile'],['🦉','Owl'],['🐆','Cheetah']],
      t:[['🐄','Cow','A cow grazes on grass and plants'],['🦒','Giraffe','A giraffe eats high tree leaves'],['🐨','Koala','A koala feeds on eucalyptus leaves'],['🐇','Rabbit','A rabbit eats grass, clover and vegetables']],e:[['🌷','Tulip'],['🌧️','Rain'],['🪨','Boulder']]},
    {g:'farm animals',m:[['🐄','Cow'],['🐖','Pig'],['🐑','Sheep'],['🐓','Chicken'],['🐐','Goat'],['🦆','Duck'],['🐎','Horse'],['🦃','Turkey']],
      t:[['🦁','Lion','Lions are wild savanna predators, not farm animals'],['🦈','Shark','Sharks live wild in the open sea'],['🦅','Bald eagle','Eagles are wild birds of prey'],['🦒','Giraffe','Giraffes roam wild grasslands']],e:[['🌵','Cactus'],['🪐','Saturn'],['🍄','Mushroom']]},
    {g:'animals with shells',m:[['🐢','Turtle'],['🐌','Snail'],['🦀','Crab'],['🦪','Oyster'],['🐚','Clam'],['🦞','Lobster'],['🐢','Tortoise']],
      t:[['🐸','Frog','A frog has smooth, moist skin with no shell'],['🐙','Octopus','An octopus has a completely soft body'],['🪼','Jellyfish','A jellyfish has a soft, translucent bell'],['🐍','Snake','A snake is covered in scales, not a shell']],e:[['🌳','Oak'],['☀️','Sun'],['🍌','Banana']]},
    {g:'seeds and grains',m:[['🍚','Rice'],['🌾','Wheat'],['🌽','Corn'],['🌾','Oats'],['🌻','Sunflower seed'],['🎃','Pumpkin seed'],['🌾','Barley']],
      t:[['🥔','Potato','A potato is a swollen underground stem'],['🥕','Carrot','A carrot is a taproot'],['🍎','Apple','An apple is a fleshy orchard fruit'],['🍄','Mushroom','A mushroom is a fungus that makes spores']],e:[['🐧','Penguin'],['⚡','Lightning'],['🐟','Fish']]},
    {g:'desert dwellers',m:[['🐫','Camel'],['🦂','Scorpion'],['🐁','Jerboa'],['🐍','Rattlesnake'],['🦎','Desert lizard'],['🦊','Fennec fox'],['🦅','Roadrunner']],
      t:[['🐧','Penguin','Penguins live in cold coastal waters'],['🐬','Dolphin','Dolphins need the open ocean'],['🐸','Tree frog','Frogs need damp habitats to keep their skin moist'],['🐻‍❄️','Polar bear','Polar bears hunt on Arctic sea ice']],e:[['🍎','Apple'],['⛵','Sailboat'],['❄️','Snowflake']]},
    {g:'woodland animals',m:[['🦊','Fox'],['🦌','Deer'],['🦉','Owl'],['🐻','Brown bear'],['🐿️','Squirrel'],['🦔','Hedgehog'],['🦡','Badger'],['🐇','Woodland rabbit']],
      t:[['🐋','Whale','Whales live in the deep ocean'],['🐫','Camel','Camels live in arid deserts'],['🐧','Penguin','Penguins live near icy southern seas'],['🪸','Coral','Coral grows on warm ocean reefs']],e:[['🪐','Saturn'],['🍍','Pineapple'],['⚡','Lightning']]},
    {g:'freshwater creatures',m:[['🐸','Frog'],['🦆','Mallard duck'],['🦫','Beaver'],['🦢','Swan'],['🦦','River otter'],['🪲','Dragonfly'],['🐟','River trout']],
      t:[['🦈','Shark','Most sharks live in salty oceans'],['🐙','Octopus','Octopuses are strictly saltwater marine animals'],['🪸','Sea coral','Coral only builds reefs in salty seas'],['🐋','Blue whale','Blue whales live in the open ocean']],e:[['🌵','Cactus'],['🌋','Volcano'],['🌻','Sunflower']]},
    {g:'hoofed mammals',m:[['🐎','Horse'],['🐄','Cow'],['🐐','Goat'],['🐑','Sheep'],['🦌','Deer'],['🦒','Giraffe'],['🦓','Zebra'],['🦏','Rhino'],['🐖','Pig']],
      t:[['🐘','Elephant','Elephants have padded feet with toenails, not hooves'],['🦁','Lion','Lions walk on padded paws with claws'],['🐻','Bear','Bears have five-toed paws with long claws'],['🦘','Kangaroo','Kangaroos have long clawed hind feet']],e:[['🦅','Eagle'],['🌳','Oak'],['🌧️','Rain']]},
    {g:'flying animals',m:[['🦅','Eagle'],['🦇','Bat'],['🦋','Butterfly'],['🐝','Bee'],['🦉','Owl'],['🦜','Parrot'],['🦩','Flamingo'],['🦆','Duck']],
      t:[['🐧','Penguin','A penguin is a bird, but its wings are flippers for swimming'],['🕷️','Spider','Spiders crawl and spin silk rather than fly with wings'],['🐸','Frog','Frogs leap and swim without powered flight'],['🐢','Turtle','Turtles walk or swim and cannot fly']],e:[['🍄','Mushroom'],['🪨','Rock'],['🥕','Carrot']]}
  ];
  /* rounds, items shown, use tricky outsiders */
  const CFGS=[{r:1,n:4,t:0},{r:1,n:5,t:.5},{r:1,n:6,t:1},{r:1,n:7,t:1},{r:1,n:8,t:1}];

  GEN.odd=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L]||CFGS[0];
    const S=shuffle(SETS.filter(s=>s.m.length>=CFG.n-1))[0];
    const tricky=rand()<CFG.t&&S.t.length&&S.t[0][2];
    const odd=tricky?pick(S.t.filter(x=>x[2])).slice():(()=>{ const e=pick(S.e); return [e[0],e[1],e[1]+(S.g==='weather'?' isn’t a type of weather':' is the odd one out — the others are '+S.g)]; })();
    const items=shuffle(shuffle(S.m).slice(0,CFG.n-1).map(x=>x.slice()).concat([odd.slice()]));
    return {g:S.g,odd,items};
  };

  IMPL.odd=function(el,preset){
    const src=(preset&&typeof preset==='object')?preset:GEN.odd(diffLv());
    const rounds=[{g:src.g,odd:(src.odd||[]).slice(),items:(src.items||[]).map(x=>x.slice())}];
    let ri=0,total=0,busy=false,picked=null,hinted=false,advTok=0,canAdvance=false,skipT=null,advT=null;
    let wrapEl=null, msgEl=null, itemBtns=[], shownAt=0, retried=false;
    const per=100/rounds.length;
    const isOdd=(Q,it)=>it===Q.odd||(Array.isArray(it)&&Array.isArray(Q.odd)&&it[0]===Q.odd[0]&&it[1]===Q.odd[1]&&it[2]===Q.odd[2]);
    const groupPhrase=g=>g==='weather'?'types of weather':g;
  function draw(){
    pips(ri,rounds.length);
    const Q=rounds[ri], cols=Q.items.length<=4?2:Q.items.length>=7?4:3;
    el.innerHTML='<div class="gwrap">'+
      '<div class="gcue">Tap the odd one out</div>'+
      '<div class="oddgrid c'+cols+'" style="grid-template-columns:repeat('+cols+',minmax(0,1fr))">'+Q.items.map((it,i)=>
        '<button class="tac oddb" data-i="'+i+'"><span class="em">'+pic(it[0])+'</span><span>'+it[1]+'</span></button>'
      ).join('')+'</div>'+
      gMsg('')+'</div>';
    wrapEl=el.querySelector('.gwrap');
    msgEl=el.querySelector('.gmsg');
    itemBtns=Array.from(el.querySelectorAll('.oddb'));
    shownAt=performance.now();
  }
  function advance(){
    if(!busy) return;
    gCancel(skipT); gCancel(advT); skipT=null; advT=null;
    advTok++; canAdvance=false; ri++; picked=null; busy=false; hinted=false;
    if(ri<rounds.length) draw(); else showResult(Math.round(total));
  }
  function pickItem(idx){
    const Q=rounds[ri]; if(busy||gPaused||idx<0||idx>=Q.items.length||performance.now()-shownAt<250) return;
    /* one puzzle a day, so a first slip gets one more try for fewer points */
    if(!isOdd(Q,Q.items[idx])&&!retried){ retried=true; sfx('bad'); const b=itemBtns[idx];
      if(b){ b.classList.add('bad','shake'); b.disabled=true; b.style.pointerEvents='none'; }
      if(msgEl){ msgEl.className='gmsg bad'; msgEl.innerHTML='<span class="a-fade">Not that one — one more try</span>'; } return; }
    busy=true; picked=idx; canAdvance=false;
    const ok=isOdd(Q,Q.items[picked]);
    if(ok){ total+=(retried?.4:1)*(hinted?per*.6:per); sfx('good'); } else sfx('bad');
    if(wrapEl) wrapEl.classList.add('busy');
    for(let i=0;i<itemBtns.length;i++){
      const b=itemBtns[i], it=Q.items[i];
      b.classList.remove('hintglow');
      b.disabled=true;
      b.style.pointerEvents='none';
      if(isOdd(Q,it)){
        b.classList.add('good','ok');
        if(i===picked) b.classList.add('a-pop');
      } else if(i===picked){
        b.classList.add('bad','shake');
      } else {
        b.classList.add('dim');
      }
    }
    if(msgEl){
      msgEl.className='gmsg '+(ok?'ok':'bad');
      msgEl.innerHTML='<span class="a-fade">'+esc(Q.odd[2])+'.</span>';
    }
    const myTok=++advTok;
    skipT=gLater(()=>{ if(myTok===advTok) canAdvance=true; },180);
    advT=gLater(()=>{ if(myTok===advTok) advance(); },ok?720:1300);
  }
  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(busy){ if(canAdvance){ e.preventDefault(); advance(); } return; }
    const b=e.target.closest('.oddb'); if(b&&!b.disabled){ e.preventDefault(); pickItem(+b.dataset.i); }
  };
  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    if(busy){ if(canAdvance) advance(); return; }
    const b=e.target.closest('.oddb'); if(b&&!b.disabled) pickItem(+b.dataset.i);
  };
  function onKey(e){
    if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(canAdvance&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
      return;
    }
    if(e.key>='1'&&e.key<='9'){
      const idx=+e.key-1;
      if(idx<rounds[ri].items.length){ e.preventDefault(); pickItem(idx); }
    }
  }
  gOn(document,'keydown',onKey);
  gHint(()=>{
    if(busy||hinted) return hinted?'They’re mostly '+groupPhrase(rounds[ri].g):null;
    return ()=>{
      hinted=true;
      const Q=rounds[ri];
      let shown=0;
      for(let i=0;i<Q.items.length&&shown<2;i++){
        if(!isOdd(Q,Q.items[i])&&itemBtns[i]){ itemBtns[i].classList.add('hintglow'); shown++; }
      }
      hintShow(el,'Most of these are '+groupPhrase(Q.g));
    };
  });
  draw();
  };
})();
