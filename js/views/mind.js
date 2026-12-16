'use strict';
/* --- mind --- */
function pol(cx,cy,r,a){ a=a*Math.PI/180; return [cx+r*Math.cos(a), cy+r*Math.sin(a)]; }
function sectorPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+cx+' '+cy+' L'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' Z'; }
function arcPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1); }
function wheelSVG(){
  const perf=perfByType(), self=S.selfEval;
  const cx=200,cy=180,R=100; let s='';
  [0.25,0.5,0.75,1].forEach(f=>{ s+='<circle cx="'+cx+'" cy="'+cy+'" r="'+(R*f)+'" fill="none" stroke="var(--line)" stroke-width="1"/>'; });
  IORDER.forEach((k,i)=>{
    const a0=-90+i*45+2, a1=-90+(i+1)*45-2, mid=(a0+a1)/2, col=INTEL[k].c;
    s+='<path d="'+arcPath(cx,cy,R+3,a0,a1)+'" fill="none" stroke="'+col+'" stroke-width="2" opacity=".5"/>';
    if(perf[k]!=null){ const r=10+(R-10)*perf[k]/100; s+='<path class="wsec" d="'+sectorPath(cx,cy,r,a0,a1)+'" fill="'+col+'" opacity=".82"/>'; }
    /* the dashed self-rating arc sits under a solid mask arc (a little longer, to cover the round caps): moving the mask's
       dash offset draws the dashed line in (js/motion.js); at rest the offset is 0 and the arc shows whole */
    if(self && self[k]!=null){ const r=10+(R-10)*self[k]/100;
      s+='<mask id="wmask'+i+'" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="372"><path class="wdraw" d="'+arcPath(cx,cy,r,a0-4,a1+4)+'" pathLength="1" stroke-dasharray="1 1" fill="none" stroke="#fff" stroke-width="8"/></mask>'+
        '<path d="'+arcPath(cx,cy,r,a0,a1)+'" mask="url(#wmask'+i+')" fill="none" stroke="'+col+'" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/>'; }
    const lp=pol(cx,cy,R+16,mid); const c=Math.cos(mid*Math.PI/180);
    const anchor=c>0.3?'start':(c<-0.3?'end':'middle'); const dy=Math.sin(mid*Math.PI/180)>0?8:0;
    s+='<text x="'+lp[0].toFixed(0)+'" y="'+(lp[1]+dy).toFixed(0)+'" text-anchor="'+anchor+'" font-size="11" font-weight="600" fill="var(--ink)">'+INTEL[k].n+
       '<tspan x="'+lp[0].toFixed(0)+'" dy="12" font-size="9.5" font-weight="400" fill="var(--mut)">'+INTEL[k].s+'</tspan></text>';
  });
  s+='<circle cx="'+cx+'" cy="'+cy+'" r="24" fill="var(--card)" stroke="var(--line)"/>'+
     '<text x="'+cx+'" y="'+(cy+1)+'" text-anchor="middle" font-size="15" font-weight="800" font-family="Outfit" fill="var(--ink)">'+S.iq+'</text>'+
     '<text x="'+cx+'" y="'+(cy+13)+'" text-anchor="middle" font-size="7.5" fill="var(--mut)">SCORE</text>';
  return '<svg viewBox="0 0 400 372" role="img" aria-label="Intelligence wheel: performance and self-rating per intelligence type" style="width:100%;max-width:430px;display:block;margin:0 auto">'+s+'</svg>';
}
/* games that train intelligence k: ones aimed at it first, then ones that train it partly */
function intelGames(k){
  const main=GAMES.filter(g=>g.intel===k), side=GAMES.filter(g=>g.intel!==k&&g.w&&g.w[k]).sort((a,b)=>b.w[k]-a.w[k]);
  return main.map(g=>({g,part:false})).concat(side.map(g=>({g,part:true})));
}
/* the game to train k with next: one aimed at it that you haven't finished today, else any aimed at it */
function trainPick(k){ const done=dayDone(todayStr()), main=GAMES.filter(g=>g.intel===k);
  return main.find(g=>done[g.id]==null)||main[0]; }
