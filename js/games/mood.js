'use strict';
/* Mood Match — read each moment and tap the feeling that fits */
IMPL.mood=function(el){
  const FEEL={'😄':'happy','😢':'sad','😠':'angry','😨':'scared','😮':'surprised','😬':'nervous','😴':'tired','🤢':'disgusted',
    '😳':'embarrassed','😌':'relieved','😒':'annoyed','🥰':'loved','😤':'frustrated','🤩':'thrilled','😔':'disappointed','😕':'confused','🥹':'touched'};
  /* t: 1 obvious, 2 needs a read, 3 subtle. near: feelings that are easy to mix up with the answer */
  const POOL=[
    {t:1,s:'Sam studied all week and just aced the exam.',a:'😄',near:['🤩','😌','🥹']},
    {t:1,s:'Mia’s flight was cancelled minutes before her holiday.',a:'😠',near:['😤','😔','😢']},
    {t:1,s:'Ana’s best friend moved to another country today.',a:'😢',near:['😔','🥹','😨']},
    {t:1,s:'Kai opened the door and found a surprise party waiting.',a:'😮',near:['🤩','🥹','😄']},
    {t:1,s:'Lily opened the fridge and smelled week-old fish.',a:'🤢',near:['😨','😒','😠']},
    {t:1,s:'Ivy heard footsteps behind her on an empty street at night.',a:'😨',near:['😬','😮','😢']},
    {t:1,s:'Jin worked a double shift and it’s 2 a.m.',a:'😴',near:['😔','😤','😒']},
    {t:1,s:'Eva just got tickets to see her favourite band next week.',a:'🤩',near:['😄','🥰','😮']},
    {t:1,s:'Toby’s puppy bounded up to greet him after a week away.',a:'😄',near:['🥰','🤩','🥹']},
    {t:1,s:'Hana stepped barefoot into a cold puddle of spilled sour milk.',a:'🤢',near:['😠','😒','😮']},
    {t:1,s:'Mateo watched the thunder crack right outside his bedroom window.',a:'😨',near:['😮','😬','😢']},
    {t:1,s:'Chloe’s favourite mug slipped off the counter and shattered.',a:'😢',near:['😔','😠','😮']},
    {t:1,s:'Soren caught a huge bouquet of balloons jumping out of his locker.',a:'😮',near:['😄','🤩','😳']},
    {t:1,s:'Dante stayed awake all night on a cramped overnight bus.',a:'😴',near:['😤','😒','😔']},
    {t:1,s:'Maya won first place in the city-wide robotics contest.',a:'🤩',near:['😄','🥹','😮']},
    {t:1,s:'Tariq saw someone deliberately push in front of an elderly man in the queue.',a:'😠',near:['😤','😒','😮']},
    {t:1,s:'Lina bit into an apple and found half a worm inside.',a:'🤢',near:['😨','😮','😠']},
    {t:1,s:'Kira’s family threw their arms around her when she walked off the train.',a:'🥰',near:['😄','🥹','🤩']},
    {t:2,s:'Leo is about to speak in front of 500 people for the first time.',a:'😬',near:['😨','😳','😮']},
    {t:2,s:'Noor found her lost passport an hour before check-in.',a:'😌',near:['😄','😮','🥹']},
    {t:2,s:'Zoe’s team lost the final by a single point.',a:'😔',near:['😢','😤','😠']},
    {t:2,s:'Raj has been on hold with customer service for 90 minutes.',a:'😤',near:['😠','😒','😴']},
    {t:2,s:'Tom’s flatmate keeps eating his labelled lunch.',a:'😒',near:['😠','😤','😔']},
    {t:2,s:'Eli clicked ‘submit’ on his big essay ten seconds before the deadline.',a:'😌',near:['😄','😬','😴']},
    {t:2,s:'Yuki tried threading a tiny needle twelve times and missed every single time.',a:'😤',near:['😒','😠','😕']},
    {t:2,s:'Priya is waiting in the hallway for her name to be called for an interview.',a:'😬',near:['😨','😕','😳']},
    {t:2,s:'Omar saved up for the museum exhibit, only to arrive and see a ‘Closed Today’ sign.',a:'😔',near:['😤','😒','😢']},
    {t:2,s:'Ava’s brother keeps tapping his pen loudly while she tries to read.',a:'😒',near:['😤','😠','😕']},
    {t:2,s:'Ben walked into the cinema and realised his friend had already saved him the best seat.',a:'🥰',near:['😄','🥹','😌']},
    {t:2,s:'Sam opened a parcel addressed to him containing a live cactus he never ordered.',a:'😕',near:['😮','😬','😒']},
    {t:2,s:'Mia forgot to save her drawing and the laptop battery died right as she finished.',a:'😤',near:['😢','😠','😔']},
    {t:2,s:'Kai heard the doctor say the X-ray came back completely clear.',a:'😌',near:['😄','🥹','🤩']},
    {t:2,s:'Ivy waved enthusiastically at someone across the street — who wasn’t waving at her.',a:'😳',near:['😬','😕','😒']},
    {t:2,s:'Jin studied the map upside down for ten minutes and still couldn’t find the street.',a:'😕',near:['😤','😬','😒']},
    {t:2,s:'Eva checked her phone after the storm and saw her lost cat curled up on the porch.',a:'😌',near:['🥹','😄','😮']},
    {t:2,s:'Toby’s friend cancelled their weekend plans for the fourth time in a row.',a:'😒',near:['😔','😠','😤']},
    {t:3,s:'Ben tripped on stage and the whole school laughed.',a:'😳',near:['😬','😢','😠']},
    {t:3,s:'Omar’s grandmother knitted him a scarf with his name on it.',a:'🥹',near:['🥰','😄','😮']},
    {t:3,s:'Max followed the instructions twice and the shelf still has spare screws.',a:'😕',near:['😤','😮','😒']},
    {t:3,s:'Priya’s partner remembered the tiny café from their first date and booked it.',a:'🥰',near:['🥹','😄','😮']},
    {t:3,s:'Ella waited weeks for the results — and didn’t get the place.',a:'😔',near:['😢','😠','😤']},
    {t:3,s:'Hana’s quiet coworker left a handwritten thank-you note and warm tea on her desk.',a:'🥹',near:['🥰','😄','😌']},
    {t:3,s:'Mateo called out the wrong answer with total confidence before noticing the sign said minus.',a:'😳',near:['😬','😕','😔']},
    {t:3,s:'Chloe’s friend texted ‘We need to talk’ and then went offline for two hours.',a:'😬',near:['😨','😕','😒']},
    {t:3,s:'Soren spent three hours cooking a stew, only to realise he grabbed salt instead of sugar for the dessert.',a:'😤',near:['😳','😔','😕']},
    {t:3,s:'Dante received a standing ovation from the students he had mentored all year.',a:'🥹',near:['😄','🤩','🥰']},
    {t:3,s:'Maya read the riddle four times — every single clue seemed to contradict the last.',a:'😕',near:['😤','😬','😴']},
    {t:3,s:'Tariq’s stomach growled loudly during the quietest pause of a violin recital.',a:'😳',near:['😬','😒','😕']},
    {t:3,s:'Lina was sure she had left the stove on, raced home, and found every knob switched off.',a:'😌',near:['😮','😄','😴']},
    {t:3,s:'Kira’s whole class signed a card in her native language on her last day.',a:'🥹',near:['🥰','😢','😄']},
    {t:3,s:'Leo gave a friend his favourite book and got it back with bent corners and coffee rings.',a:'😒',near:['😠','😔','😤']},
    {t:3,s:'Noor practised a piano piece for months, then watched the recital get rained out.',a:'😔',near:['😢','😤','😒']},
    {t:3,s:'Zoe’s parents drove four hours in pouring rain just to watch her ten-minute match.',a:'🥰',near:['🥹','😄','😮']},
    {t:3,s:'Raj arrived at the fancy dinner wearing trainers before spotting the ‘black tie’ note.',a:'😳',near:['😬','😕','😔']}
  ];
  /* story difficulty, faces to choose from, look-alike feelings mixed in, seconds per round (0 = untimed) */
  const CFG=byDiff([{t:1,n:3,near:0,sec:0},{t:2,n:4,near:1,sec:0},{t:3,n:5,near:2,sec:0},{t:3,n:6,near:3,sec:9},{t:3,n:8,near:3,sec:6}]);
  const rounds=shuffle(POOL.filter(p=>p.t<=CFG.t)).slice(0,5).map(p=>{
    const near=shuffle(p.near).slice(0,CFG.near);
    const far=shuffle(Object.keys(FEEL).filter(f=>f!==p.a&&!p.near.includes(f)));
    return {s:p.s,a:p.a,o:shuffle([p.a].concat(near,far).slice(0,CFG.n))}; });
  let ri=0,total=0,picked=null,busy=false,enter=true,tok=0;
  function draw(){
    pips(ri,rounds.length);
    const R=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s"></i></div>':'')+
      '<div class="card scene'+(enter?' a-slide':'')+'">'+R.s+'</div>'+
      '<div class="emorow" style="grid-template-columns:repeat('+Math.min(4,R.o.length)+',1fr)">'+R.o.map(o=>
        '<button class="tac emo" data-o="'+o+'" aria-label="Feeling '+FEEL[o]+'">'+o+'</button>').join('')+'</div>'+
      gMsg('','')+'</div>';
    enter=false;
  }
  function begin(){ picked=null; busy=false; draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose('⏱'); },CFG.sec*1000); }
  function choose(o){
    if(busy) return;
    const R=rounds[ri], right=o===R.a; picked=o; busy=true; tok++;
    if(right){ total+=20; sfx('good'); } else sfx('bad');
    const bar=el.querySelector('.moodclock i');
    if(bar) bar.style.animationPlayState='paused';
    el.querySelectorAll('.emo').forEach(b=>{
      b.disabled=true;
      if(b.dataset.o===R.a) b.classList.add('good','a-pop');
      else if(b.dataset.o===picked) b.classList.add('bad','shake');
    });
    const m=el.querySelector('.gmsg');
    if(m){
      const txt=right?'':((picked==='⏱'?'Out of time · ':'')+FEEL[R.a]+' '+R.a);
      m.className='gmsg '+(right?'ok':'bad');
      m.innerHTML=txt?'<span class="a-fade">'+esc(txt)+'</span>':'';
    }
    gLater(()=>{ picked=null; busy=false; ri++; if(ri<rounds.length){ enter=true; begin(); } else showResult(total); },right?650:1150);
  }
  el.onclick=e=>{ const b=e.target.closest('.emo'); if(!b||!b.dataset.o||busy||b.disabled) return; choose(b.dataset.o); };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key>='1'&&e.key<='8'){
      const idx=+e.key-1, R=rounds[ri];
      if(idx<R.o.length){ e.preventDefault(); choose(R.o[idx]); }
    }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{ if(busy) return null; const R=rounds[ri];
    return ()=>{ hintShow(el,'Most people would feel '+FEEL[R.a],'.emo[data-o="'+R.a+'"]'); }; });
  begin();
};
