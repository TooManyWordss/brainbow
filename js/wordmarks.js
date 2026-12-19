'use strict';
/* ---------- Puzzlit-inspired typographic wordmark-icons for every game ----------
   Each game's name IS its icon: crisp monochrome white vector art with cutout negative space
   (--c) and outlined accents, sitting directly on the tile's vibrant Brainbow colour. */
const WORDMARKS = {
  /* WORD RIPPLE: 4 letter-ladder tiles (one swapping upward) over rippling water arcs + RIPPLE */
  ripple:
    '<g fill="#fff">' +
      '<rect x="30" y="16" width="34" height="36" rx="8"/>' +
      '<rect x="70" y="16" width="34" height="36" rx="8"/>' +
      '<g transform="rotate(-8 127 30)"><rect x="110" y="10" width="34" height="36" rx="8" fill="none" stroke="#fff" stroke-width="3.5"/></g>' +
      '<rect x="150" y="16" width="34" height="36" rx="8"/>' +
      '<text x="47" y="42" text-anchor="middle" fill="var(--c)" class="wmt" font-size="23">W</text>' +
      '<text x="87" y="42" text-anchor="middle" fill="var(--c)" class="wmt" font-size="23">O</text>' +
      '<text x="127" y="36" text-anchor="middle" fill="#fff" class="wmt" font-size="23" transform="rotate(-8 127 30)">R</text>' +
      '<text x="167" y="42" text-anchor="middle" fill="var(--c)" class="wmt" font-size="23">D</text>' +
      '<text x="110" y="90" text-anchor="middle" class="wmt" font-size="38" letter-spacing="1">RIPPLE</text>' +
    '</g>' +
    '<path d="M28 101q20-7 41 0t41 0 41 0 41 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".88"/>' +
    '<path d="M52 111q19-5 38 0t38 0 38 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".52"/>',

  /* LINK LOGIC: interlocking chain rings fusing LINK with dashed tray pill LOGIC */
  link:
    '<g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round">' +
      '<rect x="26" y="16" width="54" height="24" rx="12"/>' +
      '<rect x="64" y="16" width="54" height="24" rx="12" opacity=".78"/>' +
    '</g>' +
    '<circle cx="152" cy="28" r="5" fill="#fff"/>' +
    '<circle cx="171" cy="28" r="5" fill="#fff" opacity=".7"/>' +
    '<circle cx="190" cy="28" r="5" fill="#fff" opacity=".45"/>' +
    '<text x="110" y="72" text-anchor="middle" fill="#fff" class="wmt" font-size="40" letter-spacing="1.5">LINK</text>' +
    '<rect x="44" y="81" width="132" height="31" rx="11" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="6 4.5"/>' +
    '<text x="110" y="104" text-anchor="middle" fill="#fff" class="wmt" font-size="21" letter-spacing="3.5">LOGIC</text>',

  /* TARGET TUMBLE: bullseye fused as the O/target mark + bouncy tilted TUMBLE blocks */
  tumble:
    '<g transform="translate(36 33)">' +
      '<circle cx="0" cy="0" r="16" fill="none" stroke="#fff" stroke-width="3.2"/>' +
      '<circle cx="0" cy="0" r="9" fill="none" stroke="#fff" stroke-width="3"/>' +
      '<circle cx="0" cy="0" r="3.2" fill="#fff"/>' +
    '</g>' +
    '<text x="128" y="45" text-anchor="middle" fill="#fff" class="wmt" font-size="33" letter-spacing=".5">TARGET</text>' +
    '<g class="wmt" font-size="27" text-anchor="middle">' +
      '<g transform="translate(33 88) rotate(-10)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="#fff"/><text y="8" fill="var(--c)">T</text></g>' +
      '<g transform="translate(64 93) rotate(7)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="#fff"/><text y="8" fill="var(--c)">U</text></g>' +
      '<g transform="translate(95 87) rotate(-6)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="#fff"/><text y="8" fill="var(--c)">M</text></g>' +
      '<g transform="translate(126 94) rotate(9)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="#fff"/><text y="8" fill="var(--c)">B</text></g>' +
      '<g transform="translate(157 88) rotate(-8)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="#fff"/><text y="8" fill="var(--c)">L</text></g>' +
      '<g transform="translate(188 95) rotate(11)"><rect x="-15" y="-18" width="30" height="32" rx="7" fill="none" stroke="#fff" stroke-width="3"/><text y="8" fill="#fff">E</text></g>' +
    '</g>',

  /* SHAPE FORGE: dashed target grid cells + solid tetromino L-block interlocking with FORGE */
  forge:
    '<g stroke="#fff" stroke-width="2.4" stroke-dasharray="4 3" fill="rgba(255,255,255,.12)">' +
      '<rect x="18" y="16" width="22" height="22" rx="5"/>' +
      '<rect x="44" y="16" width="22" height="22" rx="5"/>' +
      '<rect x="18" y="42" width="22" height="22" rx="5"/>' +
    '</g>' +
    '<text x="137" y="54" text-anchor="middle" fill="#fff" class="wmt" font-size="36" letter-spacing=".5">SHAPE</text>' +
    '<g fill="#fff">' +
      '<rect x="156" y="72" width="20" height="20" rx="4.5"/>' +
      '<rect x="179" y="72" width="20" height="20" rx="4.5"/>' +
      '<rect x="179" y="95" width="20" height="20" rx="4.5"/>' +
    '</g>' +
    '<text x="86" y="104" text-anchor="middle" fill="none" stroke="#fff" stroke-width="2.6" class="wmt" font-size="36" letter-spacing="1.5">FORGE</text>',

  /* PATH & PARADOX: Puzzlit "connect it" inspired continuous rounded path looping from dot to dot */
  path:
    '<path d="M40 34H28a10 10 0 0 0-10 10v18a10 10 0 0 0 10 10h136" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="42" cy="34" r="7" fill="#fff"/>' +
    '<circle cx="166" cy="72" r="7" fill="#fff"/>' +
    '<text x="122" y="53" text-anchor="middle" fill="#fff" class="wmt" font-size="39" letter-spacing="1.5">PATH</text>' +
    '<text x="110" y="106" text-anchor="middle" fill="#fff" class="wmt" font-size="25" letter-spacing="1">&amp; PARADOX</text>',

  /* NUMBER LOCKS: padlock shackle rising from chunky combination-dial LOCKS box */
  locks:
    '<path d="M84 52V32a26 26 0 0 1 52 0v20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>' +
    '<text x="110" y="34" text-anchor="middle" fill="#fff" class="wmt" font-size="16" letter-spacing="2.8" opacity=".92">NUMBER</text>' +
    '<rect x="26" y="50" width="168" height="58" rx="15" fill="#fff"/>' +
    '<text x="110" y="91" text-anchor="middle" fill="var(--c)" class="wmt" font-size="36" letter-spacing="2.5">LOCKS</text>' +
    '<line x1="60" y1="54" x2="60" y2="104" stroke="var(--c)" stroke-width="1.6" opacity=".2"/>' +
    '<line x1="160" y1="54" x2="160" y2="104" stroke="var(--c)" stroke-width="1.6" opacity=".2"/>',

  /* ECHO BEAT: ECHO radiating soundwave arcs + 4 rhythm pads forming BEAT */
  echo:
    '<text x="86" y="56" text-anchor="middle" fill="#fff" class="wmt" font-size="40" letter-spacing="1">ECHO</text>' +
    '<path d="M156 26a18 18 0 0 1 0 32" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M168 18a28 28 0 0 1 0 48" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".76"/>' +
    '<path d="M180 12a36 36 0 0 1 0 60" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".46"/>' +
    '<g class="wmt" font-size="24" text-anchor="middle">' +
      '<rect x="30" y="74" width="36" height="36" rx="9" fill="#fff"/><text x="48" y="100" fill="var(--c)">B</text>' +
      '<rect x="72" y="74" width="36" height="36" rx="9" fill="#fff" opacity=".82"/><text x="90" y="100" fill="var(--c)">E</text>' +
      '<rect x="114" y="74" width="36" height="36" rx="9" fill="#fff"/><text x="132" y="100" fill="var(--c)">A</text>' +
      '<rect x="156" y="74" width="36" height="36" rx="9" fill="none" stroke="#fff" stroke-width="3"/><text x="174" y="100" fill="#fff">T</text>' +
    '</g>',

  /* MOOD MATCH: Puzzlit "EMOTE IT" inspired — smiling face fused into OO + speech bubble MATCH */
  mood:
    '<g fill="#fff" class="wmt">' +
      '<text x="38" y="58" text-anchor="middle" font-size="42">M</text>' +
      '<circle cx="91" cy="42" r="18"/>' +
      '<circle cx="131" cy="42" r="18"/>' +
      '<text x="178" y="58" text-anchor="middle" font-size="42">D</text>' +
    '</g>' +
    '<g fill="var(--c)" stroke="var(--c)" stroke-linecap="round">' +
      '<circle cx="85" cy="38" r="2.8" stroke="none"/><circle cx="97" cy="38" r="2.8" stroke="none"/>' +
      '<path d="M84 46q7 6 14 0" fill="none" stroke-width="3"/>' +
      '<circle cx="125" cy="38" r="2.8" stroke="none"/><circle cx="137" cy="38" r="2.8" stroke="none"/>' +
      '<path d="M124 47q7-5 14 0" fill="none" stroke-width="3"/>' +
    '</g>' +
    '<path d="M56 76h46l8-11 8 11h46a14 14 0 0 1 14 14v8a14 14 0 0 1-14 14H56a14 14 0 0 1-14-14v-8a14 14 0 0 1 14-14z" fill="none" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/>' +
    '<text x="110" y="102" text-anchor="middle" fill="#fff" class="wmt" font-size="24" letter-spacing="2.5">MATCH</text>',

  /* TAP TRAIL: numbered breadcrumb nodes trailing smoothly into TRAIL */
  trail:
    '<path d="M40 30C68 10 92 48 124 28s46-12 62 10" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round" opacity=".82"/>' +
    '<g text-anchor="middle" class="wmt" font-size="14">' +
      '<circle cx="38" cy="32" r="13" fill="#fff"/><text x="38" y="37" fill="var(--c)">1</text>' +
      '<circle cx="110" cy="32" r="13" fill="#fff"/><text x="110" y="37" fill="var(--c)">2</text>' +
      '<circle cx="182" cy="32" r="13" fill="none" stroke="#fff" stroke-width="3"/><text x="182" y="37" fill="#fff">3</text>' +
    '</g>' +
    '<text x="64" y="96" text-anchor="middle" fill="#fff" class="wmt" font-size="38">TAP</text>' +
    '<text x="155" y="96" text-anchor="middle" fill="none" stroke="#fff" stroke-width="2.6" class="wmt" font-size="34" letter-spacing=".5">TRAIL</text>',

  /* LETTER SWAP: Puzzlit "SCRAMBLE IT" inspired tilted ribbon + swapping double-arrow tiles */
  anagram:
    '<g transform="rotate(-4 110 42)">' +
      '<rect x="18" y="18" width="184" height="44" rx="12" fill="#fff"/>' +
      '<text x="110" y="51" text-anchor="middle" fill="var(--c)" class="wmt" font-size="33" letter-spacing="2.5">LETTER</text>' +
    '</g>' +
    '<path d="M52 72c10-9 26-9 36 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M84 65l5 7-8 1" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M168 108c-10 9-26 9-36 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M136 115l-5-7 8-1" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<g transform="rotate(3 110 94)">' +
      '<rect x="52" y="75" width="116" height="34" rx="10" fill="none" stroke="#fff" stroke-width="3"/>' +
      '<text x="110" y="101" text-anchor="middle" fill="#fff" class="wmt" font-size="27" letter-spacing="4">SWAP</text>' +
    '</g>',

  /* WORD PAIRS: twin paired cards linked by crisp horizontal connectors */
  pairs:
    '<rect x="18" y="18" width="128" height="40" rx="12" fill="#fff"/>' +
    '<text x="82" y="48" text-anchor="middle" fill="var(--c)" class="wmt" font-size="30" letter-spacing="2">WORD</text>' +
    '<path d="M150 38h28a10 10 0 0 1 10 10v6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>' +
    '<path d="M70 86H42a10 10 0 0 1-10-10v-6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>' +
    '<circle cx="188" cy="54" r="4.5" fill="#fff"/><circle cx="32" cy="70" r="4.5" fill="#fff"/>' +
    '<rect x="74" y="66" width="128" height="40" rx="12" fill="none" stroke="#fff" stroke-width="3.2"/>' +
    '<text x="138" y="96" text-anchor="middle" fill="#fff" class="wmt" font-size="30" letter-spacing="2">PAIRS</text>',

  /* NUMBER RUN: rising sequence steps + dashed "?" tile at the peak */
  sequence:
    '<g fill="#fff">' +
      '<rect x="20" y="76" width="24" height="32" rx="6" opacity=".45"/>' +
      '<rect x="50" y="60" width="24" height="48" rx="6" opacity=".68"/>' +
      '<rect x="80" y="42" width="24" height="66" rx="6" opacity=".9"/>' +
    '</g>' +
    '<rect x="166" y="16" width="34" height="34" rx="9" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="5 3.5"/>' +
    '<text x="183" y="42" text-anchor="middle" fill="#fff" class="wmt" font-size="25">?</text>' +
    '<text x="90" y="37" text-anchor="middle" fill="#fff" class="wmt" font-size="24" letter-spacing="1.5">NUMBER</text>' +
    '<text x="156" y="99" text-anchor="middle" fill="#fff" class="wmt" font-size="40" letter-spacing="1.5">RUN</text>',

  /* KIND WORDS: warm chat bubble with heart emblem + WORDS tucked beneath */
  kind:
    '<path d="M36 16h148a16 16 0 0 1 16 16v30a16 16 0 0 1-16 16H90l-22 18V78H36a16 16 0 0 1-16-16V32a16 16 0 0 1 16-16z" fill="#fff"/>' +
    '<text x="94" y="60" text-anchor="middle" fill="var(--c)" class="wmt" font-size="37" letter-spacing="1.5">KIND</text>' +
    '<path d="M167 57s-13-8-13-16a7 7 0 0 1 13-2.6A7 7 0 0 1 180 41c0 8-13 16-13 16z" fill="var(--c)"/>' +
    '<text x="138" y="109" text-anchor="middle" fill="#fff" class="wmt" font-size="25" letter-spacing="3">WORDS</text>',

  /* SURE THING: tilted stamp pill with bold checkmark + THING */
  sure:
    '<g transform="rotate(-4 110 42)">' +
      '<rect x="26" y="16" width="128" height="48" rx="14" fill="#fff"/>' +
      '<text x="90" y="51" text-anchor="middle" fill="var(--c)" class="wmt" font-size="35" letter-spacing="1.5">SURE</text>' +
      '<circle cx="176" cy="40" r="20" fill="none" stroke="#fff" stroke-width="3.8"/>' +
      '<path d="M167 40l6.5 6.5 13-13.5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>' +
    '<text x="110" y="104" text-anchor="middle" fill="#fff" class="wmt" font-size="34" letter-spacing="3">THING</text>',

  /* STEADY BREATH: concentric calming halo rings + flowing breath wave */
  breath:
    '<circle cx="110" cy="62" r="48" fill="none" stroke="#fff" stroke-width="2" opacity=".26"/>' +
    '<circle cx="110" cy="62" r="35" fill="none" stroke="#fff" stroke-width="2.5" opacity=".42"/>' +
    '<text x="110" y="48" text-anchor="middle" fill="#fff" class="wmt" font-size="24" letter-spacing="4.5">STEADY</text>' +
    '<path d="M24 64c22-14 44-14 66 0s44 14 66 0 28-10 40 0" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>' +
    '<text x="110" y="102" text-anchor="middle" fill="#fff" class="wmt" font-size="32" letter-spacing="2">BREATH</text>',

  /* HOLD BACK: octagonal STOP sign emblem framing HOLD + recoiling outlined BACK */
  holdback:
    '<polygon points="62,12 158,12 184,34 184,54 158,68 62,68 36,54 36,34" fill="#fff"/>' +
    '<text x="110" y="51" text-anchor="middle" fill="var(--c)" class="wmt" font-size="34" letter-spacing="2">HOLD</text>' +
    '<text x="110" y="106" text-anchor="middle" fill="none" stroke="#fff" stroke-width="2.6" class="wmt" font-size="34" letter-spacing="4">BACK</text>',

  /* PITCH CLIMB: musical staff + climbing beamed notes ascending along CLIMB */
  pitch:
    '<g stroke="#fff" stroke-width="1.6" opacity=".32">' +
      '<line x1="18" y1="30" x2="202" y2="30"/>' +
      '<line x1="18" y1="42" x2="202" y2="42"/>' +
      '<line x1="18" y1="54" x2="202" y2="54"/>' +
    '</g>' +
    '<text x="86" y="52" text-anchor="middle" fill="#fff" class="wmt" font-size="35" letter-spacing="1.5">PITCH</text>' +
    '<g fill="#fff" stroke="#fff" stroke-width="3.4" stroke-linecap="round">' +
      '<line x1="164" y1="46" x2="164" y2="20"/><line x1="188" y1="38" x2="188" y2="14"/>' +
      '<line x1="164" y1="20" x2="188" y2="14" stroke-width="5"/>' +
      '<circle cx="158" cy="47" r="6" stroke="none"/><circle cx="182" cy="39" r="6" stroke="none"/>' +
    '</g>' +
    '<g transform="rotate(-7 110 92)">' +
      '<text x="110" y="101" text-anchor="middle" fill="#fff" class="wmt" font-size="36" letter-spacing="2.5">CLIMB</text>' +
    '</g>',

  /* BEAT KEEPER: 4 vertical rhythm tile lanes hitting a bright bar above KEEPER */
  beat:
    '<g fill="#fff">' +
      '<rect x="34" y="14" width="22" height="28" rx="6" opacity=".48"/>' +
      '<rect x="78" y="8" width="22" height="36" rx="6" opacity=".88"/>' +
      '<rect x="122" y="20" width="22" height="24" rx="6" opacity=".62"/>' +
      '<rect x="166" y="10" width="22" height="34" rx="6"/>' +
    '</g>' +
    '<line x1="22" y1="54" x2="198" y2="54" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>' +
    '<text x="110" y="80" text-anchor="middle" fill="#fff" class="wmt" font-size="34" letter-spacing="2">BEAT</text>' +
    '<text x="110" y="108" text-anchor="middle" fill="#fff" class="wmt" font-size="24" letter-spacing="4" opacity=".9">KEEPER</text>',

  /* TURN IT: bold TURN + circular curved rotation arrow hugging a rotated IT square */
  rotate:
    '<text x="80" y="72" text-anchor="middle" fill="#fff" class="wmt" font-size="40" letter-spacing="1">TURN</text>' +
    '<g transform="translate(166 64)">' +
      '<path d="M-24 -22a32 32 0 1 1 8 48" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M-27 -13l3-11 10 5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g transform="rotate(16)">' +
        '<rect x="-20" y="-20" width="40" height="40" rx="10" fill="#fff"/>' +
        '<text x="0" y="10" text-anchor="middle" fill="var(--c)" class="wmt" font-size="25">IT</text>' +
      '</g>' +
    '</g>',

  /* ODD ONE OUT: 3 circles + 1 tilted outlier diamond/square popping out */
  odd:
    '<g fill="#fff">' +
      '<circle cx="48" cy="28" r="10" opacity=".62"/>' +
      '<circle cx="84" cy="28" r="10" opacity=".62"/>' +
      '<circle cx="120" cy="28" r="10" opacity=".62"/>' +
      '<g transform="translate(164 28) rotate(16)"><rect x="-11" y="-11" width="22" height="22" rx="5"/></g>' +
    '</g>' +
    '<text x="64" y="88" text-anchor="middle" fill="#fff" class="wmt" font-size="42">ODD</text>' +
    '<rect x="122" y="54" width="72" height="26" rx="8" fill="#fff"/>' +
    '<text x="158" y="74" text-anchor="middle" fill="var(--c)" class="wmt" font-size="19" letter-spacing="1.5">ONE</text>' +
    '<g transform="rotate(7 158 98)">' +
      '<text x="158" y="104" text-anchor="middle" fill="none" stroke="#fff" stroke-width="2.4" class="wmt" font-size="26" letter-spacing="2">OUT</text>' +
    '</g>',

  /* SORT IT: SORT funneling via twin arrows into two open tray bins framing IT */
  sort:
    '<text x="110" y="48" text-anchor="middle" fill="#fff" class="wmt" font-size="42" letter-spacing="2">SORT</text>' +
    '<path d="M84 56c-14 6-24 14-28 24M136 56c14 6 24 14 28 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M24 80v16a10 10 0 0 0 10 10h42a10 10 0 0 0 10-10V80" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>' +
    '<path d="M134 80v16a10 10 0 0 0 10 10h42a10 10 0 0 0 10-10V80" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>' +
    '<rect x="92" y="72" width="36" height="36" rx="10" fill="#fff"/>' +
    '<text x="110" y="99" text-anchor="middle" fill="var(--c)" class="wmt" font-size="23">IT</text>',

  /* QUICK CATCH: slanted speed lines + fast italic QUICK + burst reticle around CATCH */
  catch:
    '<g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".68">' +
      '<line x1="16" y1="30" x2="40" y2="30"/>' +
      '<line x1="10" y1="42" x2="32" y2="42"/>' +
      '<line x1="20" y1="54" x2="38" y2="54"/>' +
    '</g>' +
    '<text x="122" y="54" text-anchor="middle" fill="#fff" class="wmt" font-size="37" font-style="italic" letter-spacing=".5">QUICK</text>' +
    '<path d="M32 76v-6h6M188 76v-6h-6M32 104v6h6M188 104v6h-6" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<text x="110" y="102" text-anchor="middle" fill="#fff" class="wmt" font-size="34" letter-spacing="2">CATCH</text>',

  /* WORD TRAIN: WORD as four coupled letter wagons on wheels, rolling over TRAIN on its rail */
  chain:
    '<rect x="22" y="14" width="40" height="34" rx="7" fill="#fff"/><text x="42" y="38.92" text-anchor="middle" fill="var(--c)" class="wmt" font-size="22">W</text>' +
    '<rect x="70" y="14" width="40" height="34" rx="7" fill="#fff"/><text x="90" y="38.92" text-anchor="middle" fill="var(--c)" class="wmt" font-size="22">O</text>' +
    '<rect x="118" y="14" width="40" height="34" rx="7" fill="#fff"/><text x="138" y="38.92" text-anchor="middle" fill="var(--c)" class="wmt" font-size="22">R</text>' +
    '<rect x="167.5" y="15.5" width="37" height="31" rx="7" fill="none" stroke="#fff" stroke-width="3"/><text x="186" y="38.92" text-anchor="middle" fill="#fff" class="wmt" font-size="22">D</text>' +
    '<path d="M62 36h8M110 36h8M158 36h8" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>' +
    '<g fill="#fff"><circle cx="32" cy="54" r="4.5"/><circle cx="52" cy="54" r="4.5"/><circle cx="80" cy="54" r="4.5"/><circle cx="100" cy="54" r="4.5"/><circle cx="128" cy="54" r="4.5"/><circle cx="148" cy="54" r="4.5"/><circle cx="176" cy="54" r="4.5"/><circle cx="196" cy="54" r="4.5"/></g>' +
    '<text x="110" y="98" text-anchor="middle" fill="#fff" class="wmt" font-size="38" letter-spacing="2">TRAIN</text>' +
    '<path d="M26 110h168" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M40 110v6M72 110v6M104 110v6M136 110v6M168 110v6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".6"/>',

  /* PIPE UP: a thick elbow pipe runs under PIPE and turns up into the UP tile */
  pipes:
    '<path d="M22 18v64a16 16 0 0 0 16 16h108" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M14 40h16M14 74h16M70 90v16" stroke="var(--c)" stroke-width="3" stroke-linecap="round"/>' +
    '<text x="104" y="62" text-anchor="middle" fill="#fff" class="wmt" font-size="42" letter-spacing="1">PIPE</text>' +
    '<rect x="144" y="76" width="60" height="40" rx="11" fill="#fff"/>' +
    '<text x="174" y="104" text-anchor="middle" fill="var(--c)" class="wmt" font-size="25" letter-spacing="1">UP</text>' +
    '<path d="M180 64V24M170 34l10-10 10 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',

  /* GLOBE DROP: a wireframe globe with a map pin dropping onto it, beside GLOBE and a DROP pill */
  globe:
    '<g fill="none" stroke="#fff" stroke-width="3.2">' +
      '<circle cx="52" cy="66" r="38"/>' +
      '<ellipse cx="52" cy="66" rx="16" ry="38"/>' +
      '<path d="M14 66h76M19.7 46h64.6M19.7 86h64.6" stroke-width="2.6" opacity=".8"/>' +
    '</g>' +
    '<path d="M70 56c-9-11-14-17-14-23a14 14 0 0 1 28 0c0 6-5 12-14 23z" fill="#fff" stroke="var(--c)" stroke-width="3"/>' +
    '<circle cx="70" cy="33" r="5" fill="var(--c)"/>' +
    '<text x="156" y="60" text-anchor="middle" fill="#fff" class="wmt" font-size="34" letter-spacing=".5">GLOBE</text>' +
    '<rect x="112" y="72" width="88" height="36" rx="18" fill="#fff"/>' +
    '<text x="156" y="98" text-anchor="middle" fill="var(--c)" class="wmt" font-size="23" letter-spacing="2">DROP</text>',

  /* SUM STACK: a 1-3-2 / 4-5 / 9 number pyramid where each block is the sum of the two below it, beside SUM STACK */
  stack:
    '<rect x="45" y="12" width="26" height="26" rx="6" fill="#fff"/><text x="58" y="31.12" text-anchor="middle" fill="var(--c)" class="wmt" font-size="17">9</text>' +
    '<rect x="31" y="41" width="26" height="26" rx="6" fill="#fff"/><text x="44" y="60.12" text-anchor="middle" fill="var(--c)" class="wmt" font-size="17">4</text>' +
    '<rect x="59" y="41" width="26" height="26" rx="6" fill="#fff"/><text x="72" y="60.12" text-anchor="middle" fill="var(--c)" class="wmt" font-size="17">5</text>' +
    '<rect x="17" y="70" width="26" height="26" rx="6" fill="#fff"/><text x="30" y="89.12" text-anchor="middle" fill="var(--c)" class="wmt" font-size="17">1</text>' +
    '<rect x="46.5" y="71.5" width="23" height="23" rx="6" fill="none" stroke="#fff" stroke-width="3"/><text x="58" y="89.12" text-anchor="middle" fill="#fff" class="wmt" font-size="17">3</text>' +
    '<rect x="73" y="70" width="26" height="26" rx="6" fill="#fff"/><text x="86" y="89.12" text-anchor="middle" fill="var(--c)" class="wmt" font-size="17">2</text>' +
    '<text x="156" y="58" text-anchor="middle" fill="#fff" class="wmt" font-size="40" letter-spacing="1">SUM</text>' +
    '<text x="156" y="96" text-anchor="middle" fill="none" stroke="#fff" stroke-width="2.6" class="wmt" font-size="31" letter-spacing="1">STACK</text>',

  /* COLOR SPILL: COLOR as board cells the paint has flooded (filled) or not yet reached (outlined), dripping into SPILL */
  spill:
    '<rect x="23" y="10" width="30" height="30" rx="7" fill="#fff"/><text x="38" y="31.84" text-anchor="middle" fill="var(--c)" class="wmt" font-size="19">C</text>' +
    '<rect x="59" y="10" width="30" height="30" rx="7" fill="#fff"/><text x="74" y="31.84" text-anchor="middle" fill="var(--c)" class="wmt" font-size="19">O</text>' +
    '<rect x="95" y="10" width="30" height="30" rx="7" fill="#fff"/><text x="110" y="31.84" text-anchor="middle" fill="var(--c)" class="wmt" font-size="19">L</text>' +
    '<rect x="132.5" y="11.5" width="27" height="27" rx="7" fill="none" stroke="#fff" stroke-width="3"/><text x="146" y="31.84" text-anchor="middle" fill="#fff" class="wmt" font-size="19">O</text>' +
    '<rect x="168.5" y="11.5" width="27" height="27" rx="7" fill="none" stroke="#fff" stroke-width="3"/><text x="182" y="31.84" text-anchor="middle" fill="#fff" class="wmt" font-size="19">R</text>' +
    '<path d="M66 40v12a5 5 0 0 0 10 0V40M106 40v6a4 4 0 0 0 8 0v-6" fill="#fff"/>' +
    '<text x="110" y="100" text-anchor="middle" fill="#fff" class="wmt" font-size="42" letter-spacing="2">SPILL</text>' +
    '<path d="M44 112h132" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>',

  /* Fallback for Gift Guess if ever re-enabled */
  gift:
    '<path d="M110 34c-12-16-28-14-26-4s16 8 26 4c10 4 24 6 26-4s-14-12-26 4z" fill="none" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/>' +
    '<rect x="44" y="34" width="132" height="40" rx="10" fill="#fff"/>' +
    '<text x="110" y="65" text-anchor="middle" fill="var(--c)" class="wmt" font-size="32" letter-spacing="3">GIFT</text>' +
    '<text x="110" y="106" text-anchor="middle" fill="#fff" class="wmt" font-size="26" letter-spacing="3">GUESS</text>'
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
