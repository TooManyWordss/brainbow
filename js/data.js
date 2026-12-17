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
/* five difficulty levels; gold rewards scale with the level, each carrying its own bright rainbow badge colour */
const DIFFS = [
  {n:'Easy',      c:'#268634', gold:1},
  {n:'Medium',    c:'#0A79A8', gold:1.5},
  {n:'Hard',      c:'#BD5A00', gold:2},
  {n:'Super Hard',c:'#D93B30', gold:3},
  {n:'Omega',     c:'#6F45DC', gold:4}
];
const IORDER = ['linguistic','logical','interpersonal','intrapersonal','musical','spatial','naturalistic','kinaesthetic'];
/* the same eight in rainbow spectrum order (red → violet): the header arc, wheel and day's rainbow use it */
const SPECTRUM = ['linguistic','interpersonal','naturalistic','spatial','kinaesthetic','logical','intrapersonal','musical'];
/* each puzzle has its own vivid, joyful rainbow tile colour (calibrated ≥4.5:1 under white type).
   Every tile bursts with its full colour in the lobby AND fills the screen while you play it. */
const GAMES = [
  {id:'ripple',   c:'#D44406', name:'Word Ripple',    tag:'Word ladder',      intel:'linguistic', wide:true},
  {id:'link',     c:'#1E8637', name:'Link Logic',     tag:'Find the link',    intel:'naturalistic', w:{linguistic:.4}},
  {id:'tumble',   c:'#1A73D8', name:'Target Tumble',  tag:'Number fusion',    intel:'logical'},
  {id:'forge',    c:'#6D42E0', name:'Shape Forge',    tag:'Fit the pieces',   intel:'spatial'},
  {id:'path',     c:'#0B7E91', name:'Path & Paradox', tag:'Connect pairs',    intel:'spatial', w:{logical:.3}},
  {id:'locks',    c:'#C24F0E', name:'Number Locks',   tag:'Deduction',        intel:'logical', w:{intrapersonal:.2}},
  {id:'echo',     c:'#C4245C', name:'Echo Beat',      tag:'Repeat the rhythm',intel:'musical', w:{kinaesthetic:.2}},
  {id:'mood',     c:'#AB6400', name:'Mood Match',     tag:'Read the room',    intel:'interpersonal', w:{intrapersonal:.3}},
  {id:'trail',    c:'#D92D2D', name:'Tap Trail',      tag:'Speed & order',    intel:'kinaesthetic', w:{spatial:.2}},
  {id:'anagram',  c:'#9B30B8', name:'Letter Swap',    tag:'Unscramble words', intel:'linguistic'},
  {id:'pairs',    c:'#3653D9', name:'Word Pairs',     tag:'Same or opposite', intel:'linguistic', w:{logical:.2}},
  {id:'sequence', c:'#1764B8', name:'Number Run',     tag:'What comes next',  intel:'logical'},
  {id:'kind',     c:'#D12E68', name:'Kind Words',     tag:'Say the right thing',intel:'interpersonal', w:{intrapersonal:.3,linguistic:.2}},
  {id:'gift',     c:'#A435C2', name:'Gift Guess',     tag:'Know your friends',intel:'interpersonal', w:{logical:.3}},
  {id:'sure',     c:'#5B37C4', name:'Sure Thing',     tag:'Know what you know',intel:'intrapersonal', w:{logical:.3}},
  {id:'breath',   c:'#0B8278', name:'Steady Breath',  tag:'Calm your rhythm', intel:'intrapersonal', w:{kinaesthetic:.2}},
  {id:'holdback', c:'#C42525', name:'Hold Back',      tag:'Stop and think',   intel:'intrapersonal', w:{kinaesthetic:.3}},
  {id:'pitch',    c:'#CC2F66', name:'Pitch Climb',    tag:'Higher or lower',  intel:'musical'},
  {id:'beat',     c:'#09855F', name:'Beat Keeper',    tag:'Keep the tempo',   intel:'musical', w:{kinaesthetic:.3}},
  {id:'rotate',   c:'#623CD4', name:'Turn It',        tag:'Spot the rotation',intel:'spatial'},
  {id:'odd',      c:'#4E830B', name:'Odd One Out',    tag:'Nature sorting',   intel:'naturalistic', w:{logical:.2}},
  {id:'sort',     c:'#237D36', name:'Sort It',        tag:'Group by kind',    intel:'naturalistic'},
  {id:'catch',    c:'#0B7285', name:'Quick Catch',    tag:'Fast reflexes',    intel:'kinaesthetic', w:{spatial:.2}}
];
const ABGS = ['#D2CBEF','#F4D2B6','#C1E0CE','#B9D5EE','#F1C9D2','#EAE0B5','#C1E6E2','#DDDAD2'];
/* ---------- 3D avatar options (v3 full-body stylized chibi) ----------
   Looks (skin, face, eyes, nose, mouth, base outfits, colors) are free.
   Specialty hairstyles, headwear, glasses, earrings and outfits unlock with gold (or Plus).
   [id, label, price] */
