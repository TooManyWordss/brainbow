'use strict';
/* ---------- db sync ---------- */
let DBNS=null, UNS=null, UID=null, syncBlocked=false, lbUnsub=null, lbRows=null, lbErr=null, lbLoaded=false, dbTried=false;
function playerDoc(){ return {name:S.name,flag:S.flag,avatar:S.avatar,premium:!!S.premium,coins:S.coins,owned:S.owned,
  points:S.points,best:S.best,xp:S.xp,iq:S.iq,solved:S.solved,streakN:S.streakN,streakLast:S.streakLast,updated:S.updated}; }
function adoptRemote(r){ ['name','flag','premium','coins','points','iq','solved','streakN','streakLast','updated'].forEach(k=>{ if(r[k]!=null) S[k]=r[k]; });
  if(r.avatar) S.avatar=migrateAvatar(r.avatar);
  if(r.owned) S.owned=Object.assign({f:[],a:[],b:[0],i:[]},r.owned);
  if(r.best) S.best=r.best;
  if(r.xp) S.xp=r.xp; }
let syncT=null;
function syncUp(){ if(!DBNS||!UID||syncBlocked) return; clearTimeout(syncT);
  syncT=setTimeout(async()=>{ try{ await DBNS.doc('players/'+UID).set(playerDoc()); }
    catch(e){ if(e&&e.code==='invalid_argument'){ syncBlocked=true; if(cur==='live')renderView(); } } },1200); }
function startLB(){ if(lbUnsub||!DBNS) return;
  const tm=setTimeout(()=>{ if(!lbLoaded){ lbErr='slow'; if(cur==='live')renderView(); } },10000);
  try{
    lbUnsub = DBNS.collection('players').orderBy('points','desc').limit(100).onSnapshot(s=>{
      lbLoaded=true; lbErr=null; clearTimeout(tm);
      lbRows=s.docs.filter(d=>d.exists).map(d=>({id:d.id,...(d.data()||{})}));
      if(cur==='live')renderView();
    }, e=>{ lbErr=(e&&e.code)||'error'; clearTimeout(tm); if(cur==='live')renderView(); });
  }catch(e){ lbErr='error'; clearTimeout(tm); }
}
async function initSync(){ try{
  if(window.claude && window.claude.use){
    UNS = await claude.use('user');
    DBNS = await claude.use('db');
    if(UNS){ try{ UID = await UNS.id(); }catch(e){} }
    if(DBNS && UID){
      let remoteNewer=false, exists=false;
      try{ const snap=await DBNS.doc('players/'+UID).get();
        if(snap.exists){ exists=true; const r=snap.data()||{}; if((r.updated||0)>(S.updated||0)){ adoptRemote(r); save(); remoteNewer=true; } }
      }catch(e){}
      if(!exists || !remoteNewer) { S.updated=S.updated||Date.now(); syncUp(); }
      startLB();
    }
  }
  dbTried=true; renderHeader(); renderView();
}catch(e){ dbTried=true; } }
