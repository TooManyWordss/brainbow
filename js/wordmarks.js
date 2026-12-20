'use strict';
/* ---------- game wordmarks: each game's name is its icon ----------
   One system for every game, so the board reads as a family:
   - one ink: solid white only. Detail is cut out of the white in the band colour (var(--c)); nothing is see-through.
   - one weight: lines and outlines are 5-7 units thick, never thin, never dashed.
   - the mechanic lives in the lettering: tiles to swap, a grid to split, a pipe that turns up, not a separate pictogram.
   - one footprint: two rows in a 220x124 box, filling x 18-202 and y 12-112, so every mark carries the same weight.
   - one device: a white tag with the word cut out of it, used for the second word or the key word. */
const WM_W='#fff', WM_K='var(--c)';
/* text: x,y baseline, s size, o.a anchor (start|middle), o.k cut out, o.w fixed width, o.tr transform */
function wmT(x,y,s,t,o){ o=o||{};
  return '<text x="'+x+'" y="'+y+'" font-size="'+s+'" text-anchor="'+(o.a||'middle')+'" fill="'+(o.k?WM_K:WM_W)+'" class="wmt"'+
    (o.w?' textLength="'+o.w+'" lengthAdjust="spacingAndGlyphs"':'')+(o.tr?' transform="'+o.tr+'"':'')+'>'+t+'</text>'; }
/* tag: a white rounded bar with the word cut out, centred */
function wmTag(x,y,w,h,t,s,tw){
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+Math.round(h*.26)+'" fill="'+WM_W+'"/>'+
    wmT(x+w/2,(y+h/2+s*.36).toFixed(1),s,t,{k:1,w:tw}); }
/* tile: a square letter tile centred on cx,cy; o.out = outlined (white letter), o.rot = degrees */
function wmTile(cx,cy,z,t,s,o){ o=o||{}; const h=z/2; s=Math.round(s*1.25); /* letters fill the tile */
  const box=o.out
    ?'<rect x="'+(cx-h+3)+'" y="'+(cy-h+3)+'" width="'+(z-6)+'" height="'+(z-6)+'" rx="'+Math.round(z*.2)+'" fill="none" stroke="'+WM_W+'" stroke-width="6"/>'
    :'<rect x="'+(cx-h)+'" y="'+(cy-h)+'" width="'+z+'" height="'+z+'" rx="'+Math.round(z*.22)+'" fill="'+WM_W+'"/>';
  const inner=box+(t?wmT(cx,(cy+s*.36).toFixed(1),s,t,{k:!o.out}):'');
  return o.rot?'<g transform="rotate('+o.rot+' '+cx+' '+cy+')">'+inner+'</g>':inner; }
const WM_LINE=' fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"';

