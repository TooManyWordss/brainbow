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
    {e:'Loves the outdoors',h:'Happiest sleeping under the stars',g:[['⛺','Tent'],['🔦','Torch']]},
    {e:'Loves baking',h:'Brings homemade cookies to every party',g:[['🧁','Cupcake tray'],['🥄','Whisk']]},
    {e:'Loves the beach',h:'Counts the days until summer',g:[['🩴','Flip-flops'],['🕶️','Sunglasses']]}
  ];
  const NAMES=['Ava','Leo','Mia','Kai','Zoe','Sam','Noor','Raj','Ivy','Ben'];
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