const AVD = {
  skin:   ['#FBE0C8','#F4CAA8','#E9B48C','#DC9B6F','#C67D52','#AA653E','#8C4F30','#6E3C22','#522C18','#3B2012'],
  shape:  [['chibi','Soft'],['round','Round'],['square','Boxy'],['oval','Oval'],['heart','Heart'],['wide','Wide']],
  jaw:    [['soft','Soft'],['defined','Defined'],['strong','Strong']],
  cheeks: [['none','None'],['blush','Blush'],['freckles','Freckles'],['both','Both']],
  detail: [['none','None',0],['bandaid','Nose patch',0],['mole','Beauty mark',0],['star','Cheek star',40]],
  eyes:   [['chill','Chill'],['bright','Bright'],['sleepy','Sleepy'],['wide','Wide'],['cat','Cat'],['happy','Happy'],['wink','Wink'],['sparkle','Sparkle']],
  eyeC:   ['#1E1513','#4A2B1B','#855427','#2F6E4E','#2B5E94','#5C6E7E','#6E48A3','#B57A24'],
  brows:  [['thick','Bold'],['soft','Soft'],['straight','Straight'],['arched','Arched'],['angled','Fierce'],['thin','Thin']],
  nose:   [['button','Button'],['soft','Soft'],['round','Round'],['snub','Snub'],['pointed','Pointed'],['wide','Wide']],
  mouth:  [['smile','Smile'],['chill','Chill'],['smirk','Smirk'],['cat','Playful'],['grin','Grin'],['open','Whoa'],['tongue','Blep']],
  facial: [['none','None'],['stubble','Stubble'],['mustache','Mustache'],['goatee','Goatee'],['beard','Beard']],
  hair:   [['short','Parted',0],['buzz','Buzz',0],['fluffy','Fluffy',0],['bob','Bob',0],['wavy','Wavy',0],['none','Bald',0],
           ['quiff','Quiff',30],['long','Long',30],['curls','Curly',35],['ponytail','Ponytail',40],['bun','Top Bun',40],
           ['puffs','Puffs',45],['afro','Afro',45],['spiky','Spiky',50],['locs','Locs',55],['mohawk','Mohawk',65]],
  hairC:  ['#1E1918','#422921','#663E2A','#964724','#CFA054','#EBD8AA','#8D929A','#BA3D34','#E281AB','#3B68C4','#2B916C','#724BB8'],
  hat:    [['none','None',0],['beret','Beret',0],['beanie','Beanie',0],['cap','Cap',40],['bucket','Bucket',45],
           ['flower','Flower',50],['party','Party',50],['headband','Cat Ears',55],['headphones','Headphones',60],
           ['grad','Grad Cap',65],['tophat','Top Hat',75],['horns','Horns',100],['halo','Halo',120],['crown','Crown',160]],
  glasses:[['none','None',0],['round','Round',0],['square','Square',35],['sun','Shades',60],['star','Star',80],['visor','Visor',100]],
  ears:   [['none','None',0],['studs','Studs',0],['hoops','Hoops',45],['drops','Drops',55]],
  top:    [['layered','Layered',0],['sweater','Mock Neck',0],['hoodie','Hoodie',0],['tee','Boxy Tee',0],['varsity','Varsity',45],['overalls','Overalls',50]],
  bottom: [['cargo','Cargo',0],['baggy','Wide Pants',0],['joggers','Joggers',0],['pleated','Pleated',35]],
  shoes:  [['sneakers','Sneakers',0],['hightops','High-Tops',0],['loafers','Loafers',35],['boots','Boots',40]],
  style:  [['ink','Toon Ink',0],['clay','Soft Clay',0]],
  gearC:  ['#3E313B','#E2A530','#4A8E77','#D84A3B','#2D68C4','#7048E8','#D6457A','#EE6B26','#22252A','#F3EFE6'],
  shirt:  ['#332B33','#F06B24','#498E76','#127A73','#2D68C4','#6E4AA8','#C43E67','#E4A731','#D8C3A4','#F2EFE6'],
  bottomC:['#B67835','#25272D','#3E5D7E','#5C6B57','#8C5A44','#C8B398','#54426B','#EAE3D5'],
  shoeC:  ['#2B272D','#EB6824','#127A73','#C83C3C','#3366B8','#DCA23B','#8F684A','#F2EFE9']
};
/* Curated Brainbow character archetypes — every starter preset uses free options so anyone can jump straight in */
const AV_PRESETS = [
  {id:'milo', name:'Milo', tag:'Cozy Artist', av:{skin:3,shape:'chibi',jaw:'soft',cheeks:'blush',detail:'bandaid',eyes:'chill',eyeC:0,brows:'thick',nose:'button',mouth:'smile',facial:'none',hair:'short',hairC:2,hat:'beret',glasses:'none',ears:'none',gearC:0,top:'sweater',shirt:0,bottom:'cargo',bottomC:0,shoes:'sneakers',shoeC:0,style:'ink',bg:1}},
  {id:'koi',  name:'Koi',  tag:'Street Minimal', av:{skin:5,shape:'round',jaw:'soft',cheeks:'none',detail:'none',eyes:'chill',eyeC:0,brows:'straight',nose:'soft',mouth:'chill',facial:'none',hair:'buzz',hairC:0,hat:'none',glasses:'none',ears:'studs',gearC:9,top:'layered',shirt:1,bottom:'baggy',bottomC:1,shoes:'sneakers',shoeC:1,style:'clay',bg:7}},
  {id:'nori', name:'Nori', tag:'Studio Lo-Fi', av:{skin:1,shape:'chibi',jaw:'soft',cheeks:'blush',detail:'none',eyes:'sleepy',eyeC:3,brows:'soft',nose:'snub',mouth:'cat',facial:'none',hair:'fluffy',hairC:0,hat:'beanie',glasses:'round',ears:'none',gearC:2,top:'hoodie',shirt:2,bottom:'joggers',bottomC:1,shoes:'hightops',shoeC:7,style:'ink',bg:2}},
  {id:'sora', name:'Sora', tag:'Sunny Thinker', av:{skin:2,shape:'oval',jaw:'soft',cheeks:'both',detail:'none',eyes:'bright',eyeC:1,brows:'arched',nose:'button',mouth:'grin',facial:'none',hair:'wavy',hairC:3,hat:'none',glasses:'round',ears:'studs',gearC:1,top:'layered',shirt:7,bottom:'baggy',bottomC:2,shoes:'sneakers',shoeC:7,style:'clay',bg:5}},
  {id:'zuri', name:'Zuri', tag:'Bold Creative', av:{skin:7,shape:'heart',jaw:'defined',cheeks:'blush',detail:'mole',eyes:'cat',eyeC:6,brows:'arched',nose:'round',mouth:'smirk',facial:'none',hair:'bob',hairC:0,hat:'beret',glasses:'none',ears:'studs',gearC:6,top:'tee',shirt:5,bottom:'cargo',bottomC:7,shoes:'hightops',shoeC:0,style:'ink',bg:0}},
  {id:'pip',  name:'Pip',  tag:'Cozy Cloud', av:{skin:0,shape:'chibi',jaw:'soft',cheeks:'both',detail:'bandaid',eyes:'sparkle',eyeC:4,brows:'soft',nose:'snub',mouth:'smile',facial:'none',hair:'bob',hairC:4,hat:'beanie',glasses:'none',ears:'none',gearC:1,top:'hoodie',shirt:3,bottom:'joggers',bottomC:5,shoes:'sneakers',shoeC:2,style:'clay',bg:4}}
];
const AV_DEFAULT = ()=>({v:3,skin:3,shape:'chibi',jaw:'soft',cheeks:'blush',detail:'bandaid',eyes:'chill',eyeC:0,brows:'thick',nose:'button',mouth:'smile',facial:'none',
  hair:'short',hairC:2,hat:'beret',glasses:'none',ears:'none',gearC:0,top:'sweater',shirt:0,bottom:'cargo',bottomC:0,shoes:'sneakers',shoeC:0,style:'ink',bg:0});
