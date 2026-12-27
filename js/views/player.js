'use strict';
/* ---------- player set-up: the name, look, country and gender other screens read ----------
   One screen, whichever way someone made their account (email, Google, Apple), and the same one Ranks offers to a player
   still called "Player". The name, flag and look are what Ranks shows; the preview is drawn like a place on the podium.
   Gender is optional and private: it only suggests a first look, and never replaces one the player made themselves.
   Shares the sign-in screen's styles (css/auth.css). */
const GENDERS=[['female','Female'],['male','Male'],['unsaid','Rather not say']];
const LOOKS={female:['sora','zuri','pip'],male:['milo','koi','nori']};
const unnamed=()=>!S.name||/^player$/i.test(S.name);
const genderSeg=(val,act,lbl)=>'<div class="seg gseg" role="radiogroup" aria-labelledby="'+lbl+'">'+GENDERS.map(([k,n])=>
  '<button type="button" role="radio" aria-checked="'+(val===k)+'" class="'+(val===k?'on':'')+'" data-act="'+act+'" data-k="'+k+'">'+n+'</button>').join('')+'</div>';

let pl=null; /* {el, first, msg, flag, gender, look, busy, prev, bodyOv} — look is null once the player has dressed their avatar */

function lookPool(){ return LOOKS[pl.gender]||LOOKS.female.concat(LOOKS.male); }
function nextLook(){ const L=lookPool().filter(id=>id!==pl.look); pl.look=L[Math.floor(Math.random()*L.length)]; }
/* starter looks wear free items only, except for their backdrop */
function lookAvatar(){ return pl.look?Object.assign(AV_DEFAULT(),AV_PRESETS.find(p=>p.id===pl.look).av,{bg:0}):S.avatar; }

function playerHTML(){
  return '<div class="au-wrap"><div class="au-top">'+(pl.first?'':'<button type="button" class="xbtn" data-act="plclose" aria-label="Close">'+AU_XIC+'</button>')+'</div>'+
    '<form class="au-shell" id="plForm" novalidate>'+
      '<div class="au-hero"><h1 class="au-title">Choose your player name</h1><p class="au-sub">This is how others see you on Ranks.</p></div>'+
      '<div class="pl-who">'+(pl.look?'<button type="button" class="pl-look" data-act="pllook" aria-label="Show another look"><span id="plAv"></span><span class="pl-dice" aria-hidden="true">'+DICE_IC+'</span></button>':'<span class="pl-look" id="plAv"></span>')+
        '<div class="lbname" id="plTag"></div></div>'+
      '<div class="au-card"><div class="au-err" id="plErr" role="alert" hidden></div>'+
        '<div class="au-flds">'+
          '<div class="au-fld"><label class="au-lbl" for="plName">Player name</label>'+
            '<div class="au-name-row"><button type="button" class="au-flag-btn" id="plFlagBtn" data-act="plflags" aria-expanded="false" aria-controls="plFlags" aria-label="Choose your country">'+flagIcon(pl.flag)+'</button>'+
            '<input class="au-inp" id="plName" type="text" maxlength="16" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="Up to 16 letters" value="'+(unnamed()?'':esc(S.name))+'"></div>'+
            '<div class="au-flags" id="plFlags" role="group" aria-label="Country" hidden>'+FLAGS.map(x=>
              '<button type="button" class="au-flag'+(pl.flag===x?' on':'')+'" data-act="plflag" data-k="'+x+'" aria-pressed="'+(pl.flag===x)+'" aria-label="'+countryName(x)+'">'+flagIcon(x)+'</button>').join('')+'</div></div>'+
          '<div class="au-fld"><span class="au-lbl" id="plGen">Gender <span class="au-opt">(only you see this)</span></span>'+genderSeg(pl.gender,'plgender','plGen')+'</div>'+
        '</div>'+
        '<button type="submit" class="btn primary block au-submit" id="plSave">'+(pl.first?'Start playing':'Save')+'</button>'+
      '</div></form></div>';
}

function drawTag(){
  const v=$('#plName').value.trim();
  $('#plTag').innerHTML='<span class="'+(v?'':'muted')+'">'+(v?esc(v):'Your name')+'</span> <span class="flag">'+flagIcon(pl.flag)+'</span>';
}
function drawLook(pop){
  const h=$('#plAv'); h.innerHTML=avatarHTML(lookAvatar(),'big',S.premium); AV3D.hydrate();
  if(pop&&typeof gsap!=='undefined'&&!matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(h,{scale:.9},{scale:1,duration:.4,ease:'back.out(2)',clearProps:'transform'});
}
function plErr(msg){
  const b=$('#plErr'); b.hidden=!msg; b.classList.remove('au-shake'); if(!msg) return;
  b.innerHTML=AU_ERRIC+'<div class="au-err-body"><span>'+esc(msg)+'</span></div>'; void b.offsetWidth; b.classList.add('au-shake');
  sfx('bad'); haptic('bad'); $('#plName').focus();
}
function plFlags(open){
  const l=$('#plFlags'), b=$('#plFlagBtn'); l.hidden=!open; b.classList.toggle('open',open); b.setAttribute('aria-expanded',open);
  const on=open&&l.querySelector('.on'); if(on) l.scrollLeft=on.offsetLeft-l.offsetLeft-8;
}
function plKey(e){
  if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); if(!pl.first&&!pl.busy) closePlayer(); return; }
  if(e.key!=='Tab') return;
  const F=$$('button:not([disabled]),input',pl.el).filter(x=>x.getClientRects().length), a=document.activeElement, i=F.indexOf(a);
  if(e.shiftKey&&i<=0){ e.preventDefault(); F[F.length-1].focus(); }
  else if(!e.shiftKey&&(i<0||i===F.length-1)){ e.preventDefault(); F[0].focus(); }
}

