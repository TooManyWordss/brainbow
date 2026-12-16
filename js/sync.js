'use strict';
/* ---------- cloud sync ----------
   Offline-first: the device copy (localStorage) is the truth while playing; the cloud keeps two docs per player.
   - players/{uid}: the small public leaderboard row (playerDoc), read by everyone, so it stays light.
   - data/users/{uid}/progress: the full private progress (saveDoc), so a second device gets everything back.
   On connect both are MERGED into this device (bests, days, xp… never go down), then written back.
   Every backend call goes through CLOUD below: moving to another database means rewriting only that object. */

/* the current backend: the host page's runtime, window.claude.use('user'|'db') (Firestore-like docs) */
const CLOUD={
  db:null,
  /* resolves {db,id} when this viewer has a cloud and a player id, else null */
  async init(){
    if(!(window.claude&&window.claude.use)) return null;
    const [u,db]=await Promise.all([window.claude.use('user'),window.claude.use('db')]);
    if(!u||!db) return null;
    let id=null; try{ id=await u.id(); }catch(e){}
    if(!id) return null;
    this.db=db; return {db,id};
  },
  /* reads give {exists, data, cached}; cached means "maybe stale", so a missing doc then proves nothing */
  async read(path){ const s=await this.db.doc(path).get();
    return {exists:!!s.exists, data:s.exists?(s.data()||{}):null, cached:!!(s.metadata&&s.metadata.fromCache)}; },
  getPlayer(id){ return this.read('players/'+id); },
  setPlayer(id,doc){ return this.db.doc('players/'+id).set(doc); },
  getSave(id){ return this.read('data/users/'+id+'/progress'); },
  setSave(id,doc){ return this.db.doc('data/users/'+id+'/progress').set(doc); },
  /* top n players by points; onRows(rows, live) — live is false while showing a cached copy. Returns stop(). */
  watchTop(n,onRows,onErr){
    return this.db.collection('players').orderBy('points','desc').limit(n).onSnapshot(s=>{
      onRows(s.docs.filter(d=>d.exists).map(d=>Object.assign({},d.data()||{},{id:d.id})), !(s.metadata&&s.metadata.fromCache));
    }, e=>onErr(String((e&&e.code)||'error')));
  },
  remove(id){ return Promise.all(['players/'+id,'data/users/'+id+'/progress'].map(p=>this.db.doc(p).delete().catch(()=>{}))); }
};

/* globals other views read: DBNS (truthy once the cloud is reachable), UID (this player's id), syncBlocked (the
   leaderboard refuses our writes: guest), the leaderboard rows/state, and dbTried (the first connect attempt ended) */
let DBNS=null, UID=null, syncBlocked=false, lbUnsub=null, lbRows=null, lbErr=null, lbLoaded=false, lbLive=false, dbTried=false;
/* sync bookkeeping: pulled = both docs were read (writing before that could overwrite another device's progress);
   dirty = local changes not yet written; saveOff = the private save is refused, so only players/ is used */
let pulled=false, dirty=false, busy=false, again=false, wiping=false, saveOff=false, onBoard=false, syncErr=false;
let syncT=null, retryT=null, retryMs=0, lastP='', lastS='';

function playerDoc(){ return {name:S.name,flag:S.flag,avatar:S.avatar,premium:!!S.premium,coins:S.coins,owned:S.owned,
  points:S.points,best:S.best,xp:S.xp,iq:S.iq,solved:S.solved,streakN:S.streakN,streakLast:S.streakLast,updated:S.updated}; }
/* everything worth keeping across devices; device-only bits (prefs, syncedAt, diff) stay out */
function saveDoc(){ return {v:1,name:S.name,flag:S.flag,avatar:S.avatar,premium:!!S.premium,premiumPlan:S.premiumPlan||null,coins:S.coins,
  owned:S.owned,points:S.points,best:S.best,xp:S.xp,solved:S.solved,streakN:S.streakN,streakLast:S.streakLast,
  today:S.today,days:S.days,time:S.time,hist:S.hist,selfEval:S.selfEval,updated:S.updated}; }