function vMind(){
  const perf=perfByType(); const played=Object.keys(perf).length;
  const rows = IORDER.map(k=>{
    const t=trainPick(k), pv=perf[k], sv=S.selfEval?S.selfEval[k]:null, xp=Math.round(S.xp[k]||0);
    const chips=intelGames(k).map(({g,part})=>'<button class="igchip'+(part?' part':'')+'" style="--c:'+g.c+'" data-act="open" data-g="'+g.id+'" title="'+esc(g.name+(part?' — partly trains this':''))+'">'+glyphSVG(g.id)+esc(g.name)+(part?'<small>+</small>':'')+'</button>').join('');
    return '<div class="irow"><div class="trow"><span class="idot" style="background:'+INTEL[k].c+';width:10px;height:10px;flex:none"></span>'+
      '<div style="width:118px;flex:none"><div style="font-weight:600;font-size:13.5px">'+INTEL[k].n+'</div><div class="muted" style="font-size:11px">'+INTEL[k].s+'</div></div>'+
      '<div class="tbar"><i data-v="'+((pv||0)/100)+'" style="width:100%;transform:scaleX('+((pv||0)/100)+');transform-origin:0 50%;background:'+INTEL[k].c+'"></i>'+(sv!=null?'<span class="selfdot" style="left:'+sv+'%"></span>':'')+'</div>'+
      '<span class="num small" style="width:30px;text-align:right" title="'+xp+' points">'+(pv!=null?pv:'–')+'</span>'+
      (t?'<button class="btn sm" data-act="open" data-g="'+t.id+'" aria-label="Train '+esc(INTEL[k].n)+' with '+esc(t.name)+'">Train</button>':'')+'</div>'+
      '<div class="igames">'+chips+'</div></div>';
  }).join('');
  const weakest = (()=>{ if(!played) return null; return IORDER.reduce((a,b)=>(perf[a]||0)<=(perf[b]||0)?a:b); })();
  const wg=weakest&&trainPick(weakest);
  return '<div class="todaybar"><div><div class="eyebrow">Multiple-intelligences profile</div><div class="vtitle">Your mind</div></div></div>'+
    '<div class="card iqcard"><div><div class="iqnum num">'+S.iq+'</div><div class="muted small">MIND SCORE</div></div>'+
    '<div><span class="chip" style="font-size:13px">'+tier(S.iq)+'</span><div class="muted small" style="margin-top:6px">'+(played?('You’ve trained '+played+' of 8 intelligences. Every puzzle you finish adds points to the ones it trains — higher scores and harder days add more.'):'Play any puzzle to start earning points. Each one trains one or more of the 8 intelligences.')+'</div></div></div>'+
    '<div class="card" style="margin-top:12px">'+wheelSVG()+
    '<div class="legend"><span class="lgd"><span class="f"></span>Earned from play</span><span class="lgd"><span class="d"></span>Self-rating</span></div>'+
    '<div style="text-align:center;margin-top:12px"><button class="btn primary" data-act="quiz">'+(S.selfEval?'Retake self-evaluation':'Take the self-evaluation')+'</button></div></div>'+
    (wg?'<div class="card" style="margin-top:12px"><b>Grow your '+INTEL[weakest].n.toLowerCase()+' side.</b> <span class="muted">It’s your lowest right now — a round of '+esc(wg.name)+' would raise it.</span> <button class="btn sm" data-act="open" data-g="'+wg.id+'" style="margin-top:8px">Play '+esc(wg.name)+'</button></div>':'')+
    '<div class="secthead">The eight intelligences</div><p class="muted small" style="margin:-4px 2px 8px">Levels rise fast at first, then slower, so keep a mix going. The mind score averages all eight. Games marked + train that side partly.</p>'+
    '<div class="card" style="padding:6px 14px">'+rows+'</div>';
}
