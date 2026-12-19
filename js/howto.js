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
  trail:()=>{ const o=[2,4,6,8,'3',10];
    return '<div class="dm col"><div class="row"><span class="dchip">Look first</span><span class="dchip w" style="--d:.6s">3·2·1</span><span class="dchip w" style="--d:1.2s">Shuffled!</span></div>'+
      '<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+[8,2,10,'3',6,4].map((n,i)=>'<span class="dg num">'+n+(n!=='3'?'<i class="w" style="--d:'+(1.4+([2,4,6,8,10].indexOf(n))*.25)+'s">'+n+'</i>':'')+'</span>').join('')+'</div></div>'; },
  anagram:()=>'<div class="dm col"><div class="row">'+'OWLF'.split('').map(c=>dt(c,'s')).join('')+'</div><div class="row">'+'WOLF'.split('').map((c,i)=>dt(c,'s on w',.4+i*.35)).join('')+'</div><span class="dok w" style="--d:2s">✓ Real word</span></div>',
  pairs:()=>'<div class="dm col">'+[['BIG','LARGE',.4],['FAST','QUICK',1],['SHUT','CLOSE',1.6]].map(([a,b,d])=>'<div class="row"><span class="dchip">'+a+'</span><span class="dchip w" style="--d:'+d+'s">'+b+'</span></div>').join('')+'</div>',
  sure:()=>'<div class="dm col"><span class="dtarget">7 × 8</span><span class="dchip w" style="--d:.7s">56</span><span class="dok w" style="--d:1.4s">✓ Right!</span></div>',
  beat:()=>'<div class="dm col"><div class="row">'+[['C','var(--w2)',0],['E','var(--w7)',.45],['G','var(--w5)',.9],['C+','var(--w4)',1.35]].map(([n,c,d])=>'<span class="dpad" style="--pc:'+c+';width:38px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:13px">'+n+'<i class="fl" style="--d:'+d+'s"></i><i class="fl tap" style="--d:'+(d+.2)+'s"></i></span>').join('')+'</div><span class="dchip w" style="--d:1.6s">Tap along to the song</span></div>',
  rotate:()=>'<div class="dm col"><span class="dtarget">⬛⬛<br>⬛</span><div class="row"><span class="dc">⬛<br>⬛⬛<i class="ring w" style="--d:.9s"></i></span><span class="dc">⬛⬛<br>&nbsp;&nbsp;⬛<i class="dim w" style="--d:1.5s"></i></span></div></div>',
  odd:()=>'<div class="dm col"><div class="row">'+[['🐕',0],['🐄',0],['🦈',1],['🐘',0]].map(([e,ok])=>'<span class="dc">'+e+(ok?'<i class="ring w" style="--d:.9s"></i>':'')+'</span>').join('')+'</div><span class="dok w" style="--d:1.5s">A shark is a fish</span></div>',
  catch:()=>'<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+['','⭐','','💣','','🎈','','','🍎'].map((e,i)=>'<span class="dg">'+(e?'<i class="w" style="--d:'+(i*.2)+'s;background:none">'+e+'</i>':'')+'</span>').join('')+'</div>',
  chain:()=>'<div class="dm col">'+['FIRE','ALARM','CLOCK'].map((w,i)=>'<div class="row'+(i?' w':'')+'" style="--d:'+(i*.8)+'s">'+w.split('').map(c=>dt(c,'s'+(i?' on':''))).join('')+'</div>').join('')+'<span class="dchip w" style="--d:2.2s">fire alarm · alarm clock</span></div>',
  pipes:()=>'<div class="dm col"><svg viewBox="0 0 132 92" width="132" height="92" fill="none" stroke="var(--c)" stroke-width="12" stroke-linecap="round" aria-hidden="true"><path d="M66 46H34Q18 46 18 30V18"/><path d="M66 46v22Q66 78 78 78H114"/><path class="w" style="--d:.8s" d="M66 46H98Q114 46 114 30V18"/><circle cx="66" cy="46" r="13" fill="#FFD43B" stroke-width="5"/></svg><span class="dok w" style="--d:1.5s">✓ All pipes flowing</span></div>',
  globe:()=>'<div class="dm col"><span class="dscene">Where is Lima?</span><span class="dc">🌎<i class="ring w" style="--d:.8s"></i></span><span class="dok w" style="--d:1.5s">90 km away · +20</span></div>',
  stack:()=>'<div class="dm col"><div class="row">'+dt('12','s')+'</div><div class="row">'+dt('5','s')+dt('7','s on w',.9)+'</div><div class="row">'+dt('2','s')+dt('3','s')+dt('4','s')+'</div><span class="dchip w" style="--d:1.6s">3 + 4 = 7</span></div>',
  safari:()=>'<div class="dm col"><div class="row">'+dt('1','s')+dt('2','s')+dt('3','s')+'</div><div class="row">'+dt('4','s')+dt('5','s')+dt('6','s')+'</div><div class="row">'+dt('7','s')+dt('8','s on w',.9)+'<span class="dt s" style="opacity:.25"></span></div><span class="dchip w" style="--d:1.4s">Slide 8 into place</span></div>',
  slip:()=>'<div class="dm col"><svg viewBox="0 0 150 90" width="170" aria-hidden="true"><rect x="3" y="3" width="126" height="84" rx="10" fill="none" stroke="currentColor" stroke-width="3" opacity=".35"/><rect x="14" y="36" width="50" height="20" rx="7" fill="#E5484D"/><rect x="78" y="32" width="20" height="50" rx="7" fill="#2F7CF6"/><path d="M106 46h34M130 37l10 9-10 9" fill="none" stroke="#E5484D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="dchip w" style="--d:1s">Blue down → red is free</span></div>',
  plots:()=>{ const g=[['6','#F9C74F'],['','#F9C74F'],['','#F9C74F'],['','#8ECDF7'],['','#F9C74F'],['','#F9C74F'],['','#F9C74F'],['2','#8ECDF7']];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,30px)">'+g.map(([n,c],i)=>'<span class="dg" style="width:30px;height:30px;display:grid;place-items:center;font-weight:800;color:#1E1832;background:'+c+'">'+n+'</span>').join('')+'</div><span class="dchip w" style="--d:1s">6 covers 6 squares</span></div>'; },
  catnap:()=>{ const C=['#FFD166','#8FD3F4','#F7A1B5','#A5DDA0'], g=[0,0,1,1,2,0,1,1,2,2,3,1,2,3,3,3];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,21px)">'+g.map((c,i)=>'<span class="dg" style="width:21px;height:21px;display:grid;place-items:center;background:'+C[c]+'">'+([1,7,8,14].includes(i)?CAT_FACE.replace('class="cnf"','width="19" height="19"'):'')+'</span>').join('')+'</div><span class="dchip w" style="--d:1s">No row, column or colour twice</span></div>'; },
  loop:()=>'<div class="dm col"><div class="row">'+dt('T','s on w',.3)+dt('E','s on w',.6)+dt('A','s on w',.9)+'</div><svg viewBox="0 0 120 22" width="130" aria-hidden="true"><path d="M8 8q52 22 104 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".5"/></svg><span class="dchip w" style="--d:1.4s">T → E → A fills TEA</span></div>',
  spill:()=>{ const C=['#E5484D','#2F7CF6','#2FA84F'], g=[0,0,1,2,0,1,1,2,2,1,0,0,1,2,2,0];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,22px)">'+g.map((c,i)=>'<span class="dg" style="background:'+C[c]+'">'+([0,1,4].includes(i)?'<i class="w" style="--d:.9s;background:'+C[1]+'"></i>':'')+'</span>').join('')+'</div><span class="dchip w" style="--d:1.4s">Pick blue → the spill grows</span></div>'; }
};
/* goal: one line on the title screen. Sections open as little accordions. */
const HOWTO={
  ripple:{goal:'Change one letter at a time to climb from the start word to the goal.',
    Instructions:['You get 3 word ladders. Each one starts on one word and ends on another.','Tap any letter tile and type a new letter with your keyboard to swap it in.','Every step must be a real four-letter English word — over 5,400 words are built in, and unfamiliar real words are verified online.'],
    Hints:['A hint lights up the letter to change next and what it becomes, and tells you how many steps are left.','Each hint costs 5 gold and pauses the clock while you decide.'],
    Points:['Up to 34 points per ladder when you match par (the fewest possible steps).','Each step over par costs 8 points, down to 12 for any finished ladder.','Skipping a ladder scores 0 for it.'],
    Tips:['Green tiles already match the goal: leave them alone unless you must.','Vowels are the hinge of most ladders: changing one opens new words — and Undo lets you backtrack freely.']},
  link:{goal:'Find the three clues that share one hidden word, then name it.',
    Instructions:['Tap three cards to highlight them in gold, then tap Confirm 3.','Then tap the word that links all three clues.'],
    Hints:['On the cards step, a hint shows which cards are decoys.','On the answer step, it shows the link.'],
    Points:['Points for picking the right three, and more for naming the link.','A perfect run through every round scores 100.'],
    Tips:['Say each clue with the answer in front of or behind it: queen bee, chess queen…','If one card fits two ideas, it is probably the decoy.']},
  tumble:{goal:'Fuse the numbers with + − × ÷ until you make the target.',
    Instructions:['Tap or drag two numbers together, then tap + − × ÷ (live previews show each result).','Use ⇄ to swap order for − and ÷. Keep going until a tile matches the target.','Division only works when it comes out whole.'],
    Hints:['A hint shows the next fusion on a shortest route to the target.'],
    Points:['Up to 34 per round when you hit the target in par fusions.','8 fewer for each fusion over par, never below 10.','Every fusion counts, even ones you undo or restart, and each hint counts as one fusion.'],
    Tips:['Work backwards: what two numbers make the target?','Undo is free: try an idea and step back.']},
  forge:{goal:'Fit every piece onto the dashed shape so it is covered exactly.',
    Instructions:['Drag a piece onto the board, or tap a piece then tap the board to place it.','Tap an already-selected piece (or Rotate) to turn it 90°. Tap a placed piece in the tray to lift it back.','The level is done when every dashed cell is covered.'],
    Hints:['A hint turns one piece the right way and lights up exactly where it goes.'],
    Points:['Up to 50 per level, minus 5 for every piece that did not fit, never below 25.'],
    Tips:['Start with the corners and narrow spots: they have the fewest ways to fit.','Big pieces first, small pieces last.']},
  path:{goal:'Link every pair of matching dots and fill the whole board.',
    Instructions:['Drag from a dot to its partner to draw a path, or press any cell along a path to trim and reroute from there.','Tap a completed path to clear it, or use Undo anytime.','Every square must be used: linking the pairs alone isn’t enough.'],
    Hints:['A hint lays down the correct route for one color, clearing anything in its way.'],
    Points:['50 points for each filled board, 2 boards per puzzle.'],
    Tips:['Dots on the edge usually hug the edge.','Watch the squares-left counter at the top as you fill the board.']},
  locks:{goal:'Set the digits so every clue is true at the same time.',
    Instructions:['Tap a digit slot to highlight it, then tap any number on the keypad (or use − / +) to fill it — the lock opens automatically once every clue turns green!','You can also drag a digit onto a slot or type 0–9 on a keyboard.'],
    Hints:['A hint fills one digit of the code.'],
    Points:['Up to 34 per lock when every clue turns green cleanly.'],
    Tips:['Start with the clue that allows the fewest numbers: a product or a “double”.','The “now” value on each clue shows how far off you are.']},
  echo:{goal:'Watch and listen, then repeat the pattern. It grows each round.',
    Instructions:['Press Start and watch the pads light up and play their notes.','When it is your turn, tap the pads in the same order.','Each round adds one note to the end.'],
    Hints:['On your turn, a hint plays and lights the next pad.'],
    Points:['Your score is the share of rounds you clear: all of them is 100.'],
    Tips:['Hum along: the notes rise from the first pad to the last.','Chunk long patterns into groups of three.']},
  trail:{goal:'Glance at the numbers and rule first, then race the randomized shifting board.',
    Instructions:['First, glance at the mixed preview board showing targets (numbered) and decoys (✕) before the bar runs out — or tap Randomize now.','After the 3-2-1 countdown, every tile randomizes into new spots and decoys blend in.','Tap the targets in order while dodging decoys. Every few taps, all remaining tiles randomize again!'],
    Hints:['A hint highlights the exact next target tile in the trail.'],
    Points:['Faster and cleaner runs score higher. Every wrong or decoy tap adds 1.5 seconds. You score at least 40 for finishing.'],
    Tips:['Lock the rule and first two tiles into your head during the glance phase.','Watch the Shuffle counter so mid-run scrambles don’t catch you off guard.']},
  anagram:{goal:'Unscramble the letters into a real four-letter word.',
    Instructions:['Drag letters into the four slots, or tap a letter to drop it in the next free slot.','Tap a filled slot to take its letter back. Any real word counts, not just ours.','On harder days, extra letters are mixed in that don’t belong.'],
    Hints:['A hint puts the next correct letter in its slot.'],
    Points:['Each word is worth an equal share of 100.','Wrong words and hints take some off, but a solved word always scores something.'],
    Tips:['Try common endings first: -ND, -ST, -LL, -CK.','Shuffle the tiles when you’re stuck: a new order shows new words.']},
  pairs:{goal:'Match each word to its partner: same meaning, or opposite.',
    Instructions:['The header says whether this round wants words that mean the same or the opposite.','Tap any word on either side to highlight it, then tap its partner on the opposite side to pair them.','On harder days some words on the right have no partner.'],
    Hints:['A hint lights up one correct pair.'],
    Points:['Each round is worth an equal share of 100; every wrong match costs a little.'],
    Tips:['Do the pairs you’re sure of first: fewer choices make the rest easier.']},
  sure:{goal:'Answer quick mental math and logic questions as accurately as you can.',
    Instructions:['Read the question and tap the right answer straight away.','On harder days, each question has a countdown timer.'],
    Hints:['A hint rules out most of the wrong answers.'],
    Points:['Every right answer earns an equal share of 100 points.'],
    Tips:['Estimate quickly on big multiplications to eliminate far-off choices right away.']},
  beat:{goal:'A song plays along: tap each tile in its lane right as the tune reaches it.',
    Instructions:['Tap Start and listen to the 4-beat count-in.','Each puzzle is one 14-second song (Theme → Breakdown → Drop), with every second shown in the 14-second tab bar.','Tap each tile’s bottom tab (or press 1–4 / D F J K) as it crosses the white hit line.'],
    Hints:['A hint activates Beat Guide for the track, highlighting the next tab and widening the timing window.'],
    Points:['Perfect hits score full credit, Good hits score partial credit, and empty-lane taps lose a little.'],
    Tips:['Follow the tune by ear: it dips when you miss and comes back on your next hit.','Watch the gold-rimmed Breakdown seconds and tiles — the beat breaks into syncopated rhythms there.','Tap directly on a lane or bottom tab button on mobile for zero-latency hits.']},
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
  catch:{goal:'Tap the targets before they vanish, and leave the bombs alone.',
    Instructions:['Tap Start. Targets pop up around the field for a short time.','Tap each one before it fades.','From medium days up, 💣 bombs appear too. Don’t tap them.'],
    Hints:['A hint gives you a tip. It’s free.'],
    Points:['Your score is the share of targets you caught. Each bomb you tap costs 10.'],
    Tips:['Keep your eyes on the middle of the field so you notice every side.']},
  chain:{goal:'Each word joins the one before it to make a compound word or pair: FIRE → ALARM → CLOCK.',
    Instructions:['Look at the last word on the train.','The next word starts with the letter shown. Tap an empty box to open your keyboard, then type the rest.','Tap any box to change the letter in it.','It must go with the word before it (fire + alarm) and also with the word after it.'],
    Hints:['A hint shows one more letter of the next word.'],
    Points:['Each word is worth an equal share of 100. Wrong tries and hints cost a little.'],
    Tips:['Say the last word out loud with different endings: fire…place, fire…work, fire…alarm.','Count the boxes: the length rules out a lot.']},
  pipes:{goal:'Turn the pipe tiles so every pipe joins up with the pump in the middle.',
    Instructions:['Tap a tile to turn it a quarter turn.','Tiles that are joined to the pump light up.','You win when every tile is lit and no pipe end points at nothing.'],
    Hints:['A hint turns one wrong tile the right way. It doesn’t add to your moves.'],
    Points:['Match the Best number of moves for full points. Each extra move costs a little.'],
    Tips:['Start at the edges: a pipe on the border can’t point off the board.','Corners can only be an end or a bend.']},
  globe:{goal:'Spin the globe and drop your pin on the city.',
    Instructions:['Drag the globe to spin it.','Tap where you think the city is. Tap again to move your pin.','Tap Drop pin. The real spot shows up with a line to your pin.'],
    Hints:['A hint names the continent and turns the globe to face it.'],
    Points:['Each city is worth an equal share of 100. The closer your pin, the more you get; very close is full points.'],
    Tips:['Think about coasts, rivers and neighbours you know.','On harder days the country isn’t named.']},
  stack:{goal:'Every block is the two blocks under it added together. Fill in the blanks.',
    Instructions:['Tap a blank block, then type its number on the pad.','A block = the block below-left + the block below-right.','You can also work down: if you know a block and one block under it, take away to get the other.'],
    Hints:['A hint fills in one block you can work out right now.'],
    Points:['Each pyramid is worth an equal share of 100. Wrong numbers and hints cost a little.'],
    Tips:['Look for three blocks in a little triangle where two are known.','The → key jumps to the next blank.']},
  safari:{goal:'Slide the tiles until the animal picture is whole again.',
    Instructions:['One square is missing. Tap or slide a tile next to the gap to move it in.','Tap further along the same row or column to slide several at once.','The little picture at the top and the numbers show where each tile goes.'],
    Hints:['A hint slides the next piece into its place for you.'],
    Points:['Finish within the target for 100 points.','More slides cost points, down to 60. Each hint costs 8.'],
    Tips:['Finish the top row first, then the next one down.','For the last two tiles of a row, bring them in together, one behind the other.']},
  slip:{goal:'Slide the bars so the red one can leave by the door.',
    Instructions:['Flat bars slide left and right. Upright bars slide up and down.','Bars cannot pass through each other.','Clear the row in front of the red bar and slide it out on the right.'],
    Hints:['A hint shows the best next slide from where you are.'],
    Points:['The fewest possible moves scores 100.','Extra moves cost points, down to 55. Undone moves are not counted. Each hint costs 8.'],
    Tips:['Work backwards: what blocks the red bar, and what blocks that?','Long bars have the fewest places to go, so plan around them.']},
  plots:{goal:'Split the whole field into rectangles, one number in each.',
    Instructions:['Drag from one corner to another to draw a plot.','Each plot holds exactly one number, and that number is how many squares it covers.','Tap a plot to remove it. Use every square.'],
    Hints:['A hint draws one correct plot.'],
    Points:['A clean solve scores 100. You have two spare plots.','Each extra plot drawn costs 4 points, up to 45. Each hint costs 8.'],
    Tips:['Start with big numbers and numbers in corners: they have the fewest shapes.','A prime number such as 5 or 7 has to be a straight strip.']},
  catnap:{goal:'Find every cat a spot where no other cat bothers it.',
    Instructions:['Place one cat in each row, each column and each colour.','Cats never touch, not even at a corner.','Mark squares you have ruled out with ✕. Switch to Cat when you are sure: a wrong spot costs a heart.'],
    Hints:['A hint places one cat for you.'],
    Points:['No hearts lost scores 100.','Each heart costs 15 points and each hint 8. Lose all three and the puzzle ends.'],
    Tips:['Sweep your finger to mark many squares at once.','Begin with the smallest colour. If a colour sits in one row, the rest of that row is empty.']},
  loop:{goal:'Use the letters on the wheel to fill the crossword.',
    Instructions:['Swipe from letter to letter to spell a word, then let go.','You can also tap letters one at a time, or type.','Real words that are not in the crossword count as bonus words.'],
    Hints:['A hint fills in one letter of the crossword.'],
    Points:['Find every word for 100 points.','Three wrong tries are free, then each costs 3 points, up to 30. A bonus word makes up for one. Each hint costs 6.'],
    Tips:['Find the longest word first: it crosses the most others.','Shuffle the wheel to see the letters afresh.']},
  spill:{goal:'Turn the whole board one colour within the move limit.',
    Instructions:['The spill starts in the top-left corner.','Tap a colour: the spill changes to it and soaks up every touching square of that colour.','Cover the board before you run out of moves.'],
    Hints:['A hint suggests a good next colour.'],
    Points:['Reach the target number of moves for 100. Extra moves cost points; running out scores by how much you covered.'],
    Tips:['Pick the colour that touches the most of your spill’s edge.','Head for the far corner early; the middle fills on its own.']}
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
