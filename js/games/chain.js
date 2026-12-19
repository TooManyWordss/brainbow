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

IMPL.chain=function(el){
  /* g = words to guess (the first word is given); show = letters shown up front */
  const CFG=byDiff([{g:4,show:2,min:3,max:6},{g:5,show:1,min:3,max:6},{g:6,show:1,min:3,max:7},{g:7,show:1,min:3,max:8},{g:8,show:1,min:3,max:8}]);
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
  const words=build();
  let cur=1, typed='', shown=Math.min(CFG.show,words[1].length-1), wrong=0, hints=0, total=0, busy=false;
  const per=100/CFG.g;
  const ROWS=['QWERTYUIOP','ASDFGHJKL','⏎ZXCVBNM⌫'];

  /* any word that links the previous word to this one (and on to the next) counts, so fair alternatives are accepted */
  function accepts(w){
    const want=words[cur]; if(w===want) return true;
    if(w.length!==want.length||w.slice(0,shown)!==want.slice(0,shown)) return false;
    if(!chainLinked(words[cur-1],w)) return false;
    return cur+1>=words.length||chainLinked(w,words[cur+1]);
  }
  function tiles(w,cls){ return '<div class="chrow '+cls+'">'+w.split('').map(c=>'<span class="cht">'+c+'</span>').join('')+'</div>'; }
  function draw(msg,kind){
    pips(cur-1,CFG.g);
    const want=words[cur]||'';
    let rows='';
    for(let i=0;i<words.length;i++){
      if(i<cur) rows+=tiles(words[i],i===0?'given':'done');
      else if(i===cur&&!busy){
        const full=(want.slice(0,shown)+typed).padEnd(want.length,' ');
        rows+='<div class="chrow now" aria-label="Next word, '+want.length+' letters">'+full.split('').map((c,j)=>'<span class="cht'+(j<shown?' lead':'')+(c===' '?' blank':'')+(j===shown+typed.length?' caret':'')+'">'+(c===' '?'':c)+'</span>').join('')+'</div>';
      } else rows+='<div class="chrow later"><span class="chdot"></span></div>';
    }
    el.innerHTML='<div class="gwrap chwrap">'+
      '<div class="chlist">'+rows+'</div>'+
      gMsg(msg||(cur===1&&!typed?'Which word goes with <b>'+esc(words[0])+'</b>?':''),kind)+
      '<div class="chkb">'+ROWS.map(r=>'<div class="chkr">'+r.split('').map(k=>'<button class="chk'+(k==='⏎'||k==='⌫'?' wide':'')+'" data-k="'+k+'" aria-label="'+(k==='⏎'?'Enter':k==='⌫'?'Delete':k)+'">'+k+'</button>').join('')+'</div>').join('')+'</div>'+
      '</div>';
  }
  function press(k){
    if(busy||cur>=words.length) return;
    const want=words[cur];
    if(k==='⌫'){ if(typed){ typed=typed.slice(0,-1); sfx('tap'); draw(); } return; }
    if(k==='⏎') return submit();
    if(shown+typed.length>=want.length) return;
    typed+=k; sfx('tap'); draw();
    if(shown+typed.length===want.length) submit(true);
  }
  function submit(auto){
    const want=words[cur], w=want.slice(0,shown)+typed;
    if(w.length<want.length){ if(!auto) draw('Fill in all '+want.length+' letters','bad'); return; }
    if(accepts(w)){
      busy=true; words[cur]=w;
      const pts=Math.max(per*.3,per-wrong*per*.2-hints*per*.25); total+=pts;
      sfx('good'); draw(esc(words[cur-1])+' + '+esc(w)+' ✓','ok');
      const done=el.querySelectorAll('.chrow.done'); const last=done[done.length-1]; if(last) last.classList.add('a-pop');
      gLater(()=>{
        cur++; typed=''; wrong=0; hints=0; busy=false;
        if(cur>=words.length){ stageClear('All aboard!','+'+Math.round(total)+' pts',()=>showResult(Math.round(total))); return; }
        shown=Math.min(CFG.show,words[cur].length-1); draw();
      },650);
    } else {
      wrong++; sfx('bad');
      typed='';
      draw(esc(words[cur-1])+' + '+esc(w)+' isn’t a pair we know','bad');
      const row=el.querySelector('.chrow.now'); if(row) row.classList.add('shake');
    }
  }
  el.onclick=e=>{ const b=e.target.closest('[data-k]'); if(b) press(b.dataset.k); };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key==='Backspace'){ e.preventDefault(); press('⌫'); }
    else if(e.key==='Enter'){ e.preventDefault(); press('⏎'); }
    else if(/^[a-z]$/i.test(e.key)){ e.preventDefault(); press(e.key.toUpperCase()); }
  }
  document.addEventListener('keydown',onKey);
  /* a hint shows one more letter of the next word */
  gHint(()=>{
    if(busy||cur>=words.length) return null;
    const want=words[cur];
    if(shown>=want.length-1) return 'Only the last letter is left. It goes with '+words[cur-1]+'.';
    return ()=>{ hints++; typed=''; shown=Math.min(want.length-1,shown+1); draw(); hintShow(el,'Next letter: '+want[shown-1],'.chrow.now .lead'); };
  });
  draw();
};
