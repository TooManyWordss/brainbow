'use strict';
/* ---------- economy: avatar items ---------- */
/* fields that store an index into a color list */
const AV_COLORS={skin:'skin',eyeC:'eyeC',hairC:'hairC',gearC:'gearC',shirt:'shirt',bg:null};
const avColorList=f=>f==='bg'?ABGS:AVD[AV_COLORS[f]];
/* items in the draft the player is trying on but does not own yet */
function avLocked(){ return Object.keys(avDraft||{}).filter(f=>f!=='v'&&!avOwned(f,avDraft[f])); }
function avSet(f,v){
  if(f in AV_COLORS) v=Number(v);
  avDraft[f]=v;
  if(avOwned(f,v)){ S.avatar[f]=v; S.updated=Date.now(); save(); syncUp(); }
  else sfx('tap');
  refreshAv();
}
function avBuy(){
  const L=avLocked(), cost=L.reduce((a,f)=>a+avPrice(f,avDraft[f]),0);
  if(!L.length) return;
  if(S.coins<cost){ toast('You need '+cost+' gold — solve puzzles to earn more'); openGold(); return; }
  S.coins-=cost; L.forEach(f=>{ S.owned.i.push(f+':'+avDraft[f]); S.avatar[f]=avDraft[f]; });
  S.updated=Date.now(); save(); syncUp(); renderHeader(); sfx('good'); toast('Unlocked for '+cost+' gold'); refreshAv();
}
/* shuffle the free look (skin, face, features, colors) — keeps owned items only */
function avRandom(){
  const r=n=>Math.floor(Math.random()*n), ids=f=>AVD[f].filter(x=>avOwned(f,x[0])).map(x=>x[0]);
  ['shape','cheeks','eyes','brows','nose','mouth','facial','hair'].forEach(f=>{ const o=ids(f); avDraft[f]=S.avatar[f]=o[r(o.length)]; });
  ['skin','eyeC','hairC','shirt','gearC'].forEach(f=>{ avDraft[f]=S.avatar[f]=r(AVD[f].length); });
  S.updated=Date.now(); save(); syncUp(); refreshAv();
}
