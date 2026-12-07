'use strict';
/* ---------- sheets ---------- */
/* openSheet(html, {center, onClose}): center = a small dialog in the middle instead of a bottom sheet;
   onClose runs once when this sheet goes away (closed, or replaced by another sheet). */
let sheetOnClose=null;
function openSheet(html,o){ o=o||{}; const f=sheetOnClose; sheetOnClose=null; if(f) f();
  $('#sheet').innerHTML=html; const w=$('#sheetwrap'); w.classList.toggle('center',!!o.center); w.hidden=false; sheetOnClose=o.onClose||null; }
function closeSheet(){ $('#sheetwrap').hidden=true; const f=sheetOnClose; sheetOnClose=null; if(f) f(); }
function sheetHead(title){ return '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><b class="disp" style="font-size:18px">'+title+'</b><button class="xbtn" data-act="closesheet" aria-label="Close">✕</button></div>'; }

let payPlan='annual';
const PERK_ICONS={
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="9" r="4.5"/><path d="M4.5 20c1.6-3 4.3-4.5 7.5-4.5s5.9 1.5 7.5 4.5"/></svg>',
  gold:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M7 4h10l5 8-5 8H7l-5-8z"/><path d="M10 12h4M12 10v4" stroke-linecap="round"/></svg>',
  ring:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4" stroke-dasharray="2 2.4"/></svg>'
};
function openPaywall(){
  const p=PLANS[payPlan];
  openSheet('<div class="stripe"></div>'+
    '<div style="display:flex;justify-content:space-between;align-items:flex-start"><div class="plusmark">brainbow<span class="ptag">Plus</span></div><button class="xbtn" style="margin-top:12px" data-act="closesheet" aria-label="Close">✕</button></div>'+
    '<p class="muted" style="margin-top:4px">For players who want the whole spectrum.</p>'+
    '<ul class="perks">'+
      '<li><span class="pi" style="--c:var(--w4)">'+PERK_ICONS.unlock+'</span><span><b>Every hairstyle, hat, glasses and backdrop</b><span class="muted small">Dress your 3D avatar without spending gold.</span></span></li>'+
      '<li><span class="pi" style="--c:var(--w3)">'+PERK_ICONS.gold+'</span><span><b>Double gold</b><span class="muted small">2× gold from every puzzle you solve.</span></span></li>'+
      '<li><span class="pi" style="--c:var(--w6)">'+PERK_ICONS.ring+'</span><span><b>Spectrum ring</b><span class="muted small">A rainbow ring around your avatar on the leaderboard.</span></span></li>'+
    '</ul>'+
    '<div class="seg" role="radiogroup" aria-label="Billing">'+
      Object.keys(PLANS).map(k=>'<button role="radio" aria-checked="'+(k===payPlan)+'" class="'+(k===payPlan?'on':'')+'" data-act="plan" data-k="'+k+'">'+PLANS[k].label+(PLANS[k].note?' <span class="off">'+PLANS[k].note+'</span>':'')+'</button>').join('')+
    '</div>'+
    '<div class="priceline"><b class="num">'+p.price+'</b> <span class="muted">'+p.per+'</span><div class="muted small">'+p.sub+'</div></div>'+
    '<button class="btn primary block" style="padding:13px" data-act="startprem">Join Brainbow Plus</button>'+
    '<button class="btn ghost block" style="margin-top:6px" data-act="closesheet">Maybe later</button>'+
    '<p class="muted small" style="text-align:center;margin-top:8px">Demo membership — no payment is collected and nothing is charged.</p>');
}
function openGold(){
  openSheet(sheetHead('Get gold')+packsHTML()+
  '<p class="muted small" style="margin-top:12px">Demo shop — tapping a pack adds gold without charging anything. The usual way to earn gold is solving the daily puzzles.</p>'+
  (S.premium?'':'<button class="btn block" style="margin-top:6px" data-act="paywall">Or earn 2× gold with Brainbow Plus</button>'));
}
/* quiz */
let qi=0, qa=null;
function openQuiz(){ qi=0; qa={}; drawQuiz(); }
function drawQuiz(){
  if(qi>=QS.length){
    const out={}; IORDER.forEach(k=>out[k]=0);
    QS.forEach((q,i)=>{ out[q[0]] += (qa[i]||3); });
    IORDER.forEach(k=>{ out[k]=Math.round((out[k]/10)*100); });
    S.selfEval=out; S.updated=Date.now(); save(); closeSheet(); setView('mind'); toast('Self-evaluation saved'); return;
  }
  const q=QS[qi];
  openSheet(sheetHead('Self-evaluation')+
    '<div class="prog" style="margin:14px 0"><i style="width:'+Math.round(qi/QS.length*100)+'%"></i></div>'+
    '<div class="muted small">'+(qi+1)+' of '+QS.length+' · '+INTEL[q[0]].n+'</div>'+
    '<div class="disp" style="font-size:20px;font-weight:700;margin-top:8px">'+q[1]+'</div>'+
    '<div class="qscale">'+[1,2,3,4,5].map(v=>'<button data-act="qans" data-k="'+v+'">'+(v===1?'Strongly disagree':v===2?'Disagree':v===3?'Neutral':v===4?'Agree':'Strongly agree')+'</button>').join('')+'</div>');
}
