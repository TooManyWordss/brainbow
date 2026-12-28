'use strict';
/* ---------- how to play: a looping mini demo + the rules for every puzzle ----------
   Demo pieces with class "w" fade in one after another (their --d sets when) and stay up for most of the loop;
   pieces with class "fl" just flash. With reduced motion the demo shows its end state, still. */
const dt=(ch,cls,d)=>'<span class="dt'+(cls?' '+cls:'')+'"'+(d!=null?' style="--d:'+d+'s"':'')+'>'+ch+'</span>';
/* an L of three blocks, turned each way */
const dl=d=>'<svg viewBox="0 0 21 21" width="25" height="25" fill="currentColor" aria-hidden="true"><path d="'+d+'"/></svg>';
const DEMOS={
  ripple:()=>{ const L=[['COLD',-1],['CORD',2],['WORD',0],['WARD',1],['WARM',3]];
    return '<div class="dm col">'+L.map(([w,k],i)=>'<div class="row'+(i?' w':'')+'" style="--d:'+(i*.7)+'s">'+w.split('').map((c,j)=>dt(c,'s'+(j===k?' on':''))).join('')+'</div>').join('')+'</div>'; },
  link:()=>{ const C=[['BEE',1,.3],['TREE',0],['CHESS',1,.8],['SPOON',0],['CROWN',1,1.3],['RIVER',0]];
    return '<div class="dm col"><div style="display:grid;grid-template-columns:repeat(3,auto);gap:8px">'+C.map(([w,ok,d])=>'<span class="dchip" style="position:relative">'+w+(ok?'<i class="ring w" style="--d:'+d+'s"></i>':'')+'</span>').join('')+'</div>'+
      '<span class="dok w" style="--d:2s">✓ They all go with QUEEN</span></div>'; },
  tumble:()=>'<div class="dm col"><div class="row">'+[['4',.4],['×'],['6',1],['−'],['3',1.6],['='],['21']].map(([c,d])=>d?dt(c,'on w',d):'<b style="font-size:19px">'+c+'</b>').join('')+'</div>'+
    '<span class="dok w" style="--d:2.2s">✓ Every number used</span></div>',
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
  trail:()=>{ const o=[2,4,6,8,'3',10];
    return '<div class="dm col"><div class="row"><span class="dchip">Look first</span><span class="dchip w" style="--d:.6s">3·2·1</span><span class="dchip w" style="--d:1.2s">Shuffled!</span></div>'+
      '<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+[8,2,10,'3',6,4].map((n,i)=>'<span class="dg num">'+n+(n!=='3'?'<i class="w" style="--d:'+(1.4+([2,4,6,8,10].indexOf(n))*.25)+'s">'+n+'</i>':'')+'</span>').join('')+'</div></div>'; },
  anagram:()=>'<div class="dm col"><div class="row">'+'LPTANE'.split('').map(c=>dt(c,'s'+('PA'.includes(c)?' on':''))).join('')+'</div><div class="row">'+'PLANET'.split('').map((c,i)=>dt(c,'s on w',.4+i*.3)).join('')+'</div><span class="dok w" style="--d:2.3s">✓ P and A go to the final word</span></div>',
  pairs:()=>'<div class="dm col">'+[['BIG','LARGE',.4],['FAST','QUICK',1],['SHUT','CLOSE',1.6]].map(([a,b,d])=>'<div class="row"><span class="dchip">'+a+'</span><span class="dchip w" style="--d:'+d+'s">'+b+'</span></div>').join('')+'</div>',
  rotate:()=>'<div class="dm col"><span class="dtarget">'+dl('M0 0h10v10H0zM11 0h10v10H11zM0 11h10v10H0z')+'</span><div class="row"><span class="dc">'+dl('M0 0h10v10H0zM0 11h10v10H0zM11 11h10v10H11z')+'<i class="ring w" style="--d:.9s"></i></span><span class="dc">'+dl('M0 0h10v10H0zM11 0h10v10H11zM11 11h10v10H11z')+'<i class="dim w" style="--d:1.5s"></i></span></div></div>',
  odd:()=>'<div class="dm col"><div class="row">'+[['Dolphin',0],['Whale',0],['Shark',1]].map(([e,ok])=>'<span class="dc" style="font-size:13px;font-weight:700;padding:0 8px;width:auto">'+e+(ok?'<i class="ring w" style="--d:.9s"></i>':'')+'</span>').join('')+'</div><span class="dok w" style="--d:1.5s">A shark is a fish</span></div>',
  catch:()=>'<div class="dgrid" style="grid-template-columns:repeat(3,30px)">'+['','⭐','','💣','','🎈','','','🍎'].map((e,i)=>'<span class="dg">'+(e?'<i class="w" style="--d:'+(i*.2)+'s;background:none">'+pic(e)+'</i>':'')+'</span>').join('')+'</div>',
  chain:()=>'<div class="dm col">'+['FIRE','ALARM','CLOCK'].map((w,i)=>'<div class="row'+(i?' w':'')+'" style="--d:'+(i*.8)+'s">'+w.split('').map(c=>dt(c,'s'+(i?' on':''))).join('')+'</div>').join('')+'<span class="dchip w" style="--d:2.2s">fire alarm · alarm clock</span></div>',
  pipes:()=>'<div class="dm col"><svg viewBox="0 0 132 92" width="132" height="92" fill="none" stroke="var(--c)" stroke-width="12" stroke-linecap="round" aria-hidden="true"><path d="M66 46H34Q18 46 18 30V18"/><path d="M66 46v22Q66 78 78 78H114"/><path class="w" style="--d:.8s" d="M66 46H98Q114 46 114 30V18"/><circle cx="66" cy="46" r="13" fill="#FFD43B" stroke-width="5"/></svg><span class="dok w" style="--d:1.5s">✓ All pipes flowing</span></div>',
  globe:()=>'<div class="dm col"><span class="dscene">Where is Lima?</span><span class="dc">'+pic('🌎')+'<i class="ring w" style="--d:.8s"></i></span><span class="dok w" style="--d:1.5s">90 km away · +20</span></div>',
  stack:()=>'<div class="dm col"><div class="row">'+dt('12','s')+'</div><div class="row">'+dt('5','s')+dt('7','s on w',.9)+'</div><div class="row">'+dt('2','s')+dt('3','s')+dt('4','s')+'</div><span class="dchip w" style="--d:1.6s">3 + 4 = 7</span></div>',
  safari:()=>'<div class="dm col"><div class="row">'+dt('1','s')+dt('2','s')+dt('3','s')+'</div><div class="row">'+dt('4','s')+dt('5','s')+dt('6','s')+'</div><div class="row">'+dt('7','s')+dt('8','s on w',.9)+'<span class="dt s" style="opacity:.25"></span></div><span class="dchip w" style="--d:1.4s">Slide 8 into place</span></div>',
  slip:()=>'<div class="dm col"><svg viewBox="0 0 150 90" width="170" aria-hidden="true"><rect x="3" y="3" width="126" height="84" rx="10" fill="none" stroke="currentColor" stroke-width="3" opacity=".35"/><rect x="14" y="36" width="50" height="20" rx="7" fill="#E5484D"/><rect x="78" y="32" width="20" height="50" rx="7" fill="#2F7CF6"/><path d="M106 46h34M130 37l10 9-10 9" fill="none" stroke="#E5484D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="dchip w" style="--d:1s">Blue down → red is free</span></div>',
  plots:()=>{ const g=[['6','#F9C74F'],['','#F9C74F'],['','#F9C74F'],['','#8ECDF7'],['','#F9C74F'],['','#F9C74F'],['','#F9C74F'],['2','#8ECDF7']];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,30px)">'+g.map(([n,c],i)=>'<span class="dg" style="width:30px;height:30px;display:grid;place-items:center;font-weight:800;color:#1E1832;background:'+c+'">'+n+'</span>').join('')+'</div><span class="dchip w" style="--d:1s">6 covers 6 squares</span></div>'; },
  catnap:()=>{ const C=['#FFD166','#8FD3F4','#F7A1B5','#A5DDA0'], g=[0,0,1,1,2,0,1,1,2,2,3,1,2,3,3,3];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,21px)">'+g.map((c,i)=>'<span class="dg" style="width:21px;height:21px;display:grid;place-items:center;background:'+C[c]+'">'+([1,7,8,14].includes(i)?CAT_FACE.replace('class="cnf"','width="19" height="19"'):'')+'</span>').join('')+'</div><span class="dchip w" style="--d:1s">No row, column or colour twice</span></div>'; },
  loop:()=>'<div class="dm col"><div class="row">'+dt('T','s on w',.3)+dt('E','s on w',.6)+dt('A','s on w',.9)+'</div><svg viewBox="0 0 120 22" width="130" aria-hidden="true"><path d="M8 8q52 22 104 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".5"/></svg><span class="dchip w" style="--d:1.4s">T → E → A fills TEA</span></div>',
  sour:()=>{ const g=[0,1,1,0,1,0,0,1];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,32px)">'+g.map((f,i)=>'<span class="dg" style="width:32px;height:32px;display:grid;place-items:center;background:#FFF8EA">'+(FRUIT_ART[f].replace('<svg','<svg width="26" height="26"'+([2,5].includes(i)?' class="w" style="--d:'+(i*.3)+'s"':'')))+'</span>').join('')+'</div><span class="dchip w" style="--d:2s">Two of each, never three in a row</span></div>'; },
  bee:()=>'<div class="dm col"><svg viewBox="0 0 150 82" width="180" aria-hidden="true">'+[[25,24],[59,24],[93,24],[42,54],[76,54],[110,54]].map(([x,y])=>'<path d="M'+x+' '+(y-19)+'l16 9.5v19l-16 9.5-16-9.5v-19z" fill="#FFC83D"/>').join('')+'<path class="w" style="--d:.5s" d="M25 24L42 54 59 24 76 54 93 24 110 54" fill="none" stroke="#2B2140" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+[[25,24,1],[59,24,2],[110,54,3]].map(([x,y,n])=>'<circle cx="'+x+'" cy="'+y+'" r="9" fill="#fff"/><text x="'+x+'" y="'+(y+4.5)+'" text-anchor="middle" font-size="13" font-weight="800" fill="#2B2140">'+n+'</text>').join('')+'</svg><span class="dchip w" style="--d:1.4s">1 → 2 → 3, every cell once</span></div>',
  hue:()=>{ const g=[0,1,2,1,2,0,2,0,1];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(3,27px)">'+g.map((k,i)=>'<span class="dg" style="width:27px;height:27px;display:grid;place-items:center;background:#FFFDF7">'+hueArt(k).replace('<svg','<svg width="23" height="23"'+(i%4===0?' class="w" style="--d:'+(.3+i*.2)+'s"':''))+'</span>').join('')+'</div><span class="dchip w" style="--d:2.2s">Each colour once per line</span></div>'; },
  spill:()=>{ const C=['#E5484D','#2F7CF6','#2FA84F'], g=[0,0,1,2,0,1,1,2,2,1,0,0,1,2,2,0];
    return '<div class="dm col"><div class="dgrid" style="grid-template-columns:repeat(4,22px)">'+g.map((c,i)=>'<span class="dg" style="background:'+C[c]+'">'+([0,1,4].includes(i)?'<i class="w" style="--d:.9s;background:'+C[1]+'"></i>':'')+'</span>').join('')+'</div><span class="dchip w" style="--d:1.4s">Pick blue → the spill grows</span></div>'; }
};
/* goal: one line on the title screen. Sections open as little accordions. */
const HOWTO={
  ripple:{goal:'Change one letter at a time to climb from the start word to the goal.',
    Instructions:['There is one ladder a day. Easy has 3 letters and 4 steps. Medium and Hard have 4 letters, Super Hard and Omega 5, with 5 to 8 steps.','Tap any letter tile and type a new letter to swap it in.','Every step must be a real English word. Any real word counts: one we don’t know yet is looked up online.'],
    Hints:['A hint lights up the letter to change next and what it becomes, and tells you how many steps are left.'],
    Points:['Match the best number of steps for all 70.','Extra steps cost points, down to 21 for any finished ladder. Giving up scores 0.'],
    Tips:['On long ladders you often have to move away from the goal before you can get closer.','Vowels are the hinge of most ladders: changing one opens new words. Undo lets you backtrack freely.']},
  link:{goal:'Find the three cards that share one hidden word.',
    Instructions:['One word goes with three of the cards. The rest are decoys.','Tap your three cards, then tap Check these 3. The word is shown afterwards.','You get two tries. Harder days add more cards, up to 16.'],
    Hints:['A hint clears away half of the decoys that are left.'],
    Points:['Three right cards on the first try earn all 70.','A second try halves that, and each hint takes off a fifth.'],
    Tips:['Say a word in front of or behind each card: queen bee, chess queen…','Some decoys fit two of the cards. The right word must fit all three.']},
  tumble:{goal:'Put every number in a blank so the sum is true.',
    Instructions:['The signs are already set. You only place the four or five numbers, and each is used once.','Drag a number to a blank, or tap it to fill the next one. Drag or tap two placed numbers to swap them.','Normal maths rules: × and ÷ are worked out before + and −.'],
    Hints:['A hint puts one number in its place and locks it.'],
    Points:['Hit the target for all 70.','Every full sum that misses costs about 8 points, and each hint about 14.'],
    Tips:['Do the × and ÷ parts first: they change the total the most.','If you are a little off, swap two numbers that are close together.']},
  forge:{goal:'Fit every piece onto the dashed shape so it is covered exactly.',
    Instructions:['Drag a piece onto the board, or tap a piece then tap the board to place it.','Tap an already-selected piece (or Rotate) to turn it 90°. Tap a placed piece in the tray to lift it back.','The level is done when every dashed cell is covered.','On Easy and Medium a piece turns itself to fit where you drop it. From Hard on, turn it yourself first.'],
    Hints:['A hint turns one piece the right way and lights up exactly where it goes.'],
    Points:['A full board earns all 70. Every piece that did not fit costs about 7.'],
    Tips:['Start with the corners and narrow spots: they have the fewest ways to fit.','Big pieces first, small pieces last.']},
  path:{goal:'Link every pair of matching dots and fill the whole board.',
    Instructions:['Drag from a dot to its partner to draw a path, or press any cell along a path to trim and reroute from there.','Tap a completed path to clear it, or use Undo anytime.','Every square must be used: linking the pairs alone isn’t enough.'],
    Hints:['A hint lays down the correct route for one color, clearing anything in its way.'],
    Points:['Fill the board for all 70.'],
    Tips:['Dots on the edge usually hug the edge.','Watch the squares-left counter at the top as you fill the board.']},
  locks:{goal:'Set the digits so every clue is true at the same time.',
    Instructions:['Type on the keypad: each digit goes in the lit slot and the next slot lights up.','Tap a slot to choose it, or use − and + to nudge it.','The lock opens by itself once every clue turns green.','Harder levels add more slots (up to 5, A to E) and new clue types: products, differences, “double”, odd or even, and “÷ 3 leaves”.'],
    Hints:['A hint tells you one digit of the code.'],
    Points:['Open the lock for all 70. Each hint costs about 14.'],
    Tips:['Start with the clue that allows the fewest numbers: a product or a “double”.','The number on the right of each clue shows what you have now.']},
  trail:{goal:'Glance at the numbers and rule first, then race the randomized shifting board.',
    Instructions:['First, glance at the mixed preview board showing targets (numbered) and decoys (✕) before the bar runs out — or tap Randomize now.','After the 3-2-1 countdown, every tile randomizes into new spots and decoys blend in.','Tap the targets in order while dodging decoys. Every few taps, all remaining tiles randomize again!'],
    Hints:['A hint highlights the exact next target tile in the trail.'],
    Points:['A run with no wrong taps earns all 70. Each wrong or decoy tap costs about 6.'],
    Tips:['Lock the rule and first two tiles into your head during the glance phase.','Watch the Shuffle counter so mid-run scrambles don’t catch you off guard.']},
  anagram:{goal:'Unscramble every word, then the final word their gold letters make.',
    Instructions:['Drag letters into the slots, or tap a letter to drop it in the next free slot.','Tap a filled slot to take its letter back. Any real word that uses the letters counts.','Each word you solve gives you its gold letters. When all the words are done, unscramble the gold letters too.','Easy has three words of 5 and 6 letters. Omega has four of 7 and 8.'],
    Hints:['A hint puts the next correct letter in its slot.'],
    Points:['Every word, the final one included, is worth an equal share of the 70.','A wrong word costs a fifth of its share and a hint about a third. A solved word always scores something.'],
    Tips:['Look for common endings first: -ING, -ED, -ER, -EST.','Shuffle the tiles when you are stuck: a new order shows new words.','Watch the gold letters fill up. You may see the final word coming.']},
  pairs:{goal:'Match each word to its partner. Every round asks for a different kind.',
    Instructions:['There are five rounds. The line at the top says what to look for: same meaning, opposite, plural and two more that change from day to day.','Tap any word on either side to highlight it, then tap its partner on the opposite side to pair them.','Some words on the right are traps and fit nothing.','Every level has the same rounds. Harder levels use harder words.'],
    Hints:['A hint lights up one correct pair.'],
    Points:['The five rounds share the 70 points equally.','A wrong match costs about 2 points and a hint about 3.'],
    Tips:['Do the pairs you’re sure of first: fewer choices make the rest easier.','Read what the round asks for. A word that means the same is the trap in an opposites round.']},
  rotate:{goal:'Find the piece that is the same shape, only turned.',
    Instructions:['Look at the shape at the top.','One choice is the same piece turned around. The others are flipped or have one block out of place.','There are five or six shapes to get through. Harder days use bigger shapes and more choices, and the last two levels have a timer on each shape.'],
    Hints:['A hint rules out some of the wrong choices.'],
    Points:['The shapes share the 70 points equally. A hint halves the points for that shape.','A wrong pick gets one more try, worth 40% of that.'],
    Tips:['Follow one corner: where does the lonely square end up after the turn?','Count the blocks along the longest side to catch a moved block.']},
  odd:{goal:'All but one belong together. Find the odd one out.',
    Instructions:['Work out what most of them have in common.','Tap the one that doesn’t fit. It often looks like it belongs: a bat among birds.','There are 8 to 12 rounds. Harder days have more rounds and more words in each.'],
    Hints:['A hint names the group the rest belong to.'],
    Points:['The rounds share the 70 points equally. A hint costs some of the points for that round.','A wrong pick gets one more try, worth 40% of that.'],
    Tips:['Read every word before you tap: the first thing that looks wrong is often a trap.']},
  catch:{goal:'Tap the targets before they vanish, and leave the bombs alone.',
    Instructions:['Tap Start. Targets keep popping up until the clock runs out.','They come faster and vanish sooner as the round goes on.','Harder levels are quicker, with smaller targets and more bombs.','Don’t tap the bombs. A new bomb does nothing until it has fully popped up.'],
    Hints:['A hint gives you a tip. It’s free.'],
    Points:['Catch nine in ten targets for all 70. Each bomb you tap takes back one catch.','Tapping an empty spot costs nothing.'],
    Tips:['Keep your eyes on the middle of the field so you notice every side.']},
  chain:{goal:'Each word joins the one before it to make a compound word or pair: FIRE → ALARM → CLOCK.',
    Instructions:['Look at the last word on the train.','The next word starts with the letter shown. Tap an empty box to open your keyboard, then type the rest.','Tap any box to change the letter in it.','Any word that fits the boxes and goes with the one before it (fire + alarm) counts, as long as the train can go on from there.'],
    Hints:['A hint shows one more letter of the next word.'],
    Points:['Each word is worth an equal share of 70. Wrong tries and hints cost a little. A word that fits but leads nowhere is free.'],
    Tips:['Say the last word out loud with different endings: fire…place, fire…work, fire…alarm.','Count the boxes: the length rules out a lot.']},
  pipes:{goal:'Turn the pipe tiles so every pipe joins up with the pump in the middle.',
    Instructions:['Tap a tile to turn it a quarter turn.','Tiles that are joined to the pump light up.','You win when every tile is lit and no pipe end points at nothing.'],
    Hints:['A hint turns one wrong tile the right way. It doesn’t add to your moves.'],
    Points:['Match the best number of moves for all 70. Extra moves and hints cost a little.'],
    Tips:['Start at the edges: a pipe on the border can’t point off the board.','Corners can only be an end or a bend.']},
  globe:{goal:'Spin the globe and drop your pin on the city.',
    Instructions:['Drag the globe to spin it. Pinch, scroll or use + and − to zoom in.','The map shows real mountains, rivers and sea floor: use them as clues.','Tap where you think the city is. Tap again to move your pin.','Tap Drop pin. The real spot shows up with a line to your pin.'],
    Hints:['A hint names the continent and turns the globe to face it.'],
    Points:['The closer your pin, the more of the 70 you get.'],
    Tips:['Think about coasts, rivers and neighbours you know.','On harder days the country isn’t named.']},
  stack:{goal:'Every block is the two blocks under it added together. Fill in the blanks.',
    Instructions:['Drag a number tile onto a blank block, or tap the block and then its number. Some of the tiles fit nowhere.','A block = the block below-left + the block below-right.','You can also work down: if you know a block and one block under it, take away to get the other.'],
    Hints:['A hint fills in one block you can work out right now.'],
    Points:['Finish the pyramid for all 70. Each wrong number costs 7 and each hint about 10.'],
    Tips:['Look for three blocks in a little triangle where two are known.','Work the number out before you look at the tiles: some are only 1 or 2 away from the right one.']},
  safari:{goal:'Slide the tiles until the animal picture is whole again.',
    Instructions:['One square is missing. Tap or slide a tile next to the gap to move it in.','Tap further along the same row or column to slide several at once.','The little picture at the top and the numbers show where each tile goes.'],
    Hints:['A hint slides the next piece into its place for you.'],
    Points:['Finish within the target for all 70.','More slides cost points, down to 42. Each hint costs about 6.'],
    Tips:['Finish the top row first, then the next one down.','For the last two tiles of a row, bring them in together, one behind the other.']},
  slip:{goal:'Slide the bars so the red one can leave by the door.',
    Instructions:['Flat bars slide left and right. Upright bars slide up and down.','Bars cannot pass through each other.','Clear the row in front of the red bar and slide it out on the right.'],
    Hints:['A hint shows the best next slide from where you are.'],
    Points:['The fewest possible moves earns all 70.','Extra moves cost points, down to about 39. Undone moves are not counted. Each hint costs about 6.'],
    Tips:['Work backwards: what blocks the red bar, and what blocks that?','Long bars have the fewest places to go, so plan around them.']},
  plots:{goal:'Split the whole field into rectangles, one number in each.',
    Instructions:['Drag from one corner to another to draw a plot.','Each plot holds exactly one number, and that number is how many squares it covers.','Tap a plot to remove it. Use every square.'],
    Hints:['A hint draws one correct plot.'],
    Points:['A clean solve earns all 70. You have two spare plots.','Each extra plot you draw costs about 3, and each hint about 6.'],
    Tips:['Few numbers fit only one way at first. Rule shapes out with their neighbours, starting with big numbers and corners.','A prime number such as 5 or 7 has to be a straight strip.']},
  catnap:{goal:'Find every cat a spot where no other cat bothers it.',
    Instructions:['Place one cat in each row, each column and each colour.','Cats never touch, not even at a corner.','Tap a square to place a cat. A wrong spot turns into a red ✕ and costs a heart.','Double-tap a cat to take it away. Swipe over squares to mark them with ✕, and swipe again to clear them.'],
    Hints:['A hint places one cat for you.'],
    Points:['No hearts lost earns all 70.','Each heart costs about 11 and each hint about 6. Lose all three and the puzzle ends.'],
    Tips:['Mark what you have ruled out before you tap: the square that is left is the cat.','Begin with the smallest colour. If a colour sits in one row, the rest of that row is empty.']},
  loop:{goal:'Use the letters on the wheel to fill the crossword.',
    Instructions:['Swipe from letter to letter to spell a word, then let go.','You can also tap letters one at a time, or type.','Any real word that is not in the crossword counts as a bonus word.'],
    Hints:['A hint fills in one letter of the crossword.'],
    Points:['Find every word for all 70.','Three wrong tries are free, then each costs about 2. A bonus word makes up for one. Each hint costs about 4.'],
    Tips:['Find the longest word first: it crosses the most others.','Shuffle the wheel to see the letters afresh.']},
  sour:{goal:'Pack the crate with strawberries and lemons in perfect balance.',
    Instructions:['Pick a fruit, then tap squares to place it. Tap again to take it back.','Every row and column holds as many strawberries as lemons.','Never put three of the same fruit side by side, across or down.','A dashed punnet shows how many lemons go inside it.'],
    Hints:['A hint fixes a wrong fruit, or fills in one square.'],
    Points:['Two slips are free. A slip is a fruit that breaks a rule as you place it.','Each extra slip costs about 3 and each hint about 6.'],
    Tips:['Two alike side by side? The squares at both ends are the other fruit.','A gap between two alike is the other fruit too.','You never need to guess.']},
  bee:{goal:'Fly one route through the whole comb, calling at the flowers in order.',
    Instructions:['Drag from cell to cell, or tap the next one. The bee starts on flower 1.','Visit every open cell exactly once and finish on the last flower.','Brown cells are sealed with wax: fly around them.','Go back along your trail, or tap a cell on it, to undo.'],
    Hints:['A hint takes you back to the last good cell if needed, then flies the next few.'],
    Points:['Fill the comb for all 70. Going back is free.','Each hint costs about 6.'],
    Tips:['Clear out corners and edges before you move on.','A cell with only two open neighbours has to be flown straight through.']},
  hue:{goal:'Give every row, column and patch one of each colour.',
    Instructions:['Pick a colour, then tap squares to place it. Tap again to take it back.','No colour may repeat in a row or a column.','Thick lines mark the patches. Each patch holds every colour once too.'],
    Hints:['A hint fixes a wrong colour, or fills in one square.'],
    Points:['Two slips are free. A slip is a colour that clashes as you place it.','Each extra slip costs about 3 and each hint about 6.'],
    Tips:['Follow one colour at a time and look for the patch where it has a single spot left.','The symbols match the colours, so you can go by shape.']},
  spill:{goal:'Turn the whole board one colour within the move limit.',
    Instructions:['The spill starts in the top-left corner.','Tap a colour: the spill changes to it and soaks up every touching square of that colour.','Cover the board before you run out of moves.'],
    Hints:['A hint suggests a good next colour.'],
    Points:['Reach the target number of moves for all 70. Extra moves cost about 8 each.','Run out of moves and you score for how much you covered.'],
    Tips:['Pick the colour that touches the most of your spill’s edge.','Head for the far corner early; the middle fills on its own.']}
};
const SECTS=['Instructions','Hints','Points','Tips'];
/* the two halves of every score: solving it well, then how quickly */
function pointsOf(g){
  const t=(SPEED_SECS[g.id]||[])[diffLv()];
  return HOWTO[g.id].Points.map((x,i)=>i?x:'Solving, up to '+SKILL_MAX+': '+x).concat(
    'Speed, up to '+SPEED_MAX+': '+(g.id==='catch'?'the sooner you tap each target after it appears, the more you get.':
      g.id==='trail'?'the quicker you finish the trail, the more you get. Wrong taps add time.':
      'finish within '+fmtT(t)+' today for all of it. It fades to nothing by '+fmtT(t*3)+'.'),
    'A messy solve earns a smaller share of the speed points, so rushing does not pay.');
}
function openHowTo(){
  const g=curGame; if(!g) return;
  const H=HOWTO[g.id]; const did=gPause(false);
  openSheet('<div class="howto" style="--c:'+g.c+'">'+sheetHead('How to play')+
    '<div class="demo" aria-hidden="true">'+DEMOS[g.id]()+'</div>'+
    '<p class="hgoal">'+esc(H.goal)+'</p>'+
    SECTS.map((k,i)=>'<details class="acc"'+(i===0?' open':'')+'><summary>'+k+'</summary><ul>'+(k==='Points'?pointsOf(g):H[k]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>').join('')+
    '<button class="btn primary block" style="margin-top:14px;padding:12px" data-act="closesheet">'+(gStage==='play'?'Back to the puzzle':'Got it')+'</button></div>',
    {onClose:did?gResume:null});
}
