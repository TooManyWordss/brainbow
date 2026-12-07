'use strict';
/* Odd One Out — all but one belong to the same group in nature. Find the one that doesn't. */
IMPL.odd=function(el){
  /* g: group name, m: members, t: tricky outsiders (look like they belong but don't), why: told after */
  const SETS=[
    {g:'mammals',m:[['🐕','Dog'],['🐄','Cow'],['🐘','Elephant'],['🐒','Monkey'],['🐻','Bear'],['🐇','Rabbit'],['🐋','Whale'],['🦇','Bat'],['🐬','Dolphin']],
      t:[['🦈','Shark','A shark is a fish, not a mammal'],['🐧','Penguin','A penguin is a bird'],['🐊','Crocodile','A crocodile is a reptile']],e:[['🌻','Sunflower'],['🍄','Mushroom']]},
    {g:'birds',m:[['🦅','Eagle'],['🦉','Owl'],['🐧','Penguin'],['🦜','Parrot'],['🦆','Duck'],['🦩','Flamingo'],['🐓','Rooster'],['🦚','Peacock']],
      t:[['🦇','Bat','A bat flies, but it’s a mammal'],['🦋','Butterfly','A butterfly is an insect'],['🐝','Bee','A bee is an insect']],e:[['🐟','Fish'],['🌵','Cactus']]},
    {g:'fish',m:[['🐟','Fish'],['🐠','Clownfish'],['🦈','Shark'],['🐡','Pufferfish']],
      t:[['🐬','Dolphin','A dolphin breathes air — it’s a mammal'],['🐋','Whale','A whale is a mammal'],['🦭','Seal','A seal is a mammal'],['🐙','Octopus','An octopus is a mollusc, not a fish']],e:[['🐎','Horse'],['🌲','Pine']]},
    {g:'insects',m:[['🐝','Bee'],['🐜','Ant'],['🦋','Butterfly'],['🐞','Ladybird'],['🦗','Cricket'],['🪲','Beetle'],['🪰','Fly']],
      t:[['🕷️','Spider','A spider has 8 legs — it’s an arachnid'],['🦂','Scorpion','A scorpion is an arachnid'],['🐌','Snail','A snail is a mollusc']],e:[['🐸','Frog'],['🌷','Tulip']]},
    {g:'reptiles',m:[['🐍','Snake'],['🦎','Lizard'],['🐢','Turtle'],['🐊','Crocodile'],['🦖','T-rex']],
      t:[['🐸','Frog','A frog is an amphibian'],['🦭','Seal','A seal is a mammal']],e:[['🐦','Bird'],['🍎','Apple']]},
    {g:'fruits',m:[['🍎','Apple'],['🍌','Banana'],['🍇','Grapes'],['🍓','Strawberry'],['🍊','Orange'],['🍍','Pineapple'],['🍅','Tomato'],['🥑','Avocado']],
      t:[['🥕','Carrot','A carrot is a root'],['🥔','Potato','A potato is a tuber (a swollen stem)'],['🧅','Onion','An onion is a bulb']],e:[['🐟','Fish'],['🌧️','Rain']]},
    {g:'trees',m:[['🌲','Pine'],['🌳','Oak'],['🌴','Palm'],['🎄','Fir']],
      t:[['🌵','Cactus','A cactus is a succulent, not a tree'],['🌻','Sunflower','A sunflower is a flowering plant'],['🍄','Mushroom','A mushroom is a fungus, not a plant']],e:[['🦊','Fox'],['❄️','Snow']]},
    {g:'weather',m:[['🌧️','Rain'],['❄️','Snow'],['🌩️','Lightning'],['🌫️','Fog'],['🌪️','Tornado'],['🌈','Rainbow']],
      t:[['🌋','Volcano','A volcano is a landform, not weather'],['🌊','Wave','A wave is the sea moving'],['🪨','Rock','A rock isn’t weather']],e:[['🐢','Turtle'],['🍋','Lemon']]}
  ];
  /* rounds, items shown, use tricky outsiders */
  const CFG=byDiff([{r:5,n:4,t:0},{r:6,n:4,t:.5},{r:6,n:5,t:1},{r:7,n:6,t:1},{r:7,n:7,t:1}]);
  const rounds=Array.from({length:CFG.r},()=>{ const S=pick(SETS.filter(s=>s.m.length>=CFG.n-1));
    const tricky=rand()<CFG.t&&S.t.length&&S.t[0][2], odd=tricky?pick(S.t.filter(x=>x[2])):(()=>{ const e=pick(S.e); return [e[0],e[1],'A '+e[1].toLowerCase()+' isn’t one of the '+S.g]; })();
    return {g:S.g,odd,items:shuffle(shuffle(S.m).slice(0,CFG.n-1).concat([odd]))}; });
  let ri=0,total=0,busy=false,picked=null,hinted=false;
  const per=100/CFG.r;
  function draw(){
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">All but one of these belong together. Tap the odd one out.'+(hinted?' They’re mostly <b>'+Q.g+'</b>.':'')+'</div>'+
      '<div class="oddgrid" style="grid-template-columns:repeat('+(Q.items.length>4?Math.ceil(Q.items.length/2):Q.items.length)+',1fr)">'+Q.items.map((it,i)=>{ let c=''; if(picked!=null){ if(it===Q.odd) c=' good'; else if(i===picked) c=' bad'; }
        return '<button class="tac oddb'+c+'" data-i="'+i+'"><span class="em">'+it[0]+'</span><span>'+it[1]+'</span></button>'; }).join('')+'</div>'+
      gMsg(picked!=null?(Q.items[picked]===Q.odd?'Right! ':'Not that one. ')+Q.odd[2]+' — the rest are '+Q.g+'.':'',picked!=null?(Q.items[picked]===Q.odd?'ok':'bad'):'')+gBar()+'</div>';
  }
  el.onclick=e=>{ const b=e.target.closest('.oddb'); if(!b||busy) return; busy=true; picked=+b.dataset.i; const Q=rounds[ri], ok=Q.items[picked]===Q.odd;
    if(ok){ total+=hinted?per*.6:per; sfx('good'); } else sfx('bad'); draw();
    gLater(()=>{ ri++; picked=null; busy=false; hinted=false; if(ri<rounds.length) draw(); else showResult(Math.round(total)); },2000); };
  gHint(()=>{ if(busy||hinted) return hinted?'They’re mostly '+rounds[ri].g:null; return ()=>{ hinted=true; draw(); hintShow(el,'Most of these are '+rounds[ri].g); }; });
  draw();
};
