'use strict';
/* ---------- state ---------- */
const DEF = ()=>({v:1,name:'Player',flag:'🌐',avatar:{bg:0,face:'🙂',acc:'—'},coins:20,points:0,iq:100,
  owned:{f:['🙂'],a:['—'],b:[0]},premium:false,best:{},solved:0,streakN:0,streakLast:'',
  today:{d:'',ids:[]},selfEval:null,updated:0,diff:1});
let S = DEF();
try{ const raw=localStorage.getItem('brainbow'); if(raw){ const p=JSON.parse(raw); S=Object.assign(DEF(),p); S.avatar=Object.assign({bg:0,face:'🙂',acc:'—'},p.avatar); S.owned=Object.assign({f:['🙂'],a:['—'],b:[0]},p.owned); S.today=Object.assign({d:'',ids:[]},p.today);} }catch(e){}
function diffLv(){ return Math.max(0,Math.min(4,S.diff|0)); }
function save(){ try{ localStorage.setItem('brainbow', JSON.stringify(S)); }catch(e){} }
const todayStr = ()=> new Date().toISOString().slice(0,10);
function freshToday(){ const t=todayStr(); if(S.today.d!==t){ S.today={d:t,ids:[]}; } return S.today; }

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
