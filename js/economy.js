'use strict';
/* ---------- economy: avatar items ---------- */
/* fields that store an index into a color list */
const AV_COLORS={skin:'skin',eyeC:'eyeC',hairC:'hairC',gearC:'gearC',shirt:'shirt',bottomC:'bottomC',shoeC:'shoeC',bg:null};
const avColorList=f=>f==='bg'?ABGS:AVD[AV_COLORS[f]];
/* items in the draft the player is trying on but does not own yet */
function avLocked(){ return Object.keys(avDraft||{}).filter(f=>f!=='v'&&!avOwned(f,avDraft[f])); }
function avSet(f,v){
  if(f in AV_COLORS) v=Number(v);
  avDraft[f]=v;
  if(avOwned(f,v)){ S.avatar[f]=v; S.updated=Date.now(); save(); syncUp();
    if(typeof queueSyncEvent==='function') queueSyncEvent('profile_updated',{avatar:Object.assign({},S.avatar)}); }
  else sfx('tap');
  /* smoothly zoom to the exact body part being edited */
  if(typeof avEdit!=='undefined' && avEdit){
    if(f==='top'||f==='shirt') avCam='outfit';
    else if(f==='bottom'||f==='bottomC'||f==='shoes'||f==='shoeC') avCam='bottom';
  }
  if(AV3D.viewer && AV3D.viewer.pulse) AV3D.viewer.pulse();
  refreshAv();
}
function avPreset(id){
  const p=AV_PRESETS.find(x=>x.id===id); if(!p) return;
  const next=Object.assign(AV_DEFAULT(),p.av,{bg:avDraft?avDraft.bg:p.av.bg});
  if(p.av.bg!=null && avOwned('bg',p.av.bg)) next.bg=p.av.bg;
  avDraft=next;
  Object.keys(next).forEach(k=>{ if(k==='v'||avOwned(k,next[k])) S.avatar[k]=next[k]; });
  S.updated=Date.now(); save(); syncUp(); sfx('tap');
  if(typeof queueSyncEvent==='function') queueSyncEvent('profile_updated',{avatar:Object.assign({},S.avatar)});
  if(AV3D.viewer && AV3D.viewer.pulse) AV3D.viewer.pulse(true);
  refreshAv();
}
function avBuy(){
  const L=avLocked(), cost=L.reduce((a,f)=>a+avPrice(f,avDraft[f]),0);
  if(!L.length) return;
  if(S.coins<cost){ toast('You need '+cost+' gold. Solve puzzles to earn more.'); openGold(); return; }
  S.coins-=cost; const bought=L.map(f=>f+':'+avDraft[f]); L.forEach(f=>{ S.owned.i.push(f+':'+avDraft[f]); S.avatar[f]=avDraft[f]; });
  S.updated=Date.now(); save(); syncUp(); renderHeader(); sfx('good'); toast('Unlocked for '+cost+' gold');
  if(typeof queueSyncEvent==='function') queueSyncEvent('cosmetic_buy',{items:bought,equip:true});
  if(AV3D.viewer && AV3D.viewer.pulse) AV3D.viewer.pulse(true);
  refreshAv();
}
/* shuffle the free look (skin, face, features, outfits, colors) — keeps owned items only */
function avRandom(){
  const r=n=>Math.floor(Math.random()*n), ids=f=>AVD[f].filter(x=>avOwned(f,x[0])).map(x=>x[0]);
  ['shape','jaw','cheeks','detail','eyes','brows','nose','mouth','hair','hat','glasses','ears','top','bottom','shoes'].forEach(f=>{
    const o=ids(f);
    /* bias accessories toward clean looks so random characters stay cohesive */
    if((f==='hat'||f==='glasses'||f==='ears'||f==='detail') && Math.random()<.45){ avDraft[f]=S.avatar[f]='none'; return; }
    avDraft[f]=S.avatar[f]=o[r(o.length)];
  });
  avDraft.facial=S.avatar.facial=Math.random()<.8?'none':ids('facial')[r(ids('facial').length)];
  ['skin','eyeC','hairC','shirt','bottomC','shoeC','gearC'].forEach(f=>{ avDraft[f]=S.avatar[f]=r(AVD[f].length); });
  S.updated=Date.now(); save(); syncUp();
  if(typeof queueSyncEvent==='function') queueSyncEvent('profile_updated',{avatar:Object.assign({},S.avatar)});
  if(AV3D.viewer && AV3D.viewer.pulse) AV3D.viewer.pulse(true);
  refreshAv();
}
