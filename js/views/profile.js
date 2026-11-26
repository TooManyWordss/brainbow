'use strict';
/* --- profile --- */
function priceTag(p){ return p===0?'<span class="price muted">owned</span>':'<span class="price"><span class="coinic" style="width:10px;height:10px"></span>'+p+'</span>'; }
function packsHTML(){
  return '<div class="packs">'+GOLD_PACKS.map(p=>'<button class="pack" data-act="demopack" data-k="'+p.gold+'"><span><span class="amt num"><span class="coinic"></span>'+p.gold.toLocaleString()+'</span>'+
    (p.tag?'<span class="tag">'+p.tag+'</span>':'')+'</span><span class="cost num">'+p.price+'</span></button>').join('')+'</div>';
}
function vProfile(){
  const solvedTypes=Object.keys(perfByType()).length;
  const facer=FACES.map(f=>{ const owned=S.premium||S.owned.f.includes(f[0]); const on=S.avatar.face===f[0];
    return '<button class="sitem'+(on?' on':'')+'" data-act="buyface" data-k="'+f[0]+'" data-p="'+f[1]+'"><span class="big">'+f[0]+'</span>'+(owned?'<span class="price muted">'+(on?'worn':'owned')+'</span>':priceTag(f[1]))+'</button>'; }).join('');
  const accr=ACCS.map(a=>{ const owned=S.premium||S.owned.a.includes(a[0]); const on=S.avatar.acc===a[0];
    return '<button class="sitem'+(on?' on':'')+'" data-act="buyacc" data-k="'+a[0]+'" data-p="'+a[1]+'"><span class="big">'+(a[0]==='—'?'<span class="muted">none</span>':a[0])+'</span>'+(owned?'<span class="price muted">'+(on?'worn':'owned')+'</span>':priceTag(a[1]))+'</button>'; }).join('');
  const bgr=ABGS.map((c,i)=>{ const owned=S.premium||S.owned.b.includes(i); const on=S.avatar.bg===i;
    return '<button class="sitem'+(on?' on':'')+'" data-act="buybg" data-k="'+i+'" data-p="'+BG_PRICE+'"><span class="swatch" style="background:'+c+'"></span>'+(owned?'<span class="price muted">'+(on?'worn':'owned')+'</span>':priceTag(BG_PRICE))+'</button>'; }).join('');
  const plan=PLANS[S.premiumPlan]||PLANS.annual;
  return '<div class="card" style="display:flex;gap:18px;align-items:center">'+avatarHTML(S.avatar,'big',S.premium)+
    '<div style="flex:1;min-width:0"><div class="disp" style="font-weight:800;font-size:20px">'+esc(S.name)+' <span style="font-weight:400">'+esc(S.flag)+'</span></div>'+
    '<div class="muted small">'+(DBNS&&UID&&!syncBlocked?'On the worldwide leaderboard':'Saved on this device')+'</div>'+
    '<div style="margin-top:6px"><span class="chip">'+tier(S.iq)+'</span>'+(S.premium?' <span class="chip" style="background:transparent;border:1px solid var(--line)">Plus</span>':'')+'</div></div></div>'+
    '<div class="statgrid" style="margin-top:12px">'+
      '<div class="stat"><b class="num">'+S.points+'</b><span>Points</span></div>'+
      '<div class="stat"><b class="num">'+S.iq+'</b><span>Score</span></div>'+
      '<div class="stat"><b class="num">'+S.streakN+'</b><span>Streak</span></div>'+
      '<div class="stat"><b class="num">'+S.solved+'</b><span>Solves</span></div></div>'+
    '<div class="secthead">Display name</div><input class="inp" id="nameInput" maxlength="16" value="'+esc(S.name)+'" aria-label="Display name">'+
    '<div class="secthead">Country</div><div class="flagrow">'+FLAGS.map(f=>'<button class="'+(S.flag===f?'on':'')+'" data-act="flag" data-k="'+f+'">'+f+'</button>').join('')+'</div>'+
    '<div class="secthead">Face</div><div class="shoprow">'+facer+'</div>'+
    '<div class="secthead">Accessory</div><div class="shoprow">'+accr+'</div>'+
    '<div class="secthead">Background</div><div class="shoprow">'+bgr+'</div>'+
    (S.premium?
      '<div class="card" style="margin-top:18px"><div class="stripe" style="margin-bottom:12px"></div><b>Brainbow Plus · '+plan.label.toLowerCase()+'</b><div class="muted small" style="margin-top:4px">Every item unlocked · 2× gold on solves · spectrum ring on the leaderboard. Demo membership — nothing is charged.</div><div style="margin-top:10px"><button class="btn sm" data-act="cancelprem">End membership</button></div></div>'
      :'<button class="card" style="margin-top:18px;width:100%;text-align:left;display:flex;align-items:center;gap:14px" data-act="paywall"><span class="ava plus" style="--abg:var(--accent-soft)"><span class="af">✦</span></span><span style="flex:1"><span class="disp" style="font-weight:800;font-size:17px;display:block">Brainbow Plus</span><span class="muted small">Every avatar item, 2× gold and a spectrum ring.</span></span><span style="color:var(--accent);font-weight:700">See →</span></button>')+
    '<div class="secthead">Get gold</div>'+packsHTML()+
    '<p class="muted small" style="margin-top:8px">Gold packs and Plus are demo purchases — nothing is charged. You mostly earn gold by solving puzzles. '+(solvedTypes<8?'':'All eight intelligences trained — impressive.')+'</p>';
}
function wireProfile(){
  const ni=$('#nameInput');
  if(ni) ni.addEventListener('change',()=>{ const v=ni.value.trim().slice(0,16)||'Player'; S.name=v; S.updated=Date.now(); save(); syncUp(); renderView(); toast('Name updated'); });
}
