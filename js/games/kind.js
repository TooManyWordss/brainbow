'use strict';
/* Kind Words — read what a friend says and pick the reply that shows you really listened */
IMPL.kind=function(el){
  /* b: best reply. n: well-meant but misses (harder levels mix these in). x: dismissive replies. why: shown after */
  const POOL=[
    {s:'“I didn’t get the part in the school play.”',b:'That’s really disappointing — you worked so hard. Want to talk about it?',n:['There’ll be another play next year, don’t worry.','Maybe you should take acting classes.','At least you won’t have to memorise lines.'],x:['Oh well, it’s just a play.','I got a part once, it was amazing.'],why:'It names their feeling and offers to listen.'},
    {s:'“My dog has been sick all week.”',b:'That sounds so worrying. How is he doing today?',n:['Have you tried a different vet?','Dogs get sick a lot, he’ll be fine.','Make sure he drinks plenty of water.'],x:['I’m more of a cat person.','Anyway, did you see the game last night?'],why:'It shows care and asks about them.'},
    {s:'“I’m nervous about my exam tomorrow.”',b:'That’s a lot of pressure. Want to go over a few questions together?',n:['Just don’t think about it.','You’ll be fine, you’re smart.','Did you start revising early enough?'],x:['Exams don’t really matter.','I’m not nervous about mine at all.'],why:'It accepts the nerves and offers real help.'},
    {s:'“I finally finished my first painting!”',b:'That’s amazing! Can I see it? What was the hardest part?',n:['Cool. Are you going to sell it?','Nice, I paint too sometimes.','How many hours did that take?'],x:['Painting seems kind of boring.','Okay.'],why:'It shares the excitement and shows interest.'},
    {s:'“Nobody sat with me at lunch today.”',b:'That must have felt lonely. Want to sit together tomorrow?',n:['Maybe they just didn’t see you.','You should try sitting with new people.','Why didn’t you ask to join a table?'],x:['Lunch is short anyway.','I had a great lunch today.'],why:'It names the feeling and makes a kind offer.'},
    {s:'“My grandma is moving in with us.”',b:'That’s a big change! How are you feeling about it?',n:['That’s nice, grandmas are great.','Will you have to share a room?','At least you’ll get home-cooked meals.'],x:['Sounds annoying.','Mine lives far away.'],why:'It asks how they feel instead of guessing.'},
    {s:'“I messed up my presentation in front of everyone.”',b:'Oof, that feels awful in the moment. What happened?',n:['Everyone forgets these things quickly.','Next time practise more.','At least it’s over now.'],x:['Yeah, I saw. It was pretty bad.','Presentations are easy for me.'],why:'It’s gentle and lets them tell their side.'},
    {s:'“I got the job I applied for!”',b:'Congratulations! You earned it — when do you start?',n:['Nice. Does it pay well?','Lucky you, I’ve been looking for ages.','Make sure you don’t burn out.'],x:['Hm, I heard that company is bad.','Cool. Anyway…'],why:'It celebrates them, not you.'},
    {s:'“I can’t sleep — too much on my mind lately.”',b:'That sounds exhausting. What’s been weighing on you?',n:['Try putting your phone away earlier.','Drink some warm milk.','You just need a stricter bedtime.'],x:['I sleep like a baby.','Just stop thinking so much.'],why:'It listens first, before giving tips.'},
    {s:'“My best friend is moving to another city.”',b:'That’s hard — you two are so close. Will you get to see each other?',n:['You can always make new friends.','At least you can text.','Now you’ll have a place to visit.'],x:['People move all the time.','Can I have their bike?'],why:'It respects how much the friendship matters.'},
    {s:'“I tried a new recipe and it went wrong.”',b:'Ha, that happens to everyone! What did you try to make?',n:['Recipes online are often wrong.','You should follow the steps exactly.','Next time pick something simpler.'],x:['That’s why I just order food.','Sounds gross.'],why:'It’s warm and curious, not critical.'},
    {s:'“My team lost the final.”',b:'So close after a whole season. You must be gutted — you played well though.',n:['There’s always next season.','The other team was better.','At least you made it to the final.'],x:['It’s only a game.','My team won ours.'],why:'It honours the effort and the feeling.'},
    {s:'“I think I’m going to try out for the band.”',b:'You should! What instrument are you thinking of?',n:['Are you sure you’re good enough?','Bands take up a lot of time.','You’ll need to practise every single day.'],x:['Bands are kind of uncool.','I could do that easily.'],why:'It encourages them and asks more.'},
    {s:'“I’ve been feeling a bit down this week.”',b:'I’m sorry you’re feeling down. I’m here if you want to talk, or just hang out.',n:['Cheer up, it’s Friday soon!','Have you tried exercising?','Think of all the good things you have.'],x:['Everyone feels down sometimes.','Me too, my week was worse.'],why:'It’s present and doesn’t rush them to feel better.'},
    {s:'“I lost my favourite notebook with all my sketches.”',b:'Oh no, that’s heartbreaking — all that work. Can I help you look for it?',n:['You should take photos of your sketches next time.','Maybe someone turned it in somewhere.','At least you can buy a fresh notebook.'],x:['It’s just paper, draw new ones.','You’re always losing things.'],why:'It recognises the loss and offers practical support.'},
    {s:'“I ran five kilometres without stopping for the first time!”',b:'No way — that’s huge! How are you feeling after it?',n:['Wait until you try ten kilometres.','Nice, I used to run faster than that.','Make sure you stretch or you’ll ache.'],x:['Running sounds miserable.','Five isn’t that far.'],why:'It matches their pride and stays focused on their milestone.'},
    {s:'“My parents had a big argument last night.”',b:'That’s really stressful to be around. Are you doing okay today?',n:['All parents argue sometimes, don’t stress.','Did you tell them to keep it down?','Just put headphones on next time.'],x:['At least it wasn’t about you.','My family is way louder.'],why:'It checks in on their wellbeing without brushing it off.'},
    {s:'“I’m terrified of starting at a new school next week.”',b:'Walking in somewhere brand new is genuinely scary. What part worries you most?',n:['You’ll make friends in no time, relax.','Everyone goes through it eventually.','Just smile and introduce yourself.'],x:['It’s really not a big deal.','I loved changing schools.'],why:'It validates the fear and opens a safe space to talk.'},
    {s:'“I baked bread from scratch and it actually rose!”',b:'Yes! Fresh homemade bread is the best — what kind did you make?',n:['Was it cheaper than buying a loaf?','You should try sourdough next, that’s harder.','Hope you didn’t make a huge mess.'],x:['Store bread tastes the same.','I don’t eat carbs.'],why:'It shares their joy and asks an enthusiastic follow-up.'},
    {s:'“I forgot my sister’s birthday until this evening.”',b:'Ugh, that’s a sinking feeling. Want help thinking of a thoughtful way to make it up to her?',n:['You really should set calendar reminders.','She’ll probably forgive you eventually.','Just send her a quick message now.'],x:['How could you forget that?','Birthdays are overrated anyway.'],why:'It skips the lecture and helps them move forward kindly.'},
    {s:'“My bike got stolen from outside the library.”',b:'I’m so sorry — that’s infuriating and really unfair. Do you need a ride home?',n:['Did you use a strong enough lock?','You shouldn’t have left it out of sight.','At least you weren’t hurt.'],x:['That’s why I never ride a bike.','You needed a newer one anyway.'],why:'It avoids blame and offers immediate care.'},
    {s:'“I finally learned to play my favourite song on guitar.”',b:'That’s awesome! All that practice paid off — will you play it for me sometime?',n:['Is it an easy song or a hard one?','Now you need to learn five more.','Did your fingers hurt while learning?'],x:['Guitar songs all sound alike.','My cousin plays way better.'],why:'It celebrates their effort and invites them to share it.'},
    {s:'“I feel like I’m falling behind in maths class.”',b:'That’s a tough feeling when lessons keep moving fast. Which topic is tripping you up?',n:['You just need to concentrate harder.','Maths is hard for everyone, don’t worry.','Have you watched videos online?'],x:['Maths is easy once you pay attention.','I got top marks last test.'],why:'It listens without judgement and explores what’s hard.'},
    {s:'“My little brother broke the model plane I spent weeks building.”',b:'Oh, I’d be so upset after putting all those weeks into it. Is any of it fixable?',n:['He’s just a kid, he didn’t mean it.','You should have kept it on a higher shelf.','You can always build another one.'],x:['It’s only plastic, calm down.','Wait till you see what my sibling broke.'],why:'It respects their frustration instead of minimising it.'},
    {s:'“I volunteered at the animal shelter today and loved it.”',b:'That sounds so rewarding! Tell me about the animals you met.',n:['Wasn’t it smelly in there?','Do they pay you anything for that?','You should adopt one next time.'],x:['I wouldn’t work for free.','Cool, I’m busy right now.'],why:'It joins in their warmth and invites their story.'},
    {s:'“I got turned down by the university I wanted most.”',b:'I’m really sorry — I know how much you had your heart set on it. Take all the time you need.',n:['Everything happens for a reason.','Your backup choices are good too.','Maybe you can apply again next year.'],x:['That place is overrated anyway.','Did you not get high enough grades?'],why:'It sits with their disappointment instead of rushing to silver linings.'},
    {s:'“I’m worried my friend is mad at me, they’ve been really quiet.”',b:'That’s an uneasy spot to be in. Has anything happened between you two lately?',n:['They’re probably just busy, stop overthinking.','Just ignore them until they text first.','Ask them directly right now.'],x:['Maybe they just don’t like you anymore.','That’s why I don’t get close to people.'],why:'It takes their worry seriously and helps them reflect.'},
    {s:'“I planted tomatoes on my balcony and the first one turned red!”',b:'How exciting! Nothing beats growing your own food — are you going to taste it today?',n:['Supermarket ones are way faster to get.','Watch out for bugs eating the rest.','One tomato isn’t much of a harvest.'],x:['Gardening is for old people.','I hate tomatoes.'],why:'It celebrates a small, genuine win with warmth.'},
    {s:'“I’ve been taking care of my sick dad all weekend and I’m wiped out.”',b:'You’ve been carrying a lot. How is he doing, and can I bring dinner over for you both?',n:['Make sure you wash your hands so you don’t catch it.','That’s what family is for.','You should take a nap later.'],x:['I had a busy weekend too.','At least you didn’t have to go out.'],why:'It notices their exhaustion and offers real relief.'},
    {s:'“I spoke up in a meeting today even though my voice was shaking.”',b:'That takes real courage! I’m proud of you for saying your piece anyway.',n:['Did anyone notice your voice shaking?','Next time take a deep breath first.','It gets easier once you do it a hundred times.'],x:['Speaking in meetings is basic stuff.','Why were you even nervous?'],why:'It affirms their bravery instead of focusing on the nerves.'},
    {s:'“My phone fell in water and won’t turn on.”',b:'Ugh, what a headache — especially with photos and messages on it. Are you okay for getting hold of people?',n:['You should have bought a waterproof case.','Put it in rice and wait two days.','At least you get an excuse to upgrade.'],x:['You really need to be more careful.','I never drop my phone.'],why:'It empathises with the hassle and checks what they need.'},
    {s:'“I’m thinking about cutting my hair really short.”',b:'Ooh, a fresh look! What style are you picturing?',n:['Are you sure? It takes forever to grow back.','Long hair suits you better though.','Make sure you go to a good salon.'],x:['You’ll probably regret it.','Why do you care so much about hair?'],why:'It’s curious and supportive of their choice.'},
    {s:'“I didn’t finish my project before the deadline.”',b:'That’s a stressful feeling. Is there a chance to talk to them about handing in what you have?',n:['You shouldn’t have left it until the last minute.','Next time make a proper schedule.','Hopefully it won’t hurt your grade too much.'],x:['I finished mine two days early.','That’s completely on you.'],why:'It stays calm and constructive instead of scolding.'},
    {s:'“My cousin is getting married and asked me to give a speech.”',b:'What an honour! Are you excited, or a bit nervous about writing it?',n:['Keep it under three minutes or people get bored.','Don’t tell any awkward jokes.','Just find a template online.'],x:['Wedding speeches are always cringey.','I’d definitely say no.'],why:'It appreciates the moment and checks how they feel.'},
    {s:'“I stayed up late helping a friend move and now I’m exhausted.”',b:'That was really generous of you. Make sure you get some proper rest today!',n:['They should have hired movers.','Drink a strong coffee and you’ll wake up.','You say yes to people too easily.'],x:['That’s why I never help people move.','You look really tired.'],why:'It appreciates their kindness and encourages rest.'},
    {s:'“I tried skating for the first time and fell at least ten times.”',b:'Fair play for getting back up ten times! Did you still have fun with it?',n:['You should wear wrist guards next time.','Some people just don’t have good balance.','Maybe try a gentler hobby.'],x:['I picked up skating in five minutes.','Sounds painful and embarrassing.'],why:'It praises their persistence and keeps it light.'},
    {s:'“My aunt gave me her old camera and I want to learn photography.”',b:'What a special gift! What kind of things do you want to shoot first?',n:['Film cameras are really expensive to run.','Your phone camera is probably sharper.','You’ll need to read the manual carefully.'],x:['Everyone thinks they’re a photographer now.','Old cameras are junk.'],why:'It honours the gift and sparks their excitement.'},
    {s:'“I had a really awkward moment when I called my teacher ‘Mum’.”',b:'Haha, almost everyone has done that at least once! Did you manage to laugh it off?',n:['Just try not to make eye contact tomorrow.','You must have been daydreaming in class.','Maybe they didn’t hear you properly.'],x:['Oh no, nobody will ever let you forget that.','That’s so embarrassing, I’d move schools.'],why:'It normalises the slip kindly so they don’t spiral.'},
    {s:'“I saved up for six months and finally bought the trainers I wanted.”',b:'Six months of patience! That must feel so satisfying — let me see them!',n:['Are they really worth that much money?','Don’t wear them in the rain or they’ll stain.','You could have saved that for something bigger.'],x:['Shoes are just shoes.','I already have two pairs like that.'],why:'It respects their discipline and shares the moment.'},
    {s:'“I’m feeling overwhelmed with chores, work and studying all at once.”',b:'No wonder you’re stretched thin — that’s a lot on one plate. Want to talk through it or take a quick break together?',n:['Just write a to-do list and tick things off.','Everyone gets busy sometimes, you’ll survive.','You should drop one of your activities.'],x:['Wait until you’re older, it gets worse.','I juggle way more than that.'],why:'It acknowledges the load and offers steady company.'},
    {s:'“My art piece was picked to hang in the community hall!”',b:'That’s brilliant — congratulations! Can I come along to see it on display?',n:['Do you get paid if it’s in the hall?','Nice, how many people entered?','Make sure they put it in a good frame.'],x:['I never go to the community hall.','My friend won a bigger prize.'],why:'It celebrates their achievement and wants to show up for them.'},
    {s:'“I tripped during the race and came last.”',b:'Ouch, that must have stung — both the fall and the finish. Are you hurt at all?',n:['At least you finished the race.','Next time tie your laces tighter.','Nobody remembers who comes last anyway.'],x:['That’s why I don’t race.','Were people laughing?'],why:'It checks on them first before anything else.'},
    {s:'“I’ve been learning Spanish and held my first real conversation today!”',b:'That’s such a milestone! How did it feel speaking it for real?',n:['Did you make a lot of grammar mistakes?','Spanish is one of the easier languages anyway.','Keep practising or you’ll forget it.'],x:['Apps can translate everything now.','I speak three languages.'],why:'It cheers their progress and asks about the experience.'},
    {s:'“My neighbours play loud music past midnight every weekend.”',b:'That sounds so frustrating when you just want to rest. Have you been able to get any sleep?',n:['Just buy earplugs, problem solved.','You should call the council right away.','Maybe go knock on their door tonight.'],x:['At least they have a social life.','My street is louder than yours.'],why:'It validates how draining lost sleep is before troubleshooting.'},
    {s:'“I’m nervous about meeting my partner’s family for the first time.”',b:'Totally understandable — you want it to go well! What are you most hoping goes smoothly?',n:['Just be yourself, you’ll be fine.','Bring flowers so they like you.','Don’t talk about anything controversial.'],x:['Meeting families is always awkward.','What if they don’t like you?'],why:'It normalises the jitters and helps them feel grounded.'},
    {s:'“I wrote a short story and I’m scared to let anyone read it.”',b:'Sharing something you created feels really vulnerable. No pressure, and if you ever want a gentle reader, I’d love to.',n:['You’ll never improve unless people critique it.','Just post it online anonymously.','Why write it if nobody reads it?'],x:['I don’t really read short stories.','Send it over, I’ll tell you what’s wrong with it.'],why:'It respects their vulnerability and offers safe encouragement.'},
    {s:'“My flight got delayed four hours and I’m stuck at the gate.”',b:'Four hours in an airport seat is brutal! Have you found somewhere comfy to eat or charge up?',n:['At least they didn’t cancel it altogether.','You should ask for a meal voucher.','That airline is always late.'],x:['Flying is annoying, take a train next time.','I never have flight delays.'],why:'It empathises with the wait and checks on their comfort.'},
    {s:'“I cooked dinner for my whole family for the first time.”',b:'Look at you hosting! What was on the menu, and did they love it?',n:['Did you have to do all the washing up too?','Cooking for a crowd is a lot of hassle.','Was it actually cooked through?'],x:['My mum cooks better than anyone.','I’d have just ordered pizza.'],why:'It celebrates their effort and invites them to share details.'},
    {s:'“I realised I forgot to invite one friend to my small gathering and feel awful.”',b:'That’s an honest mistake and it shows you really care that you feel bad. Reaching out warmly now will mean a lot.',n:['Just hope they never find out about it.','Make a guest list next time so it doesn’t happen.','They’ll probably get over it quickly.'],x:['Ouch, they’re definitely going to be furious.','How did you manage to forget them?'],why:'It’s reassuring and points toward honest repair.'},
    {s:'“I finally cleared out my cluttered room after putting it off for months.”',b:'What a weight off! Does the space feel so much calmer now?',n:['Try to actually keep it tidy this time.','You shouldn’t have let it get messy in the first place.','Did you throw away anything useful?'],x:['Cleaning a room isn’t an achievement.','My room is always spotless.'],why:'It honours the relief of tackling a dreaded task.'},
    {s:'“I helped a lost kid find their parent at the park today.”',b:'Oh, their parent must have been so grateful! You handled that so calmly.',n:['Did you make sure it was really their parent?','Parents really need to watch their kids better.','You should have called security instead.'],x:['I wouldn’t want to get involved.','Kids wander off all the time.'],why:'It recognises their care and calm presence.'},
    {s:'“I’m having a hard time saying no when people ask me for favours.”',b:'It’s really tough when you care about letting people down. What kind of requests feel hardest to turn down?',n:['Just say no, it’s only one word.','People will walk all over you if you don’t stop.','You need to be more assertive.'],x:['I never have trouble saying no.','That sounds like a you problem.'],why:'It understands why boundaries feel hard and invites reflection.'}
  ];
  /* rounds, how many replies, how many near-misses, seconds per round (0 = untimed) */
  const CFG=byDiff([{r:4,o:3,n:0,sec:0},{r:5,o:3,n:1,sec:0},{r:5,o:4,n:2,sec:0},{r:6,o:4,n:2,sec:14},{r:6,o:4,n:3,sec:10}]);
  const rounds=shuffle(POOL).slice(0,CFG.r).map(p=>({s:p.s,b:p.b,why:p.why,o:shuffle([p.b].concat(shuffle(p.n).slice(0,CFG.n),shuffle(p.x)).slice(0,CFG.o))}));
  let ri=0,total=0,picked=null,busy=false,tok=0,advTok=0,canAdvance=false;
  const per=100/CFG.r;
  function draw(){
    pips(ri,rounds.length);
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap">'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s"></i></div>':'')+
      '<div class="card scene bubble">'+esc(Q.s)+'</div>'+
      '<div class="replies">'+Q.o.map((o,i)=>'<button class="tac reply" data-i="'+i+'">'+esc(o)+'</button>').join('')+'</div>'+
      gMsg('','')+'</div>';
  }
  function begin(){ picked=null; busy=false; canAdvance=false; draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose('⏱'); },CFG.sec*1000); }
  function advance(){
    if(!busy) return;
    advTok++; canAdvance=false; picked=null; busy=false; ri++;
    if(ri<rounds.length) begin(); else showResult(Math.round(total));
  }
  function choose(o){
    if(busy) return; const Q=rounds[ri], right=o===Q.b; busy=true; picked=o; tok++; canAdvance=false;
    if(right){ total+=per; sfx('good'); } else sfx('bad');
    const gw=el.querySelector('.gwrap'); if(gw) gw.classList.add('busy');
    const bar=el.querySelector('.moodclock i');
    if(bar) bar.style.animationPlayState='paused';
    el.querySelectorAll('.reply').forEach(b=>{
      const txt=Q.o[+b.dataset.i];
      b.disabled=true; b.style.pointerEvents='none';
      if(txt===Q.b) b.classList.add('good');
      else if(txt===o) b.classList.add('bad','shake');
    });
    const m=el.querySelector('.gmsg');
    if(m){
      const msg=right?Q.why:((o==='⏱'?'Out of time · ':'')+Q.why);
      m.className='gmsg '+(right?'ok':'bad');
      m.innerHTML='<span class="a-fade">'+esc(msg)+'</span>';
    }
    const myTok=++advTok;
    gLater(()=>{ if(myTok===advTok) canAdvance=true; },350);
    gLater(()=>{ if(myTok===advTok) advance(); },right?1500:2200);
  }
  el.onclick=e=>{
    if(busy){ if(canAdvance) advance(); return; }
    const b=e.target.closest('.reply'); if(b&&!b.disabled) choose(rounds[ri].o[+b.dataset.i]);
  };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(canAdvance&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
      return;
    }
    if(e.key>='1'&&e.key<='4'){
      const idx=+e.key-1;
      if(idx<rounds[ri].o.length){ e.preventDefault(); choose(rounds[ri].o[idx]); }
    }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{ if(busy) return null; const Q=rounds[ri]; const k=Q.o.indexOf(Q.b);
    return ()=>{ hintShow(el,'Look for the reply that names their feeling or asks about them','.reply[data-i="'+k+'"]'); }; });
  begin();
};
