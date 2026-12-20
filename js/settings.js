'use strict';
/* ---------- device settings: theme, sound, haptics, data ----------
   Loaded right after ui.js (S is ready), so the saved theme applies before the first view is drawn. */

/* theme: 'light' / 'dark' pin the look; 'system' follows the phone. The browser bar colour follows too. */
const THEME_BAR={light:'#F5F3EE',dark:'#100F17'};
function applyTheme(){
  const t=S.prefs.theme, root=document.documentElement;
  if(t==='light'||t==='dark') root.dataset.theme=t; else delete root.dataset.theme;
  const bg=getComputedStyle(root).getPropertyValue('--bg').trim();
  $$('meta[name="theme-color"]').forEach(m=>{
    const dark=/dark/.test(m.media||'');
    m.content=(t==='system'||!bg)?THEME_BAR[dark?'dark':'light']:bg; });
  const isDark=t==='dark'||(t!=='light'&&!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches));
  if(typeof NATIVE!=='undefined'&&NATIVE&&typeof NATIVE.setStatusBarTheme==='function') NATIVE.setStatusBarTheme(isDark);
}
applyTheme();
if(window.matchMedia){
  const _themeMq=matchMedia('(prefers-color-scheme: dark)');
  const _onThemeMq=()=>{ if(S&&S.prefs&&S.prefs.theme==='system') applyTheme(); };
  if(_themeMq.addEventListener) _themeMq.addEventListener('change',_onThemeMq);
  else if(_themeMq.addListener) _themeMq.addListener(_onThemeMq);
}

/* a short buzz to match each sound; phones without vibration (iOS Safari) simply skip it */
const HAPTICS={tap:8,good:[12,40,12],bad:30,win:[15,50,15,50,30]};
const canVibrate=()=>(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.isNative)||typeof navigator.vibrate==='function';
function haptic(kind){
  if(!S.prefs.haptics||!canVibrate()||!HAPTICS[kind]) return;
  if(typeof NATIVE!=='undefined'&&NATIVE&&typeof NATIVE.haptic==='function'){ NATIVE.haptic(kind); return; }
  try{ navigator.vibrate(HAPTICS[kind]); }catch(e){}
}

/* ---- the Settings and Your data cards at the bottom of Profile ---- */
const CHEV='<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
function switchRow(k,label,sub,disabled){
  return '<button class="setrow" role="switch" aria-checked="'+(!!S.prefs[k]&&!disabled)+'" data-act="pref" data-k="'+k+'"'+(disabled?' disabled':'')+'>'+
    '<span class="lbl">'+label+(sub?'<small>'+sub+'</small>':'')+'</span><span class="tgl" aria-hidden="true"></span></button>';
}
/* friendly words and a coloured dot for the cloud state js/sync.js reports */
function syncLine(){
  const st=typeof syncState==='function'?syncState():null, s=st&&st.status;
  const ago=st&&st.last?agoText(st.last):'';
  const T={connecting:['Connecting…','wait'],syncing:['Saving to the cloud…','wait'],synced:['Backed up'+(ago?' · '+ago:''),'ok'],
    guest:['Saved on this device only','off'],offline:['Offline. Saved on this device, backs up when you’re back online','off'],
    error:['Couldn’t back up just now — saved on this device, will retry','bad']}[s]||['Saved on this device','off'];
  return '<i class="sdot '+T[1]+'"></i>'+T[0];
}
function agoText(ms){
  const m=Math.round((Date.now()-ms)/60000);
  if(m<1) return 'just now';
  try{ const f=new Intl.RelativeTimeFormat(undefined,{numeric:'auto'});
    return m<60?f.format(-m,'minute'):m<1440?f.format(-Math.round(m/60),'hour'):f.format(-Math.round(m/1440),'day'); }
  catch(e){ return ''; }
}
function settingsHTML(){
  const th=S.prefs.theme, am=(S.prefs.avatarMode==='head'||S.prefs.avatarMode==='full')?S.prefs.avatarMode:'bust', vib=canVibrate();
  return '<div class="secthead">Settings</div><div class="card setcard" id="setcard">'+
      '<div class="setrow"><span class="lbl" id="themelbl">Appearance</span>'+
        '<div class="seg seg3" role="radiogroup" aria-labelledby="themelbl">'+[['system','System'],['light','Light'],['dark','Dark']].map(([k,n])=>
          '<button role="radio" aria-checked="'+(th===k)+'" class="'+(th===k?'on':'')+'" data-act="theme" data-k="'+k+'">'+n+'</button>').join('')+'</div></div>'+
      (AV3D.ok?'<div class="setrow"><span class="lbl" id="avmlbl">Profile card view<small>Half body hides legs for lighter 3D</small></span>'+
        '<div class="seg seg3" role="radiogroup" aria-labelledby="avmlbl">'+[['head','Head'],['bust','Half'],['full','Full']].map(([k,n])=>
          '<button role="radio" aria-checked="'+(am===k)+'" class="'+(am===k?'on':'')+'" data-act="avmode" data-k="'+k+'">'+n+'</button>').join('')+'</div></div>':'')+
      switchRow('sound','Sound effects')+
      switchRow('haptics','Haptics',vib?'A light buzz on taps and solves':'Not available on this device',!vib)+
      '<button class="setrow" data-act="intro"><span class="lbl">Replay the intro<small>What Brainbow is and how it works</small></span>'+CHEV+'</button>'+
    '</div>'+
    '<div class="secthead">Your data</div><div class="card setcard">'+
      '<div class="setrow"><span class="lbl">Cloud backup<small class="sline" id="syncline">'+syncLine()+'</small></span></div>'+
      '<button class="setrow danger" data-act="resetask"><span class="lbl">Reset progress on this device<small>Start over from day one</small></span>'+CHEV+'</button>'+
    '</div>';
}
/* the backup line changes on its own (a save lands, the network drops): keep it current while Profile is open */
setInterval(()=>{ if(document.hidden||(typeof cur!=='undefined'&&cur!=='profile')) return; const el=$('#syncline'); if(!el) return; const h=syncLine(); if(el.innerHTML!==h) el.innerHTML=h; },2000);