const WORDMARKS = {
  /* WORD RIPPLE: the word as ladder tiles, its R lifted mid-swap, over RIPPLE and one bold wave */
  ripple:
    wmTile(35,34,40,'W',26)+wmTile(85,34,40,'O',26)+wmTile(135,26,40,'R',26,{out:1})+wmTile(185,34,40,'D',26)+
    wmT(110,95,40,'RIPPLE',{w:176})+
    '<path d="M22 109q14.7-8 29.3 0t29.3 0 29.3 0 29.3 0 29.3 0 29.3 0"'+WM_LINE+' stroke-width="5"/>',

  /* LINK LOGIC: LINK beside two linked rings, the hidden word cut out of the LOGIC tag */
  link:
    wmT(18,56,46,'LINK',{a:'start',w:110})+
    '<rect x="142" y="18" width="38" height="26" rx="13"'+WM_LINE+' stroke-width="6"/>'+
    '<rect x="164" y="32" width="38" height="26" rx="13"'+WM_LINE+' stroke-width="6"/>'+
    wmTag(18,68,184,44,'LOGIC',28,116),

  /* TARGET TUMBLE: a bullseye leads TARGET; TUMBLE falls as tilted number-fusion tiles */
  tumble:
    '<circle cx="38" cy="34" r="18"'+WM_LINE+' stroke-width="6"/><circle cx="38" cy="34" r="6.5" fill="#fff"/>'+
    wmT(66,52,36,'TARGET',{a:'start',w:136})+
    ['T','U','M','B','L','E'].map((c,i)=>wmTile(31+i*31.6,i%2?95:88,28,c,19,{rot:i%2?8:-8})).join(''),

  /* SHAPE FORGE: an empty 2x2 board next to SHAPE, and the solid piece that fills it next to FORGE */
  forge:
    '<rect x="21" y="15" width="38" height="38" rx="7"'+WM_LINE+' stroke-width="6"/>'+
    '<path d="M40 15v38M21 34h38"'+WM_LINE+' stroke-width="5"/>'+
    wmT(70,52,38,'SHAPE',{a:'start',w:132})+
    wmT(18,108,38,'FORGE',{a:'start',w:132})+
    '<g fill="#fff"><rect x="160" y="68" width="20" height="20" rx="5"/><rect x="160" y="91" width="20" height="20" rx="5"/><rect x="183" y="91" width="20" height="20" rx="5"/></g>',

  /* PATH & PARADOX: a line runs from a dot beside PATH round into the PARADOX tag */
  path:
    wmT(18,54,44,'PATH',{a:'start',w:112})+
    '<path d="M150 30H176Q190 30 190 44V70"'+WM_LINE+' stroke-width="7"/>'+
    '<circle cx="148" cy="30" r="9" fill="#fff"/>'+
    wmTag(18,68,184,44,'&amp; PARADOX',24,150),

  /* NUMBER LOCKS: the padlock is the word; NUMBER and LOCKS are cut out of its body */
  locks:
    '<path d="M74 54V38a36 26 0 0 1 72 0V54"'+WM_LINE+' stroke-width="10"/>'+
    '<rect x="22" y="48" width="176" height="66" rx="14" fill="#fff"/>'+
    wmT(110,72,17,'NUMBER',{k:1,w:86})+
    wmT(110,104,32,'LOCKS',{k:1,w:132}),

  /* ECHO BEAT: ECHO sends out two sound waves; BEAT is the four pads, the last one still to repeat */
  echo:
    wmT(18,54,44,'ECHO',{a:'start',w:122})+
    '<path d="M156 23q11 13 0 26M174 13q20 23 0 46"'+WM_LINE+' stroke-width="6"/>'+
    wmTile(38,91,40,'B',26)+wmTile(86,91,40,'E',26)+wmTile(134,91,40,'A',26)+wmTile(182,91,40,'T',26,{out:1}),

  /* TAP TRAIL: numbered stops joined in order, over a TAP tag and TRAIL */
  trail:
    '<path d="M34 36L110 24L186 36"'+WM_LINE+' stroke-width="6"/>'+
    ['1','2','3'].map((n,i)=>'<circle cx="'+(34+i*76)+'" cy="'+(i===1?24:36)+'" r="15" fill="#fff"/>'+wmT(34+i*76,(i===1?24:36)+7,19,n,{k:1})).join('')+
    wmTag(18,70,74,42,'TAP',24,50)+
    wmT(100,106,40,'TRAIL',{a:'start',w:102}),

  /* LETTER SWAP: the LETTER tag over SWAP tiles, the middle two turning past each other */
  anagram:
    wmTag(18,12,184,42,'LETTER',27,132)+
    wmTile(38,90,40,'S',26)+wmTile(86,86,40,'W',26,{rot:-12})+wmTile(134,94,40,'A',26,{rot:12})+wmTile(182,90,40,'P',26),

  /* WORD PAIRS: two tags joined by one line, a matched pair */
  pairs:
    wmTag(18,12,116,42,'WORD',27,88)+
    '<path d="M134 33H168Q184 33 184 49V70"'+WM_LINE+' stroke-width="7"/>'+
    '<path d="M36 54V75Q36 91 52 91H86"'+WM_LINE+' stroke-width="7"/>'+
    wmTag(86,70,116,42,'PAIRS',27,92),

  /* SURE THING: a SURE tag stamped with a tick, over THING */
  sure:
    wmTag(18,12,128,44,'SURE',30,92)+
    '<circle cx="178" cy="34" r="22" fill="#fff"/>'+
    '<path d="M167 34l7 7 13-14" fill="none" stroke="var(--c)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'+
    wmT(110,108,44,'THING',{w:184}),

  /* BEAT KEEPER: notes falling down four lanes onto the hit line, beside BEAT; the KEEPER tag below */
  beat:
    '<g fill="#fff"><rect x="18" y="30" width="16" height="20" rx="5"/><rect x="39" y="12" width="16" height="20" rx="5"/><rect x="60" y="34" width="16" height="16" rx="5"/><rect x="81" y="20" width="16" height="20" rx="5"/></g>'+
    '<path d="M18 57H97"'+WM_LINE+' stroke-width="5"/>'+
    wmT(108,56,44,'BEAT',{a:'start',w:94})+
    wmTag(18,70,184,42,'KEEPER',27,136),

  /* TURN IT: TURN over an IT tile caught mid-turn between two turning arrows */
  rotate:
    wmT(110,54,48,'TURN',{w:184})+
    '<g transform="rotate(-14 110 90)"><rect x="80" y="70" width="60" height="40" rx="10" fill="#fff"/>'+wmT(110,100.5,28,'IT',{k:1})+'</g>'+
    '<path d="M60 108Q40 86 62 66"'+WM_LINE+' stroke-width="7"/><path d="M52 64H63V75"'+WM_LINE+' stroke-width="7"/>'+
    '<path d="M160 72Q180 94 158 114"'+WM_LINE+' stroke-width="7"/><path d="M168 114H157V103"'+WM_LINE+' stroke-width="7"/>',

  /* ODD ONE OUT: three circles and one tilted square that does not belong, over ODD and a ONE OUT tag */
  odd:
    '<g fill="#fff"><circle cx="37" cy="34" r="19"/><circle cx="85" cy="34" r="19"/><circle cx="133" cy="34" r="19"/></g>'+
    '<rect x="166" y="17" width="34" height="34" rx="6" fill="#fff" transform="rotate(18 183 34)"/>'+
    wmT(18,108,40,'ODD',{a:'start',w:80})+
    wmTag(106,70,96,42,'ONE OUT',19,76),

  /* QUICK CATCH: QUICK speeds in on motion lines; CATCH is held in a catching frame */
  catch:
    '<path d="M18 22H42M26 36H46M18 50H42"'+WM_LINE+' stroke-width="6"/>'+
    wmT(68,54,44,'QUICK',{a:'start',w:134,tr:'skewX(-12)'})+
    '<path d="M24 82V72H38M182 72H196V82M196 100V110H182M38 110H24V100"'+WM_LINE+' stroke-width="6"/>'+
    wmT(110,104,34,'CATCH',{w:132}),

  /* WORD TRAIN: WORD as four coupled wagons on wheels, TRAIN on its rail */
  chain:
    '<path d="M54 32H70M102 32H118M150 32H166"'+WM_LINE+' stroke-width="6"/>'+
    ['W','O','R','D'].map((c,i)=>{ const x=38+i*48; return '<rect x="'+(x-18)+'" y="14" width="36" height="34" rx="7" fill="#fff"/>'+wmT(x,40,24,c,{k:1})+
      '<circle cx="'+(x-9)+'" cy="54" r="5" fill="#fff"/><circle cx="'+(x+9)+'" cy="54" r="5" fill="#fff"/>'; }).join('')+
    wmT(110,100,42,'TRAIN',{w:170})+
    '<path d="M20 110H200"'+WM_LINE+' stroke-width="5"/>',

  /* PIPE UP: a hollow pipe runs along the bottom and turns up into the UP tag */
  pipes:
    wmT(18,62,46,'PIPE',{a:'start',w:116})+
    '<path d="M24 98H151Q175 98 175 74V48"'+WM_LINE+' stroke-width="18"/>'+
    '<path d="M24 98H151Q175 98 175 74V48" fill="none" stroke="var(--c)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'+
    wmTag(146,10,58,38,'UP',24,34),

  /* GLOBE DROP: the globe is the O of GLOBE, with a pin dropping onto it; the DROP tag below */
  globe:
    wmT(30,68,40,'GL',{a:'start',w:54})+
    '<circle cx="110" cy="50" r="20"'+WM_LINE+' stroke-width="5"/>'+
    '<ellipse cx="110" cy="50" rx="7.5" ry="20"'+WM_LINE+' stroke-width="4.5"/><path d="M91 50H129"'+WM_LINE+' stroke-width="4.5"/>'+
    '<path d="M110 31C102 22 100 18 100 14a10 10 0 0 1 20 0c0 4-2 8-10 17z" fill="#fff"/><circle cx="110" cy="14" r="3.6" fill="var(--c)"/>'+
    wmT(136,68,40,'BE',{a:'start',w:54})+
    wmTag(18,76,184,38,'DROP',25,84),

  /* SUM STACK: a number pyramid, each block the sum of the two below, one still blank; SUM and a STACK tag */
  stack:
    wmTile(63,36,28,'9',19)+wmTile(48.5,67,28,'4',19)+wmTile(77.5,67,28,'5',19)+
    wmTile(34,98,28,'1',19)+wmTile(63,98,28,'',19,{out:1})+wmTile(92,98,28,'2',19)+
    wmT(118,60,44,'SUM',{a:'start',w:84})+
    wmTag(118,72,84,40,'STACK',20,66),

  /* COLOR SPILL: COLOR cells the paint has flooded (solid, dripping) or not reached yet (outlined), over SPILL */
  spill:
    wmTile(35,30,34,'C',22)+wmTile(72.5,30,34,'O',22)+wmTile(110,30,34,'L',22)+
    wmTile(147.5,30,34,'O',22,{out:1})+wmTile(185,30,34,'R',22,{out:1})+
    '<g fill="#fff"><rect x="29" y="40" width="12" height="22" rx="6"/><rect x="104" y="40" width="12" height="16" rx="6"/></g>'+
    wmT(110,104,44,'SPILL',{w:150})+
    '<rect x="32" y="108" width="156" height="6" rx="3" fill="#fff"/>',

  /* SLIDE SAFARI: SLIDE as puzzle tiles with the D still sliding into its row, over SAFARI */
  safari:
    wmTile(35,30,34,'S',22)+wmTile(72.5,30,34,'L',22)+wmTile(110,30,34,'I',22)+
    wmTile(147.5,40,34,'D',22,{rot:6})+wmTile(185,30,34,'E',22)+
    wmT(110,108,40,'SAFARI',{w:176}),

  /* SLIP OUT: the SLIP bar leaving through the gap, past a blocking bar, OUT */
  slip:
    wmTag(18,14,142,40,'SLIP',27,76)+
    '<path d="M170 20L186 34L170 48"'+WM_LINE+' stroke-width="7"/>'+
    '<path d="M200 12V24M200 44V56"'+WM_LINE+' stroke-width="5"/>'+
    '<rect x="18" y="66" width="32" height="46" rx="8" fill="#fff"/>'+
    wmT(62,110,48,'OUT',{a:'start',w:124}),

  /* PLOT IT: a field split into rectangles: PLOT in one, clue numbers in two, the last one filled with IT */
  plots:
    '<rect x="20" y="14" width="180" height="96" rx="10"'+WM_LINE+' stroke-width="6"/>'+
    '<path d="M150 14V62M20 62H200M110 62V110"'+WM_LINE+' stroke-width="5"/>'+
    wmT(85,51,34,'PLOT',{w:104})+wmT(175,51,28,'6')+wmT(65,98,28,'12')+
    '<rect x="116" y="68" width="78" height="36" rx="6" fill="#fff"/>'+wmT(155,96,26,'IT',{k:1}),

  /* CAT NAPS: the CAT tag has ears (it is the cat), dozing off into Zs, over NAPS */
  catnap:
    '<path d="M24 26L32 6L50 22ZM96 22L114 6L122 26Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>'+
    wmTag(18,20,110,40,'CAT',28,68)+
    wmT(156,58,32,'Z')+wmT(188,34,24,'Z')+
    wmT(18,110,46,'NAPS',{a:'start',w:184}),

  /* LETTER LOOP: LETTER over L-O-O-P, the two Os are stops on the letter wheel joined by a swipe */
  loop:
    wmT(110,52,42,'LETTER',{w:184})+
    wmT(24,108,44,'L',{a:'start'})+
    '<circle cx="86" cy="92" r="17"'+WM_LINE+' stroke-width="7"/><circle cx="134" cy="92" r="17"'+WM_LINE+' stroke-width="7"/>'+
    '<path d="M86 92H134"'+WM_LINE+' stroke-width="6"/><circle cx="86" cy="92" r="5" fill="#fff"/><circle cx="134" cy="92" r="5" fill="#fff"/>'+
    wmT(162,108,44,'P',{a:'start'})
};

function wordmarkSVG(id, fallbackName){
  const body = WORDMARKS[id];
  if(body){
    return '<svg class="wm-svg" viewBox="0 0 220 124" role="img" aria-hidden="true">' + body + '</svg>';
  }
  const safe = typeof esc==='function' ? esc(fallbackName||id) : String(fallbackName||id);
  return '<svg class="wm-svg" viewBox="0 0 220 124" role="img" aria-hidden="true">' +
    '<text x="110" y="72" text-anchor="middle" fill="#fff" class="wmt" font-size="32">' + safe + '</text></svg>';
}
