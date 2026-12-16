'use strict';
/* --- profile --- */
function priceTag(p){ return p===0?'<span class="price muted">owned</span>':'<span class="price"><span class="coinic" style="width:10px;height:10px"></span>'+p+'</span>'; }
function packsHTML(){
  return '<div class="packs">'+GOLD_PACKS.map(p=>'<button class="pack" data-act="demopack" data-k="'+p.gold+'"><span><span class="amt num"><span class="coinic"></span>'+p.gold.toLocaleString()+'</span>'+
    (p.tag?'<span class="tag">'+p.tag+'</span>':'')+'</span><span class="cost num">'+p.price+'</span></button>').join('')+'</div>';
}
/* --- 3D avatar editor --- */
let avTab='skin', avDraft=null;
const AV_TABS=[['skin','Skin'],['face','Face'],['eyes','Eyes'],['nose','Nose'],['mouth','Mouth'],['hair','Hair'],['hat','Hats'],['glasses','Glasses'],['extras','Extras'],['bg','Backdrop']];
/* [field, heading, thumbnail framing] — fields with color lists show swatches instead of thumbnails */
const AV_SECT={
  skin:[['skin','Skin tone']],
  face:[['shape','Face shape','face'],['jaw','Jaw','face'],['cheeks','Cheeks','face']],
  eyes:[['eyes','Eyes','eyes'],['eyeC','Eye color'],['brows','Eyebrows','eyes']],
  nose:[['nose','Nose','face']],
  mouth:[['mouth','Mouth','mouth'],['facial','Facial hair','mouth']],
  hair:[['hair','Hairstyle','hair'],['hairC','Hair color']],
  hat:[['hat','Hat','hat'],['gearC','Hat & glasses color']],
  glasses:[['glasses','Glasses','eyes'],['gearC','Hat & glasses color']],
  extras:[['ears','Earrings','face'],['shirt','Shirt']],
  bg:[['bg','Backdrop']]
};
const DICE_IC='<svg class="bic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>';
const LOCKIC='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
function avSectionHTML([f,head,fr]){
  const d=avDraft, bg=ABGS[d.bg%ABGS.length];
  if(f in AV_COLORS){
    return '<div class="avsect"><div class="eyebrow">'+head+'</div><div class="avsw">'+avColorList(f).map((c,i)=>{ const own=avOwned(f,i), pr=avPrice(f,i);
      return '<button class="sw'+(d[f]===i?' on':'')+'" style="--sw:'+c+'" data-act="avset" data-f="'+f+'" data-v="'+i+'" aria-label="'+head+' '+(i+1)+(own?'':', '+pr+' gold')+'" aria-pressed="'+(d[f]===i)+'">'+(own?'':'<span class="lk">'+LOCKIC+'</span>')+'</button>'; }).join('')+'</div></div>';
  }
  return '<div class="avsect"><div class="eyebrow">'+head+'</div><div class="avopts">'+AVD[f].map(it=>{
    const [id,label]=it, own=avOwned(f,id), pr=avPrice(f,id), on=d[f]===id, t=Object.assign({},d,{[f]:id});
    const k=AV3D.ok?AV3D.register(t,fr):'', src=AV3D.ok?AV3D.cached(t,fr):'';
    return '<button class="avopt'+(on?' on':'')+'" data-act="avset" data-f="'+f+'" data-v="'+id+'" aria-pressed="'+on+'" aria-label="'+esc(label)+(own?'':', '+pr+' gold')+'">'+
      (AV3D.ok?'<img alt="" style="background:'+bg+'" data-avk="'+k+'"'+(src?' src="'+src+'"':'')+'>':'')+
      '<span class="nm">'+esc(label)+'</span>'+(own?'':'<span class="pr"><span class="coinic"></span>'+pr+'</span>')+'</button>'; }).join('')+'</div></div>';
}
function avEditorHTML(){
  const L=avLocked(), cost=L.reduce((a,f)=>a+avPrice(f,avDraft[f]),0);
  const names=L.map(f=>{ if(f==='bg') return 'backdrop'; const it=AVD[f].find(x=>x[0]===avDraft[f]); return it?it[1].toLowerCase():f; });
  return (L.length?'<div class="avbuy"><span>Trying on <b>'+esc(names.join(', '))+'</b></span><span class="rowbtns"><button class="btn sm" data-act="avundo">Undo</button><button class="btn sm primary" data-act="avbuy">Buy · <span class="coinic"></span> '+cost+'</button></span></div>':'')+
    '<div class="avtabs" role="tablist">'+AV_TABS.map(([k,n])=>'<button role="tab" aria-selected="'+(avTab===k)+'" class="avtab'+(avTab===k?' on':'')+'" data-act="avtab" data-k="'+k+'">'+n+'</button>').join('')+'</div>'+
    AV_SECT[avTab].map(avSectionHTML).join('');
}
function refreshAv(){
  const st=$('#avstage'); if(st) st.style.setProperty('--abg',ABGS[avDraft.bg%ABGS.length]);
  AV3D.viewer.set(avDraft);
  const ed=$('#aved'); if(ed){ ed.innerHTML=avEditorHTML(); const t=ed.querySelector('.avtab.on'); if(t&&t.scrollIntoView) t.scrollIntoView({block:'nearest',inline:'nearest'}); }
  AV3D.hydrate();
}
function vProfile(){
  avDraft=Object.assign({},S.avatar);
  const plan=PLANS[S.premiumPlan]||PLANS.annual, solvedTypes=Object.keys(perfByType()).length;
  return '<div class="card avcard">'+
      (AV3D.ok?'<div class="avstage" id="avstage" style="--abg:'+ABGS[S.avatar.bg%ABGS.length]+'" title="Drag to turn"></div>':avatarHTML(S.avatar,'big',S.premium))+
      '<div class="avmeta"><div class="disp" style="font-weight:800;font-size:20px">'+esc(S.name)+' <span style="font-weight:400">'+esc(S.flag)+'</span></div>'+
      '<div class="muted small">'+(DBNS&&UID&&!syncBlocked?'On the worldwide leaderboard':'Saved on this device')+'</div>'+
      '<div style="margin-top:6px"><span class="chip">'+tier(S.iq)+'</span>'+(S.premium?' <span class="chip" style="background:transparent;border:1px solid var(--line)">Plus</span>':'')+'</div>'+
      '<button class="btn sm" style="margin-top:10px" data-act="avrand">'+DICE_IC+'Random look</button>'+
      (AV3D.ok?'<div class="muted small" style="margin-top:6px">Drag your avatar to turn it</div>':'')+'</div></div>'+
    '<div id="aved">'+avEditorHTML()+'</div>'+
    '<div class="statgrid" style="margin-top:16px">'+
      '<div class="stat"><b class="num">'+S.points+'</b><span>Points</span></div>'+
      '<div class="stat"><b class="num">'+S.iq+'</b><span>Score</span></div>'+
      '<div class="stat"><b class="num">'+S.streakN+'</b><span>Streak</span></div>'+
      '<div class="stat"><b class="num">'+S.solved+'</b><span>Solves</span></div></div>'+
    '<div class="secthead">Display name</div><input class="inp" id="nameInput" maxlength="16" value="'+esc(S.name)+'" aria-label="Display name">'+
    '<div class="secthead">Country</div><div class="flagrow">'+FLAGS.map(f=>'<button class="'+(S.flag===f?'on':'')+'" data-act="flag" data-k="'+f+'" aria-pressed="'+(S.flag===f)+'">'+f+'</button>').join('')+'</div>'+
    (S.premium?
      '<div class="card" style="margin-top:18px"><div class="stripe" style="margin-bottom:12px"></div><b>Brainbow Plus · '+plan.label.toLowerCase()+'</b><div class="muted small" style="margin-top:4px">Every item unlocked · 2× gold on solves · spectrum ring on the leaderboard. Demo membership — nothing is charged.</div><div style="margin-top:10px"><button class="btn sm" data-act="cancelprem">End membership</button></div></div>'
      :'<button class="card" style="margin-top:18px;width:100%;text-align:left;display:flex;align-items:center;gap:14px" data-act="paywall"><span class="ava plus" style="--abg:var(--accent-soft)"><span class="af" style="font-size:22px">✦</span></span><span style="flex:1"><span class="disp" style="font-weight:800;font-size:17px;display:block">Brainbow Plus</span><span class="muted small">Every hairstyle, hat and glasses, 2× gold and a spectrum ring.</span></span><span style="color:var(--accent);font-weight:700">See →</span></button>')+
    '<div class="secthead">Get gold</div>'+packsHTML()+
    '<p class="muted small" style="margin-top:8px">Gold packs and Plus are demo purchases — nothing is charged. You mostly earn gold by solving puzzles. '+(solvedTypes<8?'':'All eight intelligences trained — impressive.')+'</p>'+
    settingsHTML();
}
function wireProfile(){
  const ni=$('#nameInput');
  const st=$('#avstage'); if(st) AV3D.viewer.mount(st,avDraft);
  if(ni) ni.addEventListener('change',()=>{ const v=ni.value.trim().slice(0,16)||'Player'; S.name=v; S.updated=Date.now(); save(); syncUp(); renderView(); toast('Name updated'); });
}
