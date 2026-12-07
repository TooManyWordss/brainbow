'use strict';
/* ---------- how to play: a looping mini demo + the rules for every puzzle ----------
   Demo pieces with class "w" fade in one after another (their --d sets when) and stay up for most of the loop;
   pieces with class "fl" just flash. With reduced motion the demo shows its end state, still. */
const dt=(ch,cls,d)=>'<span class="dt'+(cls?' '+cls:'')+'"'+(d!=null?' style="--d:'+d+'s"':'')+'>'+ch+'</span>';
const DEMOS={
  ripple:()=>{ const L=[['COLD',-1],['CORD',2],['WORD',0],['WARD',1],['WARM',3]];
    return '<div class="dm col">'+L.map(([w,k],i)=>'<div class="row'+(i?' w':'')+'" style="--d:'+(i*.7)+'s">'+w.split('').map((c,j)=>dt(c,'s'+(j===k?' on':''))).join('')+'</div>').join('')+'</div>'; },
  link:()=>{ const C=[['🐝',1,.3],['🌳',0,0],['♟️',1,.8],['👑',1,1.3]];
    return '<div class="dm col"><div class="row">'+C.map(([e,ok,d])=>'<span class="dc">'+e+(ok?'<i class="ring w" style="--d:'+d+'s"></i>':'<i class="dim w" style="--d:1.6s"></i>')+'</span>').join('')+'</div>'+
      '<span class="dchip w" style="--d:2s">QUEEN</span></div>'; },
  tumble:()=>'<div class="dm col"><span class="dtarget">24</span><div class="row">'+dt('4','')+dt('6','')+dt('3','')+dt('1','')+'</div>'+
    '<span class="dchip w" style="--d:.6s">4 × 6 = 24</span><span class="dok w" style="--d:1.3s">✓ Target hit</span></div>',
  forge:()=>{ const P=[[0,0,0],[1,0,0],[2,0,0],[2,1,0],[0,1,1],[0,2,1],[0,3,1],[1,3,1],[1,1,2],[1,2,2],[2,2,2],[2,3,2]], col=['var(--w2)','var(--w3)','var(--w5)'];
    return '<div class="dgrid" style="grid-template-columns:repeat(4,26px)">'+[0,1,2].flatMap(r=>[0,1,2,3].map(c=>{ const p=P.find(x=>x[0]===r&&x[1]===c);
      return '<span class="dg guide"><i class="w" style="--d:'+(.4+p[2]*.8)+'s;background:'+col[p[2]]+'"></i></span>'; })).join('')+'</div>'; },
  path:()=>{ const A=[[0,0],[0,1],[0,2],[0,3],[1,3],[1,2],[1,1],[1,0]], B=[[2,0],[2,1],[2,2],[2,3],[3,3],[3,2],[3,1],[3,0]];
    const at=(r,c)=>{ let i=A.findIndex(x=>x[0]===r&&x[1]===c); if(i>=0) return ['var(--w2)',i,i===0||i===7];
      i=B.findIndex(x=>x[0]===r&&x[1]===c); return ['var(--w5)',8+i,i===0||i===7]; };
    return '<div class="dgrid" style="grid-template-columns:repeat(4,24px)">'+[0,1,2,3].flatMap(r=>[0,1,2,3].map(c=>{ const [co,i,end]=at(r,c);
      return '<span class="dg"><i class="w" style="--d:'+(i*.17)+'s;background:'+co+';opacity:.55"></i>'+(end?'<b style="background:'+co+'"></b>':'')+'</span>'; })).join('')+'</div>'; },
  locks:()=>'<div class="dm col"><div class="row">'+[['A',3,.3],['B',5,.7],['C',1,1.1]].map(([n,v,d])=>'<span class="ddial"><small>'+n+'</small><b>?<i class="w" style="--d:'+d+'s">'+v+'</i></b></span>').join('')+'</div>'+
    '<div class="dclue">A + B = 8<i class="w" style="--d:1.4s">✓</i></div><div class="dclue">B × C = 5<i class="w" style="--d:1.6s">✓</i></div></div>',
  echo:()=>{ const seq=[0,3,1], col=['var(--w2)','var(--w3)','var(--w6)','var(--w5)'];
    return '<div class="dpads">'+col.map((c,i)=>'<span class="dpad" style="--pc:'+c+'">'+seq.map((p,k)=>p===i?'<i class="fl" style="--d:'+(k*.45)+'s"></i><i class="fl tap" style="--d:'+(1.7+k*.4)+'s"></i>':'').join('')+'</span>').join('')+'</div>'; },
  mood:()=>'<div class="dm col"><span class="dscene">Leo is about to speak to 500 people…</span><div class="row">'+['😄','😬','😴'].map(e=>'<span class="dc">'+e+(e==='😬'?'<i class="ring w" style="--d:.8s"></i>':'')+'</span>').join('')+'</div><span class="dok w" style="--d:1.4s">Nervous · +20</span></div>',
  trail:()=>{ const o=[5,1,8,3,9,2,7,4,6];
    return '<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+o.map(n=>'<span class="dg num">'+n+'<i class="w" style="--d:'+(n*.22)+'s">'+n+'</i></span>').join('')+'</div>'; }
};
/* goal: one line on the title screen. Sections open as little accordions. */
const HOWTO={
  ripple:{goal:'Change one letter at a time to climb from the start word to the goal.',
    Instructions:['You get 3 word ladders. Each one starts on one word and ends on another.','Drag a letter from the keyboard onto a tile (or tap the tile, then the letter) to swap it in.','Every step has to be a real four-letter word.'],
    Hints:['A hint lights up the letter to change next and what it becomes, and tells you how many steps are left.','Each hint costs 5 gold and pauses the clock while you decide.'],
    Points:['Up to 34 points per ladder when you match par (the fewest possible steps).','Each step over par costs 8 points, down to 12 for any finished ladder.','Skipping a ladder scores 0 for it.'],
    Tips:['Green tiles already match the goal — leave them alone unless you must.','Vowels are the hinge of most ladders: changing one opens new words.']},
  link:{goal:'Find the three clues that share one hidden word, then name it.',
    Instructions:['Drag three of the cards into the tray and lock them in — the rest are decoys.','Then drag the word that links all three onto them.'],
    Hints:['On the cards step, a hint shows which cards are decoys.','On the answer step, it shows the link.'],
    Points:['Points for picking the right three, and more for naming the link.','A perfect run through every round scores 100.'],
    Tips:['Say each clue with the answer in front of or behind it: queen bee, chess queen…','If one card fits two ideas, it is probably the decoy.']},
  tumble:{goal:'Fuse the numbers with + − × ÷ until you make the target.',
    Instructions:['Drag one number onto another, then pick how to fuse them.','The result replaces both tiles. Keep going until a tile matches the target.','Division only works when it comes out whole.'],
    Hints:['A hint shows the next fusion on a shortest route to the target.'],
    Points:['Up to 34 per round when you hit the target in par fusions.','8 fewer for each fusion over par, never below 10.'],
    Tips:['Work backwards: what two numbers make the target?','Undo is free — try an idea and step back.']},
  forge:{goal:'Fit every piece onto the dashed shape so it is covered exactly.',
    Instructions:['Drag a piece onto the board. Tap a piece (or Rotate) to turn it first.','Drag a placed piece to move it, or drag it off the board to lift it.','The level is done when every dashed cell is covered.'],
    Hints:['A hint turns one piece the right way and lights up exactly where it goes.'],
    Points:['Up to 50 per level, minus 5 for every piece that did not fit, never below 25.'],
    Tips:['Start with the corners and narrow spots — they have the fewest ways to fit.','Big pieces first, small pieces last.']},
  path:{goal:'Link every pair of matching dots and fill the whole board.',
    Instructions:['Drag from a dot to its partner to draw a path.','Paths can’t cross and must step one square at a time.','Every square must be used — linking the pairs alone isn’t enough.'],
    Hints:['A hint lays down the correct route for one color, clearing anything in its way.'],
    Points:['50 points for each filled board, 2 boards per puzzle.'],
    Tips:['Dots on the edge usually hug the edge.','Drag back over a path to undo part of it.']},
  locks:{goal:'Set the digits so every clue is true at the same time.',
    Instructions:['Drag a digit onto a slot, or use − and +.','Each clue lights up green when it is true.','When they are all green, check the lock.'],
    Hints:['A hint tells you one digit of the code.'],
    Points:['Up to 34 per lock on the first check.','Every wrong check costs 8, never below 10.'],
    Tips:['Start with the clue that allows the fewest numbers — a product or a “double”.','The “now” value on each clue shows how far off you are.']},
  echo:{goal:'Watch and listen, then repeat the pattern. It grows each round.',
    Instructions:['Press Start and watch the pads light up and play their notes.','When it is your turn, tap the pads in the same order.','Each round adds one note to the end.'],
    Hints:['On your turn, a hint plays and lights the next pad.'],
    Points:['Your score is the share of rounds you clear: all of them is 100.'],
    Tips:['Hum along — the notes rise from the first pad to the last.','Chunk long patterns into groups of three.']},
  mood:{goal:'Read each moment and choose the feeling the person most likely has.',
    Instructions:['Read the short scene.','Drag the face that fits onto it, or tap the face.','On the hardest days, each scene has a timer.'],
    Hints:['A hint names the feeling most people would have.'],
    Points:['20 points for each scene you read right, 5 scenes per puzzle.'],
    Tips:['Look for what the person wanted and whether they got it.','Close faces are there to trip you — nervous is not scared.']},
  trail:{goal:'Tap the tiles in order as fast as you can.',
    Instructions:['Press Start the clock and wait for the countdown.','Tap 1, 2, 3… in order. On hard days, alternate: 1, A, 2, B…','A wrong tap adds one second.'],
    Hints:['A hint makes the next tile glow.'],
    Points:['Faster is better: about half a second per tile is a top score. You score at least 40 for finishing.'],
    Tips:['Find the next two tiles while your finger is still moving.','Keep your eyes on the board, not the clock.']}
};
const SECTS=['Instructions','Hints','Points','Tips'];
function openHowTo(){
  const g=curGame; if(!g) return;
  const H=HOWTO[g.id]; const did=gPause(false);
  openSheet('<div class="howto" style="--c:'+g.c+'">'+sheetHead('How to play')+
    '<div class="hlogo">'+logoHTML(g)+'</div>'+
    '<div class="demo" aria-hidden="true">'+DEMOS[g.id]()+'</div>'+
    '<p class="hgoal">'+esc(H.goal)+'</p>'+
    SECTS.map((k,i)=>'<details class="acc"'+(i===0?' open':'')+'><summary>'+k+'</summary><ul>'+H[k].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>').join('')+
    '<button class="btn primary block" style="margin-top:14px;padding:12px" data-act="closesheet">'+(gStage==='play'?'Back to the puzzle':'Got it')+'</button></div>',
    {onClose:did?gResume:null});
}
