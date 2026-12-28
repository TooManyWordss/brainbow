'use strict';
/* ---------- state ---------- */
const DEF = ()=>({v:1,name:'Player',flag:'🌐',gender:null,avatar:AV_DEFAULT(),coins:20,points:0,iq:70,
  owned:{f:[],a:[],b:[0],i:[]},premium:false,best:{},solved:0,streakN:0,streakLast:'',
  streakFreezes:1,streakFreezeMonth:'',frozenDates:[],
  today:{d:'',ids:[]},days:{},time:{},xp:{},intelPerf:{},replays:{},selfEval:null,updated:0,diff:1,hist:{},
  /* device-only settings (never synced): theme, look (game theme), sound/haptics, intro/auth seen, avatarMode ('bust'|'head'|'full') */
  prefs:{theme:'system',look:'grey',sound:true,haptics:true,seenIntro:false,seenAuth:false,avatarMode:'bust'},
  /* account info (local + updated from /v1/me/bootstrap or auth responses) */
  account:{provider:'guest',email:null},
  /* from the server: points that count for Ranks (plays it saw start), hidden from Ranks, may use the demo shop */
  rankPoints:0,rankHidden:false,isTester:false,
  /* offline-first idempotent event queue for js/sync.js (local only, never synced as part of saveDoc) */
  syncQueue:[],
  /* when this device last confirmed its progress with the cloud (ms, 0 = never); bookkeeping for js/sync.js, never synced */
  syncedAt:0});
let S = DEF();
/* true when the saved avatar predates the v3 3D avatars (its worn items are carried over as owned, once) */
let legacyAvatar=false;
try{ const raw=localStorage.getItem('brainbow'); if(raw){ const p=JSON.parse(raw); legacyAvatar=!!(p.avatar&&p.avatar.v!==3); S=Object.assign(DEF(),p); S.avatar=migrateAvatar(p.avatar); S.owned=Object.assign({f:[],a:[],b:[0],i:[]},p.owned); S.today=Object.assign({d:'',ids:[]},p.today); S.days=Object.assign({},p.days); S.time=Object.assign({},p.time); S.xp=Object.assign({},p.xp); S.intelPerf=(p.intelPerf&&typeof p.intelPerf==='object'&&!Array.isArray(p.intelPerf))?Object.assign({},p.intelPerf):{}; S.replays=(p.replays&&typeof p.replays==='object'&&!Array.isArray(p.replays))?Object.assign({},p.replays):{}; S.syncQueue=Array.isArray(p.syncQueue)?p.syncQueue.slice(-500):[]; S.hist=Object.assign({},p.hist); S.prefs=Object.assign(DEF().prefs,p.prefs); S.account=(p.account&&typeof p.account==='object'&&!Array.isArray(p.account))?{provider:typeof p.account.provider==='string'&&p.account.provider?p.account.provider:'guest',email:typeof p.account.email==='string'&&p.account.email?p.account.email:null}:{provider:'guest',email:null}; S.streakFreezes=(typeof p.streakFreezes==='number'&&Number.isFinite(p.streakFreezes)&&p.streakFreezes>=0)?Math.floor(p.streakFreezes):1; S.streakFreezeMonth=typeof p.streakFreezeMonth==='string'?p.streakFreezeMonth:''; S.frozenDates=Array.isArray(p.frozenDates)?p.frozenDates.filter(x=>typeof x==='string').slice(-60):[]; if(!p.prefs||!p.prefs.avatarMode){ if(p.prefs&&p.prefs.headOnly) S.prefs.avatarMode='head'; } } }catch(e){}
function isSignedInAccount(){ return Boolean(S.account && S.account.provider && S.account.provider!=='guest' && S.account.provider!=='anonymous'); }
/* every game on a date has the same difficulty, picked at random but fixed for that date.
   Dates before SAME_LEVEL_FROM keep the level each game had then. */
const SAME_LEVEL_FROM='2026-12-29';
function hashStr(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } h^=h>>>13; h=Math.imul(h,2246822507); return (h^h>>>16)>>>0; }
const dayDiff=(date,id)=>hashStr(date<SAME_LEVEL_FROM?date+'#'+id:date)%5;
let curDiff=1;
function diffLv(){ return curDiff; }
/* save() keeps progress on this device and queues a cloud sync; storeLocal() only writes the device copy.
   A full or blocked storage (private mode, quota) must never break play, so it fails quietly after one notice. */
