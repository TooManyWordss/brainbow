'use strict';
/* Word Train — every word joins the one before it to make a compound word or common pair
   (FIRE → ALARM → CLOCK → WORK …). You get the first letter of each next word and type the rest. */
const CHAIN_LINKS=('air port,air line,air bag,air plane,air mail,air craft,air lock,port hole,hole punch,punch line,punch bowl,line up,'+
  'bag pipe,pipe line,pipe dream,dream land,land mark,land slide,land lord,land fill,mark down,mark up,mail box,box office,box car,'+
  'office work,car park,car pool,car wash,park way,park bench,pool table,pool side,table top,table cloth,table spoon,top hat,top soil,'+
  'hat trick,trick shot,shot gun,gun fire,gun powder,powder room,room mate,fire alarm,fire place,fire work,fire fly,fire man,fire wood,'+
  'fire truck,fire side,fire ball,fire drill,alarm clock,clock work,clock tower,place mat,work shop,work out,work bench,work load,'+
  'work force,work day,work book,shop front,shop keeper,book case,book mark,book shelf,book worm,book end,book store,book club,'+
  'case load,shelf life,life boat,life guard,life time,life style,life line,life jacket,boat house,boat yard,house boat,'+
  'house work,house hold,house plant,house fly,house party,house key,yard stick,stick man,stick shift,shift work,key board,key hole,'+
  'key ring,key word,key note,board game,board room,board walk,game plan,game show,game day,walk way,way side,side walk,side show,'+
  'side line,side car,side step,show case,show room,show time,show down,show off,time line,time table,time zone,time out,down town,'+
  'down pour,down hill,down stairs,down load,town hall,town house,hall way,hall mark,hill side,hill top,ball room,ball game,ball park,'+
  'ball point,foot ball,foot print,foot step,foot path,foot note,foot bridge,print out,out side,out line,out door,out fit,out post,'+
  'door bell,door step,door way,door mat,door knob,door man,bell boy,boy friend,boy hood,friend ship,ship wreck,ship yard,ship mate,'+
  'step ladder,head line,head band,head light,head room,head stand,head start,head phone,light house,light bulb,light year,'+
  'light weight,light switch,band stand,band wagon,stand still,stand point,sun light,sun flower,sun rise,sun set,sun burn,sun glasses,'+
  'sun shine,flower pot,flower bed,pot hole,pot luck,bed room,bed time,bed side,bed rock,rock star,star fish,star light,fish bowl,'+
  'fish tank,fish net,snow ball,snow man,snow flake,snow storm,snow fall,snow board,storm cloud,cloud burst,rain bow,rain coat,'+
  'rain drop,rain fall,rain forest,rain storm,bow tie,tie break,break fast,break down,break through,break water,water fall,'+
  'water melon,water proof,water mark,water front,water slide,front door,front line,front page,sea shell,sea side,sea food,'+
  'sea horse,sea weed,sea gull,horse shoe,horse power,horse play,shoe lace,shoe box,shoe horn,power plant,power line,power point,'+
  'play ground,play time,play mate,play house,play book,ground work,ground floor,news paper,paper back,paper work,paper weight,'+
  'paper clip,back pack,back yard,back bone,back ground,back fire,back stage,back door,butter fly,butter milk,butter cup,cup cake,'+
  'cup board,milk shake,shake down,pan cake,cake walk,egg shell,egg plant,egg cup,tooth brush,tooth paste,tooth pick,brush stroke,'+
  'honey bee,honey moon,honey comb,moon light,moon beam,bee hive,black bird,black board,black smith,black out,black berry,'+
  'bird house,bird cage,bird song,song bird,blue bird,blue berry,blue print,green house,green light,gold fish,gold mine,'+
  'hand shake,hand bag,hand book,hand made,hand rail,hand stand,hand ball,eye ball,eye brow,eye lid,eye sight,eye lash,arm chair,'+
  'arm band,arm rest,chair lift,lift off,off side,off shore,off set,set back,set up,up stairs,up hill,up side,lip stick,'+
  'mouth wash,wash room,wash cloth,bath room,bath tub,bath robe,check list,check mate,check point,check out,note book,note pad,'+
  'pad lock,lock smith,lock down,pass word,pass port,word play,word search,cross word,cross road,cross walk,road side,road map,'+
  'road block,road work,night fall,night club,night mare,night time,night light,night owl,day light,day time,day dream,day break,'+
  'dream boat,mid night,mid day,over time,over head,over look,over board,over coat,coat rack,coat tail,tail gate,tail light,'+
  'gate way,gate house,gate keeper,earth quake,earth worm,worm hole,quick sand,sand box,sand castle,sand paper,sand stone,'+
  'sand bag,stone wall,stone work,wall paper,wall flower,cork screw,screw driver,home work,home sick,home town,home made,'+
  'home land,home page,blood stream,stream line,cheese cake,cheese board,pop corn,corn field,corn bread,field trip,trip wire,'+
  'grass land,grass hopper,pine apple,apple tree,tree house,tree top,camp fire,camp site,camp ground,mile stone,ice cream,ice cube,'+
  'ice skate,ice age,cream cheese,jelly fish,jelly bean,bean bag,tea pot,tea cup,tea spoon,tea time,tea bag,tea party,hair cut,'+
  'hair brush,hair band,hair line,hair pin,hair spray,cut out,pin point,pin hole,spray paint,paint brush,paint ball,master mind,'+
  'master piece,mind set,piece work,team work,team mate,class room,class mate,school bag,school yard,school work,school bus,'+
  'bus stop,stop watch,watch dog,watch tower,watch man,dog house,sweet heart,sweet corn,heart beat,heart break,beat box,'+
  'under ground,under line,under water,under dog,under cover,under wear,cover up,wild life,wild fire,wild flower,rose bud,'+
  'rose bush,cow boy,cow bell,cow girl,girl friend,dragon fly,blue bell,bell tower,straw berry,golf ball,golf course,race course,'+
  'race car,race track,track suit,suit case,spot light,lamp post,lamp shade,post card,post box,post man,card board,credit card,'+
  'birth day,birth mark,birth place,market place,flea market,salt water,salt shaker,sugar cane,candy cane,candy floss,'+
  'wind mill,wind chime,wind fall,wind pipe,mill stone,head stone,head ache,tooth ache,ear ring,ear phone,phone book,phone call,'+
  'ring side,ring tone,tone deaf,fruit cake,fruit fly,dish washer,dish cloth,wash basin,show girl,book keeper,goal keeper,'+
  'goal post,net work,fish hook,frog man,toad stool,mush room,lunch box,lunch time,dinner time,tea towel,towel rack').split(',').map(s=>s.trim().toUpperCase().split(/\s+/)).filter(p=>p.length===2&&/^[A-Z]+$/.test(p[0])&&/^[A-Z]+$/.test(p[1]));
