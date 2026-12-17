'use strict';
/* --- mind --- */
function pol(cx,cy,r,a){ a=a*Math.PI/180; return [cx+r*Math.cos(a), cy+r*Math.sin(a)]; }
/* a pie sector (the intro's brainbow wheel in js/views/intro.js uses it) */
function sectorPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+cx+' '+cy+' L'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' Z'; }
function arcPath(cx,cy,r,a0,a1){ const p0=pol(cx,cy,r,a0),p1=pol(cx,cy,r,a1);
  return 'M'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A'+r.toFixed(1)+' '+r.toFixed(1)+' 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1); }
/* a ring segment: the sector between two radii, so the middle of the wheel stays free for the score */
function ringPath(cx,cy,r0,r1,a0,a1){ const o0=pol(cx,cy,r1,a0),o1=pol(cx,cy,r1,a1),i0=pol(cx,cy,r0,a0),i1=pol(cx,cy,r0,a1),f=n=>n.toFixed(1);
  return 'M'+f(i0[0])+' '+f(i0[1])+' L'+f(o0[0])+' '+f(o0[1])+' A'+f(r1)+' '+f(r1)+' 0 0 1 '+f(o1[0])+' '+f(o1[1])+' L'+f(i1[0])+' '+f(i1[1])+' A'+f(r0)+' '+f(r0)+' 0 0 0 '+f(i0[0])+' '+f(i0[1])+' Z'; }
/* The wheel is centred on (200,180): js/motion.js grows the sectors from that point. The eight sectors run in SPECTRUM order,
   red to violet, clockwise from the top. Each slice is interactive: tapping or pressing Enter/Space jumps to its row. */
function wheelSVG(){
  const perf=perfByType(), self=S.selfEval;
  const cx=200,cy=180,R0=44,R=94; let defs='', slices='';
  const seg=i=>[-90+i*45+2,-90+(i+1)*45-2];
  SPECTRUM.forEach((k,i)=>{
    const [a0,a1]=seg(i), mid=(a0+a1)/2, col=INTEL[k].c, pv=perf[k];
    const lbl=INTEL[k].n+': '+(pv!=null?pv:'not trained yet')+'. Tap to see its games';
    let g='<g class="wslice" style="--wc:'+col+'" data-act="mindfocus" data-k="'+k+'" role="button" tabindex="0" aria-label="'+esc(lbl)+'">';
    /* tinted track + subtle concentric rings inside each slice */
    g+='<path class="wtrack" d="'+ringPath(cx,cy,R0,R,a0,a1)+'" fill="'+col+'" fill-opacity=".13"/>';
    [0.25,0.5,0.75].forEach(f=>{ g+='<path d="'+arcPath(cx,cy,R0+(R-R0)*f,a0,a1)+'" fill="none" stroke="var(--card)" stroke-width="1" opacity=".7"/>'; });
    if(pv!=null){ const r=R0+(R-R0)*pv/100; g+='<path class="wsec" d="'+ringPath(cx,cy,R0,r,a0,a1)+'" fill="'+col+'"/>'; }
    /* the dashed self-rating arc sits under a solid mask arc (a little longer, to cover the round caps): moving the mask's
       dash offset draws the dashed line in (js/motion.js); at rest the offset is 0 and the arc shows whole */
    if(self && self[k]!=null){ const r=R0+(R-R0)*self[k]/100, d=arcPath(cx,cy,r,a0,a1);
      defs+='<mask id="wmask'+i+'" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="372"><path class="wdraw" d="'+arcPath(cx,cy,r,a0-4,a1+4)+'" pathLength="1" stroke-dasharray="1 1" fill="none" stroke="#fff" stroke-width="10"/></mask>';
      g+='<g mask="url(#wmask'+i+')" fill="none" stroke-dasharray="5 4" stroke-linecap="round"><path d="'+d+'" stroke="var(--card)" stroke-width="6"/><path d="'+d+'" stroke="var(--ink)" stroke-width="2.5"/></g>'; }
    const lp=pol(cx,cy,R+9,mid), c=Math.cos(mid*Math.PI/180), sn=Math.sin(mid*Math.PI/180);
    const anchor=c>0.3?'start':(c<-0.3?'end':'middle');
    g+='<text class="wlbl" x="'+lp[0].toFixed(1)+'" y="'+(lp[1]+4+sn*8).toFixed(1)+'" text-anchor="'+anchor+'">'+INTEL[k].n+'</text></g>';
    slices+=g;
  });
  const center='<text class="iqnum" x="'+cx+'" y="'+(cy+6)+'" text-anchor="middle">'+S.iq+'</text>'+
     '<text class="wtier" x="'+cx+'" y="'+(cy+23)+'" text-anchor="middle">'+tier(S.iq)+'</text>';
  return '<svg class="wheel" viewBox="26 60 348 240" role="group" aria-label="Mind score '+S.iq+', '+tier(S.iq)+'. Intelligence wheel: points earned from play and self-rating for each of the eight intelligences">'+(defs?'<defs>'+defs+'</defs>':'')+slices+center+'</svg>';
}
onAct({
  mindfocus:d=>{
    if(!d||!d.k||!INTEL[d.k]) return;
    const row=$('#view .irow[data-k="'+d.k+'"]');
    if(!row) return;
    row.open=true;
    row.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
    if(typeof sfx==='function') sfx('tap');
    clearTimeout(row._ft);
    row.classList.remove('irow-flash');
    void row.offsetWidth;
    row.classList.add('irow-flash');
    row._ft=setTimeout(()=>{ row.classList.remove('irow-flash'); },1200);
  }
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ') return;
  const el=e.target&&e.target.closest?e.target.closest('.wslice[data-k]'):null;
  if(!el) return;
  e.preventDefault();
  if(ACTIONS.mindfocus) ACTIONS.mindfocus({k:el.dataset.k},el);
});
/* games that train intelligence k: ones aimed at it first, then ones that train it partly */
function intelGames(k){
  const main=GAMES.filter(g=>g.intel===k), side=GAMES.filter(g=>g.intel!==k&&g.w&&g.w[k]).sort((a,b)=>b.w[k]-a.w[k]);
  return main.map(g=>({g,part:false})).concat(side.map(g=>({g,part:true})));
}
/* the game to train k with next: one aimed at it that you haven't finished today, else any aimed at it */
function trainPick(k,done){ done=done||dayDone(todayStr()); const main=GAMES.filter(g=>g.intel===k);
  return main.find(g=>done[g.id]==null)||main[0]; }
