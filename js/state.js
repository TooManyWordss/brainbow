'use strict';
/* ---------- state ---------- */
const DEF = ()=>({v:1,name:'Player',flag:'🌐',avatar:AV_DEFAULT(),coins:20,points:0,iq:100,
  owned:{f:[],a:[],b:[0],i:[]},premium:false,best:{},solved:0,streakN:0,streakLast:'',
  today:{d:'',ids:[]},days:{},time:{},selfEval:null,updated:0,diff:1,hist:{}});
let S = DEF();
try{ const raw=localStorage.getItem('brainbow'); if(raw){ const p=JSON.parse(raw); S=Object.assign(DEF(),p); S.avatar=migrateAvatar(p.avatar); S.owned=Object.assign({f:[],a:[],b:[0],i:[]},p.owned); S.today=Object.assign({d:'',ids:[]},p.today); S.days=Object.assign({},p.days); S.time=Object.assign({},p.time); S.hist=Object.assign({},p.hist);} }catch(e){}
/* each game gets its own difficulty for each day, picked at random but fixed for that day */
function hashStr(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } h^=h>>>13; h=Math.imul(h,2246822507); return (h^h>>>16)>>>0; }
const dayDiff=(date,id)=>hashStr(date+'#'+id)%5;
let curDiff=1;
function diffLv(){ return curDiff; }
function save(){ try{ localStorage.setItem('brainbow', JSON.stringify(S)); }catch(e){} }
/* dates are local calendar days, written YYYY-MM-DD */
const dayStr = d=> d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const todayStr = ()=> dayStr(new Date());
const parseDay = s=>{ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (s,n)=>{ const d=parseDay(s); d.setDate(d.getDate()+n); return dayStr(d); };
const addMonths = (s,n)=>{ const d=parseDay(s), day=d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+n);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate())); return dayStr(d); };
/* which day's puzzles are showing: today, or a past day picked from the archive */
let playDate = todayStr();
const isToday = ()=> playDate===todayStr();
function freshToday(){ const t=todayStr(); if(S.today.d!==t){ S.today={d:t,ids:[]}; } return S.today; }
/* scores per day: S.days['2026-12-05'] = {ripple:84, ...} */
function dayDone(d){ return S.days[d]||{}; }
/* minutes spent playing on a calendar day (older saves without timing count ~2 min per solve) */
function dayMinutes(d){ const t=S.time[d]; return t!=null?t/60:Object.keys(dayDone(d)).length*2; }
/* old saves only knew today's list */
if(S.today.d && S.today.ids.length && !S.days[S.today.d]){ S.days[S.today.d]={}; S.today.ids.forEach(id=>{ S.days[S.today.d][id]=S.best[id]||0; }); }

function perfByType(){
  const m={};
  GAMES.forEach(g=>{ const b=S.best[g.id]; if(b!=null){ (m[g.intel]=m[g.intel]||[]).push(b); } });
  const out={}; Object.keys(m).forEach(k=> out[k]=Math.round(m[k].reduce((a,b)=>a+b,0)/m[k].length));
  return out;
}
function recomputeIQ(){
  const p=perfByType(); const ks=Object.keys(p);
  S.iq = ks.length ? Math.round(70 + (ks.reduce((a,k)=>a+p[k],0)/ks.length)*0.6) : 100;
}
function tier(iq){ return iq>=126?'Full Spectrum':iq>=116?'Prism':iq>=100?'Glow':'Spark'; }

/* items bought before the 3D avatars carry over: old hats and backgrounds */
(function(){ const o=S.owned; o.i=o.i||[];
  (o.a||[]).forEach(e=>{ const k=OLD_ACC[e]; if(k&&!o.i.includes('hat:'+k)) o.i.push('hat:'+k); });
  (o.f||[]).forEach(e=>{ const k=e==='😎'?'sun':e==='🤓'?'round':null; if(k&&!o.i.includes('glasses:'+k)) o.i.push('glasses:'+k); });
  (o.b||[]).forEach(b=>{ if(b&&!o.i.includes('bg:'+b)) o.i.push('bg:'+b); });
  if(S.avatar.hat!=='none'&&!o.i.includes('hat:'+S.avatar.hat)) o.i.push('hat:'+S.avatar.hat);
})();
/* price of an avatar option, and whether this player may wear it */
function avPrice(f,v){ if(f==='bg') return Number(v)===0?0:BG_PRICE; const L=AVD[f]; const it=L&&Array.isArray(L[0])&&L.find(x=>x[0]===v); return it&&it[2]||0; }
function avOwned(f,v){ return S.premium||avPrice(f,v)===0||S.owned.i.includes(f+':'+v); }
