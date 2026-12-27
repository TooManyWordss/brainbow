'use strict';
/* ---------- cloud sync ----------
   Offline-first: the device copy (localStorage) is the truth while playing; every backend call goes through CLOUD.
   - When window.BRAINBOW_API_URL (or localStorage 'brainbow_api_url') is configured, REST_CLOUD talks to the
     authoritative Brainbow REST API (/v1/auth/anonymous, /v1/me/bootstrap, /v1/sync/events, /v1/leaderboard, /v1/me).
   - Otherwise, falls back to the host runtime window.claude.use('user'|'db') (Firestore-like docs) or offline-device mode. */

function apiBase(){
  let u=(typeof window!=='undefined'&&window.BRAINBOW_API_URL)||'';
  if(!u){ try{ u=localStorage.getItem('brainbow_api_url')||''; }catch(e){} }
  /* local dev only: a page served over plain http from this machine or the LAN (npm run dev:lan) uses the API on :3001.
     Native builds load from capacitor:// or https://localhost and must get BRAINBOW_API_URL injected at build time
     (Android emulator: http://10.0.2.2:3001), so they never point at the phone itself by mistake. */
  if(!u&&typeof location!=='undefined'&&location.protocol==='http:'&&
     /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname)){
    return 'http://'+location.hostname+':3001';
  }
  /* Hosted web production (e.g. Vercel): same-origin /v1/* API unless overridden.
     Capacitor uses capacitor:// or https://localhost and stays excluded here. */
  if(!u&&typeof location!=='undefined'&&location.protocol==='https:'&&
     location.hostname&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1'){
    return location.origin;
  }
  return String(u||'').trim().replace(/\/+$/,'');
}
function jwtSub(token){
  try{
    const parts=String(token||'').split('.');
    if(parts.length<2) return null;
    const b64=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const json=JSON.parse(atob(b64+'==='.slice((b64.length+3)%4)));
    return (json&&(json.sub||json.userId||json.user_id||json.id))?String(json.sub||json.userId||json.user_id||json.id):null;
  }catch(e){ return null; }
}
function localTimezone(){
  try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'; }catch(e){ return 'UTC'; }
}