/* fold a cloud copy into this device without losing progress made on either side */
function mergeProgress(r){
  if(!r||typeof r!=='object') return;
  const obj=o=>o&&typeof o==='object'?o:{};
  /* keep the higher number per key (bests, xp, minutes per day, scores per game per day) */
  const maxIn=(a,b)=>{ Object.keys(obj(b)).forEach(k=>{ const v=Number(b[k]); if(isFinite(v)&&!(a[k]>=v)) a[k]=v; }); return a; };
  /* settings-like fields come from whichever side changed last */
  if((r.updated||0)>(S.updated||0)){
    ['name','flag','coins','premium','premiumPlan'].forEach(k=>{ if(r[k]!=null) S[k]=r[k]; });
    if(r.avatar) S.avatar=migrateAvatar(r.avatar);
    if(r.selfEval) S.selfEval=Object.assign({},r.selfEval);
    S.updated=r.updated;
  } else if(!S.selfEval&&r.selfEval) S.selfEval=Object.assign({},r.selfEval);
  /* the streak that reached the later day is the live one */
  if(r.streakLast&&(r.streakLast>S.streakLast||(r.streakLast===S.streakLast&&(r.streakN||0)>S.streakN))){ S.streakN=r.streakN||0; S.streakLast=r.streakLast; }
  maxIn(S.best,r.best); maxIn(S.xp,r.xp); maxIn(S.time,r.time);
  Object.keys(obj(r.days)).forEach(d=>{ S.days[d]=maxIn(Object.assign({},S.days[d]),r.days[d]); });
  Object.keys(obj(r.hist)).forEach(id=>{ const h=obj(r.hist[id]), mine=S.hist[id];
    if((h.n||0)>((mine&&mine.n)||0)) S.hist[id]={n:h.n|0,t:h.t|0}; });
  const o=obj(r.owned); ['f','a','b','i'].forEach(k=>{ const L=S.owned[k]=S.owned[k]||[];
    (Array.isArray(o[k])?o[k]:[]).forEach(x=>{ if(!L.includes(x)) L.push(x); }); });
  /* totals only grow, so the larger one has seen more solves */
  S.points=Math.max(S.points||0,r.points||0); S.solved=Math.max(S.solved||0,r.solved||0);
  const t=obj(r.today); if(t.d===S.today.d&&Array.isArray(t.ids)) t.ids.forEach(id=>{ if(!S.today.ids.includes(id)) S.today.ids.push(id); });
  recomputeIQ();
  /* a cloud copy may wear Plus items this device no longer has Plus for */
  avStripLocked();
}

/* a refusal (rules, bad or oversized doc) will not fix itself; anything else is worth retrying */
const refused=e=>/^(invalid.argument|permission.denied|failed.precondition|unauthenticated)$/.test(String((e&&e.code)||''));
/* a hung request (flaky network) must not block later syncs */
const inTime=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no({code:'timeout'}),ms||15000))]);

/* read both docs and merge them in; true once it is safe to write */
async function pull(){
  if(pulled) return true;
  if(!DBNS||!UID||wiping||navigator.onLine===false) return false;
  try{
    const p=await inTime(CLOUD.getPlayer(UID));
    if(!p.exists&&p.cached) return false;
    let s=null;
    if(!saveOff){ try{ s=await inTime(CLOUD.getSave(UID)); if(!s.exists&&s.cached) return false; }
      catch(e){ if(!refused(e)) return false; saveOff=true; } }
    if(p.exists){ onBoard=true; mergeProgress(p.data); }
    if(s&&s.exists) mergeProgress(s.data);
  }catch(e){ return false; }
  pulled=true; dirty=true; S.syncedAt=Date.now(); storeLocal();
  renderHeader(); if(typeof gStage==='undefined'||gStage==='off') renderView();
  return true;
}

