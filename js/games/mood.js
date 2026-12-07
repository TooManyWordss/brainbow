'use strict';
/* Mood Match — read each moment and drag the feeling onto it */
IMPL.mood=function(el){
  const FEEL={'😄':'happy','😢':'sad','😠':'angry','😨':'scared','😮':'surprised','😬':'nervous','😴':'tired','🤢':'disgusted',
    '😳':'embarrassed','😌':'relieved','😒':'annoyed','🥰':'loved','😤':'frustrated','🤩':'thrilled','😔':'disappointed','😕':'confused','🥹':'touched'};
  /* t: 1 obvious, 2 needs a read, 3 subtle. near: feelings that are easy to mix up with the answer */
  const POOL=[
    {t:1,s:'Sam studied all week and just aced the exam.',a:'😄',near:['🤩','😌']},
    {t:1,s:'Mia’s flight was cancelled minutes before her holiday.',a:'😠',near:['😤','😔','😢']},
    {t:1,s:'Ana’s best friend moved to another country today.',a:'😢',near:['😔','🥹']},
    {t:1,s:'Kai opened the door and found a surprise party waiting.',a:'😮',near:['🤩','🥹','😄']},
    {t:1,s:'Lily opened the fridge and smelled week-old fish.',a:'🤢',near:['😨','😒']},
    {t:1,s:'Ivy heard footsteps behind her on an empty street at night.',a:'😨',near:['😬','😮']},
    {t:1,s:'Jin worked a double shift and it’s 2 a.m.',a:'😴',near:['😔','😤']},
    {t:1,s:'Eva just got tickets to see her favourite band next week.',a:'🤩',near:['😄','🥰','😮']},
    {t:2,s:'Leo is about to speak in front of 500 people for the first time.',a:'😬',near:['😨','😳']},
    {t:2,s:'Noor found her lost passport an hour before check-in.',a:'😌',near:['😄','😮']},
    {t:2,s:'Zoe’s team lost the final by a single point.',a:'😔',near:['😢','😤','😠']},
    {t:2,s:'Raj has been on hold with customer service for 90 minutes.',a:'😤',near:['😠','😒','😴']},
    {t:2,s:'Tom’s flatmate keeps eating his labelled lunch.',a:'😒',near:['😠','😤']},
    {t:3,s:'Ben tripped on stage and the whole school laughed.',a:'😳',near:['😬','😢','😠']},
    {t:3,s:'Omar’s grandmother knitted him a scarf with his name on it.',a:'🥹',near:['🥰','😄','😮']},
    {t:3,s:'Max followed the instructions twice and the shelf still has spare screws.',a:'😕',near:['😤','😮','😒']},
    {t:3,s:'Priya’s partner remembered the tiny café from their first date and booked it.',a:'🥰',near:['🥹','😄','😮']},
    {t:3,s:'Ella waited weeks for the results — and didn’t get the place.',a:'😔',near:['😢','😠','😤']}
  ];
  /* story difficulty, faces to choose from, look-alike feelings mixed in, seconds per round (0 = untimed) */
  const CFG=byDiff([{t:1,n:3,near:0,sec:0},{t:2,n:4,near:1,sec:0},{t:3,n:5,near:2,sec:0},{t:3,n:6,near:3,sec:9},{t:3,n:8,near:3,sec:6}]);
  const rounds=shuffle(POOL.filter(p=>p.t<=CFG.t)).slice(0,5).map(p=>{
    const near=shuffle(p.near).slice(0,CFG.near);
    const far=shuffle(Object.keys(FEEL).filter(f=>f!==p.a&&!p.near.includes(f)));
    return {s:p.s,a:p.a,o:shuffle([p.a].concat(near,far).slice(0,CFG.n))}; });
  let ri=0,total=0,picked=null,busy=false,enter=true,tok=0;
  function draw(){
    const R=rounds[ri]; const right=picked===R.a;
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,5)+'<span class="gstat num">'+total+' pts</span></div>'+
      '<div class="ghint">Read the moment. Drag the face this person most likely feels onto it.'+(CFG.sec?' You have '+CFG.sec+' seconds.':'')+'</div>'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s'+(picked?';animation-play-state:paused':'')+'"></i></div>':'')+
      '<div class="card scene dropzone'+(enter?' a-slide':'')+'" data-zone="scene">'+R.s+'</div>'+
      '<div class="emorow" style="grid-template-columns:repeat('+Math.min(4,R.o.length)+',1fr)">'+R.o.map(o=>{ let cls='';
        if(picked){ if(o===R.a) cls=' good a-pop'; else if(o===picked) cls=' bad shake'; }
        return '<button class="tac emo'+(picked?'':' drg')+cls+'" data-o="'+o+'" aria-label="Feeling '+FEEL[o]+'">'+o+'</button>'; }).join('')+'</div>'+
      gMsg(picked?(right?'Read it right · +20':(picked==='⏱'?'Out of time — ':'')+'Most would feel '+FEEL[R.a]+' '+R.a):'',picked?(right?'ok':'bad'):'')+gBar()+'</div>';
    enter=false;
  }
  function begin(){ draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) pick('⏱'); },CFG.sec*1000); }
  function pick(o){
    const R=rounds[ri]; picked=o; busy=true; tok++;
    if(picked===R.a){ total+=20; sfx('good'); } else sfx('bad');
    draw();
    gLater(()=>{ picked=null; busy=false; ri++; if(ri<rounds.length){ enter=true; begin(); } else showResult(total); },1100);
  }
  el.onclick=e=>{ const b=e.target.closest('button'); if(!b||!b.dataset.o||busy) return; pick(b.dataset.o); };
  gDrag(el,{src:'.emo',drop:'[data-zone="scene"]',onDrop:(d,t)=>{ if(t&&!busy) pick(d.o); }});
  gHint(()=>{ if(busy) return null; const R=rounds[ri];
    return ()=>{ hintShow(el,'Most people would feel '+FEEL[R.a],'.emo[data-o="'+R.a+'"]'); }; });
  begin();
};
