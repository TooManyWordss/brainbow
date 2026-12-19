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
  trail:()=>{ const o=[2,4,6,8,'3',10];
    return '<div class="dm col"><div class="row"><span class="dchip">Look first</span><span class="dchip w" style="--d:.6s">3·2·1</span><span class="dchip w" style="--d:1.2s">Shuffled!</span></div>'+
      '<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+[8,2,10,'3',6,4].map((n,i)=>'<span class="dg num">'+n+(n!=='3'?'<i class="w" style="--d:'+(1.4+([2,4,6,8,10].indexOf(n))*.25)+'s">'+n+'</i>':'')+'</span>').join('')+'</div></div>'; },
  anagram:()=>'<div class="dm col"><div class="row">'+'OWLF'.split('').map(c=>dt(c,'s')).join('')+'</div><div class="row">'+'WOLF'.split('').map((c,i)=>dt(c,'s on w',.4+i*.35)).join('')+'</div><span class="dok w" style="--d:2s">✓ Real word</span></div>',
  pairs:()=>'<div class="dm col">'+[['BIG','LARGE',.4],['FAST','QUICK',1],['SHUT','CLOSE',1.6]].map(([a,b,d])=>'<div class="row"><span class="dchip">'+a+'</span><span class="dchip w" style="--d:'+d+'s">'+b+'</span></div>').join('')+'</div>',
  sequence:()=>'<div class="dm col"><div class="row">'+[3,7,11,15].map(n=>dt(n,'s num')).join('')+dt('19','s on w',1)+'</div><span class="dchip w" style="--d:1.6s">+4 each time</span></div>',
  kind:()=>'<div class="dm col"><span class="dscene">“My dog has been sick all week.”</span><span class="dchip w" style="--d:.8s">That sounds worrying. How is he?</span><span class="dok w" style="--d:1.5s">✓ Kind and caring</span></div>',
  gift:()=>'<div class="dm col"><span class="dscene">Mia · Loves music</span><div class="row">'+[['📚',0],['🎧',1],['⚽',0]].map(([e,ok])=>'<span class="dc">'+e+(ok?'<i class="ring w" style="--d:.8s"></i>':'<i class="dim w" style="--d:1.4s"></i>')+'</span>').join('')+'</div></div>',
  sure:()=>'<div class="dm col"><span class="dtarget">7 × 8</span><span class="dchip w" style="--d:.7s">56</span><span class="dok w" style="--d:1.4s">✓ Right!</span></div>',
  breath:()=>'<div class="dm col"><div class="row">'+['Breathe in','Hold','Breathe out'].map((t,i)=>'<span class="dchip w" style="--d:'+(i*.8)+'s">'+t+'</span>').join('')+'</div><span class="dscene w" style="--d:2.4s">Hold the circle in · let go out</span></div>',
  holdback:()=>'<div class="dm col"><div class="row">'+[['🟢','Tap',0],['🔴','Wait',.8],['🟢','Tap',1.6]].map(([e,t,d])=>'<span class="dc">'+e+'<i class="fl" style="--d:'+d+'s"></i></span>').join('')+'</div><span class="dchip w" style="--d:2s">Tap green · hold back on red</span></div>',
  pitch:()=>'<div class="dm col"><div class="row">'+['A','B','C'].map((n,i)=>'<span class="dc">'+n+'<i class="fl" style="--d:'+(i*.5)+'s"></i></span>').join('')+'</div><span class="dchip w" style="--d:1.8s">Low → high: C, A, B</span></div>',
  beat:()=>'<div class="dm col"><div class="row">'+[['C','var(--w2)',0],['E','var(--w7)',.45],['G','var(--w5)',.9],['C+','var(--w4)',1.35]].map(([n,c,d])=>'<span class="dpad" style="--pc:'+c+';width:38px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:13px">'+n+'<i class="fl" style="--d:'+d+'s"></i><i class="fl tap" style="--d:'+(d+.2)+'s"></i></span>').join('')+'</div><span class="dchip w" style="--d:1.6s">14s Melody Tabs</span></div>',
  rotate:()=>'<div class="dm col"><span class="dtarget">⬛⬛<br>⬛</span><div class="row"><span class="dc">⬛<br>⬛⬛<i class="ring w" style="--d:.9s"></i></span><span class="dc">⬛⬛<br>&nbsp;&nbsp;⬛<i class="dim w" style="--d:1.5s"></i></span></div></div>',
  odd:()=>'<div class="dm col"><div class="row">'+[['🐕',0],['🐄',0],['🦈',1],['🐘',0]].map(([e,ok])=>'<span class="dc">'+e+(ok?'<i class="ring w" style="--d:.9s"></i>':'')+'</span>').join('')+'</div><span class="dok w" style="--d:1.5s">A shark is a fish</span></div>',
  sort:()=>'<div class="dm col"><div class="row"><span class="dchip">🌊 Water</span><span class="dchip">🌳 Land</span></div><div class="row">'+[['🐟',.4],['🦊',.9],['🦀',1.4]].map(([e,d])=>'<span class="dc w" style="--d:'+d+'s">'+e+'</span>').join('')+'</div></div>',
  catch:()=>'<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+['','⭐','','💣','','🎈','','','🍎'].map((e,i)=>'<span class="dg">'+(e?'<i class="w" style="--d:'+(i*.2)+'s;background:none">'+e+'</i>':'')+'</span>').join('')+'</div>'
};
/* goal: one line on the title screen. Sections open as little accordions. */
const HOWTO={
  ripple:{goal:'Change one letter at a time to climb from the start word to the goal.',
    Instructions:['You get 3 word ladders. Each one starts on one word and ends on another.','Drag a letter from the keyboard onto a tile (or tap the tile, then the letter) to swap it in.','Every step has to be a real four-letter word.'],
    Hints:['A hint lights up the letter to change next and what it becomes, and tells you how many steps are left.','Each hint costs 5 gold and pauses the clock while you decide.'],
    Points:['Up to 34 points per ladder when you match par (the fewest possible steps).','Each step over par costs 8 points, down to 12 for any finished ladder.','Skipping a ladder scores 0 for it.'],
    Tips:['Green tiles already match the goal: leave them alone unless you must.','Vowels are the hinge of most ladders: changing one opens new words.']},
  link:{goal:'Find the three clues that share one hidden word, then name it.',
    Instructions:['Drag three of the cards into the tray and lock them in: the rest are decoys.','Then drag the word that links all three onto them.'],
    Hints:['On the cards step, a hint shows which cards are decoys.','On the answer step, it shows the link.'],
    Points:['Points for picking the right three, and more for naming the link.','A perfect run through every round scores 100.'],
    Tips:['Say each clue with the answer in front of or behind it: queen bee, chess queen…','If one card fits two ideas, it is probably the decoy.']},
  tumble:{goal:'Fuse the numbers with + − × ÷ until you make the target.',
    Instructions:['Drag one number onto another, then pick how to fuse them.','The result replaces both tiles. Keep going until a tile matches the target.','Division only works when it comes out whole.'],
    Hints:['A hint shows the next fusion on a shortest route to the target.'],
    Points:['Up to 34 per round when you hit the target in par fusions.','8 fewer for each fusion over par, never below 10.','Every fusion counts, even ones you undo or restart, and each hint counts as one fusion.'],
    Tips:['Work backwards: what two numbers make the target?','Undo is free: try an idea and step back.']},
  forge:{goal:'Fit every piece onto the dashed shape so it is covered exactly.',
    Instructions:['Drag a piece onto the board. Tap a piece (or Rotate) to turn it first.','Drag a placed piece to move it, or drag it off the board to lift it.','The level is done when every dashed cell is covered.'],
    Hints:['A hint turns one piece the right way and lights up exactly where it goes.'],
    Points:['Up to 50 per level, minus 5 for every piece that did not fit, never below 25.'],
    Tips:['Start with the corners and narrow spots: they have the fewest ways to fit.','Big pieces first, small pieces last.']},
  path:{goal:'Link every pair of matching dots and fill the whole board.',
    Instructions:['Drag from a dot to its partner to draw a path.','Paths can’t cross and must step one square at a time.','Every square must be used: linking the pairs alone isn’t enough.'],
    Hints:['A hint lays down the correct route for one color, clearing anything in its way.'],
    Points:['50 points for each filled board, 2 boards per puzzle.'],
    Tips:['Dots on the edge usually hug the edge.','Drag back over a path to undo part of it.']},
  locks:{goal:'Set the digits so every clue is true at the same time.',
    Instructions:['Drag a digit onto a slot, or use − and +.','Each clue lights up green when it is true.','When they are all green, check the lock.'],
    Hints:['A hint tells you one digit of the code.'],
    Points:['Up to 34 per lock on the first check.','Every wrong check costs 8, never below 10.'],
    Tips:['Start with the clue that allows the fewest numbers: a product or a “double”.','The “now” value on each clue shows how far off you are.']},
  echo:{goal:'Watch and listen, then repeat the pattern. It grows each round.',
    Instructions:['Press Start and watch the pads light up and play their notes.','When it is your turn, tap the pads in the same order.','Each round adds one note to the end.'],
    Hints:['On your turn, a hint plays and lights the next pad.'],
    Points:['Your score is the share of rounds you clear: all of them is 100.'],
    Tips:['Hum along: the notes rise from the first pad to the last.','Chunk long patterns into groups of three.']},
  mood:{goal:'Read each moment and choose the feeling the person most likely has.',
    Instructions:['Read the short scene.','Drag the face that fits onto it, or tap the face.','On the hardest days, each scene has a timer.'],
    Hints:['A hint names the feeling most people would have.'],
    Points:['20 points for each scene you read right, 5 scenes per puzzle.'],
    Tips:['Look for what the person wanted and whether they got it.','Close faces are there to trip you: nervous is not scared.']},
  trail:{goal:'Study the numbers and rule first, then race the randomized shifting board.',
    Instructions:['First, look closely at the target trail and decoy tiles while the preview bar runs (or tap Start countdown early).','After the 3-2-1 countdown, every tile randomizes and decoys blend in.','Tap the targets in order while avoiding decoys. Every few taps, remaining tiles re-randomize!'],
    Hints:['A hint highlights the exact next target tile in the trail.'],
    Points:['Faster and cleaner runs score higher. Every wrong or decoy tap adds 1.5 seconds. You score at least 40 for finishing.'],
    Tips:['Use the look phase to lock the rule and starting number into your head.','Keep an eye on the Shuffle counter so mid-run scrambles don’t catch you off guard.']},
  anagram:{goal:'Unscramble the letters into a real four-letter word.',
    Instructions:['Drag letters into the four slots, or tap a letter to drop it in the next free slot.','Tap a filled slot to take its letter back. Any real word counts, not just ours.','On harder days, extra letters are mixed in that don’t belong.'],
    Hints:['A hint puts the next correct letter in its slot.'],
    Points:['Each word is worth an equal share of 100.','Wrong words and hints take some off, but a solved word always scores something.'],
    Tips:['Try common endings first: -ND, -ST, -LL, -CK.','Shuffle the tiles when you’re stuck: a new order shows new words.']},
  pairs:{goal:'Match each word to its partner: same meaning, or opposite.',
    Instructions:['The hint line says whether this round wants words that mean the same or the opposite.','Drag a word from the right onto its partner on the left, or tap one then the other.','On harder days some words on the right have no partner.'],
    Hints:['A hint lights up one correct pair.'],
    Points:['Each round is worth an equal share of 100; every wrong match costs a little.'],
    Tips:['Do the pairs you’re sure of first: fewer choices make the rest easier.']},
  sequence:{goal:'Find the rule behind the numbers and pick the next one.',
    Instructions:['Look at how each number changes to the next.','Drag the answer into the gap, or tap it.'],
    Hints:['A hint tells you the rule. Your points for that round drop a bit.'],
    Points:['Each round is worth an equal share of 100. Wrong picks cost points.'],
    Tips:['Write the gaps between numbers in your head: the gaps often have their own pattern.','If it grows fast, think × instead of +.']},
  kind:{goal:'Pick the reply that shows you really listened.',
    Instructions:['Read what your friend says.','Drag the kindest reply onto their message, or tap it.','On the hardest days each message has a timer.'],
    Hints:['A hint lights up the most caring reply.'],
    Points:['Each kind reply earns an equal share of 100.'],
    Tips:['The best replies name the feeling or ask a question; they don’t jump to advice or talk about you.']},
  gift:{goal:'Give each friend the gift they’d love most.',
    Instructions:['Read what each friend loves.','Drag a gift onto a friend, or tap the gift then the friend.','On harder days the clues are subtler and some gifts fit nobody.'],
    Hints:['A hint shows one friend and the gift that suits them.'],
    Points:['Each round is worth an equal share of 100; wrong gifts cost a little.'],
    Tips:['Start with the clearest clue and work out the rest by elimination.']},
  sure:{goal:'Answer quick mental math and logic questions as accurately as you can.',
    Instructions:['Read the question and tap the right answer straight away.','On harder days, each question has a countdown timer.'],
    Hints:['A hint rules out most of the wrong answers.'],
    Points:['Every right answer earns an equal share of 100 points.'],
    Tips:['Estimate quickly on big multiplications to eliminate far-off choices right away.']},
  breath:{goal:'Breathe with the circle: hold while you breathe in, let go to breathe out.',
    Instructions:['Tap Start, wait for the count-in.','Press and hold the circle while it grows (and while it stays big, on hold days).','Let go while it shrinks. On harder days the guide fades and you keep the rhythm yourself.'],
    Hints:['A hint reminds you of the rhythm. It’s free.'],
    Points:['Your score is the share of time your finger matched the rhythm.'],
    Tips:['Actually breathe along. It’s easier to keep time with your body than with your eyes.']},
  holdback:{goal:'Tap fast for GO signs, hold back on STOP signs.',
    Instructions:['Tap Start. Signs flash on the pad one at a time.','Tap while a GO sign shows. Don’t tap a STOP sign.','Harder days change the rule: shapes count, or the rule flips halfway.'],
    Hints:['A hint gives you a tip. It’s free.'],
    Points:['Each right call (tap or hold back) counts. Tapping a STOP sign costs extra.'],
    Tips:['Read the rule again before you start: the tricky days are all about the rule.']},
  pitch:{goal:'Listen to the notes and tell which way they go.',
    Instructions:['Easy days: hear two notes and say if the second went higher or lower.','Harder days: hear three or four notes, then tap them from lowest to highest.','Tap Again to hear them once more.'],
    Hints:['A hint tells you the direction, or which note is lowest.'],
    Points:['Each round is worth an equal share of 100. Wrong answers score 0 for that round.'],
    Tips:['Hum the notes back: your voice finds the order before your head does.']},
  beat:{goal:'Play each 14-second melody by tapping its tiles in time with the beat.',
    Instructions:['Tap Play track and listen to the 4-beat count-in.','Each track runs for 14 seconds with a live beat and musical breakdown.','Tap each tile’s tab (or press 1–4 / D F J K) as it crosses the white hit line.'],
    Hints:['A hint activates Beat Guide for the current track, highlighting the next tab and widening the timing window.'],
    Points:['Perfect hits score full credit, Good hits score partial credit, and empty-lane taps lose a little.','Your final score is the average across the tracks.'],
    Tips:['Watch the gold-rimmed Breakdown tiles — the melody splits into faster rhythmic patterns there.','Tap directly on the lane or bottom tab button on mobile for zero-latency hits.']},
  rotate:{goal:'Find the piece that is the same shape, only turned.',
    Instructions:['Look at the shape at the top.','One choice is the same piece turned around. The rest are mirror images.','On the hardest days each round has a timer.'],
    Hints:['A hint rules out some of the mirror images.'],
    Points:['Each round is worth an equal share of 100; half if you used a hint.'],
    Tips:['Follow one corner: where does the lonely square end up after the turn?']},
  odd:{goal:'All but one belong together. Find the odd one out.',
    Instructions:['Work out what most of them have in common.','Tap the one that doesn’t fit.','On harder days the odd one looks like it belongs: a bat among birds.'],
    Hints:['A hint names the group the rest belong to.'],
    Points:['Each round is worth an equal share of 100; less if you used a hint.'],
    Tips:['Think about what each thing is, not what it looks like or where it lives.']},
  sort:{goal:'Sort every item into the group it belongs to.',
    Instructions:['Read the question at the top: it tells you how to sort.','Drag each item into its group, or tap it and then the group.'],
    Hints:['A hint shows where one item goes.'],
    Points:['Each round is worth an equal share of 100; wrong drops cost a little.'],
    Tips:['Place the easy ones first. The leftovers usually make sense after.']},
  catch:{goal:'Tap the targets before they vanish, and leave the bombs alone.',
    Instructions:['Tap Start. Targets pop up around the field for a short time.','Tap each one before it fades.','From medium days up, 💣 bombs appear too. Don’t tap them.'],
    Hints:['A hint gives you a tip. It’s free.'],
    Points:['Your score is the share of targets you caught. Each bomb you tap costs 10.'],
    Tips:['Keep your eyes on the middle of the field so you notice every side.']}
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