const RESET_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg>';
function openResetAsk(){
  const st=typeof syncState==='function'?syncState().status:'', cloud=st==='synced'||st==='syncing'||st==='error';
  openSheet('<div class="cdlg"><span class="cic" aria-hidden="true">'+RESET_IC+'</span>'+
    '<b class="disp">Reset all progress?</b>'+
    '<p class="muted">Your solved puzzles, streak, scores, gold and avatar will be erased'+(cloud?', along with your cloud backup and your place on the leaderboard':'')+'. This can’t be undone.</p>'+
    '<button class="btn danger block" data-act="resetgo">Erase and start over</button>'+
    '<button class="btn ghost block" data-act="closesheet">Keep my progress</button></div>',
    {center:true,label:'Reset all progress?'});
}
async function resetAll(btn){
  if(btn){ btn.disabled=true; btn.textContent='Erasing…'; }
  if(typeof deleteMyData==='function'){ await deleteMyData(); return; }
  try{ localStorage.removeItem('brainbow'); }catch(e){}
  location.reload();
}

onAct({
  theme:d=>{ if(!['system','light','dark'].includes(d.k)) return; S.prefs.theme=d.k; storeLocal(); applyTheme();
    $$('#setcard [data-act="theme"]').forEach(b=>{ const on=b.dataset.k===d.k; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); },
  pref:(d,el)=>{ const k=d.k;
    if(k==='adminAll'){ if(!isAdmin()) return; S.prefs.adminAll=!S.prefs.adminAll; storeLocal(); el.setAttribute('aria-checked',S.prefs.adminAll); sfx('tap');
      toast(S.prefs.adminAll?'Today shows all '+GAMES.length+' games':'Today shows the daily '+BOARD_MAX); return; }
    if(k!=='sound'&&k!=='haptics') return;
    S.prefs[k]=!S.prefs[k]; storeLocal(); el.setAttribute('aria-checked',S.prefs[k]);
    /* a little sample of what was just switched on */
    if(!S.prefs[k]) return;
    if(k==='haptics') haptic('tap'); else if(typeof sfx==='function') sfx('tap'); },
  resetask:()=>openResetAsk(),
  resetgo:(d,el)=>resetAll(el)
});
