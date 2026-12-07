'use strict';
/* ---------- data ---------- */
const INTEL = {
  linguistic:{n:'Linguistic',s:'Word smart',c:'var(--w1)'},
  logical:{n:'Logical',s:'Number smart',c:'var(--w2)'},
  interpersonal:{n:'Interpersonal',s:'People smart',c:'var(--w3)'},
  intrapersonal:{n:'Intrapersonal',s:'Self smart',c:'var(--w4)'},
  musical:{n:'Musical',s:'Music smart',c:'var(--w5)'},
  spatial:{n:'Visual-Spatial',s:'Picture smart',c:'var(--w6)'},
  naturalistic:{n:'Naturalistic',s:'Nature smart',c:'var(--w7)'},
  kinaesthetic:{n:'Kinaesthetic',s:'Body smart',c:'var(--w8)'}
};
/* five difficulty levels; gold rewards scale with the level */
const DIFFS = [
  {n:'Easy',      c:'var(--w6)', gold:1},
  {n:'Medium',    c:'var(--w8)', gold:1.5},
  {n:'Hard',      c:'var(--w3)', gold:2},
  {n:'Super Hard',c:'var(--w1)', gold:3},
  {n:'Omega',     c:'var(--w4)', gold:4}
];
const IORDER = ['linguistic','logical','interpersonal','intrapersonal','musical','spatial','naturalistic','kinaesthetic'];
/* each puzzle has its own tile color; it also fills the screen while you play it */
const GAMES = [
  {id:'ripple', c:'#E8590C', name:'Word Ripple', tag:'Word ladder', intel:'linguistic', wide:true},
  {id:'link', c:'#2F9E44',   name:'Link Logic',  tag:'Find the link', intel:'naturalistic', w:{linguistic:.4}},
  {id:'tumble', c:'#1C7ED6', name:'Target Tumble', tag:'Number fusion', intel:'logical'},
  {id:'forge', c:'#7048E8',  name:'Shape Forge', tag:'Fit the pieces', intel:'spatial'},
  {id:'path', c:'#0C8599',   name:'Path & Paradox', tag:'Connect pairs', intel:'spatial', w:{logical:.3}},
  {id:'locks', c:'#8C5A2B',  name:'Number Locks', tag:'Deduction', intel:'logical', w:{intrapersonal:.2}},
  {id:'echo', c:'#C2255C',   name:'Echo Beat', tag:'Repeat the rhythm', intel:'musical', w:{kinaesthetic:.2}},
  {id:'mood', c:'#C98200',   name:'Mood Match', tag:'Read the room', intel:'interpersonal', w:{intrapersonal:.3}},
  {id:'trail', c:'#E03131',  name:'Tap Trail', tag:'Speed & order', intel:'kinaesthetic', w:{spatial:.2}},
  {id:'anagram', c:'#9C36B5', name:'Letter Swap', tag:'Unscramble words', intel:'linguistic'},
  {id:'pairs', c:'#4263EB',  name:'Word Pairs', tag:'Same or opposite', intel:'linguistic', w:{logical:.2}},
  {id:'sequence', c:'#1864AB', name:'Number Run', tag:'What comes next', intel:'logical'},
  {id:'kind', c:'#F06595',   name:'Kind Words', tag:'Say the right thing', intel:'interpersonal', w:{intrapersonal:.3,linguistic:.2}},
  {id:'gift', c:'#A61E4D',   name:'Gift Guess', tag:'Know your friends', intel:'interpersonal', w:{logical:.3}},
  {id:'sure', c:'#5F3DC4',   name:'Sure Thing', tag:'Know what you know', intel:'intrapersonal', w:{logical:.3}},
  {id:'breath', c:'#1098AD', name:'Steady Breath', tag:'Calm your rhythm', intel:'intrapersonal', w:{kinaesthetic:.2}},
  {id:'holdback', c:'#C92A2A', name:'Hold Back', tag:'Stop and think', intel:'intrapersonal', w:{kinaesthetic:.3}},
  {id:'pitch', c:'#D6336C',  name:'Pitch Climb', tag:'Higher or lower', intel:'musical'},
  {id:'beat', c:'#0CA678',   name:'Beat Keeper', tag:'Keep the tempo', intel:'musical', w:{kinaesthetic:.3}},
  {id:'rotate', c:'#6741D9', name:'Turn It', tag:'Spot the rotation', intel:'spatial'},
  {id:'odd', c:'#5C940D',    name:'Odd One Out', tag:'Nature sorting', intel:'naturalistic', w:{logical:.2}},
  {id:'sort', c:'#2B8A3E',   name:'Sort It', tag:'Group by kind', intel:'naturalistic'},
  {id:'catch', c:'#F76707',  name:'Quick Catch', tag:'Fast reflexes', intel:'kinaesthetic', w:{spatial:.2}}
];
const ABGS = ['#C9C3E8','#F3C9A9','#B7DBC6','#AFCDE8','#EFC1CC','#E6D9A8','#BFE4E0','#D7D7CF'];
/* ---------- 3D avatar options ----------
   Looks (skin, face, eyes, nose, mouth, colors) are free. Some hair, hats, glasses and earrings cost gold.
   [id, label, price] */