/* saves from before the 3D avatars had an emoji face and an emoji accessory; v2 saves migrate cleanly into v3 */
const OLD_ACC = {'🎩':'tophat','🎓':'grad','🎧':'headphones','👑':'crown','🌸':'flower'};
const V2_EYE = {round:'bright',almond:'cat',lashes:'sparkle'};
const V2_MOUTH = {calm:'chill'};
const V2_HAIR = {curly:'curls'};
const V2_NOSE = {long:'soft'};
/* every field is checked against the option lists: saves, cloud copies and other players' leaderboard rows
   can hold unknown ids (newer/older versions), wrong types or hostile strings, and these values reach the page */
const AV_IDX_FIELDS = ['skin','eyeC','hairC','gearC','shirt','bottomC','shoeC'];
function cleanAvatar(n){
  const d=AV_DEFAULT(), out={v:3};
  Object.keys(d).forEach(k=>{
    if(k==='v') return;
    const v=n[k];
    if(k==='bg'||AV_IDX_FIELDS.includes(k)){
      const len=k==='bg'?ABGS.length:AVD[k].length, i=typeof v==='string'&&v.trim()!==''?Number(v):v;
      out[k]=(typeof i==='number'&&Number.isInteger(i)&&i>=0&&i<len)?i:d[k];
    } else out[k]=(typeof v==='string'&&AVD[k].some(x=>x[0]===v))?v:d[k];
  });
  return out;
}
function migrateAvatar(a){
  if(!a||typeof a!=='object'||Array.isArray(a)) a=null;
  if(a && a.v===3) return cleanAvatar(Object.assign(AV_DEFAULT(),a));
  if(a && a.v===2){
    const n=Object.assign(AV_DEFAULT(),a,{v:3});
    if(V2_EYE[n.eyes]) n.eyes=V2_EYE[n.eyes];
    if(V2_MOUTH[n.mouth]) n.mouth=V2_MOUTH[n.mouth];
    if(V2_HAIR[n.hair]) n.hair=V2_HAIR[n.hair];
    if(V2_NOSE[n.nose]) n.nose=V2_NOSE[n.nose];
    if(a.hat==='none') n.hat='none';
    if(a.cheeks==='none') n.detail='none';
    n.top='layered'; n.bottom='baggy'; n.bottomC=1; n.shoes='sneakers'; n.shoeC=0; n.style='clay';
    return cleanAvatar(n);
  }
  const n=AV_DEFAULT(); if(a){ if(a.bg!=null) n.bg=a.bg; if(OLD_ACC[a.acc]) n.hat=OLD_ACC[a.acc]; if(a.face==='😎') n.glasses='sun'; if(a.face==='🤓') n.glasses='round'; }
  return cleanAvatar(n);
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