const CARET_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function vMind(){
  const perf=perfByType(); const played=Object.keys(perf).length;
  const todayDone=dayDone(todayStr());
  const rows = SPECTRUM.map(k=>{
    const t=trainPick(k,todayDone), pv=perf[k], sv=S.selfEval?S.selfEval[k]:null, xp=Math.round(S.xp[k]||0), list=intelGames(k);
    const chips=list.map(({g,part})=>{
      const sc=todayDone[g.id], st=sc!=null?(sc>=90?3:sc>=60?2:1):0;
      const tip=g.name+(part?' (partly trains this)':'')+(st?' · '+st+'/3 stars today':'');
      return '<button class="igchip'+(part?' part':'')+'" style="--c:'+g.c+'" data-act="open" data-g="'+g.id+'" title="'+esc(tip)+'">'+glyphSVG(g.id)+esc(g.name)+(part?'<small>partly</small>':'')+(st?'<span class="igst" aria-hidden="true">'+'★'.repeat(st)+'</span>':'')+'</button>';
    }).join('');
    return '<details class="irow" data-k="'+k+'" style="--c:'+INTEL[k].c+'"><summary>'+
      '<span class="irow-top"><span class="idot"></span>'+
      '<span class="iname"><b>'+INTEL[k].n+'</b><small>'+INTEL[k].s+'</small></span>'+
      '<span class="inum num" title="'+xp+' points">'+(pv!=null?pv:'–')+'</span>'+
      (t?'<button class="btn sm" data-act="open" data-g="'+t.id+'" aria-label="Train '+esc(INTEL[k].n)+' with '+esc(t.name)+'">Train</button>':'')+'</span>'+
      '<span class="irow-bar"><span class="tbar"><i data-v="'+((pv||0)/100)+'" style="width:100%;transform:scaleX('+((pv||0)/100)+');transform-origin:0 50%;background:'+INTEL[k].c+'"></i>'+(sv!=null?'<span class="selfdot" style="left:'+sv+'%"></span>':'')+'</span>'+
      '<span class="igtoggle">'+list.length+' games'+CARET_IC+'</span></span>'+
      '</summary><div class="igames">'+chips+'</div></details>';
  }).join('');
  const weakest = (()=>{ if(!played) return null; return SPECTRUM.reduce((a,b)=>(perf[a]||0)<=(perf[b]||0)?a:b); })();
  const wg=weakest&&trainPick(weakest,todayDone);
  return '<div class="todaybar"><h1 class="vtitle">Your mind</h1></div>'+
    '<p class="vsub">'+(played?('You have trained '+played+' of 8 intelligences. Each puzzle adds points to the ones it trains.'):'Play any puzzle to start earning points. Each one trains at least one of the 8 intelligences.')+'</p>'+
    '<div class="card wheelcard">'+wheelSVG()+
    '<div class="legend"><span class="lgd"><span class="f"></span>Earned from play</span><span class="lgd"><span class="d"></span>Self-rating</span></div>'+
    '<p class="wheel-hint">Tap any rainbow slice to jump to its puzzles</p>'+
    '<div class="wheelact"><button class="btn" data-act="quiz">'+(S.selfEval?'Retake self-evaluation':'Take the self-evaluation')+'</button></div></div>'+
    (wg?'<div class="card nudge" style="--c:'+INTEL[weakest].c+'"><span class="idot" style="background:var(--c)"></span><span class="nt"><b>Grow your '+INTEL[weakest].n.toLowerCase()+' side</b><span>It is your lowest right now. Try '+esc(wg.name)+'.</span></span>'+
      '<button class="btn sm nudge-play" data-act="open" data-g="'+wg.id+'" aria-label="Play '+esc(wg.name)+'">Play</button></div>':'')+
    '<div class="secthead">The eight intelligences</div><p class="muted small" style="margin:calc(-1 * var(--s2)) 0 var(--s3)">Levels rise fast at first, then slower, so keep a mix going. The mind score averages all eight.</p>'+
    '<div class="card irows">'+rows+'</div>';
}
