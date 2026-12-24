'use strict';
/* --- profile --- */
function priceTag(p){ return p===0?'<span class="price muted">owned</span>':'<span class="price"><span class="coinic" style="width:10px;height:10px"></span>'+p+'</span>'; }
/* --- 3D character creator (compact half-body Profile by default; full-body Studio with zoom-to-part on Customize) --- */
let avEdit=false, avTab='presets', avDraft=null, avCam='full';
const AV_MODES=['bust','head','full'];
const AV_MODE_LBL={bust:'Half body',head:'Head only',full:'Full body'};
/* Interactive focus zones inside Customize: tap any part to zoom the 3D camera right to it */
const AV_FOCUSES=[
  ['full','Full'],
  ['head','Head'],
  ['face','Face'],
  ['outfit','Top'],
  ['bottom','Bottom']
];
const AV_TABS=[
  ['presets','Presets'],
  ['face','Face'],
  ['eyes','Eyes'],
  ['mouth','Mouth'],
  ['hair','Hair'],
  ['gear','Gear'],
  ['outfit','Outfit'],
  ['bg','Backdrop']
];
/* automatic camera focus when switching tabs inside Customize */
const AV_TAB_CAM={presets:'full',face:'face',eyes:'face',mouth:'face',hair:'head',gear:'head',outfit:'full',bg:'full'};
/* [field, heading, thumbnail framing] — fields in AV_COLORS render as swatches */
const AV_SECT={
  face:[['skin','Skin tone'],['shape','Head shape','face'],['cheeks','Cheeks','face'],['detail','Face detail','face'],['jaw','Jawline','face']],
  eyes:[['eyes','Eye style','eyes'],['eyeC','Eye color'],['brows','Eyebrows','eyes']],
  mouth:[['mouth','Expression','mouth'],['nose','Nose','face'],['facial','Facial hair','mouth']],
  hair:[['hair','Hairstyle','hair'],['hairC','Hair color']],
  gear:[['hat','Headwear','hat'],['glasses','Glasses','eyes'],['ears','Earrings','face'],['gearC','Accent color']],
  outfit:[['top','Top','outfit'],['shirt','Top color'],['bottom','Bottoms','bottom'],['bottomC','Bottom color'],['shoes','Shoes','shoes'],['shoeC','Shoe color']],
  bg:[['bg','Studio backdrop']]
};

const DICE_IC='<svg class="bic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>';
const LOCKIC='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const WAVE_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.5 11.5V6a1.5 1.5 0 0 0-3 0v4"/><path d="M15.5 10V4.5a1.5 1.5 0 0 0-3 0V10"/><path d="M12.5 10V5.5a1.5 1.5 0 0 0-3 0V12"/><path d="M9.5 12v-1.5a1.5 1.5 0 0 0-3 0V15a6 6 0 0 0 12 0v-3.5"/></svg>';
const INK_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M12 12l7-5M12 12v9M12 12L5 7"/></svg>';
const EDIT_IC='<svg class="bic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const HEAD_IC='<svg class="bic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';