let saveWarned=false, saveLocked=false;
function storeLocal(){ if(saveLocked) return;
  try{ localStorage.setItem('brainbow', JSON.stringify(S)); }
  catch(e){ if(!saveWarned&&typeof toast==='function'){ saveWarned=true; toast('Storage is full — progress can’t be saved on this device'); } } }
function save(){ if(typeof ensureFreezeRefill==='function') ensureFreezeRefill(); storeLocal(); if(typeof syncUp==='function') syncUp(); }
/* used right before wiping this device's data, so nothing writes it back while the page unloads */
function lockSave(){ saveLocked=true; }
/* dates are local calendar days, written YYYY-MM-DD */
const dayStr = d=> d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const todayStr = ()=> dayStr(new Date());
const parseDay = s=>{ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (s,n)=>{ const d=parseDay(s); d.setDate(d.getDate()+n); return dayStr(d); };
const addMonths = (s,n)=>{ const d=parseDay(s), day=d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+n);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate())); return dayStr(d); };
/* which day's puzzles are showing: today, or a past day picked from the archive */
let lastKnownToday = todayStr();
let playDate = lastKnownToday;
let pendingDayRollover = false;
const isToday = ()=> playDate===todayStr();
function freshToday(){ const t=todayStr(); if(S.today.d!==t){ S.today={d:t,ids:[]}; } ensureFreezeRefill(); return S.today; }
/* Detect local midnight rollover when the app returns from background, gains focus, or ticks past 00:00.
   Never interrupts an active game; if a puzzle is open, queues rollover until closeGame(). */
function checkDayRollover(){
  const nowToday=todayStr();
  if(nowToday===lastKnownToday) return false;
  const wasOnToday=(playDate===lastKnownToday);
  lastKnownToday=nowToday;
  freshToday();
  const playing=(typeof gStage!=='undefined'&&gStage!=='off');
  if(playing){
    if(wasOnToday) pendingDayRollover=true;
    return true;
  }
  if(wasOnToday){
    playDate=nowToday;
    if(typeof calMonth!=='undefined') calMonth=nowToday.slice(0,7);
    if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.onNewDay) DAILY_FEED.onNewDay(nowToday);
    if(typeof renderHeader==='function') renderHeader();
    if(typeof renderView==='function') renderView();
    if(typeof toast==='function') toast('New puzzles are ready');
  } else {
    if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.onNewDay) DAILY_FEED.onNewDay(nowToday);
    if(typeof renderHeader==='function') renderHeader();
    if(typeof renderView==='function'&&(typeof cur==='undefined'||cur==='daily'||cur==='profile')) renderView();
  }
  return true;
}
function applyPendingDayRollover(){
  const nowToday=todayStr();
  if(nowToday!==lastKnownToday){
    const wasOnToday=(playDate===lastKnownToday);
    lastKnownToday=nowToday;
    freshToday();
    if(wasOnToday) pendingDayRollover=true;
  }
  if(!pendingDayRollover) return false;
  pendingDayRollover=false;
  playDate=nowToday;
  if(typeof calMonth!=='undefined') calMonth=nowToday.slice(0,7);
  if(typeof DAILY_FEED!=='undefined'&&DAILY_FEED.onNewDay) DAILY_FEED.onNewDay(nowToday);
  if(typeof toast==='function') toast('New puzzles are ready');
  return true;
}
/* Plus members get 2 Streak Freezes at the start of every calendar month */
function ensureFreezeRefill(){
  const ym=todayStr().slice(0,7);
  if(S.premium && S.streakFreezeMonth!==ym){
    S.streakFreezes=Math.max(S.streakFreezes||0,2);
    S.streakFreezeMonth=ym;
    return true;
  }
  return false;
}
/* 7-day free archive window (today + past 6 days); older unplayed days require Brainbow Plus */
const FREE_ARCHIVE_DAYS=7;
function isDateLocked(dateStr){
  if(!dateStr) return false;
  if(S.premium) return false;
  if(dateStr>=addDays(todayStr(),-(FREE_ARCHIVE_DAYS-1))) return false;
  if(Object.keys(dayDone(dateStr)).length>0) return false;
  return true;
}
/* scores per day: S.days['2026-12-05'] = {ripple:84, ...} */
function dayDone(d){ return S.days[d]||{}; }
/* minutes spent playing on a calendar day (older saves without timing count ~2 min per solve) */
function dayMinutes(d){ const t=S.time[d]; return t!=null?t/60:Object.keys(dayDone(d)).length*2; }
/* old saves only knew today's list */
if(S.today.d && S.today.ids.length && !S.days[S.today.d]){ S.days[S.today.d]={}; S.today.ids.forEach(id=>{ S.days[S.today.d][id]=S.best[id]||0; }); }

