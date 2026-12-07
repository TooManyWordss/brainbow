'use strict';
/* Sort It — drag each thing into the group it belongs to */
IMPL.sort=function(el){
  /* sorting themes: bins and their items */
  const THEMES=[
    {t:'Where does it live?',b:[['🌊','Water',[['🐟','Fish'],['🐙','Octopus'],['🦀','Crab'],['🐋','Whale'],['🪼','Jellyfish'],['🦭','Seal']]],['🌳','Land',[['🐘','Elephant'],['🦊','Fox'],['🐇','Rabbit'],['🦒','Giraffe'],['🐍','Snake'],['🐻','Bear']]],['☁️','Mostly flying',[['🦅','Eagle'],['🦇','Bat'],['🦋','Butterfly'],['🐝','Bee'],['🦉','Owl'],['🕊️','Dove']]]]},
    {t:'What kind of animal?',b:[['🐾','Mammal',[['🐕','Dog'],['🐋','Whale'],['🦇','Bat'],['🐄','Cow'],['🐒','Monkey'],['🐬','Dolphin']]],['🪶','Bird',[['🐧','Penguin'],['🦆','Duck'],['🦜','Parrot'],['🦩','Flamingo'],['🐓','Rooster'],['🦚','Peacock']]],['🦎','Reptile',[['🐊','Crocodile'],['🐢','Turtle'],['🦎','Lizard'],['🐍','Snake']]],['🐟','Fish',[['🦈','Shark'],['🐠','Clownfish'],['🐡','Pufferfish']]]]},
    {t:'Which part of the plant do we eat?',b:[['🍎','Fruit',[['🍎','Apple'],['🍅','Tomato'],['🥒','Cucumber'],['🫑','Pepper'],['🍌','Banana']]],['🥕','Root',[['🥕','Carrot'],['🍠','Sweet potato'],['🥕','Parsnip']]],['🥬','Leaf',[['🥬','Lettuce'],['🌿','Herbs'],['🥗','Spinach']]]]},
    {t:'Which bin?',b:[['📄','Paper',[['📰','Newspaper'],['📦','Cardboard box'],['✉️','Envelope'],['📚','Old book']]],['🧴','Plastic',[['🧴','Bottle'],['🛍️','Plastic bag'],['🪥','Toothbrush']]],['🫙','Glass',[['🫙','Jar'],['🍾','Wine bottle'],['🥛','Milk glass']]],['🥫','Metal',[['🥫','Tin can'],['🥤','Soda can'],['🔑','Old key']]]]},
    {t:'Which season?',b:[['☀️','Summer',[['🏖️','Beach day'],['🍉','Watermelon'],['🌻','Sunflowers'],['🍦','Ice cream']]],['❄️','Winter',[['⛄','Snowman'],['🧤','Mittens'],['🧣','Scarf'],['🎿','Skiing']]],['🍂','Autumn',[['🍁','Falling leaves'],['🎃','Pumpkin'],['🌰','Chestnuts']]],['🌸','Spring',[['🌷','Tulips'],['🐣','Chicks'],['🌱','Seedlings']]]]}
  ];
  /* bins per round, items per round, rounds */
  const CFG=byDiff([{b:2,n:6,r:2},{b:2,n:8,r:2},{b:3,n:9,r:2},{b:3,n:11,r:3},{b:4,n:12,r:3}]);
  const rounds=Array.from({length:CFG.r},(_,ri)=>{ const T=shuffle(THEMES.filter(t=>t.b.length>=CFG.b))[0]||THEMES[0];
    const bins=shuffle(T.b).slice(0,CFG.b); const items=[];
    let k=0; const pools=bins.map(b=>shuffle(b[2]));
    while(items.length<CFG.n&&pools.some(p=>p.length)){ const bi=k%bins.length; k++; const it=pools[bi].pop(); if(it) items.push({e:it[0],n:it[1],bin:bi}); }
    return {t:T.t,bins:bins.map(b=>({e:b[0],n:b[1]})),items:shuffle(items)}; });
  let ri=0,placed={},wrong=0,total=0,busy=false,sel=null;
  const per=100/CFG.r;
  function start(){ placed={}; wrong=0; busy=false; sel=null; draw(); }
  function draw(msg,kind){
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Object.keys(placed).length+'/'+R.items.length+' · '+wrong+' wrong</span></div>'+
      '<div class="ghint"><b>'+esc(R.t)+'</b> Drag each one into its group (or tap it, then tap a group).</div>'+
      '<div class="bins" style="grid-template-columns:repeat('+R.bins.length+',1fr)">'+R.bins.map((b,i)=>'<div class="bin dropzone" data-b="'+i+'"><div class="bhead"><span class="em">'+b.e+'</span>'+esc(b.n)+'</div><div class="bitems">'+
        R.items.map((it,k)=>placed[k]===i?'<span class="bit a-pop" title="'+esc(it.n)+'">'+it.e+'</span>':'').join('')+'</div></div>').join('')+'</div>'+
      '<div class="sortitems">'+R.items.map((it,k)=>placed[k]!=null?'':'<button class="tac sitem2 drg'+(sel===k?' sel':'')+'" data-k="'+k+'"><span class="em">'+it.e+'</span><span>'+esc(it.n)+'</span></button>').join('')+'</div>'+
      gMsg(msg,kind)+gBar()+'</div>';
  }
  function drop(k,b){
    const R=rounds[ri]; if(busy||placed[k]!=null) return; const it=R.items[k];
    if(it.bin===b){ placed[k]=b; tone(520+Object.keys(placed).length*25,.06);
      if(Object.keys(placed).length===R.items.length){ busy=true; const pts=Math.max(per*.3,per-wrong*per*.1); total+=pts; draw('All sorted!','ok');
        gLater(()=>stageClear('Sorted!','+'+Math.round(pts)+' pts',()=>{ ri++; if(ri<rounds.length) start(); else showResult(Math.round(total)); }),400); return; }
      draw();
    } else { wrong++; sfx('bad'); draw(it.n+' doesn’t go in '+R.bins[b].n,'bad'); }
  }
  el.onclick=e=>{ if(busy) return; const it=e.target.closest('.sitem2'), bin=e.target.closest('.bin');
    if(it){ sel=+it.dataset.k; sfx('tap'); draw(); return; }
    if(bin&&sel!=null){ const s=sel; sel=null; drop(s,+bin.dataset.b); } };
  gDrag(el,{src:'.sitem2',drop:'.bin',onDrop:(d,t)=>{ if(t) drop(+d.k,+t.dataset.b); }});
  gHint(()=>{ if(busy) return null; const R=rounds[ri], k=R.items.findIndex((_,i)=>placed[i]==null); if(k<0) return null;
    return ()=>{ sel=null; draw(); hintShow(el,R.items[k].n+' goes in '+R.bins[R.items[k].bin].n,'.sitem2[data-k="'+k+'"],.bin[data-b="'+R.items[k].bin+'"]'); }; });
  start();
};
