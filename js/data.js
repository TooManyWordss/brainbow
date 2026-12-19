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
  {id:'trail',    c:'#D92D2D', name:'Tap Trail',      tag:'Shifting trail',   intel:'kinaesthetic', w:{spatial:.2}},
  {id:'anagram',  c:'#9B30B8', name:'Letter Swap',    tag:'Unscramble words', intel:'linguistic'},
  {id:'pairs',    c:'#3653D9', name:'Word Pairs',     tag:'Same or opposite', intel:'linguistic', w:{logical:.2}},
  {id:'sequence', c:'#1764B8', name:'Number Run',     tag:'What comes next',  intel:'logical'},
  {id:'kind',     c:'#D12E68', name:'Kind Words',     tag:'Say the right thing',intel:'interpersonal', w:{intrapersonal:.3,linguistic:.2}},
  {id:'sure',     c:'#5B37C4', name:'Sure Thing',     tag:'Quick brain quiz', intel:'intrapersonal', w:{logical:.3}},
  {id:'breath',   c:'#0B8278', name:'Steady Breath',  tag:'Calm your rhythm', intel:'intrapersonal', w:{kinaesthetic:.2}},
  {id:'holdback', c:'#C42525', name:'Hold Back',      tag:'Stop and think',   intel:'intrapersonal', w:{kinaesthetic:.3}},
  {id:'pitch',    c:'#CC2F66', name:'Pitch Climb',    tag:'Higher or lower',  intel:'musical'},
  {id:'beat',     c:'#09855F', name:'Beat Keeper',    tag:'14s melody tabs',  intel:'musical', w:{kinaesthetic:.3}},
  {id:'rotate',   c:'#623CD4', name:'Turn It',        tag:'Spot the rotation',intel:'spatial'},
  {id:'odd',      c:'#4E830B', name:'Odd One Out',    tag:'Nature sorting',   intel:'naturalistic', w:{logical:.2}},
  {id:'sort',     c:'#237D36', name:'Sort It',        tag:'Group by kind',    intel:'naturalistic'},
  {id:'catch',    c:'#0B7285', name:'Quick Catch',    tag:'Fast reflexes',    intel:'kinaesthetic', w:{spatial:.2}},
  {id:'chain',    c:'#8E5A00', name:'Word Train',     tag:'Link the words',   intel:'linguistic', w:{logical:.2}},
  {id:'pipes',    c:'#2F6B8A', name:'Pipe Up',        tag:'Turn the pipes',   intel:'spatial', w:{logical:.2}},
  {id:'globe',    c:'#1F6F4A', name:'Globe Drop',     tag:'Pin the city',     intel:'naturalistic', w:{spatial:.3}},
  {id:'stack',    c:'#4A4FC4', name:'Sum Stack',      tag:'Number pyramid',   intel:'logical'},
  {id:'spill',    c:'#A43A9A', name:'Color Spill',    tag:'Flood the board',  intel:'spatial', w:{logical:.3}}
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
const DICT = new Set(('ABLE ACHE ACID ACME ACRE ACTS AGED AGES AIDE AIDS AIMS AIRS AIRY AJAR AKIN ALAS ALLY ALMS ALOE ALSO ALTO AMID ANEW ANTE ANTI APEX ARCH AREA ARIA ARID ARMS ARMY ARTS ARTY ASHY ASKS ATOM ATOP AUNT AURA AUTO AVID AVOW AWAY AWED AWRY AXED AXES AXIS AXLE BABE BABY BACK BADE BAGS BAIL BAIT BAKE BALD BALE BALL BALM BAND BANE BANG BANK BARD BARE BARK BARN BARS BASE BASH BASK BASS BATH BATS BAWL BAYS BEAD BEAK BEAM BEAN BEAR BEAT BEAU BECK BEDS BEEF BEEN BEEP BEER BEES BEET BELL BELT BEND BENT BERG BERM BEST BETA BETS BIAS BIDE BIDS BIKE BILE BILL BIND BINS BIRD BITE BITS BLAB BLEW BLIP BLOB BLOC BLOT BLOW BLUE BLUR BOAR BOAT BOBS BODE BODY BOGS BOIL BOLD BOLT BOND BONE BONY BOOK BOOM BOON BOOT BORE BORN BOSS BOTH BOUT BOWL BOWS BOXY BOYS BRAG BRAN BRAT BRAY BRED BREW BRIE BRIG BRIM BROW BUCK BUDS BUFF BUGS BULB BULK BULL BUMP BUNK BUNS BUNT BUOY BURN BURP BURR BURY BUSH BUST BUSY BUTS BUYS BUZZ BYTE CABS CAFE CAGE CAGY CAKE CALF CALL CALM CAME CAMP CAMS CANE CANS CAPE CAPS CARD CARE CARP CARS CART CASE CASH CASK CAST CATS CAVE CAWS CELL CENT CHAI CHAP CHAR CHAT CHEF CHEM CHEW CHIC CHIN CHIP CHIT CHOP CHOW CHUG CHUM CITE CITY CLAD CLAM CLAN CLAP CLAW CLAY CLEF CLIP CLOD CLOG CLOP CLOT CLUB CLUE COAL COAT COAX COBS CODA CODE CODS COGS COIL COIN COLD COLE COLT COMA COMB COME CONE CONK CONS COOK COOL COOP COOT COPE COPS COPY CORD CORE CORK CORN COST COSY COTS COUP COVE COWL COWS COZY CRAB CRAG CRAM CRAN CRAW CREW CRIB CROP CROW CRUX CUBE CUBS CUDS CUED CUES CUFF CULL CULT CUPS CURB CURD CURE CURL CURT CUSP CUTE CUTS CYAN DABS DADS DAFT DAIS DALE DAME DAMP DAMS DANK DARE DARK DARN DART DASH DATA DATE DAUB DAWN DAYS DAZE DEAD DEAF DEAL DEAN DEAR DEBT DECK DEED DEEM DEEP DEER DEFT DEFY DELI DELL DEMO DENS DENT DENY DESK DEWY DIAL DICE DIED DIES DIET DIGS DIME DIMS DINE DING DINO DINT DIPS DIRE DIRK DIRT DISC DISH DISK DIVE DOCK DODO DOER DOES DOGS DOJO DOLE DOLL DOLT DOME DONE DOOM DOOR DORM DOSE DOTE DOTS DOUR DOVE DOWN DOZE DRAB DRAG DRAM DRAW DREG DREW DRIP DROP DRUM DUAL DUBS DUCK DUCT DUDE DUDS DUEL DUET DUKE DULL DULY DUMP DUNE DUNK DUOS DUPE DUSK DUST DUTY DYED DYER DYES EACH EARL EARN EARS EASE EAST EASY EATS EAVE EBBS ECHO ECRU EDDY EDGE EDGY EDIT EELS EGGS EGOS EKED EKES ELAN ELKS ELMS ELSE EMIR EMIT EMUS ENDS ENVY EONS EPIC ERAS ERGO ERRS ETCH EURO EVEN EVER EVES EVIL EWES EXAM EXEC EXIT EXPO EYED EYES FACE FACT FADE FADS FAIL FAIN FAIR FAKE FALL FAME FANG FANS FARE FARM FAST FATE FATS FAUN FAUX FAVE FAWN FAZE FEAR FEAT FEED FEEL FEES FEET FELL FELT FEND FERN FEST FETE FEUD FIAT FIBS FIEF FIFE FIGS FILE FILL FILM FILO FIND FINE FINS FIRE FIRM FIRS FISH FIST FITS FIVE FIZZ FLAB FLAG FLAK FLAM FLAN FLAP FLAT FLAW FLAX FLAY FLEA FLED FLEE FLEW FLEX FLIP FLIT FLOE FLOP FLOW FLUB FLUE FLUX FOAL FOAM FOBS FOCI FOES FOGS FOGY FOIL FOLD FOLK FOND FONT FOOD FOOL FOOT FORD FORE FORK FORM FORT FOUL FOUR FOWL FOXY FRAY FREE FRET FROG FROM FUEL FULL FUME FUMS FUND FUNK FUNS FURL FURS FURY FUSE FUSS FUZE FUZZ GABS GADS GAFF GAGE GAGS GAIN GAIT GALA GALE GALL GAME GAMS GANG GAPE GAPS GARB GASH GASP GATE GAVE GAWK GAZE GEAR GEEK GEES GELS GEMS GENE GENS GENT GERM GETS GHEE GIBE GIFT GIGS GILD GILL GILT GINS GIRD GIRL GIST GIVE GLAD GLEE GLEN GLIB GLIM GLOB GLOM GLOP GLOW GLUE GLUG GLUM GLUT GNAT GNAW GNUS GOAD GOAL GOAT GOBS GODS GOER GOES GOLD GOLF GONE GONG GOOD GOOF GOOP GORE GOSH GOTH GOUT GOWN GRAB GRAD GRAM GRAN GRAY GREW GREY GRID GRIM GRIN GRIP GRIT GROG GROK GROW GRUB GUFF GULF GULL GULP GUMS GUNK GURU GUSH GUST GUTS GUYS GYMS GYRO HACK HAFT HAIL HAIR HAKE HALE HALF HALL HALO HALT HAMS HAND HANG HANK HARD HARE HARK HARM HARP HART HASH HASP HATE HATS HAUL HAVE HAWK HAWS HAYS HAZE HAZY HEAD HEAL HEAP HEAR HEAT HECK HEED HEEL HEFT HEIR HELD HELL HELM HELP HEMP HEMS HENS HERB HERD HERE HERO HERS HEWN HEWS HIDE HIGH HIKE HILL HILT HIMS HIND HINT HIPS HIRE HISS HITS HIVE HOAR HOAX HOBS HOCK HOED HOER HOES HOGS HOLD HOLE HOLY HOME HONE HONK HOOD HOOF HOOK HOOP HOOT HOPE HOPS HORN HOSE HOST HOTS HOUR HOWL HOWS HUBS HUED HUES HUFF HUGE HUGS HULA HULK HULL HUMP HUMS HUNG HUNK HUNT HURL HURT HUSH HUSK HUTS HYMN HYPE HYPO IAMB IBEX IBIS ICED ICES ICKY ICON IDEA IDLE IDLY IDOL IDYL IFFY IMAM IMPS INCH INFO INKS INKY INNS INTO IONS IOTA IRIS IRON ISLE ISMS ITCH ITEM JABS JACK JADE JAGS JAIL JAMB JAMS JANE JAPE JARS JAWS JAYS JAZZ JEAN JEEP JEER JEEZ JELL JEST JETS JIBE JIBS JIFF JIGS JILT JINX JIVE JOBS JOCK JOEY JOGS JOIN JOKE JOKY JOLT JOSH JOTS JOWL JOYS JUDO JUGS JUKE JUMP JUNK JURY JUST JUTE JUTS KALE KART KEEL KEEN KEEP KEGS KELP KENO KEPT KERB KERN KEYS KHAN KICK KIDS KILN KILO KILT KIND KING KINK KINS KIPS KIRK KISS KITE KITH KITS KIWI KNAP KNEE KNEW KNIT KNOB KNOT KNOW KOAN KOLA KOOK KUDU LABS LACE LACK LACY LADE LADS LADY LAGS LAID LAIN LAIR LAKE LAMA LAMB LAME LAMP LAMS LAND LANE LANK LAPS LARD LARK LASH LASS LAST LATE LATH LATS LAVA LAVE LAWN LAWS LAYS LAZE LAZY LEAD LEAF LEAK LEAN LEAP LEAS LEEK LEER LEES LEFT LEGS LEIS LEND LENS LENT LESS LEST LETS LEVY LIAR LIBS LICE LICK LIDO LIDS LIED LIEN LIER LIES LIEU LIFE LIFT LIKE LILT LILY LIMA LIMB LIME LIMO LIMP LINE LING LINK LINT LION LIPS LISP LIST LITE LITS LIVE LOAD LOAF LOAM LOAN LOBE LOBS LOCH LOCK LOCO LODE LOFT LOGE LOGO LOGS LOLL LONE LONG LOOK LOOM LOON LOOP LOOS LOOT LOPE LOPS LORD LORE LORN LOSE LOSS LOST LOTS LOUD LOUT LOVE LOWS LUAU LUBE LUCK LUFF LUGE LUGS LULL LULU LUMP LUNA LUNE LUNG LURE LURK LUSH LUTE LUXE LYES LYNX LYRE MACE MACH MACK MACS MADE MADS MAGE MAGI MAGS MAID MAIL MAIN MAKE MAKO MALE MALL MALT MAMA MANA MANE MANS MANY MAPS MARE MARK MARS MART MASH MASK MASS MAST MATE MATH MATS MATT MAUL MAWS MAXI MAYA MAYO MAYS MAZE MAZY MEAD MEAL MEAN MEAT MEEK MEET MEGA MELD MELT MEME MEMO MEND MENU MEOW MERE MESA MESH MESS META METE METS MEWL MEWS MICA MICE MICS MIDI MIDS MIEN MIFF MIKE MILD MILE MILK MILL MILO MILS MIME MINA MIND MINE MING MINI MINK MINT MINX MIRE MIRK MIRY MISO MISS MIST MITE MITT MOAN MOAS MOAT MOBS MOCK MODE MODS MOIL MOJO MOLD MOLE MOLL MOLT MOMS MONK MONO MOOD MOON MOOR MOOS MOOT MOPE MOPS MOPY MORE MORN MOSH MOSS MOST MOTE MOTH MOTS MOTT MOVE MOWN MOWS MUCH MUCK MUDS MUFF MUGS MULE MULL MUMS MUON MURK MUSE MUSH MUSK MUSS MUST MUTE MUTS MUTT MYNA MYTH NAAN NABS NADA NAFF NAGS NAIF NAIL NAME NANA NANS NAPA NAPE NAPS NARY NAVE NAVY NAYS NEAP NEAR NEAT NECK NEED NEON NERD NESS NEST NETS NEWS NEWT NEXT NIBS NICE NICK NIGH NINE NIPS NITE NITS NOBS NOCK NODE NODS NOEL NOES NOGS NOIR NOME NONE NOOK NOON NOPE NORI NORM NOSE NOSY NOTE NOUN NOVA NOWS NUBS NULL NUMB NUNS NUTS OAFS OAKS OAKY OARS OAST OATH OATS OBEY OBIT OBOE ODDS ODES ODOR OFFS OGLE OGRE OHMS OILS OILY OINK OKAY OKRA OLDS OLEO OLIO OMEN OMIT ONCE ONES ONLY ONTO ONUS ONYX OOHS OOPS OOZE OOZY OPAL OPED OPEN OPES OPTS OPUS ORAL ORBS ORCA ORCS ORES ORYX ORZO OTTO OUCH OURS OUST OUTS OUZO OVAL OVEN OVER OVUM OWED OWES OWLS OWNS OXEN OXES PACE PACK PACS PACT PADS PAGE PAID PAIL PAIN PAIR PALE PALL PALM PALP PALS PANE PANG PANS PANT PAPA PAPS PARA PARE PARK PARS PART PASS PAST PATE PATH PATS PAVE PAWL PAWN PAWS PAYS PEAK PEAL PEAN PEAR PEAS PEAT PECK PECS PEDS PEEK PEEL PEEP PEER PEES PEGS PELT PEND PENS PENT PEPS PERI PERK PERM PERT PESO PEST PETS PEWS PHEW PICA PICK PICS PIED PIER PIES PIGS PIKA PIKE PILE PILL PIMA PINE PING PINK PINS PINT PINY PIPE PIPS PITA PITH PITS PITY PIXY PLAN PLAT PLAY PLEA PLED PLOD PLOP PLOT PLOW PLOY PLUG PLUM PLUS POCK PODS POEM POET POKE POKY POLE POLL POLO POLS POLY POMP POND PONE PONG PONY POOH POOL POOR POPE POPS PORE PORK PORT POSE POSH POST POSY POTS POUF POUR POUT POWS PRAM PRAY PREM PREP PREY PRIG PRIM PROD PROF PROG PROM PROP PROS PROW PRYS PSST PUBS PUCE PUCK PUDS PUFF PUGS PUJA PULE PULL PULP PUMA PUMP PUNG PUNK PUNS PUNT PUNY PUPA PUPS PURE PURI PURL PURR PUSH PUTS PUTT PYRE PYRO QUAD QUAG QUAY QUID QUIP QUIT QUIZ RACE RACK RACY RADS RAFF RAGA RAGE RAGS RAID RAIL RAIN RAJA RAKE RAKI RAMP RAMS RAND RANG RANI RANK RANT RAPS RAPT RARE RASH RASP RATE RATS RAVE RAWS RAYS RAZE RAZZ READ REAL REAM REAP REAR RECK REDO REDS REED REEF REEK REEL REFS REGS REIN RELY REND RENT REPO REPS REST REVS RHEA RIAL RIBS RICE RICH RICK RIDE RIDS RIFE RIFF RIFT RIGS RILE RILL RIME RIMS RIND RING RINK RINS RIOT RIPE RIPS RISE RISK RITE RITZ ROAD ROAM ROAN ROAR ROBE ROBS ROCK RODE RODS ROES ROIL ROLE ROLL ROMP ROMS ROOD ROOF ROOK ROOM ROOT ROPE ROPY ROSE ROSY ROTA ROTE ROTI ROTO ROTS ROUT ROUX ROVE ROWS RUBS RUBY RUCK RUDE RUED RUER RUES RUFF RUGS RUIN RULE RULY RUMS RUNE RUNG RUNS RUNT RUSE RUSH RUSK RUST RUTH RUTS RYES SACK SACS SAFE SAGA SAGE SAGO SAGS SAID SAIL SAKE SAKI SALE SALT SAME SAND SANE SANG SANK SANS SAPS SARI SASH SASS SATE SAVE SAWN SAWS SAYS SCAB SCAM SCAN SCAR SCAT SCOT SCOW SCRY SCUD SCUT SEAL SEAM SEAR SEAS SEAT SECS SECT SEED SEEK SEEM SEEN SEEP SEER SEES SELF SELL SEMI SEND SENT SEPT SERA SERE SERF SETS SETT SEWN SEWS SHAD SHAH SHAM SHAW SHAY SHEA SHED SHES SHEW SHIM SHIN SHIP SHOD SHOE SHOO SHOP SHOT SHOW SHUN SHUT SIBS SICE SICK SIDE SIFT SIGH SIGN SILK SILL SILO SILT SIMS SINE SING SINK SINS SIPS SIRE SIRS SITE SITS SIZE SKAT SKEW SKID SKIM SKIN SKIP SKIS SKIT SLAB SLAG SLAM SLAP SLAT SLAW SLAY SLED SLEW SLID SLIM SLIP SLIT SLOB SLOE SLOG SLOP SLOT SLOW SLUG SLUM SLUR SMOG SMUG SNAG SNAP SNIP SNIT SNOB SNOW SNUB SNUG SOAK SOAP SOAR SOBA SOBS SOCK SODA SODS SOFA SOFT SOIL SOLA SOLD SOLE SOLO SOLS SOMA SOME SONG SONS SOON SOOT SOPS SORE SORT SOTS SOUL SOUP SOUR SOWN SOWS SOYA SOYS SPAM SPAN SPAR SPAS SPAT SPAY SPEC SPED SPEW SPIN SPIT SPOT SPRY SPUD SPUN SPUR STAG STAR STAT STAY STEM STEP STEW STIR STOP STOW STUB STUD STUM STUN STYE SUBS SUCH SUDS SUED SUER SUES SUET SUIT SULK SUMO SUMP SUMS SUNG SUNK SUNS SUPS SURE SURF SWAB SWAG SWAM SWAN SWAP SWAT SWAY SWIG SWIM SWOP SWUM SYNC TABS TABU TACK TACO TACT TADS TAGS TAIL TAKE TALC TALE TALK TALL TAME TAMP TAMS TANG TANK TANS TAPA TAPE TAPS TARE TARN TARO TARP TARS TART TASK TASS TATE TATS TAUT TAXA TAXI TEAK TEAL TEAM TEAR TEAS TECH TEDS TEED TEEM TEEN TEES TELE TELL TEMP TEND TENS TENT TERM TERN TEST TEXT THAN THAT THAW THEE THEM THEN THEW THEY THIN THIS THOU THRO THRU THUD THUS TICK TICS TIDE TIDY TIED TIER TIES TIFF TIKE TIKI TILE TILL TILT TIME TINE TING TINS TINT TINY TIPI TIPS TIRE TOAD TOBY TODS TOED TOES TOFF TOFU TOGA TOGS TOIL TOLD TOLL TOMB TOME TOMS TONE TONG TONS TONY TOOK TOOL TOON TOOT TOPE TOPI TOPO TOPS TORC TORE TORN TORO TORS TORT TORY TOSH TOSS TOST TOTE TOTS TOUR TOUT TOWN TOWS TOYS TRAM TRAP TRAY TREE TREK TREY TRIG TRIM TRIO TRIP TROD TROP TROT TROW TROY TRUE TSAR TUBA TUBE TUBS TUCK TUFA TUFF TUFT TUGS TULE TUMP TUNA TUNE TUNG TUNS TURF TURK TURN TUSK TUTS TUTU TWAS TWEE TWIG TWIN TWOS TYKE TYPE TYPO TYRE TYRO TZAR UDON UGHS UKES ULNA UMPS UNDO UNIT UNTO UPDO UPON UREA URGE URIC URNS URSA USED USER USES UTES VACS VAIL VAIN VALE VAMP VANE VANS VARS VARY VASE VAST VATS VEAL VEEP VEER VEES VEGA VEIL VEIN VELD VEND VENT VERA VERB VERT VERY VEST VETO VETS VIAL VIBE VIBS VICE VIDE VIDS VIED VIER VIES VIEW VILE VIMS VINE VINO VINY VIOL VISA VISE VITA VIVA VIVE VOID VOLE VOLK VOLT VOTE VOWS WACK WADE WADI WADS WAFT WAGE WAGS WAIF WAIL WAIN WAIT WAKE WALE WALK WALL WAND WANE WANS WANT WARD WARE WARM WARN WARP WARS WART WARY WASH WASP WAST WATS WATT WAVE WAVY WAXY WAYS WEAK WEAL WEAN WEAR WEBS WEDS WEED WEEK WEEN WEEP WEES WEFT WEIR WELD WELL WELT WEND WENS WENT WEPT WERE WERT WEST WETS WHAM WHAT WHEE WHEN WHET WHEW WHEY WHIG WHIM WHIN WHIP WHIR WHIT WHIZ WHOA WHOM WHOP WHYS WICK WIDE WIFE WIGS WILD WILE WILL WILT WILY WIMP WIND WINE WING WINK WINS WINY WIPE WIRE WIRY WISE WISH WISP WITH WITS WOES WOKE WOKS WOLD WOLF WONK WONS WONT WOOD WOOF WOOL WOOS WORD WORE WORK WORM WORN WOTS WOVE WOWS WRAP WREN WRIT XRAY YACK YAKS YAMS YANG YANK YAPS YARD YARN YAWL YAWN YAWS YAYS YEAH YEAR YEAS YELL YELP YENS YETI YEWS YOGA YOGI YOKE YOKS YOND YORE YOUR YOWL YOWS YUAN YUCA YUCK YULE YURT ZAGS ZANY ZAPS ZEAL ZEBU ZEDS ZERO ZEST ZETA ZIGS ZINC ZINE ZING ZIPS ZITI ZONA ZONE ZONK ZOOM ZOOS').split(' '));