const CHAIN_NEXT=(()=>{ const m={}; for(const [a,b] of CHAIN_LINKS){ (m[a]=m[a]||[]).push(b); } return m; })();
const chainLinked=(a,b)=>!!(CHAIN_NEXT[a]&&CHAIN_NEXT[a].includes(b));

const _CHAIN_CFGS=[{g:4,show:2,min:3,max:6},{g:5,show:1,min:3,max:6},{g:6,show:1,min:3,max:7},{g:7,show:1,min:3,max:8},{g:8,show:1,min:3,max:8}];

GEN.chain=function(lv,opts){
  const L=typeof lv==='number'?lv:diffLv();
  /* g = words to guess (the first word is given); show = letters shown up front */
  const CFG=_CHAIN_CFGS[L]||_CHAIN_CFGS[0];
  const okW=w=>w.length>=CFG.min&&w.length<=CFG.max;
  /* seeded depth-first walk through the link map: no word twice, each word fits the length window */
  function build(){
    const starts=shuffle(Object.keys(CHAIN_NEXT).filter(okW));
    let budget=20000;
    function dfs(path,used){
      if(path.length===CFG.g+1) return path;
      if(--budget<0) return null;
      const last=path[path.length-1];
      for(const n of shuffle((CHAIN_NEXT[last]||[]).filter(w=>okW(w)&&!used.has(w)))){
        used.add(n); const r=dfs(path.concat(n),used); if(r) return r; used.delete(n);
      }
      return null;
    }
    for(const s of starts){ const r=dfs([s],new Set([s])); if(r) return r; if(budget<0) budget=20000; }
    return ['FIRE','ALARM','CLOCK','WORK','SHOP','FRONT','DOOR','BELL','BOY'].slice(0,CFG.g+1);
  }
  return {words:build(),show:CFG.show};
};

