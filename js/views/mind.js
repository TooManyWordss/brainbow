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
    if(perf[k]!=null){ const r=10+(R-10)*perf[k]/100; s+='<path d="'+sectorPath(cx,cy,r,a0,a1)+'" fill="'+col+'" opacity=".82"/>'; }
    if(self && self[k]!=null){ const r=10+(R-10)*self[k]/100; s+='<path d="'+arcPath(cx,cy,r,a0,a1)+'" fill="none" stroke="'+col+'" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round"/>'; }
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
function vMind(){
  const perf=perfByType(); const played=Object.keys(perf).length;
  const rows = IORDER.map(k=>{
    const games=GAMES.filter(g=>g.intel===k);
    const train = games.length? '<button class="btn sm" data-act="open" data-g="'+games[0].id+'">Train</button>' : '<button class="btn sm" data-act="quiz">Reflect</button>';
    const pv=perf[k], sv=S.selfEval?S.selfEval[k]:null;
    return '<div class="trow"><span class="idot" style="background:'+INTEL[k].c+';width:10px;height:10px;flex:none"></span>'+
      '<div style="width:118px;flex:none"><div style="font-weight:600;font-size:13.5px">'+INTEL[k].n+'</div><div class="muted" style="font-size:11px">'+INTEL[k].s+'</div></div>'+
      '<div class="tbar"><i style="width:'+(pv||0)+'%;background:'+INTEL[k].c+'"></i>'+(sv!=null?'<span class="selfdot" style="left:'+sv+'%"></span>':'')+'</div>'+
      '<span class="num small" style="width:30px;text-align:right">'+(pv!=null?pv:'–')+'</span>'+train+'</div>';
  }).join('');
  const weakest = (()=>{ const ks=Object.keys(perf); if(ks.length<2) return null;
    return ks.reduce((a,b)=>perf[a]<=perf[b]?a:b); })();
  return '<div class="todaybar"><div><div class="eyebrow">Multiple-intelligences profile</div><div class="vtitle">Your mind</div></div></div>'+
    '<div class="card iqcard"><div><div class="iqnum num">'+S.iq+'</div><div class="muted small">MIND SCORE</div></div>'+
    '<div><span class="chip" style="font-size:13px">'+tier(S.iq)+'</span><div class="muted small" style="margin-top:6px">'+(played?('Based on your play across '+played+' of 8 intelligence types.'):'Play any puzzle to start building your profile.')+'</div></div></div>'+
    '<div class="card" style="margin-top:12px">'+wheelSVG()+
    '<div class="legend"><span class="lgd"><span class="f"></span>Played performance</span><span class="lgd"><span class="d"></span>Self-rating</span></div>'+
    '<div style="text-align:center;margin-top:12px"><button class="btn primary" data-act="quiz">'+(S.selfEval?'Retake self-evaluation':'Take the self-evaluation')+'</button></div></div>'+
    (weakest?'<div class="card" style="margin-top:12px"><b>Grow your '+INTEL[weakest].n.toLowerCase()+' side.</b> <span class="muted">It’s your lowest score so far — a round of '+esc((GAMES.find(g=>g.intel===weakest)||{}).name||'reflection')+' would raise it.</span></div>':'')+
    '<div class="secthead">The eight intelligences</div><div class="card" style="padding:6px 14px">'+rows+'</div>';
}