const AVD = {
  skin:  ['#FCE6D4','#F7D3B8','#EFC09C','#E2A67E','#CC8B60','#AE6F47','#8D5534','#6E3F24','#512C18','#3B2012'],
  shape: [['round','Round'],['oval','Oval'],['long','Long'],['square','Square'],['heart','Heart'],['wide','Wide']],
  jaw:   [['soft','Soft'],['defined','Defined'],['strong','Strong']],
  cheeks:[['none','None'],['blush','Blush'],['freckles','Freckles'],['both','Both']],
  eyes:  [['round','Round'],['almond','Almond'],['wide','Wide'],['sleepy','Sleepy'],['happy','Happy'],['lashes','Lashes'],['wink','Wink']],
  eyeC:  ['#4A2C1B','#6E4527','#8C6A38','#4E7A3A','#3B6FA8','#7C8E9C','#B8862C','#6B4C9E'],
  brows: [['soft','Soft'],['straight','Straight'],['arched','Arched'],['thick','Thick'],['thin','Thin'],['angled','Angled']],
  nose:  [['button','Button'],['round','Round'],['long','Long'],['pointed','Pointed'],['wide','Wide'],['snub','Snub']],
  mouth: [['smile','Smile'],['grin','Grin'],['calm','Calm'],['open','Open'],['smirk','Smirk'],['tongue','Tongue']],
  facial:[['none','None'],['stubble','Stubble'],['mustache','Mustache'],['goatee','Goatee'],['beard','Beard']],
  hair:  [['none','Bald',0],['buzz','Buzz',0],['short','Short',0],['bob','Bob',0],['quiff','Quiff',30],['long','Long',30],['ponytail','Ponytail',40],
          ['bun','Bun',40],['curly','Curly',40],['puffs','Puffs',50],['afro','Afro',50],['spiky','Spiky',60],['mohawk','Mohawk',70]],
  hairC: ['#1D1714','#3B2519','#6A4328','#8E3B1F','#D6A35A','#EBDDB6','#9B9B9B','#C93A2C','#E78DB6','#3F6FD8','#2E9E6A','#7B4BC4'],
  hat:   [['none','None',0],['cap','Cap',50],['beanie','Beanie',50],['party','Party hat',60],['flower','Flower',60],['grad','Grad cap',70],
          ['tophat','Top hat',80],['headphones','Headphones',80],['horns','Horns',120],['halo','Halo',150],['crown','Crown',200]],
  glasses:[['none','None',0],['round','Round',40],['square','Square',40],['sun','Shades',70],['star','Star',90],['visor','Visor',110]],
  ears:  [['none','None',0],['studs','Studs',40],['hoops','Hoops',60]],
  gearC: ['#E03131','#F08C00','#2F9E44','#1C7ED6','#7048E8','#D6336C','#212529','#F1F3F5'],
  shirt: ['#127A73','#1C7ED6','#7048E8','#C2255C','#E8590C','#F0B429','#2F9E44','#343A40','#ADB5BD','#F8F9FA']
};
const AV_DEFAULT = ()=>({v:2,skin:2,shape:'round',jaw:'defined',cheeks:'none',eyes:'round',eyeC:1,brows:'soft',nose:'button',mouth:'smile',facial:'none',
  hair:'short',hairC:1,hat:'none',glasses:'none',ears:'none',gearC:3,shirt:0,bg:0});