const PLUS_IC='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3l2.1 6.1 6.1 2.1-6.1 2.1L12 19.4l-2.1-6.1L3.8 11.2l6.1-2.1z"/></svg>';
const ACCT_OK_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
const ACCT_STAR_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/><path d="M12 15V10.5M9.8 12.6 12 10.4l2.2 2.2"/></svg>'; /* cloud save (stars are gone) */
function accountSectionHTML(){
  const signedIn=typeof isSignedInAccount==='function'&&isSignedInAccount();
  if(signedIn&&S.prefs.needSignIn){
    return '<div class="secthead">Account</div><div class="card acct-card acct-signed"><div class="acct-row"><div class="acct-info">'+
      '<div class="acct-email">'+esc((S.account&&S.account.email)||'Signed out')+'</div>'+
      '<div class="acct-meta"><span class="muted small">Sign in again to back up what you play</span></div></div>'+
      '<button class="btn sm primary" data-act="openauth" data-k="login">Sign in</button></div></div>';
  }
  if(signedIn){
    const rawP=String((S.account&&S.account.provider)||'email').toLowerCase();
    const provLabel=rawP==='google'?'Google':rawP==='apple'?'Apple':rawP==='email'?'Email':(rawP.charAt(0).toUpperCase()+rawP.slice(1));
    const fallbackAcct=(rawP==='apple'||rawP==='google')?(provLabel+' account'):'Signed in';
    const email=(S.account&&S.account.email)||fallbackAcct;
    return '<div class="secthead">Account</div>'+
      '<div class="card acct-card acct-signed">'+
        '<div class="acct-row">'+
          '<span class="acct-ic ok" aria-hidden="true">'+ACCT_OK_IC+'</span>'+
          '<div class="acct-info">'+
            '<div class="acct-email">'+esc(email)+'</div>'+
            '<div class="acct-meta"><span class="acct-prov">'+esc(provLabel)+'</span><span class="muted small">Synced across devices</span></div>'+
          '</div>'+
          '<button class="btn sm" data-act="authsignout">Sign out</button>'+
        '</div>'+
      '</div>';
  }
  return '<div class="secthead">Account</div>'+
    '<div class="card acct-card acct-guest">'+
      '<div class="acct-top">'+
        '<span class="acct-ic star" aria-hidden="true">'+ACCT_STAR_IC+'</span>'+
        '<div class="acct-info">'+
          '<div class="acct-title">Save your progress &amp; streak</div>'+
          '<p class="acct-desc">Create a free account to back up progress and sync across devices.</p>'+
        '</div>'+
      '</div>'+
      '<div class="acct-acts">'+
        '<button class="btn sm primary" data-act="openauth" data-k="signup">Sign up</button>'+
        '<button class="btn sm" data-act="openauth" data-k="login">Sign in</button>'+
      '</div>'+
    '</div>';
}
function avMode(){
  const m=S.prefs && S.prefs.avatarMode;
  return (m==='head'||m==='bust'||m==='full')?m:'bust';
}
/* In compact Profile, honor the user's card mode (default 'bust' = cropped half body).
   In Customize Studio, ALWAYS show full body so every part is customizable with zoom-to-part! */