/* first: right after making an account (no way past it: this is where the name comes from). msg: said when it closes */
function openPlayer(o){
  if(pl) return; o=o||{};
  const d=AV_DEFAULT(), plain=Object.keys(d).every(k=>S.avatar[k]===d[k]);
  const el=document.createElement('div'); el.id='setup';
  el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Choose your player name'); el.tabIndex=-1;
  pl={el,first:!!o.first,msg:o.msg,flag:S.flag,gender:S.gender,look:null,busy:false,prev:document.activeElement,bodyOv:document.body.style.overflow};
  if(plain) nextLook();
  el.innerHTML=playerHTML(); document.body.appendChild(el); document.body.style.overflow='hidden';
  ['#app','nav.bottom'].forEach(s=>{ $(s).inert=true; });
  drawTag(); drawLook();
  if(!AV3D.ok) AV3D.ensure().then(()=>{ if(pl&&pl.el===el) drawLook(); });
  $('#plForm').addEventListener('submit',plSubmit);
  $('#plName').addEventListener('input',()=>{ drawTag(); plErr(''); });
  document.addEventListener('keydown',plKey,true);
  if(typeof gsap!=='undefined'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    gsap.from($$('.au-hero,.pl-who,.au-card',el),{y:18,autoAlpha:0,duration:.42,stagger:.07,ease:'expo.out',clearProps:'transform,opacity,visibility'});
  el.focus({preventScroll:true});
}
function closePlayer(){
  const p=pl; if(!p) return; pl=null;
  document.removeEventListener('keydown',plKey,true);
  p.el.remove(); document.body.style.overflow=p.bodyOv;
  ['#app','nav.bottom'].forEach(s=>{ $(s).inert=false; });
  renderHeader(); renderView(p.first);
  if(p.prev&&p.prev.isConnected&&p.prev.focus) p.prev.focus({preventScroll:true});
}
async function plSubmit(e){
  e.preventDefault(); if(pl.busy) return;
  const p=pl, name=$('#plName').value.replace(/\s+/g,' ').trim(), b=$('#plSave');
  if(!name){ plErr('Type a name first.'); return; }
  if(/^player$/i.test(name)){ plErr('Pick something other than “Player”, so others know it’s you.'); return; }
  plErr(''); p.busy=true; b.disabled=true; b.textContent='Saving…';
  const doc={displayName:name,countryFlag:p.flag};
  if(p.gender) doc.gender=p.gender;
  if(p.look) doc.avatar=lookAvatar();
  try{ await saveProfile(doc); }
  catch(err){ p.busy=false; b.disabled=false; b.textContent=p.first?'Start playing':'Save'; plErr(err.message); return; }
  sfx('win'); haptic('win'); closePlayer();
  toast(p.msg?p.msg+', '+S.name+'!':'Ranks now shows you as '+S.name);
}

onAct({
  setplayer:()=>{ sfx('tap'); openPlayer(); },
  plclose:()=>{ sfx('tap'); closePlayer(); },
  pllook:()=>{ nextLook(); drawLook(true); sfx('tap'); },
  plflags:()=>{ plFlags($('#plFlags').hidden); sfx('tap'); },
  plflag:d=>{ pl.flag=d.k; $('#plFlagBtn').innerHTML=flagIcon(d.k); $$('.au-flag',pl.el).forEach(x=>{ const on=x.dataset.k===d.k; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on); });
    plFlags(false); drawTag(); sfx('tap'); },
  plgender:d=>{ pl.gender=d.k; $$('.gseg button',pl.el).forEach(x=>{ const on=x.dataset.k===d.k; x.classList.toggle('on',on); x.setAttribute('aria-checked',on); });
    if(pl.look&&!lookPool().includes(pl.look)){ nextLook(); drawLook(true); } sfx('tap'); },
  /* the same choice in Profile, saved at once */
  gender:d=>{ S.gender=d.k; S.updated=Date.now(); save(); queueSyncEvent('profile_updated',{gender:d.k}); sfx('tap'); renderView(); }
});