/* ---------- multiple-intelligence scores ----------
   Every finished puzzle adds points ("xp") to the intelligence it trains, and to any it partly trains (g.w).
   Better scores and harder difficulties add more. A level of 0–100 grows with xp, quickly at first, then more slowly. */
const XP_K=220;
function gameIntels(g){ const o={}; o[g.intel]=1; Object.assign(o,g.w||{}); return o; }
function xpGain(score,dlv,weight){ return Math.max(score>0?1:0,Math.round((score/100)*(8+4*dlv)*weight)); }
function intelLevel(xp,perf){
  const expLv=100*(1-Math.exp(-(xp||0)/XP_K));
  if(perf&&perf.count>0){
    const avgAcc=Math.min(100,perf.sum/perf.count);
    return Math.round(expLv*(0.45+0.55*(avgAcc/100)));
  }
  return Math.round(expLv);
}
/* level per intelligence that has any points: {linguistic: 42, ...} */
function perfByType(){ const out={}; IORDER.forEach(k=>{ if(S.xp[k]>0) out[k]=intelLevel(S.xp[k],S.intelPerf&&S.intelPerf[k]); }); return out; }
/* count of unique intelligences trained on a given calendar day (0..8) */
function dailySpectrumCount(date){
  const done=dayDone(date!=null?date:playDate), seen={};
  GAMES.forEach(g=>{ if(done[g.id]!=null) seen[g.intel]=true; });
  return Object.keys(seen).length;
}
/* the mind score covers all eight, so growing every side pays off */
function recomputeIQ(){ const p=perfByType(); S.iq=Math.round(70+IORDER.reduce((a,k)=>a+(p[k]||0),0)/8*.6); }
function tier(iq){ return iq>=126?'Full Spectrum':iq>=116?'Prism':iq>=100?'Glow':'Spark'; }

/* items bought before the 3D avatars carry over: old hats and backgrounds */
(function(){ const o=S.owned; o.i=o.i||[];
  (o.a||[]).forEach(e=>{ const k=OLD_ACC[e]; if(k&&!o.i.includes('hat:'+k)) o.i.push('hat:'+k); });
  (o.f||[]).forEach(e=>{ const k=e==='😎'?'sun':e==='🤓'?'round':null; if(k&&!o.i.includes('glasses:'+k)) o.i.push('glasses:'+k); });
  (o.b||[]).forEach(b=>{ if(b&&!o.i.includes('bg:'+b)) o.i.push('bg:'+b); });
  if(o.i.includes('hair:curly')&&!o.i.includes('hair:curls')) o.i.push('hair:curls');
  /* only a pre-v3 save keeps what it was wearing: a v3 save already records every purchase, so wearing an item
     (say, during Plus) must never turn it into a free permanent unlock */
  if(legacyAvatar) Object.keys(S.avatar).forEach(f=>{ if(f==='v'||f==='bg') return; const v=S.avatar[f];
    const L=AVD[f]; const it=L&&Array.isArray(L[0])&&L.find(x=>x[0]===v); if(it&&it[2]&&!o.i.includes(f+':'+v)) o.i.push(f+':'+v); });
})();
/* price of an avatar option, and whether this player may wear it */
function avPrice(f,v){ if(f==='bg') return Number(v)===0?0:BG_PRICE; const L=AVD[f]; const it=L&&Array.isArray(L[0])&&L.find(x=>x[0]===v); return it&&it[2]||0; }
function avOwned(f,v){ return S.premium||avPrice(f,v)===0||S.owned.i.includes(f+':'+v); }
/* items worn without owning them (Plus ended, or a cloud copy from a Plus device) go back to the free default look */
function avStripLocked(){
  if(S.premium) return false;
  const d=AV_DEFAULT(); let changed=false;
  Object.keys(S.avatar).forEach(f=>{ if(f!=='v'&&!avOwned(f,S.avatar[f])){ S.avatar[f]=d[f]; changed=true; } });
  return changed;
}
avStripLocked();

/* players from before xp: credit each game they've solved once, at its best score */
if(!Object.keys(S.xp).length && Object.keys(S.best).length){
  Object.keys(S.best).forEach(id=>{ const g=GAMES.find(x=>x.id===id); if(!g) return; const w=gameIntels(g);
    Object.keys(w).forEach(k=>{ S.xp[k]=(S.xp[k]||0)+xpGain(S.best[id],1,w[k]); }); });
}
recomputeIQ(); /* the score always follows xp, so a first solve can never lower it */
if(ensureFreezeRefill()) storeLocal();