/* REST API backend: activates whenever window.BRAINBOW_API_URL or localStorage 'brainbow_api_url' is set */
const REST_CLOUD={
  tokenKey:'brainbow_token',
  uidKey:'brainbow_uid',
  getToken(){ try{ return localStorage.getItem(this.tokenKey)||''; }catch(e){ return ''; } },
  setToken(t){ try{ if(t) localStorage.setItem(this.tokenKey,t); else localStorage.removeItem(this.tokenKey); }catch(e){} },
  getUid(){ try{ return localStorage.getItem(this.uidKey)||''; }catch(e){ return ''; } },
  setUid(id){ try{ if(id) localStorage.setItem(this.uidKey,id); else localStorage.removeItem(this.uidKey); }catch(e){} },
  /* what this server can do: {googleClientId, appleClientId, passwordReset, devProviderSignIn, supportEmail}.
     Kept once it was read; a failed read gives everything switched off and is tried again next time. */
  authConfigCache:null,
  authConfigBusy:null,
  getAuthConfig(){
    if(this.authConfigCache) return Promise.resolve(this.authConfigCache);
    if(this.authConfigBusy) return this.authConfigBusy;
    const txt=v=>typeof v==='string'&&v.trim()?v.trim():null;
    const read=res=>{
      const a=(res&&res.auth&&typeof res.auth==='object')?res.auth:{}, l=(res&&res.legal&&typeof res.legal==='object')?res.legal:{};
      return {googleClientId:txt(a.googleClientId),appleClientId:txt(a.appleClientId),passwordReset:!!a.passwordReset,
        devProviderSignIn:!!a.devProviderSignIn,supportEmail:txt(l.supportEmail)};
    };
    this.authConfigBusy=inTime(this.req('/v1/config',{noAuth:true}),8000)
      .then(res=>this.authConfigCache=read(res),()=>read(null))
      .finally(()=>{ this.authConfigBusy=null; });
    return this.authConfigBusy;
  },
  async req(path,opts){
    const base=apiBase();
    if(!base) throw {code:'unavailable',message:'No API URL configured'};
    const o=opts||{};
    const headers=Object.assign({
      'X-Brainbow-Platform':(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.platform)?NATIVE.platform:'web',
      'X-Brainbow-Version':'1.2.0'
    },o.headers);
    const token=o.noAuth?'':this.getToken();
    if(token) headers.Authorization='Bearer '+token;
    let body=o.body;
    if(body!==undefined&&typeof body!=='string'){ headers['Content-Type']='application/json'; body=JSON.stringify(body); }
    /* never hang: a stalled server or dropped Wi-Fi fails in 12s instead of leaving a spinner forever */
    const ctl=(typeof AbortController==='function'&&!o.keepalive)?new AbortController():null;
    const killT=ctl?setTimeout(()=>ctl.abort(),o.timeoutMs||12000):0;
    let res;
    try{ res=await fetch(base+path,{method:o.method||'GET',headers,body,keepalive:!!o.keepalive,signal:ctl?ctl.signal:undefined}); }
    catch(e){ throw (e&&e.name==='AbortError')?{code:'timeout',message:'The server took too long to respond'}:{code:'unavailable',message:'Can’t reach the Brainbow server'}; }
    finally{ clearTimeout(killT); }
    let data=null;
    const ct=(res.headers&&res.headers.get('content-type'))||'';
    if(res.status!==204&&ct.indexOf('application/json')>=0){ try{ data=await res.json(); }catch(e){} }
    if(!res.ok){
      const code=res.status===401?'unauthenticated':res.status===403?'permission-denied':res.status===400?'invalid-argument':res.status===429?'rate-limited':'http-'+res.status;
      const ra=res.headers&&res.headers.get('retry-after');
      const raSec=ra&&/^\d+$/.test(ra.trim())?Number(ra.trim()):0;
      throw {code,status:res.status,retryAfterMs:raSec>0?raSec*1000:0,error:(data&&data.error)||null,message:(data&&(data.message||data.error))||res.statusText||'Request failed'};
    }
    return data||{};
  },
  async init(){
    if(!apiBase()) return null;
    let token=this.getToken(), uid=this.getUid();
    if(!token){
      if(navigator.onLine===false) return null;
      const res=await inTime(this.req('/v1/auth/anonymous',{
        method:'POST',noAuth:true,
        body:{timezone:localTimezone(),displayName:(S&&S.name)||'Player',countryFlag:(S&&S.flag)||'🌐'}
      }));
      token=res.token||res.accessToken||res.jwt||'';
      uid=res.userId||res.user_id||(res.user&&res.user.id)||res.id||jwtSub(token)||'';
      if(!token||!uid) return null;
      this.setToken(token); this.setUid(String(uid));
    } else if(!uid){
      uid=jwtSub(token)||'';
      if(!uid&&navigator.onLine!==false){
        try{
          const b=await inTime(this.req('/v1/me/bootstrap'));
          uid=b.userId||b.user_id||(b.user&&b.user.id)||(b.profile&&b.profile.user_id)||'';
        }catch(e){}
      }
      if(uid) this.setUid(String(uid));
    }
    if(!uid) return null;
    return {db:this,id:String(uid)};
  },
  pull(){ return this.req('/v1/me/bootstrap'); },
  getArchive(month){
    return this.req('/v1/me/archive?month='+encodeURIComponent(String(month||'')));
  },
  flush(events,opts){
    const flat=(events||[]).map(ev=>Object.assign({},ev.payload||{},{
      id:ev.idempotencyKey,
      idempotencyKey:ev.idempotencyKey,
      type:ev.type,
      occurredAt:ev.occurredAt
    }));
    return this.req('/v1/sync/events',{method:'POST',timeoutMs:30000,body:{events:flat},keepalive:!!(opts&&opts.keepalive)});
  },
  watchTop(n,onRows,onErr,scopeOpt){
    let stopped=false, timer=null, inFlight=false, errCount=0, lastAt=0, backoffMs=0;
    const limit=Math.max(1,Math.min(100,Number(n)||100));
    const scope=['global','country','weekly'].includes(scopeOpt||lbScope)?(scopeOpt||lbScope):'global';
    const isVisibleBoard=()=>!stopped&&!document.hidden&&navigator.onLine!==false&&(typeof cur==='undefined'||cur==='live')&&(typeof gStage==='undefined'||gStage==='off');
    const lbUrl=()=>{
      if(scope==='country') return '/v1/leaderboard?scope=country&country='+encodeURIComponent((typeof S!=='undefined'&&S&&S.flag)||'🌐')+'&limit='+limit;
      if(scope==='weekly') return '/v1/leaderboard?scope=weekly&limit='+limit;
      return '/v1/leaderboard?scope=global&limit='+limit;
    };
    const normRow=r=>({
      id:String(r.user_id||r.userId||r.id||''),
      name:r.display_name||r.displayName||r.name||'Player',
      flag:r.country_flag||r.countryFlag||r.flag||'🌐',
      avatar:r.avatar_json||r.avatar?migrateAvatar(r.avatar_json||r.avatar):AV_DEFAULT(),
      points:Number(r.total_points!=null?r.total_points:(r.totalPoints!=null?r.totalPoints:(r.points||0))),
      iq:Number(r.mind_score!=null?r.mind_score:(r.mindScore!=null?r.mindScore:(r.iq||70))),
      premium:!!(r.is_plus!=null?r.is_plus:(r.isPlus!=null?r.isPlus:r.premium)),
      rank:r.rank!=null?Number(r.rank):undefined
    });
    const stopTimer=()=>{ if(timer){ clearTimeout(timer); timer=null; } };
    const scheduleNext=delayMs=>{
      stopTimer();
      if(!isVisibleBoard()) return;
      const base=delayMs!=null?delayMs:Math.max(30000,backoffMs);
      const jitter=Math.round(base*(0.92+Math.random()*0.16));
      timer=setTimeout(fetchOnce,jitter);
    };
    const fetchOnce=async(force)=>{
      if(inFlight||!isVisibleBoard()) return;
      if(!force&&lastAt&&Date.now()-lastAt<15000){ scheduleNext(30000-(Date.now()-lastAt)); return; }
      stopTimer();
      inFlight=true;
      try{
        const res=await inTime(this.req(lbUrl()));
        if(stopped) return;
        errCount=0; backoffMs=0; lastAt=Date.now();
        const list=Array.isArray(res)?res:(res.rows||res.entries||res.leaderboard||[]);
        if(res&&res.me&&typeof res.me==='object'){
          lbMe=Object.assign(normRow(res.me),{rank:Number(res.me.rank||0)});
        } else {
          lbMe=null;
        }
        onRows(list.map(normRow),true);
        scheduleNext(30000);
      }catch(e){
        if(!stopped){
          errCount++;
          const ra=e&&e.retryAfterMs?e.retryAfterMs:0;
          backoffMs=Math.max(ra,Math.min(180000,30000*Math.pow(2,Math.min(3,errCount-1))));
          onErr(String((e&&e.code)||'error'));
          if(!e||(e.status!==401&&e.status!==403)) scheduleNext(backoffMs);
        }
      }finally{
        inFlight=false;
      }
    };
    const onVis=()=>{ if(stopped) return; if(!isVisibleBoard()) stopTimer(); else fetchOnce(false); };
    document.addEventListener('visibilitychange',onVis);
    if(isVisibleBoard()) fetchOnce(true);
    const stop=()=>{ stopped=true; stopTimer(); document.removeEventListener('visibilitychange',onVis); };
    stop.poke=force=>{ if(isVisibleBoard()) fetchOnce(!!force); else stopTimer(); };
    stop.pause=stopTimer;
    return stop;
  },
  /* deletes the account on the server. Throws when that did not happen, so nobody is told it is gone when it is not */
  async remove(){
    if(this.getToken()){
      try{ await inTime(this.req('/v1/me',{method:'DELETE'}),12000); }
      catch(e){ if(!(e&&(e.status===401||e.status===404)&&!isSignedInAccount())) throw e; }
    } else if(S.prefs.needSignIn) throw {code:'unauthenticated',message:'Sign in again first, then delete your account.'};
    this.setToken(''); this.setUid('');
  },
  /* the server signed this device in as somebody: store it and load their progress.
     keep: it is still the same player (a guest who just made an account), so what is on this device stays */
  async adopt(res,o){
    const token=res.token||'', userId=res.userId||jwtSub(token)||'';
    if(!token||!userId) throw {code:'invalid-response',message:'Something went wrong. Please try again.'};
    const same=!!(S.prefs.needSignIn&&this.getUid()===String(userId));
    const keep=!!o.keep||same;
    if(!keep) resetLocalPlayer();
    this.setToken(token); this.setUid(String(userId));
    DBNS=REST_CLOUD; CLOUD.db=REST_CLOUD; CLOUD.mode='rest'; UID=String(userId); dbTried=true; syncBlocked=false; pulled=false;
    S.account={provider:res.provider||o.provider||'email',email:res.email||null};
    if(res.displayName) S.name=String(res.displayName).trim().slice(0,16)||'Player';
    S.prefs.seenAuth=true; S.prefs.needSignIn=false;
    if(keep) S.updated=Date.now(); else dirty=false;
    storeLocal();
    if(keep) await flush(); else await pull();
    startLB();
    return res;
  },
  async signup(opts){
    const o=opts||{};
    const countryFlag=String(o.countryFlag||S.flag||'🌐');
    const res=await inTime(this.req('/v1/auth/signup',{
      method:'POST',
      body:{email:String(o.email||'').trim().toLowerCase(),password:String(o.password||''),
        displayName:String(o.displayName||S.name||'Player').trim().slice(0,16)||'Player',countryFlag,timezone:localTimezone()}
    }),12000);
    S.flag=countryFlag;
    return this.adopt(res,{provider:'email',keep:true});
  },
  async login(opts){
    const o=opts||{};
    const res=await inTime(this.req('/v1/auth/login',{
      method:'POST',noAuth:true,
      body:{email:String(o.email||'').trim().toLowerCase(),password:String(o.password||'')}
    }),12000);
    return this.adopt(res,{provider:'email'});
  },
  /* forgotten password: ask for a code by email, then trade the code and a new password for a signed-in account */
  forgotPassword(email){
    return inTime(this.req('/v1/auth/password/forgot',{method:'POST',noAuth:true,timeoutMs:20000,body:{email:String(email||'').trim().toLowerCase()}}),21000);
  },
  async resetPassword(o){
    const res=await inTime(this.req('/v1/auth/password/reset',{
      method:'POST',noAuth:true,
      body:{email:String(o.email||'').trim().toLowerCase(),code:String(o.code||'').replace(/\D/g,''),password:String(o.password||'')}
    }),12000);
    return this.adopt(res,{provider:'email'});
  },
  /* Google / Apple. A guest's sign-in is attached to the guest, so their progress comes along; when that Google or Apple
     account already plays Brainbow, the server answers with the existing player instead (switched). */
  async oauth(o){
    const provider=o.provider==='apple'?'apple':'google';
    const body={provider,timezone:localTimezone()};
    ['identityToken','providerSub','email','displayName'].forEach(k=>{ if(typeof o[k]==='string'&&o[k].trim()) body[k]=o[k].trim(); });
    if(body.displayName) body.displayName=body.displayName.slice(0,16);
    if(this.getToken()&&!isSignedInAccount()){
      /* the guest's last solves reach the server before the account takes over */
      try{ await inTime(flush(),8000); }catch(e){}
      try{
        const res=await inTime(this.req('/v1/auth/link',{method:'POST',body}),12000);
        return await this.adopt(res,{provider,keep:!res.switched});
      }catch(err){
        /* a guest the server no longer knows: sign in without them */
        if(!(err&&err.status===401&&err.error==='unauthorized')) throw err;
        this.setToken(''); this.setUid('');
      }
    }
    body.displayName=body.displayName||S.name||'Player';
    body.countryFlag=o.countryFlag||S.flag||'🌐';
    const res=await inTime(this.req('/v1/auth/signin',{method:'POST',noAuth:true,body}),12000);
    return this.adopt(res,{provider,keep:!!res.isNewUser});
  },
  async continueAsGuest(){
    S.prefs.seenAuth=true;
    storeLocal();
    if(apiBase()&&!this.getToken()&&navigator.onLine!==false){
      initSync().catch(()=>{});
    }
  },
  async signOut(){
    this.setToken(''); this.setUid('');
    resetLocalPlayer();
    DBNS=null; CLOUD.db=null; CLOUD.mode=null; UID=null; pulled=false; dirty=false; syncBlocked=false; syncErr=false; dbTried=true;
    S.prefs.seenAuth=false;
    storeLocal();
    if(typeof renderHeader==='function') renderHeader();
    if(typeof renderView==='function') renderView();
    if(typeof openAuth==='function') openAuth({mode:'login',afterSignOut:true});
  }
};
/* another player takes over this device: forget the last one's progress, keep the device settings */
function resetLocalPlayer(){
  clearTimeout(syncT); clearTimeout(retryT); clearTimeout(lbSlowT);
  if(lbUnsub){ try{ lbUnsub(); }catch(e){} lbUnsub=null; }
  lbRows=null; lbMe=null; lbLoaded=false; lbLive=false; lbErr=null;
  const prev=S.prefs||{};
  S=DEF();
  ['theme','look','sound','haptics','avatarMode'].forEach(k=>{ if(prev[k]!==undefined) S.prefs[k]=prev[k]; });
  S.prefs.seenIntro=true; S.prefs.seenAuth=true;
  if(typeof freshToday==='function') freshToday();
  if(typeof avLeave==='function') avLeave();
}
/* the server refused this account's sign-in (the password was changed, or it ran out): keep everything on the device
   and ask to sign in again. Signing in to the same account uploads what was played meanwhile. */
