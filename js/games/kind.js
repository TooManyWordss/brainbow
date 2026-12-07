'use strict';
/* Kind Words — read what a friend says and pick the reply that shows you really listened */
IMPL.kind=function(el){
  /* b: best reply. n: well-meant but misses (harder levels mix these in). x: dismissive replies. why: shown after */
  const POOL=[
    {s:'“I didn’t get the part in the school play.”',b:'That’s really disappointing — you worked so hard. Want to talk about it?',n:['There’ll be another play next year, don’t worry.','Maybe you should take acting classes.'],x:['Oh well, it’s just a play.','I got a part once, it was amazing.'],why:'It names their feeling and offers to listen.'},
    {s:'“My dog has been sick all week.”',b:'That sounds so worrying. How is he doing today?',n:['Have you tried a different vet?','Dogs get sick a lot, he’ll be fine.'],x:['I’m more of a cat person.','Anyway, did you see the game last night?'],why:'It shows care and asks about them.'},
    {s:'“I’m nervous about my exam tomorrow.”',b:'That’s a lot of pressure. Want to go over a few questions together?',n:['Just don’t think about it.','You’ll be fine, you’re smart.'],x:['Exams don’t really matter.','I’m not nervous about mine at all.'],why:'It accepts the nerves and offers real help.'},
    {s:'“I finally finished my first painting!”',b:'That’s amazing! Can I see it? What was the hardest part?',n:['Cool. Are you going to sell it?','Nice, I paint too sometimes.'],x:['Painting seems kind of boring.','Okay.'],why:'It shares the excitement and shows interest.'},
    {s:'“Nobody sat with me at lunch today.”',b:'That must have felt lonely. Want to sit together tomorrow?',n:['Maybe they just didn’t see you.','You should try sitting with new people.'],x:['Lunch is short anyway.','I had a great lunch today.'],why:'It names the feeling and makes a kind offer.'},
    {s:'“My grandma is moving in with us.”',b:'That’s a big change! How are you feeling about it?',n:['That’s nice, grandmas are great.','Will you have to share a room?'],x:['Sounds annoying.','Mine lives far away.'],why:'It asks how they feel instead of guessing.'},
    {s:'“I messed up my presentation in front of everyone.”',b:'Oof, that feels awful in the moment. What happened?',n:['Everyone forgets these things quickly.','Next time practise more.'],x:['Yeah, I saw. It was pretty bad.','Presentations are easy for me.'],why:'It’s gentle and lets them tell their side.'},
    {s:'“I got the job I applied for!”',b:'Congratulations! You earned it — when do you start?',n:['Nice. Does it pay well?','Lucky you, I’ve been looking for ages.'],x:['Hm, I heard that company is bad.','Cool. Anyway…'],why:'It celebrates them, not you.'},
    {s:'“I can’t sleep — too much on my mind lately.”',b:'That sounds exhausting. What’s been weighing on you?',n:['Try putting your phone away earlier.','Drink some warm milk.'],x:['I sleep like a baby.','Just stop thinking so much.'],why:'It listens first, before giving tips.'},
    {s:'“My best friend is moving to another city.”',b:'That’s hard — you two are so close. Will you get to see each other?',n:['You can always make new friends.','At least you can text.'],x:['People move all the time.','Can I have their bike?'],why:'It respects how much the friendship matters.'},
    {s:'“I tried a new recipe and it went wrong.”',b:'Ha, that happens to everyone! What did you try to make?',n:['Recipes online are often wrong.','You should follow the steps exactly.'],x:['That’s why I just order food.','Sounds gross.'],why:'It’s warm and curious, not critical.'},
    {s:'“My team lost the final.”',b:'So close after a whole season. You must be gutted — you played well though.',n:['There’s always next season.','The other team was better.'],x:['It’s only a game.','My team won ours.'],why:'It honours the effort and the feeling.'},
    {s:'“I think I’m going to try out for the band.”',b:'You should! What instrument are you thinking of?',n:['Are you sure you’re good enough?','Bands take up a lot of time.'],x:['Bands are kind of uncool.','I could do that easily.'],why:'It encourages them and asks more.'},
    {s:'“I’ve been feeling a bit down this week.”',b:'I’m sorry you’re feeling down. I’m here if you want to talk, or just hang out.',n:['Cheer up, it’s Friday soon!','Have you tried exercising?'],x:['Everyone feels down sometimes.','Me too, my week was worse.'],why:'It’s present and doesn’t rush them to feel better.'}
  ];
  /* rounds, how many replies, how many near-misses, seconds per round (0 = untimed) */
  const CFG=byDiff([{r:4,o:3,n:0,sec:0},{r:5,o:3,n:1,sec:0},{r:5,o:4,n:2,sec:0},{r:6,o:4,n:2,sec:14},{r:6,o:4,n:3,sec:10}]);
  const rounds=shuffle(POOL).slice(0,CFG.r).map(p=>({s:p.s,b:p.b,why:p.why,o:shuffle([p.b].concat(shuffle(p.n).slice(0,CFG.n),shuffle(p.x)).slice(0,CFG.o))}));
  let ri=0,total=0,picked=null,busy=false,tok=0;
  const per=100/CFG.r;
  function draw(){
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">Your friend says something. Drag the kindest, most caring reply onto their message.'+(CFG.sec?' '+CFG.sec+' seconds each.':'')+'</div>'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s'+(picked?';animation-play-state:paused':'')+'"></i></div>':'')+
      '<div class="card scene dropzone bubble" data-zone="said">'+esc(Q.s)+'</div>'+
      '<div class="replies">'+Q.o.map((o,i)=>{ let c=''; if(picked){ if(o===Q.b) c=' good'; else if(o===picked) c=' bad'; }
        return '<button class="tac reply'+(picked?'':' drg')+c+'" data-i="'+i+'">'+esc(o)+'</button>'; }).join('')+'</div>'+
      gMsg(picked?(picked===Q.b?'Kind and caring · '+Q.why:(picked==='⏱'?'Out of time. ':'')+'A kinder reply: '+Q.why):'',picked?(picked===Q.b?'ok':'bad'):'')+gBar()+'</div>';
  }
  function begin(){ draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose('⏱'); },CFG.sec*1000); }
  function choose(o){
    if(busy) return; const Q=rounds[ri]; busy=true; picked=o; tok++;
    if(o===Q.b){ total+=per; sfx('good'); } else sfx('bad');
    draw(); gLater(()=>{ picked=null; busy=false; ri++; if(ri<rounds.length) begin(); else showResult(Math.round(total)); },2300);
  }
  el.onclick=e=>{ const b=e.target.closest('.reply'); if(b&&!busy) choose(rounds[ri].o[+b.dataset.i]); };
  gDrag(el,{src:'.reply.drg',drop:'[data-zone="said"]',onDrop:(d,t)=>{ if(t) choose(rounds[ri].o[+d.i]); }});
  gHint(()=>{ if(busy) return null; const Q=rounds[ri]; const k=Q.o.indexOf(Q.b);
    return ()=>{ hintShow(el,'Look for the reply that names their feeling or asks about them','.reply[data-i="'+k+'"]'); }; });
  begin();
};
