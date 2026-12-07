'use strict';
/* Link Logic — drag the three clues that share a hidden answer into the tray, then name it */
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
    {c:[['⌚','WATCH'],['🌭','HOT'],['⬇️','UNDER']],a:'DOG',d:[['🎻','VIOLIN'],['🍓','BERRY'],['🛶','CANOE']],w:['CAT','BARK','PUPPY','TIME','SAUSAGE']}
  ];
  const NR=byDiff([3,3,4,4,5]), ND=byDiff([1,1,2,2,3]), NO=byDiff([3,4,4,6,6]), EMO=diffLv()<=2;
  const rounds=shuffle(POOL).slice(0,NR).map(P=>({
    cards:shuffle(P.c.map(x=>[x[0],x[1],1]).concat(shuffle(P.d).slice(0,ND).map(x=>[x[0],x[1],0]))),
    opts:shuffle([P.a].concat(shuffle(P.w).slice(0,NO-1))), ans:P.a }));
  const LOCKP=Math.round(55/NR), ANSP=Math.round(45/NR);
  let ri=0,sel=[],stage=1,total=0,roundPts=0,busy=false,locked=false,picked=null,enter=true;
  function card(c){ return (EMO?'<span class="em">'+c[0]+'</span>':'')+'<span class="lw">'+c[1]+'</span>'; }
  function draw(msg,kind){
    const R=rounds[ri];
    let h='<div class="gwrap"><div class="gstatus">'+pips(ri,NR)+'<span class="gstat num">'+(total+roundPts)+' pts</span></div>';
    if(stage===1){
      h+='<div class="ghint">Three of these share one hidden answer. Drag them into the tray — '+(ND>1?ND+' are decoys':'one is a decoy')+'.</div>';
      if(locked){
        h+='<div class="cards4">'+R.cards.map((c,i)=>{ const s=sel.includes(i);
          const cls=c[2]?(s?' good':' sel'):(s?' bad shake':' decoy');
          return '<div class="tac lcard'+cls+'">'+card(c)+'</div>'; }).join('')+'</div>'+gMsg(msg,kind);
      } else {
        h+='<div class="cards4'+(enter?' a-slide':'')+'" data-zone="pool">'+R.cards.map((c,i)=>sel.includes(i)
            ?'<div class="slot" aria-hidden="true"></div>'
            :'<button class="tac lcard drg" data-i="'+i+'" aria-label="'+c[1]+', add to tray">'+card(c)+'</button>').join('')+'</div>'+
          '<div class="dropzone" data-zone="tray"><div class="eyebrow">The linked three</div><div class="cards4 three">'+
            [0,1,2].map(k=>{ const i=sel[k]; return i==null?'<div class="slot"></div>'
              :'<button class="tac lcard sel drg" data-i="'+i+'" aria-label="'+R.cards[i][1]+', remove from tray">'+card(R.cards[i])+'</button>'; }).join('')+
          '</div></div>'+
          gMsg(msg||(sel.length+' of 3 in the tray'),kind)+
          '<button class="btn primary" data-r="lockcards" '+(sel.length===3?'':'disabled')+'>Lock in</button>';
      }
    } else {
      h+='<div class="ghint">What connects them? Drag the answer onto the three.</div>'+
        '<div class="dropzone" data-zone="ans"><div class="cards4 three a-fade">'+R.cards.filter(c=>c[2]).map(c=>'<div class="tac lcard sel">'+card(c)+'</div>').join('')+'</div></div>'+
        '<div class="optrow">'+R.opts.map(o=>{ let cls='';
          if(picked){ if(o===R.ans) cls=' good a-pop'; else if(o===picked) cls=' bad shake'; }
          return '<button class="tac opt'+(picked?'':' drg')+cls+'" data-o="'+o+'">'+o+'</button>'; }).join('')+'</div>'+gMsg(msg,kind);
    }
    el.innerHTML=h+gBar()+'</div>'; enter=false;
  }
  function toggle(i,want){
    const has=sel.includes(i); if(want==null) want=!has;
    if(want&&!has){ if(sel.length>=3){ sfx('bad'); draw('The tray is full — drag one back out first','bad'); return; } sel.push(i); }
    else if(!want&&has) sel=sel.filter(x=>x!==i);
    sfx('tap'); draw();
  }
  function lockCards(){
    const R=rounds[ri]; const right=R.cards.every((c,i)=>(c[2]===1)===sel.includes(i));
    roundPts+=right?LOCKP:0; locked=true; busy=true;
    sfx(right?'good':'bad'); draw(right?'Spot on — that’s the trio':'The decoy fooled you',right?'ok':'bad');
    gLater(()=>{ stage=2; locked=false; busy=false; draw(); },1000);
  }
  function answer(o){
    const R=rounds[ri]; const right=o===R.ans; picked=o; if(right) roundPts+=ANSP; busy=true;
    sfx(right?'good':'bad'); draw(right?'Linked! It was '+R.ans:'It was '+R.ans,right?'ok':'bad');
    gLater(nextRound,1100);
  }
  function nextRound(){ total+=roundPts; roundPts=0; ri++; sel=[]; stage=1; locked=false; picked=null; busy=false; enter=true;
    if(ri<rounds.length) draw(); else showResult(Math.min(100,total+100-NR*(LOCKP+ANSP))); }
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    if(b.dataset.i!=null && stage===1){ toggle(+b.dataset.i); return; }
    if(b.dataset.r==='lockcards'){ lockCards(); return; }
    if(b.dataset.o) answer(b.dataset.o);
  };
  gDrag(el,{src:'.drg',drop:'[data-zone]',onDrop:(d,t)=>{
    if(busy) return; const z=t&&t.dataset.zone;
    if(stage===1&&d.i!=null){ const i=+d.i;
      if(z==='tray') toggle(i,true); else if(sel.includes(i)) toggle(i,false); }
    else if(stage===2&&d.o&&z==='ans') answer(d.o);
  }});
  gHint(()=>{
    if(busy) return null; const R=rounds[ri];
    if(stage===1){ const ds=R.cards.map((c,i)=>c[2]?-1:i).filter(i=>i>=0);
      return ()=>{ sel=sel.filter(i=>!ds.includes(i)); draw(); hintShow(el,ds.map(i=>R.cards[i][1]).join(' and ')+(ds.length>1?' are decoys':' is the decoy')+' — the other three share the link',ds.map(i=>'[data-zone="pool"] [data-i="'+i+'"]').join(',')); }; }
    if(!picked) return ()=>{ draw(); hintShow(el,'The link is '+R.ans,'[data-o="'+R.ans+'"]'); };
    return null;
  });
  draw();
};