/* write what changed; called after a short pause in changes, or at once when the page is being left */
async function flush(){
  clearTimeout(syncT); clearTimeout(retryT);
  if(wiping||!DBNS||!UID) return;
  if(busy){ again=true; return; }
  busy=true; again=false;
  let failed=false;
  if(!(await pull())) failed=true;
  else if(dirty){
    dirty=false;
    if(!saveOff){ const d=saveDoc(), j=JSON.stringify(d);
      if(j!==lastS){ try{ await inTime(CLOUD.setSave(UID,d)); lastS=j; }catch(e){ if(refused(e)) saveOff=true; else failed=true; } } }
    /* the leaderboard row appears with the first solve, not for every visitor */
    if(!syncBlocked&&(onBoard||S.solved>0)){ const d=playerDoc(), j=JSON.stringify(d);
      if(j!==lastP){ try{ await inTime(CLOUD.setPlayer(UID,d)); lastP=j; onBoard=true; }
        catch(e){ if(refused(e)){ syncBlocked=true; if(cur==='live') renderView(); } else failed=true; } } }
    if(failed) dirty=true; else { S.syncedAt=Date.now(); storeLocal(); }
  }
  busy=false; syncErr=failed;
  if(failed){ retryMs=Math.min(120000,(retryMs||4000)*2); retryT=setTimeout(flush,retryMs); }
  else { retryMs=0; if(again) flush(); }
}
/* every save() lands here: mark dirty and write once changes settle (at once if the page is going away) */
function syncUp(){ dirty=true; if(!DBNS||!UID||wiping) return; clearTimeout(syncT);
  if(document.hidden) flush(); else syncT=setTimeout(flush,1200); }
window.addEventListener('online',()=>{ flush(); if(cur==='live') renderView(); });
window.addEventListener('offline',()=>{ if(cur==='live') renderView(); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(dirty) flush(); } else if(!pulled||dirty) flush(); });
window.addEventListener('pagehide',()=>{ if(dirty) flush(); });

/* for the Profile settings card */
function syncState(){
  const last=S.syncedAt||null;
  if(!dbTried) return {status:'connecting',last};
  if(!DBNS||!UID||(syncBlocked&&saveOff)) return {status:'guest',last};
  if(navigator.onLine===false||!pulled&&!busy) return {status:'offline',last};
  if(busy) return {status:'syncing',last};
  return {status:syncErr?'error':dirty?'syncing':'synced',last};
}
/* erase this player everywhere we can, then start fresh */
async function deleteMyData(){
  wiping=true; clearTimeout(syncT); clearTimeout(retryT);
  if(lbUnsub){ try{ lbUnsub(); }catch(e){} lbUnsub=null; }
  if(DBNS&&UID){ try{ await inTime(CLOUD.remove(UID),8000); }catch(e){} }
  lockSave(); try{ localStorage.removeItem('brainbow'); }catch(e){}
  location.reload();
}

function startLB(){ if(lbUnsub||!DBNS) return;
  const tm=setTimeout(()=>{ if(!lbLoaded){ lbErr='slow'; if(cur==='live')renderView(); } },10000);
  try{
    lbUnsub=CLOUD.watchTop(100,(rows,live)=>{
      lbLoaded=true; lbErr=null; lbLive=live; clearTimeout(tm); lbRows=rows;
      if(cur==='live')renderView();
    }, code=>{ lbErr=code; lbLive=false; clearTimeout(tm); if(cur==='live')renderView(); });
  }catch(e){ lbErr='error'; clearTimeout(tm); }
}
async function initSync(){
  /* the runtime can take a minute to answer "no cloud here": show the offline board meanwhile */
  const slow=setTimeout(()=>{ if(!dbTried){ dbTried=true; if(cur==='live') renderView(); } },12000);
  let c=null; try{ c=await CLOUD.init(); }catch(e){}
  clearTimeout(slow);
  if(c){ DBNS=c.db; UID=c.id; startLB(); }
  dbTried=true;
  if(DBNS&&UID) await flush();
  /* a successful pull has already redrawn with the merged progress */
  if(!pulled){ renderHeader(); if(typeof gStage==='undefined'||gStage==='off') renderView(); }
}