IMPL.chain=function(el,preset){
  const src=(preset&&typeof preset==='object')?preset:GEN.chain(diffLv());
  const words=(src.words||[]).slice();
  const show=typeof src.show==='number'?src.show:(_CHAIN_CFGS[diffLv()]||_CHAIN_CFGS[0]).show;
  const gCount=Math.max(1,words.length-1);
  let cur=1, letters=[], shown=1, wrong=0, hints=0, total=0, over=false, busy=false, shakeT=null;
  const per=100/gCount, BLANK='\u200b'; /* every box holds this invisible mark, so Delete on an empty box still reaches us on Android */
  const isFine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  const usedBefore=w=>words.slice(0,cur).includes(w);

  /* any unused word that links the previous word to this one (and on to the next) counts, so fair alternatives are accepted */
  function accepts(w){
    if(usedBefore(w)) return false;
    const want=words[cur]; if(w===want) return true;
    if(!chainLinked(words[cur-1],w)) return false;
    return cur+1>=words.length||chainLinked(w,words[cur+1]);
  }
  const boxes=()=>[...el.querySelectorAll('.chrow.now .chin')];
  const tiles=w=>w.split('').map(c=>'<span class="cht">'+c+'</span>').join('');
  /* the first `shown` letters are given; the rest are boxes. Tapping a box opens the phone's own keyboard. */
  function nowHTML(){
    return words[cur].split('').map((c,i)=>i<shown?'<span class="cht lead">'+c+'</span>'
      :'<input class="cht chin" data-i="'+i+'" type="text" inputmode="text" value="'+BLANK+'" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="Letter '+(i+1)+' of '+words[cur].length+'">').join('');
  }
  function say(html,kind){ const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg'+(kind?' '+kind:''); m.innerHTML=html?'<span class="a-fade">'+html+'</span>':''; } }
  function ask(){ say('<span>Which word goes with <b>'+esc(words[cur-1])+'</b>? Tap a box to type.</span>'); }
  function put(box,ch){ letters[+box.dataset.i]=ch||''; box.value=BLANK+(ch||''); box.classList.toggle('filled',!!ch); }
  function caretEnd(b){ try{ b.setSelectionRange(b.value.length,b.value.length); }catch(_){ /* not focusable yet */ } }
  function focusBox(b){ if(b){ b.focus({preventScroll:true}); caretEnd(b); } }
  /* only the row being worked on is ever rebuilt, so typing never makes the board jump and the keyboard stays up */
  function openRow(){
    pips(cur-1,gCount);
    letters=words[cur].split('').map((c,i)=>i<shown?c:'');
    const row=el.querySelector('.chrow[data-w="'+cur+'"]');
    row.className='chrow now'; row.innerHTML=nowHTML();
    el.querySelectorAll('.chrow').forEach((r,i)=>r.classList.toggle('old',i<cur-2));
    row.setAttribute('aria-label','Next word, '+words[cur].length+' letters');
  }
  function draw(){
    el.innerHTML='<div class="gwrap chwrap">'+gMsg('')+'<div class="chlist">'+words.map((w,i)=>
      '<div class="chrow '+(i?'later':'given')+'" data-w="'+i+'">'+(i?'<span class="chdot"></span>':tiles(w))+'</div>').join('')+'</div></div>';
    shown=Math.min(show,words[1].length-1); openRow(); ask();
    /* defer past startPlay()'s .blur() so desktop players can start typing right away */
    gLater(()=>{ if(!over&&!busy&&!gPaused&&isFine()) focusBox(boxes()[0]); },20);
  }
  function check(){
    const w=letters.join(''), prev=words[cur-1], row=el.querySelector('.chrow.now'), held=row.contains(document.activeElement);
    const repeat=usedBefore(w), dead=!repeat&&chainLinked(prev,w);
    if(repeat||!accepts(w)){
      /* a real pair that just doesn't lead on to the next word isn't a mistake */
      busy=true; if(!dead) wrong++; sfx('bad');
      say(repeat?'Already used — try a different word':dead?esc(prev)+' '+esc(w)+' works, but it doesn’t lead on — try another':esc(prev)+' + '+esc(w)+' isn’t a pair we know','bad');
      row.classList.remove('shake','bad'); void row.offsetWidth; row.classList.add('shake','bad');
      gCancel(shakeT);
      shakeT=gLater(()=>{
        shakeT=null; busy=false;
        row.classList.remove('bad','shake');
        boxes().forEach(b=>put(b,''));
        if(held||isFine()) focusBox(boxes()[0]);
      },450);
      return;
    }
    total+=Math.max(per*.3,per-wrong*per*.2-hints*per*.25);
    words[cur]=w; cur++; wrong=0; hints=0; sfx('good');
    /* open the next row before this one loses its boxes: the focus moves straight across and the keyboard never drops */
    if(cur<words.length){ shown=Math.min(show,words[cur].length-1); openRow(); if(held||isFine()) focusBox(el.querySelector('.chrow[data-w="'+cur+'"] .chin')); }
    else { over=true; if(held) document.activeElement.blur(); }
    row.className='chrow done a-pop'; row.removeAttribute('aria-label'); row.innerHTML=tiles(w);
    say(esc(prev)+' + '+esc(w)+' ✓','ok');
    if(over) gLater(()=>stageClear('All aboard!',gPts(total),()=>showResult(Math.round(total))),500);
  }
  function applyRun(b,fresh,isPaste){
    const all=boxes(), at=all.indexOf(b);
    const prefix=words[cur].slice(0,shown);
    /* if a pasted/swiped full word includes the locked prefix, strip that duplicate prefix once; otherwise keep all letters */
    const dupPrefix=fresh.length>all.length&&fresh.startsWith(prefix);
    const run=dupPrefix?fresh.slice(shown):fresh;
    const from=(dupPrefix||(isPaste&&fresh.length>=all.length))?0:at;
    run.split('').forEach((c,k)=>{ if(all[from+k]) put(all[from+k],c); });
    sfx('tap');
    if(all.every(x=>letters[+x.dataset.i])){ check(); return; }
    const next=Math.min(all.length,from+run.length);
    focusBox(all.slice(next).concat(all).find(x=>!letters[+x.dataset.i]));
  }
  el.oninput=e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    const had=letters[+b.dataset.i];
    if(over||busy||gPaused){ put(b,had); caretEnd(b); return; }
    const all=boxes(), at=all.indexOf(b);
    const got=b.value.toUpperCase().replace(/[^A-Z]/g,'');
    if(!got){ /* deleted: clear this box, or step back from an empty one */
      const back=!had&&at>0&&b.value!==BLANK;
      put(b,''); if(back){ put(all[at-1],''); focusBox(all[at-1]); } else caretEnd(b);
      return;
    }
    /* typing over a filled box replaces its letter */
    const fresh=had&&got.length>1?(got.startsWith(had)?got.slice(had.length):got.slice(0,-had.length)):got;
    put(b,had);
    applyRun(b,fresh,false);
  };
  gOn(el,'focusin',e=>{ const b=e.target.closest('.chin'); if(b) caretEnd(b); });
  el.onkeydown=e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    if(gPaused||over||busy){ if(e.key.length===1||e.key==='Backspace'||e.key==='Delete'||e.key==='Enter') e.preventDefault(); return; }
    const all=boxes(), at=all.indexOf(b);
    if(e.key==='Backspace'){
      e.preventDefault();
      const had=letters[+b.dataset.i];
      if(had){ put(b,''); caretEnd(b); }
      else if(at>0){ put(all[at-1],''); focusBox(all[at-1]); }
      else { put(b,''); caretEnd(b); }
    } else if(e.key==='Delete'){
      e.preventDefault();
      put(b,''); caretEnd(b);
    } else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      focusBox(all[at+(e.key==='ArrowRight'?1:-1)]);
    } else if(e.key==='Enter'||e.key==='Escape'){
      e.preventDefault(); e.stopPropagation(); b.blur();
    }
  };
  gOn(el,'paste',e=>{
    const b=e.target.closest('.chin'); if(!b) return;
    e.preventDefault();
    if(over||busy||gPaused) return;
    const clip=(e.clipboardData||window.clipboardData)?.getData('text')||'';
    const raw=clip.toUpperCase().replace(/[^A-Z]/g,'');
    if(raw) applyRun(b,raw,true);
  });
  /* desktop convenience: typing a letter when focus drifted to body puts it into the first open box */
  gOn(document,'keydown',e=>{
    if(gPaused||over||busy||e.metaKey||e.ctrlKey||e.altKey||!isFine()) return;
    if(!/^[a-zA-Z]$/.test(e.key)) return;
    const a=document.activeElement;
    if(a&&(a.classList?.contains('chin')||a.tagName==='INPUT'||a.tagName==='TEXTAREA')) return;
    const target=boxes().find(x=>!letters[+x.dataset.i])||boxes()[0];
    if(!target) return;
    e.preventDefault();
    applyRun(target,e.key.toUpperCase(),false);
  });
  /* a hint gives one more letter of the next word, preserving already-typed matching letters */
  gHint(()=>{
    if(over||busy||gPaused) return null;
    if(shown>=words[cur].length-1) return 'Only the last letter is left. It goes with '+words[cur-1]+'.';
    return ()=>{
      if(over||busy) return;
      const prevLetters=letters.slice();
      hints++; shown++; openRow();
      const all=boxes();
      for(const b of all){
        const idx=+b.dataset.i;
        if(prevLetters[idx]&&prevLetters[idx]===words[cur][idx]) put(b,prevLetters[idx]);
      }
      hintShow(el,'Next letter: '+words[cur][shown-1],'.chrow.now .lead:nth-child('+shown+')');
      if(all.every(x=>letters[+x.dataset.i])){ check(); return; }
      if(isFine()) focusBox(all.find(x=>!letters[+x.dataset.i])||all[0]);
    };
  });
  draw();
};