/* saves from before the 3D avatars had an emoji face and an emoji accessory */
const OLD_ACC = {'🎩':'tophat','🎓':'grad','🎧':'headphones','👑':'crown','🌸':'flower'};
function migrateAvatar(a){
  if(a && a.v===2) return Object.assign(AV_DEFAULT(),a);
  const n=AV_DEFAULT(); if(a){ if(a.bg!=null) n.bg=a.bg; if(OLD_ACC[a.acc]) n.hat=OLD_ACC[a.acc]; if(a.face==='😎') n.glasses='sun'; if(a.face==='🤓') n.glasses='round'; }
  return n;
}
const BG_PRICE = 30;
const GOLD_PACKS = [
  {gold:150,  price:'₱59'},
  {gold:700,  price:'₱249', tag:'Most picked'},
  {gold:1600, price:'₱499', tag:'Best value'}
];
const PLANS = {
  monthly:{label:'Monthly', price:'₱149', per:'/ month', sub:'Billed every month. Cancel anytime.'},
  annual: {label:'Yearly',  price:'₱99',  per:'/ month', sub:'₱1,188 billed once a year.', note:'−33%'}
};
const FLAGS = ['🌐','🇵🇭','🇺🇸','🇬🇧','🇯🇵','🇰🇷','🇨🇳','🇮🇳','🇸🇬','🇦🇺','🇨🇦','🇩🇪','🇫🇷','🇪🇸','🇮🇹','🇧🇷','🇲🇽','🇸🇦','🇦🇪','🇳🇬','🇿🇦','🇸🇪','🇳🇱','🇵🇱','🇹🇷','🇻🇳','🇹🇭','🇮🇩','🇲🇾'];
const QS = [
  ['linguistic','I enjoy word games, puns and plays on words.'],
  ['logical','I like spotting patterns in numbers.'],
  ['interpersonal','I can usually tell how someone is feeling.'],
  ['intrapersonal','I often reflect on my own thinking.'],
  ['musical','I notice rhythms and melodies everywhere.'],
  ['spatial','I can rotate shapes in my head easily.'],
  ['naturalistic','I enjoy sorting and classifying things.'],
  ['kinaesthetic','I learn best by doing, not watching.'],
  ['linguistic','I find it easy to explain ideas in words.'],
  ['logical','I enjoy step-by-step problem solving.'],
  ['interpersonal','People come to me to talk things out.'],
  ['intrapersonal','I know what motivates me and what does not.'],
  ['musical','I can repeat a beat after hearing it once.'],
  ['spatial','I remember places by picturing them.'],
  ['naturalistic','I notice small differences others miss.'],
  ['kinaesthetic','I have quick reflexes.']
];
const DICT = new Set(('BALD BALL BAND BANK BARE BARK BARN BASE BATH BEAD BEAM BEAN BEAR BEAT BELL BELT BEND BEST BIKE BILL BIRD BITE BOAT BOLD BOLT BONE BOOK BOOT BORE BORN BOTH CAKE CALL CALM CAME CAMP CARD CARE CART CASE CASH CAST CAVE CELL CHAT CHIP CITY CLAP CLAY CLIP CLUB COAL COAT CODE COIL COIN COLD COMB COME COOK COOL COPE CORD CORE CORK CORN COST COZY CREW CROP CUBE CURE DARE DARK DART DATE DAWN DAYS DEAD DEAL DEAR DEBT DECK DEEP DEER DESK DIAL DICE DIET DIRE DISH DIVE DOCK DOES DOLL DOME DONE DOOR DOSE DOVE DOWN DRAW DREW DROP DRUM DUAL DUCK DULL DUNE DUST EACH EARN EASE EAST EASY EDGE EDIT ELSE EVEN EVER EXIT FACE FACT FADE FAIL FAIR FAKE FALL FAME FARE FARM FAST FATE FEAR FEAT FEED FEEL FEET FELL FELT FERN FILE FILL FILM FIND FINE FIRE FIRM FISH FIST FIVE FLAT FLEW FLIP FLOW FOAM FOLD FOLK FOND FOOD FOOL FOOT FORD FORE FORK FORM FORT FOUR FREE FROG FROM FUEL FULL FUND FUSE GAIN GAME GATE GAVE GAZE GEAR GIFT GIVE GLAD GLOW GOAL GOAT GOES GOLD GOLF GONE GOOD GOWN GRAB GRAY GREW GRID GRIN GRIP GROW GULF HAIL HAIR HALF HALL HAND HANG HARD HARE HARM HATE HAUL HAVE HAWK HEAD HEAL HEAP HEAR HEAT HEEL HELD HELL HELP HERB HERD HERE HERO HIDE HIGH HIKE HILL HINT HIRE HOLD HOLE HOME HOOD HOOK HOPE HORN HOSE HOST HOUR HUGE HUNT HURT ICON IDEA INCH INTO IRON ITEM JAZZ JOIN JOKE JUMP JUST KEEN KEEP KEPT KICK KIND KING KISS KITE KNEE KNEW KNOW LACE LACK LAID LAKE LAMB LAMP LAND LANE LAST LATE LAWN LAZY LEAD LEAF LEAN LEAP LEFT LEND LENS LESS LIFE LIFT LIKE LIMB LIME LINE LINK LION LIST LIVE LOAD LOAF LOAN LOCK LOGO LONE LONG LOOK LOOP LORD LOSE LOSS LOST LOUD LOVE LUCK LUNG MADE MAIL MAIN MAKE MALE MALL MANY MARE MARK MASK MAST MATE MAZE MEAL MEAN MEAT MEET MELT MEMO MENU MESH MESS MILD MILE MILK MILL MIND MINE MINT MISS MIST MODE MOLD MOLE MONK MOOD MOON MORE MOSS MOST MOTH MOVE MUCH MUST MUTE MYTH NAME NAVY NEAR NEAT NECK NEED NEST NEWS NEXT NICE NINE NODE NONE NOON NOSE NOTE OPEN OVAL OVEN OVER PACE PACK PAGE PAID PAIN PAIR PALE PALM PANE PARK PART PASS PAST PATH PAVE PEAK PEAR PEEL PINE PINK PIPE PLAN PLAY PLOT PLUG PLUS POEM POET POLE POND POOL PORE PORK PORT POSE POST POUR PRAY PULL PUMP PURE PUSH QUIZ RACE RACK RAGE RAIL RAIN RAKE RANG RANK RARE RATE READ REAL REAR RENT REST RICE RICH RIDE RING RIPE RISE RISK ROAD ROAM ROAR ROCK RODE ROLE ROLL ROOF ROOM ROOT ROPE ROSE RUDE RULE RUSH RUST SAFE SAGE SAID SAIL SALE SALT SAME SAND SANG SAVE SCAN SEAL SEAM SEAT SEED SEEK SEEM SEEN SELF SELL SEND SENT SHIP SHOE SHOP SHOT SHOW SHUT SICK SIDE SIGH SIGN SILK SING SINK SITE SIZE SKIN SKIP SLID SLIM SLOW SNAP SNOW SOAP SOAR SOCK SOFA SOFT SOIL SOLD SOLE SOME SONG SOON SORE SORT SOUL SOUP SOUR SPAN SPIN SPOT STAR STAY STEM STEP STIR STOP SUCH SUIT SUNG SURE SWAN SWIM TAIL TAKE TALE TALK TALL TAME TANK TAPE TASK TEAL TEAM TEAR TELL TEND TENT TERM TEST TEXT THAN THAT THEM THEN THEY THIN THIS TIDE TIDY TIED TILE TILL TIME TINY TIRE TOAD TOLD TOLL TONE TOOK TOOL TORE TORN TOUR TOWN TRAP TREE TRIM TRIP TRUE TUBE TUNE TURN TWIN TYPE UNIT UPON USED USER VARY VAST VERY VIEW VINE VOTE WADE WAGE WAIT WAKE WALK WALL WAND WANT WARD WARE WARM WARN WART WASH WAVE WAYS WEAK WEAR WEEK WELL WENT WERE WEST WHAT WHEN WHOM WIDE WIFE WILD WILL WIND WINE WING WINK WIRE WISE WISH WITH WOLF WOOD WOOL WORD WORE WORK WORM WORN WRAP YARD YARN YEAR ZERO ZONE').split(' '));