function stageModelMode(){ return avEdit?'full':avMode(); }
function activeCam(){
  if(avEdit) return avCam||'full';
  const m=avMode();
  return m==='head'?'card':(m==='bust'?'cardBust':'preset');
}
function presetMatch(p,d){
  return p.av.hair===d.hair && p.av.eyes===d.eyes && p.av.top===d.top && p.av.bottom===d.bottom && p.av.hat===d.hat && p.av.skin===d.skin;
}
function avPresetsHTML(){
  const d=avDraft;
  return '<div class="avsect"><div class="avsh">Starter characters</div><div class="avpresets">'+AV_PRESETS.map(p=>{
    const preview=Object.assign(AV_DEFAULT(),p.av);
    const bg=ABGS[preview.bg%ABGS.length];
    const k=AV3D.ok?AV3D.register(preview,'preset'):'', src=AV3D.ok?AV3D.cached(preview,'preset'):'';
    const on=presetMatch(p,d);
    return '<button class="avpre'+(on?' on':'')+'" data-act="avpreset" data-k="'+p.id+'" aria-pressed="'+on+'">'+
      (AV3D.ok?'<img alt="" style="--pbg:'+bg+'" data-avk="'+k+'"'+(src?' src="'+src+'"':'')+'>':'')+
      '<span class="pnm">'+esc(p.name)+'</span><span class="ptag">'+esc(p.tag)+'</span></button>';
  }).join('')+'</div></div>';
}
function avSectionHTML([f,head,fr]){
  const d=avDraft, bg=ABGS[d.bg%ABGS.length];
  if(f in AV_COLORS){
    return '<div class="avsect"><div class="avsh">'+head+'</div><div class="avsw">'+avColorList(f).map((c,i)=>{
      const own=avOwned(f,i), pr=avPrice(f,i);
      return '<button class="sw'+(d[f]===i?' on':'')+'" style="--sw:'+c+'" data-act="avset" data-f="'+f+'" data-v="'+i+'" aria-label="'+head+' '+(i+1)+(own?'':', '+pr+' gold')+'" aria-pressed="'+(d[f]===i)+'">'+(own?'':'<span class="lk">'+LOCKIC+'</span>')+'</button>';
    }).join('')+'</div></div>';
  }
  return '<div class="avsect"><div class="avsh">'+head+'</div><div class="avopts">'+AVD[f].map(it=>{
    const [id,label]=it, own=avOwned(f,id), pr=avPrice(f,id), on=d[f]===id;
    const t=Object.assign({},d,{[f]:id}, f==='hair'?{hat:'none'}:null);
    const k=AV3D.ok?AV3D.register(t,fr):'', src=AV3D.ok?AV3D.cached(t,fr):'';
    return '<button class="avopt'+(on?' on':'')+'" data-act="avset" data-f="'+f+'" data-v="'+id+'" aria-pressed="'+on+'" aria-label="'+esc(label)+(own?'':', '+pr+' gold')+'">'+
      (AV3D.ok?'<img alt="" style="background:'+bg+'" data-avk="'+k+'"'+(src?' src="'+src+'"':'')+'>':'')+
      '<span class="nm">'+esc(label)+'</span>'+(own?'':'<span class="pr"><span class="coinic"></span>'+pr+'</span>')+'</button>';
  }).join('')+'</div></div>';
}
function avEditorHTML(){
  const L=avLocked(), cost=L.reduce((a,f)=>a+avPrice(f,avDraft[f]),0);
  const names=L.map(f=>{ if(f==='bg') return 'backdrop'; const it=AVD[f]&&Array.isArray(AVD[f][0])?AVD[f].find(x=>x[0]===avDraft[f]):null; return it?it[1].toLowerCase():f; });
  return '<div class="avtabs" role="tablist" aria-label="Customize">'+AV_TABS.map(([k,n])=>'<button role="tab" aria-selected="'+(avTab===k)+'" class="avtab'+(avTab===k?' on':'')+'" data-act="avtab" data-k="'+k+'">'+n+'</button>').join('')+'</div>'+
    '<div role="tabpanel">'+(avTab==='presets'?avPresetsHTML():AV_SECT[avTab].map(avSectionHTML).join(''))+'</div>'+
    /* the try-on bar floats above the tab bar at the bottom of the screen: adding or removing it never moves the options */
    (L.length?'<div class="avbuy" role="status"><span>Trying on <b>'+esc(names.length>3?names.slice(0,3).join(', ')+' +'+(names.length-3)+' more':names.join(', '))+'</b></span><span class="rowbtns"><button class="btn sm" data-act="avundo">Undo</button><button class="btn sm primary" data-act="avbuy">Buy · <span class="coinic"></span> '+cost+'</button></span></div>':'');
}
function refreshStageControls(){
  const sb=$('#avStyleBtn'); if(sb && avDraft) sb.querySelector('span').textContent=(avDraft.style==='clay'?'Soft Clay':'Toon Ink');
  $$('#avFocusBar [data-act="avfocus"]').forEach(b=>{ const on=b.dataset.k===avCam; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
  const m=avMode();
  $$('#setcard [data-act="avmode"]').forEach(b=>{ const on=b.dataset.k===m; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); });
}
function setAvFocus(zone){
  if(!['full','head','face','outfit','bottom'].includes(zone)) zone='full';
  avCam=zone;
  AV3D.viewer.focus(zone);
  refreshStageControls();
  sfx('tap');
}
function refreshAv(){
  const st=$('#avstage'); if(st) st.style.setProperty('--abg',ABGS[avDraft.bg]||ABGS[0]);
  /* without WebGL the Studio shows the flat fallback avatar: keep it in step with the draft */
  if(!AV3D.ok){ const fa=$('.avstudio .ava'); if(fa) fa.outerHTML=avatarHTML(avDraft,'big',S.premium); }
  AV3D.viewer.set(avDraft, stageModelMode());
  AV3D.viewer.focus(activeCam());
  refreshStageControls();
  const ed=$('#aved');
  if(ed && avEdit){
    const old=ed.querySelector('.avtabs'), sl=old?old.scrollLeft:0;
    ed.innerHTML=avEditorHTML();
    revealTab(sl);
  }
  AV3D.hydrate();
}
/* restore the tab strip's scroll after a re-render and nudge the selected tab into view, horizontally only
   (Element.scrollIntoView would also scroll the page and yank the option list away from the finger) */
function revealTab(sl){
  const strip=$('#aved .avtabs'), t=strip&&strip.querySelector('.avtab.on'); if(!strip) return;
  strip.scrollLeft=sl||0;
  if(!t) return;
  const l=t.offsetLeft-strip.offsetLeft, r=l+t.offsetWidth;
  if(l<strip.scrollLeft+8) strip.scrollLeft=Math.max(0,l-8);
  else if(r>strip.scrollLeft+strip.clientWidth-8) strip.scrollLeft=r-strip.clientWidth+8;
}
/* leaving Profile (or ending Plus) closes the Studio; untried items are dropped */
function avLeave(){ avEdit=false; avDraft=Object.assign({},S.avatar); }
function avCloseStudio(){
  const dropped=avLocked().length>0;
  avEdit=false; avDraft=Object.assign({},S.avatar); sfx('tap'); renderView();
  if(dropped) toast('Try-on removed. Nothing was bought.');
}
function setAvMode(next){
  const m=(next==='head'||next==='bust'||next==='full')?next:AV_MODES[(AV_MODES.indexOf(avMode())+1)%AV_MODES.length];
  S.prefs.avatarMode=m;
  storeLocal();
  sfx('tap');
  if(avEdit) refreshStageControls();
  else renderView();
}
function vProfile(){
  if(typeof ensureFreezeRefill==='function') ensureFreezeRefill();
  if(!avEdit||!avDraft) avDraft=Object.assign({},S.avatar);
  const m=avMode();
  const plan=PLANS[S.premiumPlan]||PLANS.annual;
  const bg=ABGS[(avEdit?avDraft:S.avatar).bg]||ABGS[0];

  const heroCard=avEdit
    /* Expanded Full-Body 3D Avatar Studio with Zoom-to-Part Focus Bar */
    ?'<div class="card avcard avstudio">'+
        '<div class="avhead">'+
          '<div class="avmeta">'+
            '<div class="avt">Avatar Studio</div>'+
            '<div class="muted small">Full 3D. Pick a view below to zoom.</div>'+
          '</div>'+
          '<span class="avhead-acts">'+
            '<button class="btn sm" data-act="avrand" aria-label="Shuffle look">'+DICE_IC+'Shuffle</button>'+
            '<button class="btn sm primary" data-act="avclose">Done</button>'+
          '</span>'+
        '</div>'+
        (AV3D.ok?
          '<div class="avstage" id="avstage" style="--abg:'+bg+'" title="Drag to turn 360°">'+
            '<div class="avctrls">'+
              '<button class="avpill" id="avStyleBtn" data-act="avstyle" aria-label="Switch render finish">'+INK_IC+'<span>'+(avDraft.style==='clay'?'Soft Clay':'Toon Ink')+'</span></button>'+
              '<button class="avpill" id="avWaveBtn" data-act="avwave" aria-label="Wave pose">'+WAVE_IC+'<span>Wave</span></button>'+
            '</div>'+
          '</div>'+
          '<div class="avfocus" id="avFocusBar" role="group" aria-label="Zoom to body part">'+
            AV_FOCUSES.map(([k,n])=>'<button class="'+(avCam===k?'on':'')+'" data-act="avfocus" data-k="'+k+'" aria-pressed="'+(avCam===k)+'">'+n+'</button>').join('')+
          '</div>'
          :avatarHTML(S.avatar,'big',S.premium))+
      '</div>'+
      '<div id="aved">'+avEditorHTML()+'</div>'
    /* Compact Profile hero: the cropped 3D portrait on the left, who you are on the right */
    :'<div class="card avcard avcompact">'+
        (AV3D.ok?
          '<div class="avstage mini" id="avstage" style="--abg:'+bg+'" title="Drag to turn"></div>'
          :avatarHTML(S.avatar,'big',S.premium))+
        '<div class="avmeta">'+
          '<div class="avname">'+esc(S.name)+' <span style="font-weight:400">'+esc(S.flag)+'</span></div>'+
          '<div class="avsub"><span class="chip">'+tier(S.iq)+'</span>'+(S.premium?'<span class="chip" style="background:transparent;box-shadow:inset 0 0 0 1px var(--line-2)">Plus</span>':'')+
            '<span class="muted small">'+(DBNS&&UID&&!syncBlocked?'Worldwide':'On device')+'</span></div>'+
          '<div class="avquick">'+
            '<button class="btn sm primary" data-act="avedit">'+EDIT_IC+'Customize</button>'+
            (AV3D.ok?'<button class="btn sm" data-act="avmode" title="Profile card view: Half body, Head only or Full body" aria-label="Profile card view: '+AV_MODE_LBL[m]+'. Tap to change">'+HEAD_IC+AV_MODE_LBL[m]+'</button>':'')+
          '</div>'+
        '</div>'+
      '</div>';

  /* gold and Plus: slim rows in one card (what gold is for, or the shop where there is one, lives in the gold sheet) */
  const freezes=S.streakFreezes||0, shop=shopMode();
  const goldRow='<div class="setrow"><span class="lbl"><span class="goldamt"><span class="coinic"></span>Gold <span class="muted" style="font-weight:600">·</span> <span class="num">'+S.coins+'</span></span><small>You earn it by solving puzzles'+(S.premium?'':' · '+freezes+' Streak '+(freezes===1?'Freeze':'Freezes')+' left')+'</small></span>'+
    '<button class="btn sm" data-act="gold">'+(shop==='none'?'How it works':'Get gold')+'</button></div>';
  const plusMark='<span class="plusav"><span class="ava plus" style="--abg:var(--inset)">'+PLUS_IC+'</span></span>';
  const plusRow=S.premium
    ?'<div class="setrow">'+plusMark+'<span class="lbl">Brainbow Plus · '+plan.label.toLowerCase()+'<small>Full archive, 2 monthly freezes ('+freezes+' left), all avatar items, 2× gold.'+(shop==='store'?' Cancel in your store’s subscription settings.':'')+'</small></span>'+(shop==='demo'?'<button class="btn sm" data-act="endplus">End</button>':'')+'</div>'
    :shop==='none'?''
    :'<button class="setrow" data-act="paywall">'+plusMark+'<span class="lbl">Brainbow Plus<small>Full 12-month archive, 2 monthly freezes, all avatar items and 2× gold</small></span>'+CHEV+'</button>';

  return '<h1 class="sr">Profile</h1>'+heroCard+
    '<div class="card statcard" style="margin-top:var(--s3)"><div class="statgrid">'+
      '<div class="stat" style="--sc:var(--star)"><b class="num">'+S.points+'</b><span>Points</span></div>'+
      '<div class="stat" style="--sc:var(--w4)"><b class="num">'+S.iq+'</b><span>Mind</span></div>'+
      '<div class="stat" style="--sc:var(--sun)"><b class="num">'+S.streakN+'</b><span>Streak</span></div>'+
      '<div class="stat" style="--sc:var(--w7)"><b class="num">'+S.solved+'</b><span>Solves</span></div></div></div>'+
    todayStatsHTML()+
    '<div class="secthead">About you</div><div class="card">'+
      '<label class="fld"><span class="flbl">Display name</span><input class="inp" id="nameInput" maxlength="16" value="'+esc(S.name)+'" autocomplete="nickname"></label>'+
      '<div class="fld"><span class="flbl" id="cntlbl">Country</span><div class="flagrow" role="group" aria-labelledby="cntlbl">'+FLAGS.map(f=>'<button class="'+(S.flag===f?'on':'')+'" data-act="flag" data-k="'+f+'" aria-pressed="'+(S.flag===f)+'">'+f+'</button>').join('')+'</div></div></div>'+
    accountSectionHTML()+
    '<div class="secthead">'+(plusRow?'Gold and Plus':'Gold')+(shop==='demo'?' · tester':'')+'</div><div class="card setcard">'+goldRow+plusRow+'</div>'+
    adminSectionHTML()+
    settingsHTML();
}
function wireProfile(){
  const ni=$('#nameInput');
  const st=$('#avstage'); if(st) AV3D.viewer.mount(st,avDraft,activeCam(),{mode:stageModelMode()});
  if(avEdit) revealTab(0);
  if(ni) ni.addEventListener('change',()=>{ const v=ni.value.trim().slice(0,16)||'Player'; S.name=v; S.updated=Date.now(); save(); syncUp();
    if(typeof queueSyncEvent==='function') queueSyncEvent('profile_updated',{displayName:v});
    renderView(); toast('Name updated'); });
}

/* today's solved puzzles on the board (stars were removed from the game) */
function todayStatsHTML(){
  const list=dayBoard(todayStr()), done=dayDone(todayStr()), n=list.filter(g=>done[g.id]!=null).length;
  return '<div class="card statcard" style="margin-top:var(--s3)"><div class="statgrid" style="grid-template-columns:1fr">'+
    '<div class="stat" style="--sc:var(--w4)"><b class="num">'+n+'<small class="muted" style="font-size:.6em"> /'+list.length+'</small></b><span>Solved today</span></div>'+
  '</div></div>';
}
