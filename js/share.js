'use strict';
/* ---------- spoiler-free viral share cards ---------- */
const SHARE_SQUARES={
  linguistic:'🟥',
  interpersonal:'🟧',
  naturalistic:'🟩',
  spatial:'🟦',
  kinaesthetic:'🩵',
  logical:'🟪',
  intrapersonal:'🟣',
  musical:'🩷'
};
const SHARE_UNLIT='⬜';
const SHARE_MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function shareDateLabel(dateStr){
  const d=dateStr||(typeof playDate!=='undefined'&&playDate)||(typeof todayStr==='function'?todayStr():'');
  const p=String(d).split('-').map(Number);
  if(p.length===3&&p[1]>=1&&p[1]<=12&&p[2]>=1&&p[2]<=31){
    return SHARE_MONTHS[p[1]-1]+' '+p[2];
  }
  return d||'Today';
}

function shareTimeLabel(secs){
  if(typeof fmtT==='function') return fmtT(secs);
  const s=Math.max(0,Math.floor(Number(secs)||0));
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

function shareSpectrumBar(dateStr){
  const d=dateStr||(typeof playDate!=='undefined'&&playDate)||(typeof todayStr==='function'?todayStr():'');
  const done=typeof dayDone==='function'?dayDone(d):((typeof S!=='undefined'&&S&&S.days&&S.days[d])||{});
  const trained={};
  if(typeof GAMES!=='undefined'&&Array.isArray(GAMES)){
    GAMES.forEach(x=>{ if(done[x.id]!=null) trained[x.intel]=true; });
  }
  const order=(typeof PLAYABLE!=='undefined'&&Array.isArray(PLAYABLE))?PLAYABLE:Object.keys(SHARE_SQUARES);
  let bar='', count=0;
  order.forEach(k=>{
    if(trained[k]){ bar+=(SHARE_SQUARES[k]||SHARE_UNLIT); count++; }
    else bar+=SHARE_UNLIT;
  });
  return {bar,count,of:order.length};
}

function buildPuzzleShareText(R,g,dateStr){
  const res=R||(typeof window!=='undefined'&&window._lastResult)||null;
  const game=g||(typeof curGame!=='undefined'&&curGame)||(res&&res.gameId&&typeof GAMES!=='undefined'?GAMES.find(x=>x.id===res.gameId):null);
  const d=dateStr||(res&&res.date)||(typeof playDate!=='undefined'&&playDate)||(typeof todayStr==='function'?todayStr():'');
  const score=Math.max(0,Math.min(100,Math.round(Number(res&&res.score)||0)));
  const st=score>=90?3:score>=60?2:1;
  const stars='★'.repeat(st)+'☆'.repeat(3-st);
  const lv=(res&&res.diff!=null)?res.diff
    :(game&&typeof dayDiff==='function'?dayDiff(d,game.id):(typeof diffLv==='function'?diffLv():1));
  const diffName=(typeof DIFFS!=='undefined'&&DIFFS[lv])?DIFFS[lv].n:'Medium';
  const secs=(res&&res.secs!=null)?res.secs:0;
  const spec=shareSpectrumBar(d);
  const name=game?game.name:'Puzzle';
  return [
    'Brainbow · '+shareDateLabel(d),
    name+' · '+diffName,
    stars+' '+score+'/100 · '+shareTimeLabel(secs),
    spec.bar+' '+spec.count+'/'+spec.of+' spectrum'
  ].join('\n');
}

function buildDailyShareText(dateStr){
  const d=dateStr||(typeof playDate!=='undefined'&&playDate)||(typeof todayStr==='function'?todayStr():'');
  const done=typeof dayDone==='function'?dayDone(d):((typeof S!=='undefined'&&S&&S.days&&S.days[d])||{});
  const list=(typeof GAMES!=='undefined'&&Array.isArray(GAMES))?GAMES:[];
  const solvedCount=list.filter(x=>done[x.id]!=null).length;
  const goldStars=list.reduce((a,x)=>{
    const sc=done[x.id];
    return a+(sc==null?0:(sc>=90?3:sc>=60?2:1));
  },0);
  const spec=shareSpectrumBar(d);
  const mind=(typeof S!=='undefined'&&S&&S.iq!=null)?S.iq:70;
  const streak=(typeof S!=='undefined'&&S&&S.streakN!=null)?S.streakN:0;
  return [
    'Brainbow · '+shareDateLabel(d),
    'Daily Spectrum: '+spec.count+'/'+spec.of+' · '+solvedCount+'/'+list.length+' solved',
    '★ '+goldStars+' gold '+(goldStars===1?'star':'stars')+' · Mind '+mind+' · Streak '+streak,
    spec.bar
  ].join('\n');
}

async function dispatchShare(text){
  if(typeof sfx==='function') sfx('tap');
  if(typeof NATIVE!=='undefined'&&NATIVE&&typeof NATIVE.share==='function'){
    return NATIVE.share({title:'Brainbow',text});
  }
  if(typeof navigator!=='undefined'&&typeof navigator.share==='function'){
    try{
      await navigator.share({title:'Brainbow',text});
      return {ok:true,method:'web'};
    }catch(e){
      if(e&&e.name==='AbortError') return {ok:false,cancelled:true};
    }
  }
  try{
    if(typeof navigator!=='undefined'&&navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
      await navigator.clipboard.writeText(text);
      if(typeof toast==='function') toast('Copied to clipboard');
      return {ok:true,method:'clipboard'};
    }
  }catch(e){}
  try{
    if(typeof document!=='undefined'&&document.body){
      const ta=document.createElement('textarea');
      ta.value=text;
      ta.setAttribute('readonly','');
      ta.style.position='fixed';
      ta.style.opacity='0';
      document.body.appendChild(ta);
      ta.select();
      const ok=document.execCommand&&document.execCommand('copy');
      document.body.removeChild(ta);
      if(ok){
        if(typeof toast==='function') toast('Copied to clipboard');
        return {ok:true,method:'clipboard'};
      }
    }
  }catch(e){}
  if(typeof toast==='function') toast('Could not share right now');
  return {ok:false,method:'none'};
}

function shareResult(R,g,dateStr){
  return dispatchShare(buildPuzzleShareText(R,g,dateStr));
}

function shareDaily(dateStr){
  return dispatchShare(buildDailyShareText(dateStr));
}

if(typeof onAct==='function'){
  onAct({
    shareresult:()=>shareResult(),
    sharedaily:()=>shareDaily()
  });
}