function signInExpired(){
  if(!isSignedInAccount()||S.prefs.needSignIn) return;
  REST_CLOUD.setToken(''); S.prefs.needSignIn=true; storeLocal();
  if(typeof toast==='function') toast('Please sign in again to keep your progress backed up');
  if(typeof gStage==='undefined'||gStage==='off') renderView();
}
/* read the account again from the server (after a purchase, for example); queued plays go up first */
async function refreshFromServer(){
  if(CLOUD.mode!=='rest'||!UID) return false;
  pulled=false; await flush();
  return pulled;
}

/* ---- play tickets: the server notes when a puzzle was opened. Only plays with a ticket count for Ranks ---- */
let playTicket=null;
function newUuid(){
  if(window.crypto&&crypto.randomUUID) return crypto.randomUUID();
  const b=crypto.getRandomValues(new Uint8Array(16)); b[6]=b[6]&15|64; b[8]=b[8]&63|128;
  const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
function openPlayTicket(gameId,date){
  playTicket=null;
  if(!apiBase()) return;
  const t=playTicket={id:newUuid(),ok:false};
  let wait=1500;
  const again=()=>{ setTimeout(send,wait); wait=Math.min(20000,wait*2); };
  const send=()=>{
    if(t!==playTicket||t.ok) return;
    if(CLOUD.mode!=='rest'||!REST_CLOUD.getToken()||navigator.onLine===false) return again();
    REST_CLOUD.req('/v1/play/start',{method:'POST',timeoutMs:8000,body:{playId:t.id,gameId,playDate:date}})
      .then(()=>{ t.ok=true; },e=>{ if(e&&e.status>=400&&e.status<500&&e.status!==429) return; again(); });
  };
  send();
}
/* the play is over: its ticket (or null), and no more tries to open it */
function takePlayTicket(){ const t=playTicket; playTicket=null; return t; }

/* Unified cloud adapter: prefers REST_CLOUD when API URL is configured, else falls back to window.claude.use(...) */
const CLOUD={
  db:null,
  mode:null,
  rest:REST_CLOUD,
  /* resolves {db,id} when this viewer has a cloud and a player id, else null */
  async init(){
    if(apiBase()){
      const r=await REST_CLOUD.init();
      if(r){ this.db=REST_CLOUD; this.mode='rest'; return r; }
      return null;
    }
    if(!(window.claude&&window.claude.use)) return null;
    const [u,db]=await Promise.all([window.claude.use('user'),window.claude.use('db')]);
    if(!u||!db) return null;
    let id=null; try{ id=await u.id(); }catch(e){}
    if(!id) return null;
    this.db=db; this.mode='claude'; return {db,id};
  },
  /* reads give {exists, data, cached}; cached means "maybe stale", so a missing doc then proves nothing */
  async read(path){ const s=await this.db.doc(path).get();
    return {exists:!!s.exists, data:s.exists?(s.data()||{}):null, cached:!!(s.metadata&&s.metadata.fromCache)}; },
  getPlayer(id){ return this.read('players/'+id); },
  setPlayer(id,doc){ return this.db.doc('players/'+id).set(doc); },
  getSave(id){ return this.read('data/users/'+id+'/progress'); },
  setSave(id,doc){ return this.db.doc('data/users/'+id+'/progress').set(doc); },
  /* top n players by points; onRows(rows, live) — live is false while showing a cached copy. Returns stop(). */
  watchTop(n,onRows,onErr,scopeOpt){
    if(this.mode==='rest') return REST_CLOUD.watchTop(n,onRows,onErr,scopeOpt);
    return this.db.collection('players').orderBy('points','desc').limit(n).onSnapshot(s=>{
      onRows(s.docs.filter(d=>d.exists).map(d=>Object.assign({},d.data()||{},{id:d.id})), !(s.metadata&&s.metadata.fromCache));
    }, e=>onErr(String((e&&e.code)||'error')));
  },
  remove(id){
    if(this.mode==='rest') return REST_CLOUD.remove();
    return Promise.all(['players/'+id,'data/users/'+id+'/progress'].map(p=>this.db.doc(p).delete().catch(()=>{})));
  }
};

/* globals other views read: DBNS (truthy once the cloud is reachable), UID (this player's id), syncBlocked (the
   leaderboard refuses our writes: guest), the leaderboard rows/state, lbMe (exact caller rank), and dbTried */
let DBNS=null, UID=null, syncBlocked=false, lbUnsub=null, lbRows=null, lbMe=null, lbErr=null, lbLoaded=false, lbLive=false, dbTried=false;
let lbScope='global';
let lbSlowT=null;
/* sync bookkeeping: pulled = remote state was read (writing before that could overwrite another device's progress);
   dirty = local changes not yet written; saveOff = the private save is refused, so only players/ is used */
let pulled=false, dirty=false, busy=false, again=false, wiping=false, saveOff=false, onBoard=false, syncErr=false;
let syncT=null, retryT=null, retryMs=0, lastP='', lastS='';

function playerDoc(){ return {name:S.name,flag:S.flag,avatar:S.avatar,premium:!!S.premium,coins:S.coins,owned:S.owned,
  points:S.points,best:S.best,xp:S.xp,iq:S.iq,solved:S.solved,streakN:S.streakN,streakLast:S.streakLast,updated:S.updated}; }
/* everything worth keeping across devices; device-only bits (prefs, syncedAt, diff, syncQueue) stay out */
function saveDoc(){ return {v:1,name:S.name,flag:S.flag,avatar:S.avatar,premium:!!S.premium,premiumPlan:S.premiumPlan||null,coins:S.coins,
  owned:S.owned,points:S.points,best:S.best,xp:S.xp,intelPerf:S.intelPerf,replays:S.replays,solved:S.solved,streakN:S.streakN,streakLast:S.streakLast,
  today:S.today,days:S.days,time:S.time,hist:S.hist,selfEval:S.selfEval,updated:S.updated}; }

/* enqueue an offline-first idempotent event (consumed by REST_CLOUD.flush; kept locally in S.syncQueue, max 500) */
function queueSyncEvent(type,payload){
  if(!S.syncQueue||!Array.isArray(S.syncQueue)) S.syncQueue=[];
  const p=payload||{};
  const now=Date.now();
  const idempotencyKey=now.toString(36)+'-'+Math.random().toString(36).slice(2,10);
  /* coalesce rapid redundant events (avatar/profile edits, repeated time_logged on same date) to prevent sync storms */
  const last=S.syncQueue.length?S.syncQueue[S.syncQueue.length-1]:null;
  if(type==='profile_updated'&&last&&last.type==='profile_updated'){
    last.idempotencyKey=idempotencyKey;
    last.payload=Object.assign({},last.payload,p);
    last.occurredAt=now;
  } else if(type==='time_logged'&&last&&last.type==='time_logged'&&last.payload&&last.payload.playDate===p.playDate){
    last.idempotencyKey=idempotencyKey;
    last.payload={playDate:p.playDate,seconds:Math.min(7200,(Number(last.payload.seconds)||0)+(Number(p.seconds)||0))};
    last.occurredAt=now;
  } else {
    S.syncQueue.push({idempotencyKey,type,payload:p,occurredAt:now});
    if(S.syncQueue.length>500) S.syncQueue=S.syncQueue.slice(-500);
  }
  storeLocal();
  syncUp();
  return idempotencyKey;
}

/* save who the player is ({displayName, countryFlag, gender, avatar}, any of them) and wait for the server's answer, so a
   name it refuses can be fixed on the spot (throws {message}). Without a connection it is kept here and sent later. */
const NAME_NO='That name can’t be used. Try another one.';
async function saveProfile(p){
  let sent=false;
  if(CLOUD.mode==='rest'&&UID&&navigator.onLine!==false){
    let res=null;
    try{ res=await inTime(REST_CLOUD.flush([{idempotencyKey:newUuid(),type:'profile_updated',payload:p,occurredAt:Date.now()}]),10000); }catch(e){}
    const no=res&&(res.rejected||[])[0];
    if(no) throw {message:no.reason==='invalid_display_name'?NAME_NO:'That didn’t save. Please try again.'};
    sent=!!res;
  }
  if(p.displayName) S.name=p.displayName;
  if(p.countryFlag) S.flag=p.countryFlag;
  if(p.gender) S.gender=p.gender;
  if(p.avatar) S.avatar=cleanAvatar(p.avatar);
  S.updated=Date.now(); save();
  if(!sent) queueSyncEvent('profile_updated',p);
}

/* apply server-authoritative REST bootstrap or sync response into S */
function applyServerState(res){
  if(!res||typeof res!=='object') return;
  const p=(res.profile&&typeof res.profile==='object')?res.profile:{};
  const u=(res.user&&typeof res.user==='object')?res.user:{};
  const firstDef=(...vals)=>{ for(let i=0;i<vals.length;i++){ if(vals[i]!==undefined&&vals[i]!==null) return vals[i]; } return undefined; };

  const uid=firstDef(res.userId,res.user_id,u.id,p.user_id);
  if(uid&&!UID) UID=String(uid);

  const authProvider=firstDef(res.authProvider,res.auth_provider,u.authProvider,u.auth_provider,p.authProvider,p.auth_provider);
  if(typeof authProvider==='string'&&authProvider){
    const authEmail=firstDef(res.email,u.email,p.email);
    S.account={provider:authProvider,email:(typeof authEmail==='string'&&authEmail)?authEmail:null};
  }

  const name=firstDef(p.display_name,p.displayName,res.display_name,res.displayName,res.name);
  if(typeof name==='string'&&name.trim()) S.name=name.trim().slice(0,16);

  const flag=firstDef(p.country_flag,p.countryFlag,res.country_flag,res.countryFlag,res.flag);
  if(typeof flag==='string'&&flag) S.flag=flag;

  if(p.gender!==undefined) S.gender=['female','male','unsaid'].includes(p.gender)?p.gender:null;

  const av=firstDef(p.avatar_json,p.avatar,res.avatar_json,res.avatar);
  if(av&&typeof av==='object') S.avatar=migrateAvatar(av);

  const coins=firstDef(res.coins,res.coin_balance,u.coins,u.coin_balance,p.coins);
  if(coins!==undefined&&isFinite(Number(coins))) S.coins=Math.max(0,Math.round(Number(coins)));

  const isPlus=firstDef(res.is_plus,res.isPlus,res.premium,p.is_plus,p.isPlus,p.premium);
  if(isPlus!==undefined) S.premium=!!isPlus;

  S.isTester=res.isTester===true;
  if(p.rankPoints!==undefined&&isFinite(Number(p.rankPoints))) S.rankPoints=Math.max(0,Math.round(Number(p.rankPoints)));
  S.rankHidden=p.rankHidden===true;

  const plusPlan=firstDef(res.plus_plan,res.plusPlan,res.premiumPlan,p.plus_plan,p.plusPlan);
  if(plusPlan!==undefined) S.premiumPlan=plusPlan;

  const owned=firstDef(res.owned,res.cosmetics);
  if(Array.isArray(owned)){
    S.owned=Object.assign({f:[],a:[],b:[0],i:[]},S.owned);
    S.owned.i=owned.slice();
  } else if(owned&&typeof owned==='object'){
    S.owned=Object.assign({f:[],a:[],b:[0],i:[]},owned);
  }

  if(res.xp&&typeof res.xp==='object'&&!Array.isArray(res.xp)){
    const nx={};
    Object.keys(res.xp).forEach(k=>{ const v=Number(res.xp[k]); if(isFinite(v)&&v>=0) nx[k]=v; });
    S.xp=nx;
  }
  if(res.intelPerf&&typeof res.intelPerf==='object'&&!Array.isArray(res.intelPerf)){
    const np={};
    Object.keys(res.intelPerf).forEach(k=>{
      const e=res.intelPerf[k];
      if(e&&typeof e==='object'){
        const sum=e.sum!=null?e.sum:(e.weightedSum!=null?e.weightedSum:e.weighted_score_sum);
        const cnt=e.count!=null?e.count:(e.weightedCount!=null?e.weightedCount:e.weighted_score_count);
        np[k]={sum:Number(sum||0),count:Number(cnt||0)};
      }
    });
    S.intelPerf=np;
  }
  if(Array.isArray(res.intel)){
    const nx={}, np={}; let se=null;
    res.intel.forEach(row=>{
      const k=row&&(row.intel_key||row.intelKey||row.key);
      if(!k) return;
      if(row.xp!=null) nx[k]=Number(row.xp);
      if(row.weighted_score_sum!=null||row.weighted_score_count!=null||row.sum!=null){
        np[k]={
          sum:Number(row.weighted_score_sum!=null?row.weighted_score_sum:(row.sum||0)),
          count:Number(row.weighted_score_count!=null?row.weighted_score_count:(row.count||0))
        };
      }
      if(row.self_eval_score!=null||row.selfEvalScore!=null){
        se=se||{};
        se[k]=Number(row.self_eval_score!=null?row.self_eval_score:row.selfEvalScore);
      }
    });
    if(Object.keys(nx).length) S.xp=nx;
    if(Object.keys(np).length) S.intelPerf=np;
    if(se) S.selfEval=Object.assign({},S.selfEval,se);
  }

  const selfEval=firstDef(res.selfEval,res.self_eval,p.selfEval);
  if(selfEval&&typeof selfEval==='object') S.selfEval=Object.assign({},selfEval);

  if(res.days&&typeof res.days==='object'&&!Array.isArray(res.days)){
    const nd={};
    Object.keys(res.days).forEach(d=>{
      const dayObj=res.days[d];
      if(dayObj&&typeof dayObj==='object'){
        nd[d]={};
        Object.keys(dayObj).forEach(gid=>{
          const sc=Number(dayObj[gid]);
          if(isFinite(sc)){ nd[d][gid]=sc; S.best[gid]=Math.max(S.best[gid]||0,sc); }
        });
      }
    });
    S.days=nd;
  }
  const dp=res.dailyProgress||res.daily_progress;
  if(Array.isArray(dp)){
    const nd={}, nr={};
    dp.forEach(row=>{
      const d=String((row&&(row.play_date||row.playDate))||'').slice(0,10);
      const gid=row&&(row.game_id||row.gameId);
      if(!d||!gid) return;
      const sc=Number(row.best_score!=null?row.best_score:(row.score||0));
      nd[d]=nd[d]||{}; nd[d][gid]=sc;
      S.best[gid]=Math.max(S.best[gid]||0,sc);
      if(row.paid_replays!=null||row.paidReplays!=null){
        nr[d]=nr[d]||{};
        nr[d][gid]=Number(row.paid_replays!=null?row.paid_replays:row.paidReplays);
      }
    });
    S.days=nd;
    if(Object.keys(nr).length) S.replays=nr;
  }
  const replaysObj=firstDef(res.replays,res.paidReplays);
  if(replaysObj&&typeof replaysObj==='object'&&!Array.isArray(replaysObj)){
    S.replays=Object.assign({},replaysObj);
  }
  if(res.time&&typeof res.time==='object'&&!Array.isArray(res.time)){
    Object.keys(res.time).forEach(d=>{ const v=Number(res.time[d]); if(isFinite(v)&&v>=0) S.time[d]=Math.max(S.time[d]||0,v); });
  }
  if(res.hist&&typeof res.hist==='object'&&!Array.isArray(res.hist)){
    Object.keys(res.hist).forEach(gid=>{
      const h=res.hist[gid];
      if(h&&typeof h==='object') S.hist[gid]={n:Number(h.n||0),t:Number(h.t||0)};
    });
  }
  if(res.best&&typeof res.best==='object'){
    Object.keys(res.best).forEach(gid=>{ const v=Number(res.best[gid]); if(isFinite(v)) S.best[gid]=Math.max(S.best[gid]||0,v); });
  }

  const streakN=firstDef(res.streakN,res.streak_current,p.streakN,p.streak_current);
  if(streakN!==undefined&&isFinite(Number(streakN))) S.streakN=Math.max(0,Math.round(Number(streakN)));

  const streakLast=firstDef(res.streakLast,res.streak_last_date,p.streakLast,p.streak_last_date);
  if(typeof streakLast==='string') S.streakLast=streakLast.slice(0,10);

  const streakFreezes=firstDef(res.streakFreezes,res.streak_freezes,p.streakFreezes,p.streak_freezes);
  if(streakFreezes!==undefined&&isFinite(Number(streakFreezes))) S.streakFreezes=Math.max(0,Math.round(Number(streakFreezes)));

  const frozenDates=firstDef(res.frozenDates,res.frozen_dates,p.frozenDates,p.frozen_dates);
  if(Array.isArray(frozenDates)){
    S.frozenDates=frozenDates.map(d=>String(d||'').slice(0,10)).filter(Boolean);
  } else if(frozenDates&&typeof frozenDates==='object'){
    S.frozenDates=Object.assign({},frozenDates);
  }

  const points=firstDef(res.points,res.totalPoints,res.total_points,p.points,p.totalPoints,p.total_points);
  if(points!==undefined&&isFinite(Number(points))) S.points=Math.max(0,Math.round(Number(points)));

  const solved=firstDef(res.solved,res.totalSolved,res.total_solved,p.solved,p.totalSolved,p.total_solved);
  if(solved!==undefined&&isFinite(Number(solved))) S.solved=Math.max(0,Math.round(Number(solved)));

  const t=todayStr();
  if(S.days[t]&&typeof S.days[t]==='object') S.today={d:t,ids:Object.keys(S.days[t])};

  recomputeIQ();
  avStripLocked();
}

/* fold a legacy cloud doc into this device without losing progress made on either side */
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
  S.intelPerf=S.intelPerf||{};
  Object.keys(obj(r.intelPerf)).forEach(k=>{
    const rp=obj(r.intelPerf[k]), mp=S.intelPerf[k];
    if((rp.count||0)>((mp&&mp.count)||0)) S.intelPerf[k]={sum:Number(rp.sum||0),count:Number(rp.count||0)};
  });
  S.replays=S.replays||{};
  Object.keys(obj(r.replays)).forEach(d=>{ S.replays[d]=maxIn(Object.assign({},S.replays[d]),r.replays[d]); });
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

/* read remote state and merge it in; true once it is safe to write */
async function pull(){
  if(pulled) return true;
  if(!DBNS||!UID||wiping||navigator.onLine===false) return false;
  if(CLOUD.mode==='rest'){
    const reqUid=UID;
    try{
      const data=await inTime(CLOUD.rest.pull());
      if(UID!==reqUid||wiping) return false;
      applyServerState(data);
    }catch(e){
      if(UID!==reqUid) return false;
      if(e&&e.status===401){ syncBlocked=true; signInExpired(); if(cur==='live') renderView(); }
      return false;
    }
    pulled=true; S.syncedAt=Date.now(); storeLocal();
    renderHeader(); if(typeof gStage==='undefined'||gStage==='off') renderView();
    return true;
  }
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

/* flush pending REST syncQueue in small batches and reconcile server state. A slow server must never strand a long
   queue: a batch that times out is halved and sent again (events are idempotent), and the size grows back after. */
let batchMax=10;
async function flushRestQueue(opts){
  if(!Array.isArray(S.syncQueue)||!S.syncQueue.length) return true;
  const reqUid=UID;
  while(S.syncQueue.length>0){
    if(UID!==reqUid||wiping) return false;
    const batch=S.syncQueue.slice(0,batchMax);
    let res;
    try{ res=await inTime(CLOUD.rest.flush(batch,opts),32000); }
    catch(e){
      const slow=e&&(e.code==='timeout'||e.status===502||e.status===504);
      if(slow&&batch.length>1&&UID===reqUid&&!wiping){ batchMax=Math.max(1,batch.length>>1); continue; }
      throw e;
    }
    batchMax=Math.min(10,batchMax+1);
    if(UID!==reqUid||wiping) return false;
    const extractKeys=arr=>Array.isArray(arr)?arr.map(x=>typeof x==='string'?x:(x&&(x.id||x.idempotencyKey)||(x&&typeof x.index==='number'&&batch[x.index]?batch[x.index].idempotencyKey:null))).filter(Boolean):[];
    const keys=extractKeys(res&&res.processedKeys).concat(extractKeys(res&&res.acceptedKeys),extractKeys(res&&res.processed));
    const dupes=extractKeys(res&&res.duplicateKeys);
    const rejected=extractKeys(res&&res.rejected);
    const doneSet=new Set((keys.length||rejected.length)?keys.concat(dupes,rejected):batch.map(ev=>ev.idempotencyKey));
    if(res&&Array.isArray(res.rejected)&&res.rejected.some(r=>r&&r.reason==='invalid_display_name')) toast(NAME_NO);
    const beforeLen=S.syncQueue.length;
    S.syncQueue=S.syncQueue.filter(ev=>!doneSet.has(ev.idempotencyKey));
    const serverState=res&&(res.state||res.bootstrap||((res.coins!=null||res.points!=null||res.xp||res.days||res.profile)?res:null));
    /* mid-queue the server has only seen part of the plays: taking its totals now would show points going backwards */
    if(serverState&&!S.syncQueue.length) applyServerState(serverState);
    storeLocal();
    if(S.syncQueue.length===beforeLen) return false;
  }
  return true;
}

/* write what changed; called after a short pause in changes, or at once when the page is being left */
async function flush(opts){
  clearTimeout(syncT); clearTimeout(retryT);
  if(wiping||!DBNS||!UID) return;
  if(busy){ again=true; return; }
  busy=true; again=false;
  let failed=false, stopRetry=false, retryAfterMs=0;
  if(CLOUD.mode==='rest'){
    if(navigator.onLine===false){
      failed=true;
    } else {
      const hadQueue=Array.isArray(S.syncQueue)&&S.syncQueue.length>0;
      if(!hadQueue&&pulled){
        dirty=false;
      } else {
        try{
          /* flush queued offline events before bootstrap pull so local plays are reconciled server-side first */
          if(hadQueue){
            const ok=await flushRestQueue(opts);
            if(!ok) failed=true;
          }
          if(!failed&&!pulled){
            if(!(await pull())) failed=true;
          } else if(!failed&&hadQueue){
            dirty=false; S.syncedAt=Date.now(); storeLocal();
            if(cur==='live'&&lbUnsub&&lbUnsub.poke) lbUnsub.poke(true);
            renderHeader(); if(typeof gStage==='undefined'||gStage==='off') renderView();
          }
        }catch(e){
          if(e&&(e.status===401||e.status===403)){ syncBlocked=true; stopRetry=true; if(e.status===401) signInExpired(); if(cur==='live') renderView(); }
          if(e&&e.retryAfterMs) retryAfterMs=e.retryAfterMs;
          failed=true;
        }
      }
    }
  } else {
    if(!(await pull())) failed=true;
    else if(dirty){
      dirty=false;
      if(!saveOff){ const d=saveDoc(), j=JSON.stringify(d);
        if(j!==lastS){ try{ await inTime(CLOUD.setSave(UID,d)); lastS=j; }catch(e){ if(refused(e)) saveOff=true; else failed=true; } } }
      /* the leaderboard row appears with the first solve, not for every visitor */
      if(!syncBlocked&&(onBoard||S.solved>0)){ const d=playerDoc(), j=JSON.stringify(d);
        if(j!==lastP){ try{ await inTime(CLOUD.setPlayer(UID,d)); lastP=j; onBoard=true; }
          catch(e){ if(refused(e)){ syncBlocked=true; stopRetry=true; if(cur==='live') renderView(); } else failed=true; } } }
      if(failed) dirty=true; else { S.syncedAt=Date.now(); storeLocal(); }
    }
  }
  busy=false; syncErr=failed;
  if(failed&&!stopRetry){
    const nextBase=Math.min(120000,(retryMs||4000)*2);
    retryMs=nextBase;
    const waitMs=Math.max(retryAfterMs,Math.round(nextBase*(0.75+Math.random()*0.5)));
    retryT=setTimeout(flush,waitMs);
  }
  else { retryMs=0; if(again&&!stopRetry) flush(); }
}
/* every save() lands here: mark dirty and write once changes settle (at once if the page is going away) */
function syncUp(){ dirty=true; if(!DBNS||!UID||wiping) return; clearTimeout(syncT);
  if(document.hidden) flush({keepalive:true}); else syncT=setTimeout(flush,1200); }
window.addEventListener('online',()=>{
  if(apiBase()&&!DBNS&&!wiping){ initSync(); return; }
  flush(); if(cur==='live'){ if(lbUnsub&&lbUnsub.poke) lbUnsub.poke(false); renderView(); }
});
window.addEventListener('offline',()=>{ if(cur==='live') renderView(); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(dirty||(S.syncQueue&&S.syncQueue.length)) flush({keepalive:true}); } else if(!pulled||dirty||(S.syncQueue&&S.syncQueue.length)) flush(); });
window.addEventListener('pagehide',()=>{ if(dirty||(S.syncQueue&&S.syncQueue.length)) flush({keepalive:true}); });

/* for the Profile settings card */
function syncState(){
  const last=S.syncedAt||null;
  if(S.prefs.needSignIn) return {status:'signin',last};
  if(!dbTried) return {status:'connecting',last};
  if(!DBNS||!UID||(syncBlocked&&saveOff)) return {status:'guest',last};
  if(navigator.onLine===false||!pulled&&!busy) return {status:'offline',last};
  if(busy) return {status:'syncing',last};
  const hasQueued=CLOUD.mode==='rest'&&Array.isArray(S.syncQueue)&&S.syncQueue.length>0;
  return {status:syncErr?'error':(dirty||hasQueued)?'syncing':'synced',last};
}
/* delete the account on the server first; only when that worked is this device wiped. Throws when it did not. */
async function deleteMyData(){
  wiping=true; clearTimeout(syncT); clearTimeout(retryT); clearTimeout(lbSlowT);
  if(apiBase()){
    try{ await REST_CLOUD.remove(); }
    catch(e){ wiping=false; syncUp(); throw e; }
  } else if(DBNS&&UID){ try{ await inTime(CLOUD.remove(UID),8000); }catch(e){} }
  if(lbUnsub){ try{ lbUnsub(); }catch(e){} lbUnsub=null; }
  lockSave();
  try{ localStorage.removeItem('brainbow'); localStorage.removeItem('brainbow_token'); localStorage.removeItem('brainbow_uid'); }catch(e){}
  location.reload();
}

function startLB(){
  if(lbUnsub||!DBNS) return;
  if(CLOUD.mode==='rest'&&cur!=='live') return; /* don't poll leaderboard until user actually opens Ranks */
  clearTimeout(lbSlowT);
  lbSlowT=setTimeout(()=>{ if(!lbLoaded){ lbErr='slow'; if(cur==='live')renderView(); } },10000);
  try{
    lbUnsub=CLOUD.watchTop(100,(rows,live)=>{
      lbLoaded=true; lbErr=null; lbLive=live; clearTimeout(lbSlowT); lbRows=rows;
      if(cur==='live')renderView();
    }, code=>{ lbErr=code; lbLive=false; clearTimeout(lbSlowT); if(cur==='live')renderView(); }, lbScope);
  }catch(e){ lbErr='error'; clearTimeout(lbSlowT); }
}
function onEnterLeaderboard(){
  if(!DBNS) return;
  if(!lbUnsub) startLB();
  else if(lbUnsub.poke) lbUnsub.poke(!lbLoaded);
}
function onLeaveLeaderboard(){
  clearTimeout(lbSlowT);
  if(lbUnsub&&lbUnsub.pause) lbUnsub.pause();
}
function setLeaderboardScope(nextScope){
  if(!['global','country','weekly'].includes(nextScope)) return;
  if(nextScope===lbScope) return;
  lbScope=nextScope;
  if(CLOUD.mode==='rest'&&DBNS){
    clearTimeout(lbSlowT);
    if(lbUnsub){ try{ lbUnsub(); }catch(e){} lbUnsub=null; }
    lbLoaded=false; lbRows=null; lbMe=null; lbErr=null;
    startLB();
  } else if(typeof renderView==='function'){
    renderView();
  }
}
async function initSync(){
  if(apiBase()&&navigator.onLine!==false) REST_CLOUD.getAuthConfig().then(()=>{ if(cur==='profile'&&typeof avEdit!=='undefined'&&!avEdit) renderView(); });
  /* no player yet (first visit), or one who must sign in again: never make a new guest behind their back */
  if(apiBase()&&!REST_CLOUD.getToken()&&(!S.prefs.seenAuth||S.prefs.needSignIn)){
    dbTried=true;
    return;
  }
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
