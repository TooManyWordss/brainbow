'use strict';
/* ---------- Post-intro & Profile Account Auth overlay ----------
   One-look zero-scroll mobile Sign Up / Sign In dialog matching Brainbow's Rainbow Arcade identity.
   Wires directly to REST_CLOUD.signup / login / oauth / continueAsGuest / signOut in js/sync.js. */

const AU_STAR='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4l2.75 5.65 6.22.88-4.52 4.38 1.09 6.19L12 16.56 6.46 19.5l1.09-6.19-4.52-4.38 6.22-.88z" stroke="var(--star-edge)" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const AU_XIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
const AU_ERRIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5.2M12 16.2h.01"/></svg>';
const AU_EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 12s3.6-6.5 9.8-6.5S21.8 12 21.8 12s-3.6 6.5-9.8 6.5S2.2 12 2.2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const AU_EYEOFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.1 10.1 0 0 1 12 18.5C5.8 18.5 2.2 12 2.2 12a18.5 18.5 0 0 1 4.18-4.94M9.9 5.75A9.7 9.7 0 0 1 12 5.5c6.2 0 9.8 6.5 9.8 6.5a18.5 18.5 0 0 1-2.55 3.45"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M3 3l18 18"/></svg>';
const AU_GOOGLE_IC='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/><path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"/><path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';
const AU_APPLE_IC='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/></svg>';

let au=null; /* {el, mode, afterIntro, afterSignOut, flag, flagOpen, showPw, busy, busyKind, oauthPanel, closing, prev, bodyOv} */
const auSdkCache={};

function auFlagsList(){
  const base=(typeof FLAGS!=='undefined'&&Array.isArray(FLAGS))?FLAGS.slice(0,8):['🌐','🇵🇭','🇺🇸','🇬🇧','🇯🇵','🇰🇷','🇨🇳','🇮🇳'];
  const curFlag=(au&&au.flag)||(S&&S.flag)||'🌐';
  if(curFlag&&!base.includes(curFlag)) return [curFlag].concat(base.slice(0,7));
  return base;
}

function auDecodeJwt(token){
  try{
    const parts=String(token||'').split('.');
    if(parts.length<2) return null;
    const b64=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(atob(b64+'==='.slice((b64.length+3)%4)));
  }catch(e){ return null; }
}

function auLoadScript(url,readyCheck){
  if(readyCheck&&readyCheck()) return Promise.resolve();
  if(auSdkCache[url]) return auSdkCache[url];
  auSdkCache[url]=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src=url;
    s.async=true;
    s.defer=true;
    const timer=setTimeout(()=>{
      delete auSdkCache[url];
      reject({code:'timeout',message:'Sign-in provider took too long to load.'});
    },8000);
    s.onload=()=>{
      clearTimeout(timer);
      if(!readyCheck||readyCheck()) resolve();
      else { delete auSdkCache[url]; reject({code:'unavailable',message:'Sign-in SDK failed to initialize.'}); }
    };
    s.onerror=()=>{
      clearTimeout(timer);
      delete auSdkCache[url];
      reject({code:'unavailable',message:'Could not load sign-in provider script.'});
    };
    document.head.appendChild(s);
  });
  return auSdkCache[url];
}

function auHTML(st){
  const isUp=st.mode==='signup';
  const showGuest=st.afterIntro||st.afterSignOut;
  const bars=SPECTRUM.map(k=>'<i style="--c:'+INTEL[k].c+'"></i>').join('');
  const initName=(S&&S.name&&S.name!=='Player')?S.name:'';
  const flags=auFlagsList().map(f=>
    '<button type="button" class="au-flag'+(st.flag===f?' on':'')+'" data-act="authflag" data-k="'+esc(f)+'" aria-pressed="'+(st.flag===f)+'" aria-label="Country flag '+esc(f)+'">'+f+'</button>'
  ).join('');

  return '<div class="au-glow" aria-hidden="true"></div>'+
    '<div class="au-wrap">'+
      '<div class="au-top">'+
        (showGuest
          ?'<button type="button" class="au-skip" data-act="authguest">Play as guest</button>'
          :'<button type="button" class="xbtn" data-act="authclose" aria-label="Close">'+AU_XIC+'</button>')+
      '</div>'+
      '<div class="au-shell">'+
        '<div class="au-hero">'+
          '<div class="au-stars" aria-hidden="true">'+
            '<span class="au-st-s">'+AU_STAR+'</span>'+
            '<span class="au-st-m">'+AU_STAR+'</span>'+
            '<span class="au-st-e">'+AU_STAR+'</span>'+
          '</div>'+
          '<div class="au-mark" aria-hidden="true"><span>brainbow</span><span class="au-bar8">'+bars+'</span></div>'+
          '<h1 class="au-title" id="auTitle">'+(isUp?'Create your account':'Welcome back!')+'</h1>'+
          '<p class="au-sub" id="auSub">'+(isUp
            ?'Save your gold stars, streak &amp; Mind map.'
            :'Restore your rainbow, streak &amp; gold stars.')+'</p>'+
        '</div>'+
        '<div class="au-card">'+
          '<div class="au-tabs" id="auTabs" role="tablist" aria-label="Account mode" data-mode="'+st.mode+'">'+
            '<span class="au-tab-ind" aria-hidden="true"></span>'+
            '<button type="button" role="tab" id="auTabUp" class="au-tab'+(isUp?' on':'')+'" aria-selected="'+isUp+'" data-act="authmode" data-k="signup">Sign Up</button>'+
            '<button type="button" role="tab" id="auTabIn" class="au-tab'+(!isUp?' on':'')+'" aria-selected="'+(!isUp)+'" data-act="authmode" data-k="login">Sign In</button>'+
          '</div>'+
          '<div class="au-err" id="auErr" role="alert" hidden></div>'+
          '<div class="au-social" id="auSocial">'+
            '<button type="button" class="au-soc au-soc-google" id="auGoogleBtn" data-act="authoauth" data-k="google">'+AU_GOOGLE_IC+'<span>Google</span></button>'+
            '<button type="button" class="au-soc au-soc-apple" id="auAppleBtn" data-act="authoauth" data-k="apple">'+AU_APPLE_IC+'<span>Apple</span></button>'+
          '</div>'+
          '<div class="au-div" id="auDiv" aria-hidden="true">or with email</div>'+
          '<form id="auForm" novalidate>'+
            '<div class="au-flds">'+
              '<div class="au-fld" id="auNameWrap"'+(isUp?'':' hidden')+'>'+
                '<label class="au-lbl" for="auName">Player name</label>'+
                '<div class="au-name-row">'+
                  '<button type="button" class="au-flag-btn" id="auFlagBtn" data-act="authflagtoggle" aria-expanded="false" aria-controls="auFlags" aria-label="Choose country flag">'+esc(st.flag)+'</button>'+
                  '<input class="au-inp" id="auName" name="displayName" type="text" maxlength="16" autocomplete="nickname" placeholder="How should we call you?" value="'+esc(initName)+'">'+
                '</div>'+
                '<div class="au-flags" id="auFlags" role="group" aria-label="Country flag" hidden>'+flags+'</div>'+
              '</div>'+
              '<div class="au-fld">'+
                '<label class="au-lbl" for="auEmail">Email</label>'+
                '<input class="au-inp" id="auEmail" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com">'+
              '</div>'+
              '<div class="au-fld">'+
                '<div class="au-lbl-row">'+
                  '<label class="au-lbl" for="auPass">Password</label>'+
                  '<span class="au-pw-hint" id="auPwHint"'+(isUp?'':' hidden')+'><i></i><span>8+ chars</span></span>'+
                '</div>'+
                '<div class="au-pw-wrap">'+
                  '<input class="au-inp" id="auPass" name="password" type="password" autocomplete="'+(isUp?'new-password':'current-password')+'" placeholder="'+(isUp?'At least 8 characters':'Enter your password')+'">'+
                  '<button type="button" class="au-eye" id="auEye" data-act="authtogglepw" aria-label="Show password" aria-pressed="false">'+AU_EYE+'</button>'+
                '</div>'+
              '</div>'+
            '</div>'+
            '<button type="submit" class="btn primary block au-submit" id="auSubmit">'+(isUp?'Create account':'Sign in')+'</button>'+
          '</form>'+
          '<form class="au-oauth-box" id="auOAuthBox" hidden novalidate>'+
            '<div class="au-oauth-head">'+
              '<span class="au-oauth-prov" id="auOAuthProv"></span>'+
              '<button type="button" class="au-oauth-back" data-act="authoauthback">← Back</button>'+
            '</div>'+
            '<div class="au-flds">'+
              '<div class="au-fld" id="auOAuthNameWrap"'+(isUp?'':' hidden')+'>'+
                '<label class="au-lbl" for="auOAuthName">Player name <span class="au-opt">(optional)</span></label>'+
                '<input class="au-inp" id="auOAuthName" type="text" maxlength="16" autocomplete="nickname" placeholder="How should we call you?" value="'+esc(initName)+'">'+
              '</div>'+
              '<div class="au-fld">'+
                '<label class="au-lbl" for="auOAuthEmail" id="auOAuthEmailLbl">Account email</label>'+
                '<input class="au-inp" id="auOAuthEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@gmail.com">'+
              '</div>'+
            '</div>'+
            '<button type="submit" class="btn primary block au-submit au-oauth-go" id="auOAuthSubmit">Continue</button>'+
          '</form>'+
        '</div>'+
      '</div>'+
    '</div>';
}

function auFocusables(){
  if(!au||!au.el) return [];
  return $$('button:not([disabled]),input:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])',au.el)
    .filter(el=>!el.hidden&&!el.closest('[hidden]')&&el.getClientRects().length>0);
}

function auKey(e){
  if(!au||au.closing) return;
  if(e.key==='Escape'){
    if(au.oauthPanel&&!au.busy){
      e.preventDefault(); e.stopPropagation();
      closeOAuthPanel();
      return;
    }
    if(!au.afterIntro){
      e.preventDefault(); e.stopPropagation();
      handleAuthClose();
    }
    return;
  }
  if(e.key!=='Tab') return;
  const f=auFocusables();
  if(!f.length) return;
  const first=f[0], last=f[f.length-1];
  if(e.shiftKey){
    if(document.activeElement===first||!au.el.contains(document.activeElement)){ e.preventDefault(); last.focus(); }
  } else {
    if(document.activeElement===last||!au.el.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
  }
}

function showAuthErr(msg,opts){
  if(!au||!au.el) return;
  const box=au.el.querySelector('#auErr');
  if(!box) return;
  if(!msg){ box.hidden=true; box.innerHTML=''; box.classList.remove('au-shake'); return; }
  const o=opts||{};
  box.innerHTML=AU_ERRIC+'<div class="au-err-body"><span>'+esc(msg)+'</span>'+
    (o.switchToLogin?'<button type="button" class="au-err-act" data-act="authmode" data-k="login">Switch to Sign In →</button>':'')+
    '</div>';
  box.hidden=false;
  box.classList.remove('au-shake');
  void box.offsetWidth;
  box.classList.add('au-shake');
  if(typeof sfx==='function') sfx('bad');
  if(typeof haptic==='function') haptic('bad');
}

function updatePwHint(){
  if(!au||!au.el) return;
  const inp=au.el.querySelector('#auPass'), hint=au.el.querySelector('#auPwHint');
  if(!inp||!hint) return;
  hint.classList.toggle('ok',(inp.value||'').length>=8);
}

function setAuthBusy(flag,kind){
  if(!au||!au.el) return;
  au.busy=!!flag;
  au.busyKind=flag?(kind||'email'):null;
  const el=au.el;
  const btn=el.querySelector('#auSubmit');
  const gBtn=el.querySelector('#auGoogleBtn');
  const aBtn=el.querySelector('#auAppleBtn');
  const oBtn=el.querySelector('#auOAuthSubmit');

  if(gBtn){
    gBtn.disabled=au.busy;
    gBtn.innerHTML=(au.busy&&au.busyKind==='google')
      ?'<span class="au-spin dark" aria-hidden="true"></span><span>Google…</span>'
      :AU_GOOGLE_IC+'<span>Google</span>';
  }
  if(aBtn){
    aBtn.disabled=au.busy;
    aBtn.innerHTML=(au.busy&&au.busyKind==='apple')
      ?'<span class="au-spin inv" aria-hidden="true"></span><span>Apple…</span>'
      :AU_APPLE_IC+'<span>Apple</span>';
  }
  if(btn){
    btn.disabled=au.busy;
    if(au.busy&&au.busyKind==='email'){
      btn.innerHTML='<span class="au-spin" aria-hidden="true"></span><span>'+(au.mode==='signup'?'Creating account…':'Signing in…')+'</span>';
    } else {
      btn.textContent=au.mode==='signup'?'Create account':'Sign in';
    }
  }
  if(oBtn){
    const prov=au.oauthPanel==='apple'?'Apple':'Google';
    oBtn.disabled=au.busy;
    if(au.busy&&(au.busyKind==='oauth-panel'||au.busyKind===au.oauthPanel)){
      oBtn.innerHTML='<span class="au-spin" aria-hidden="true"></span><span>Continuing with '+prov+'…</span>';
    } else {
      oBtn.textContent='Continue with '+prov;
    }
  }
}

function setAuthMode(next){
  if(!au||!au.el||au.busy) return;
  const m=next==='login'?'login':'signup';
  const changed=au.mode!==m;
  au.mode=m;
  const isUp=m==='signup';
  const el=au.el;
  const tabs=el.querySelector('#auTabs'); if(tabs) tabs.dataset.mode=m;
  const tUp=el.querySelector('#auTabUp'), tIn=el.querySelector('#auTabIn');
  if(tUp){ tUp.classList.toggle('on',isUp); tUp.setAttribute('aria-selected',String(isUp)); }
  if(tIn){ tIn.classList.toggle('on',!isUp); tIn.setAttribute('aria-selected',String(!isUp)); }
  const title=el.querySelector('#auTitle'), sub=el.querySelector('#auSub');
  if(title) title.textContent=isUp?'Create your account':'Welcome back!';
  if(sub) sub.textContent=isUp
    ?'Save your gold stars, streak & Mind map.'
    :'Restore your rainbow, streak & gold stars.';
  const nw=el.querySelector('#auNameWrap'), ph=el.querySelector('#auPwHint');
  if(nw) nw.hidden=!isUp;
  if(ph) ph.hidden=!isUp;
  if(!isUp&&au.flagOpen) toggleAuthFlagPicker(false);
  const onw=el.querySelector('#auOAuthNameWrap');
  if(onw) onw.hidden=!isUp;
  const pw=el.querySelector('#auPass');
  if(pw){
    pw.setAttribute('autocomplete',isUp?'new-password':'current-password');
    pw.setAttribute('placeholder',isUp?'At least 8 characters':'Enter your password');
  }
  setAuthBusy(false);
  showAuthErr('');
  updatePwHint();
  if(changed&&typeof sfx==='function') sfx('tap');
  if(!au.oauthPanel){
    const em=el.querySelector('#auEmail');
    if(!isUp&&em&&em.value.trim()&&pw) pw.focus();
  }
}

function toggleAuthFlagPicker(force){
  if(!au||!au.el) return;
  const next=(typeof force==='boolean')?force:!au.flagOpen;
  au.flagOpen=next;
  const list=au.el.querySelector('#auFlags');
  const btn=au.el.querySelector('#auFlagBtn');
  if(list) list.hidden=!next;
  if(btn){
    btn.classList.toggle('open',next);
    btn.setAttribute('aria-expanded',String(next));
  }
  if(typeof force!=='boolean'&&typeof sfx==='function') sfx('tap');
}

function setAuthFlag(flag){
  if(!au||!au.el||!flag) return;
  au.flag=flag;
  const btn=au.el.querySelector('#auFlagBtn');
  if(btn) btn.textContent=flag;
  $$('.au-flag',au.el).forEach(b=>{
    const on=b.dataset.k===flag;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
  });
  toggleAuthFlagPicker(false);
  if(typeof sfx==='function') sfx('tap');
}

function toggleAuthPw(){
  if(!au||!au.el) return;
  au.showPw=!au.showPw;
  const pw=au.el.querySelector('#auPass'), eye=au.el.querySelector('#auEye');
  if(pw) pw.type=au.showPw?'text':'password';
  if(eye){
    eye.innerHTML=au.showPw?AU_EYEOFF:AU_EYE;
    eye.setAttribute('aria-label',au.showPw?'Hide password':'Show password');
    eye.setAttribute('aria-pressed',String(au.showPw));
  }
  if(typeof sfx==='function') sfx('tap');
}

function openOAuthPanel(provider){
  if(!au||!au.el) return;
  const prov=provider==='apple'?'apple':'google';
  const label=prov==='apple'?'Apple':'Google';
  au.oauthPanel=prov;
  const el=au.el;
  const soc=el.querySelector('#auSocial');
  const div=el.querySelector('#auDiv');
  const form=el.querySelector('#auForm');
  const box=el.querySelector('#auOAuthBox');
  const provHdr=el.querySelector('#auOAuthProv');
  const emailInp=el.querySelector('#auOAuthEmail');
  const nameInp=el.querySelector('#auOAuthName');
  const nameWrap=el.querySelector('#auOAuthNameWrap');
  const mainEmail=el.querySelector('#auEmail');
  const mainName=el.querySelector('#auName');
  const goBtn=el.querySelector('#auOAuthSubmit');

  if(soc) soc.hidden=true;
  if(div) div.hidden=true;
  if(form) form.hidden=true;
  if(box) box.hidden=false;
  if(nameWrap) nameWrap.hidden=au.mode!=='signup';
  if(provHdr) provHdr.innerHTML=(prov==='apple'?AU_APPLE_IC:AU_GOOGLE_IC)+'<span>Quick '+label+' Sign-In</span>';
  if(emailInp){
    emailInp.placeholder=prov==='apple'?'you@icloud.com':'you@gmail.com';
    if(!emailInp.value&&mainEmail&&mainEmail.value.trim()) emailInp.value=mainEmail.value.trim();
  }
  if(nameInp&&!nameInp.value&&mainName&&mainName.value.trim()){
    nameInp.value=mainName.value.trim();
  }
  if(goBtn){
    goBtn.textContent='Continue with '+label;
    goBtn.dataset.provider=prov;
  }
  showAuthErr('');
  if(emailInp) emailInp.focus();
}

function closeOAuthPanel(){
  if(!au||!au.el||au.busy) return;
  au.oauthPanel=null;
  const el=au.el;
  const soc=el.querySelector('#auSocial');
  const div=el.querySelector('#auDiv');
  const form=el.querySelector('#auForm');
  const box=el.querySelector('#auOAuthBox');
  if(box) box.hidden=true;
  if(soc) soc.hidden=false;
  if(div) div.hidden=false;
  if(form) form.hidden=false;
  showAuthErr('');
  if(typeof sfx==='function') sfx('tap');
}

function handleAuthError(err,opts){
  setAuthBusy(false);
  const o=opts||{};
  const code=String((err&&err.code)||'');
  const errKey=String((err&&err.error)||'');
  const status=err&&err.status;
  if(code==='http-409'||status===409||errKey==='email_taken'){
    showAuthErr((err&&err.message)||'An account with this email already exists.',{switchToLogin:true});
  } else if(status===401||code==='unauthenticated'||errKey==='invalid_credentials'||errKey==='provider_verification_failed'){
    showAuthErr((err&&err.message)||'Could not verify your sign-in. Please try again.');
    if(o.focusPass&&au&&au.el){ const p=au.el.querySelector('#auPass'); if(p) p.focus(); }
  } else if(code==='timeout'){
    showAuthErr('The server took too long to respond. Please check your connection and try again.');
  } else if(code==='unavailable'||(err instanceof TypeError)){
    showAuthErr('Can’t reach Brainbow right now. You can continue as a guest and sign in later.');
  } else {
    showAuthErr((err&&err.message)||'Something went wrong. Please try again.');
  }
}

async function completeOAuth(payload){
  const wasSignup=au.mode==='signup';
  const shouldGoDaily=Boolean(au.afterIntro||au.afterSignOut);
  const nameEl=au.el&&au.el.querySelector('#auName');
  const fallbackName=(nameEl&&nameEl.value.trim())||((S&&S.name&&S.name!=='Player')?S.name:'');
  const res=await REST_CLOUD.oauth({
    provider:payload.provider,
    identityToken:payload.identityToken,
    providerSub:payload.providerSub,
    email:payload.email,
    displayName:(payload.displayName||fallbackName||'').slice(0,16)||undefined,
    countryFlag:au.flag||(S&&S.flag)||'🌐',
    mode:au.mode
  });
  if(typeof sfx==='function') sfx('win');
  if(typeof haptic==='function') haptic('win');
  const welcomeName=(S&&S.name&&S.name!=='Player')?(', '+S.name):'';
  const isNew=wasSignup||Boolean(res&&res.isNewUser);
  closeAuth({goDaily:shouldGoDaily,refresh:!shouldGoDaily});
  if(typeof toast==='function'){
    toast(isNew?'Welcome to Brainbow'+welcomeName+'!':'Welcome back'+welcomeName+'!');
  }
}

async function requestGoogleWebToken(clientId){
  await auLoadScript('https://accounts.google.com/gsi/client',()=>Boolean(window.google&&window.google.accounts&&window.google.accounts.id));
  return new Promise((resolve,reject)=>{
    let done=false;
    const finish=(fn,val)=>{ if(done) return; done=true; clearTimeout(guard); fn(val); };
    const guard=setTimeout(()=>finish(reject,{code:'timeout',message:'Google Sign-In timed out. Please try again.'}),45000);
    try{
      window.google.accounts.id.initialize({
        client_id:clientId,
        cancel_on_tap_outside:true,
        callback:resp=>{
          if(resp&&resp.credential){
            const claims=auDecodeJwt(resp.credential)||{};
            finish(resolve,{
              identityToken:resp.credential,
              email:typeof claims.email==='string'?claims.email:undefined,
              displayName:typeof claims.name==='string'?claims.name:(typeof claims.given_name==='string'?claims.given_name:undefined)
            });
          } else {
            finish(reject,{code:'oauth-failed',message:'Google did not return a sign-in token.'});
          }
        }
      });
      window.google.accounts.id.prompt(n=>{
        if(!n) return;
        if(n.isDismissedMoment&&n.isDismissedMoment()){
          const reason=n.getDismissedReason?n.getDismissedReason():'';
          if(reason!=='credential_returned') finish(resolve,null);
        } else if((n.isNotDisplayed&&n.isNotDisplayed())||(n.isSkippedMoment&&n.isSkippedMoment())){
          finish(reject,{code:'oauth-unavailable',message:'Google pop-up was blocked by this browser. Please allow pop-ups or use Email.'});
        }
      });
    }catch(err){
      finish(reject,err);
    }
  });
}

async function requestAppleWebToken(clientId){
  await auLoadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js',()=>Boolean(window.AppleID&&window.AppleID.auth));
  window.AppleID.auth.init({
    clientId,
    scope:'name email',
    redirectURI:location.origin+location.pathname,
    usePopup:true
  });
  let data;
  try{
    data=await window.AppleID.auth.signIn();
  }catch(err){
    if(err&&err.error==='popup_closed_by_user') return null;
    throw err;
  }
  const token=data&&data.authorization&&data.authorization.id_token;
  if(!token) throw {code:'oauth-failed',message:'Apple did not return an identity token.'};
  const u=data&&data.user;
  const fullName=u&&u.name?[u.name.firstName,u.name.lastName].filter(Boolean).join(' '):undefined;
  return {
    identityToken:token,
    email:(u&&u.email)||undefined,
    displayName:fullName||undefined
  };
}

async function handleOAuth(provider){
  if(!au||!au.el||au.busy) return;
  const prov=provider==='apple'?'apple':'google';
  const label=prov==='apple'?'Apple':'Google';
  showAuthErr('');
  if(typeof sfx==='function') sfx('tap');

  /* 1. Native Capacitor Apple / Google Sign-In bridge */
  if(typeof NATIVE!=='undefined'&&NATIVE&&NATIVE.auth&&typeof NATIVE.auth.isAvailable==='function'&&NATIVE.auth.isAvailable(prov)){
    setAuthBusy(true,prov);
    try{
      const res=prov==='apple'?await NATIVE.auth.signInWithApple():await NATIVE.auth.signInWithGoogle();
      if(!res){ setAuthBusy(false); return; }
      const token=res.identityToken||res.idToken||'';
      if(!token){
        setAuthBusy(false);
        showAuthErr('Could not complete '+label+' sign-in. Please try again.');
        return;
      }
      await completeOAuth({
        provider:prov,
        identityToken:token,
        email:res.email||undefined,
        displayName:res.fullName||res.name||undefined
      });
    }catch(err){
      handleAuthError(err);
    }
    return;
  }

  /* 2. Web OAuth via /v1/config */
  setAuthBusy(true,prov);
  let cfg;
  try{
    cfg=await REST_CLOUD.getAuthConfig();
  }catch(e){
    cfg={googleClientId:null,appleClientId:null,devProviderSignIn:false};
  }
  if(!au||au.closing) return;

  if(prov==='google'&&cfg.googleClientId){
    try{
      const g=await requestGoogleWebToken(cfg.googleClientId);
      if(!g){ setAuthBusy(false); return; }
      await completeOAuth({
        provider:'google',
        identityToken:g.identityToken,
        email:g.email,
        displayName:g.displayName
      });
    }catch(err){
      handleAuthError(err);
    }
    return;
  }

  if(prov==='apple'&&cfg.appleClientId){
    try{
      const a=await requestAppleWebToken(cfg.appleClientId);
      if(!a){ setAuthBusy(false); return; }
      await completeOAuth({
        provider:'apple',
        identityToken:a.identityToken,
        email:a.email,
        displayName:a.displayName
      });
    }catch(err){
      handleAuthError(err);
    }
    return;
  }

  setAuthBusy(false);
  if(cfg.devProviderSignIn){
    openOAuthPanel(prov);
    return;
  }

  showAuthErr(label+' Sign-In isn’t configured on this host yet. Please sign in with Email below.');
}

async function handleOAuthPanelSubmit(e){
  e.preventDefault();
  if(!au||!au.el||au.busy||!au.oauthPanel) return;
  const prov=au.oauthPanel;
  const emailEl=au.el.querySelector('#auOAuthEmail');
  const nameEl=au.el.querySelector('#auOAuthName');
  const email=String((emailEl&&emailEl.value)||'').trim().toLowerCase();
  const displayName=String((nameEl&&nameEl.value)||'').trim().slice(0,16);

  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
    showAuthErr('Please enter a valid email address.');
    if(emailEl) emailEl.focus();
    return;
  }

  showAuthErr('');
  setAuthBusy(true,'oauth-panel');
  try{
    await completeOAuth({
      provider:prov,
      providerSub:'dev-'+prov+':'+email,
      email,
      displayName:displayName||undefined
    });
  }catch(err){
    handleAuthError(err);
  }
}

async function handleAuthSubmit(e){
  e.preventDefault();
  if(!au||!au.el||au.busy) return;
  const el=au.el;
  const emailEl=el.querySelector('#auEmail');
  const passEl=el.querySelector('#auPass');
  const nameEl=el.querySelector('#auName');
  const email=String((emailEl&&emailEl.value)||'').trim().toLowerCase();
  const password=String((passEl&&passEl.value)||'');
  const displayName=String((nameEl&&nameEl.value)||'').trim().slice(0,16);

  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
    showAuthErr('Please enter a valid email address.');
    if(emailEl) emailEl.focus();
    return;
  }
  if(au.mode==='signup'&&password.length<8){
    showAuthErr('Password must be at least 8 characters.');
    if(passEl) passEl.focus();
    return;
  }
  if(au.mode==='login'&&!password){
    showAuthErr('Please enter your password.');
    if(passEl) passEl.focus();
    return;
  }

  showAuthErr('');
  setAuthBusy(true,'email');
  const wasSignup=au.mode==='signup';
  const shouldGoDaily=Boolean(au.afterIntro||au.afterSignOut);
  try{
    if(wasSignup){
      await REST_CLOUD.signup({
        email,
        password,
        displayName:displayName||(S&&S.name)||'Player',
        countryFlag:au.flag||(S&&S.flag)||'🌐'
      });
    } else {
      await REST_CLOUD.login({email,password});
    }
    if(typeof sfx==='function') sfx('win');
    if(typeof haptic==='function') haptic('win');
    const welcomeName=(S&&S.name&&S.name!=='Player')?(', '+S.name):'';
    closeAuth({goDaily:shouldGoDaily,refresh:!shouldGoDaily});
    if(typeof toast==='function'){
      toast(wasSignup?'Welcome to Brainbow'+welcomeName+'!':'Welcome back'+welcomeName+'!');
    }
  }catch(err){
    handleAuthError(err,{focusPass:true});
  }
}

function handleAuthGuest(){
  if(!au||au.closing||au.busy) return;
  if(typeof sfx==='function') sfx('tap');
  const goDaily=Boolean(au.afterIntro||au.afterSignOut);
  if(typeof REST_CLOUD!=='undefined'&&typeof REST_CLOUD.continueAsGuest==='function'){
    REST_CLOUD.continueAsGuest();
  } else {
    S.prefs.seenAuth=true;
    storeLocal();
  }
  closeAuth({goDaily,refresh:!goDaily});
  if(typeof toast==='function') toast('Playing as guest · Create an account anytime in Profile');
}

function handleAuthClose(){
  if(!au||au.closing||au.busy) return;
  if(au.afterSignOut){
    handleAuthGuest();
    return;
  }
  if(typeof sfx==='function') sfx('tap');
  closeAuth({goDaily:false,refresh:false});
}

function handleAuthSignOut(){
  if(typeof sfx==='function') sfx('tap');
  if(typeof REST_CLOUD!=='undefined'&&typeof REST_CLOUD.signOut==='function'){
    REST_CLOUD.signOut();
  }
  if(typeof toast==='function') toast('Signed out');
}

function openAuth(opts){
  const o=opts||{};
  if(au){
    if(o.mode) setAuthMode(o.mode);
    return;
  }
  const el=document.createElement('div');
  el.id='auth';
  el.setAttribute('role','dialog');
  el.setAttribute('aria-modal','true');
  el.setAttribute('aria-label','Brainbow account');
  el.setAttribute('tabindex','-1');

  au={
    el,
    mode:o.mode==='login'?'login':'signup',
    afterIntro:!!o.afterIntro,
    afterSignOut:!!o.afterSignOut,
    flag:(S&&S.flag)||'🌐',
    flagOpen:false,
    showPw:false,
    busy:false,
    busyKind:null,
    oauthPanel:null,
    closing:false,
    prev:document.activeElement,
    bodyOv:document.body.style.overflow
  };

  el.innerHTML=auHTML(au);
  document.body.appendChild(el);
  document.body.style.overflow='hidden';
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=true; });

  const form=el.querySelector('#auForm');
  if(form) form.addEventListener('submit',handleAuthSubmit);
  const oauthBox=el.querySelector('#auOAuthBox');
  if(oauthBox) oauthBox.addEventListener('submit',handleOAuthPanelSubmit);
  const passEl=el.querySelector('#auPass');
  if(passEl) passEl.addEventListener('input',updatePwHint);

  document.addEventListener('keydown',auKey,true);

  const reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduced&&typeof gsap!=='undefined'){
    gsap.fromTo(el,{autoAlpha:0},{autoAlpha:1,duration:.24,ease:'power2.out'});
    gsap.from($$('.au-hero, .au-card',el),{y:18,autoAlpha:0,duration:.42,stagger:.07,ease:'expo.out',clearProps:'transform,opacity,visibility'});
  } else if(!reduced){
    el.classList.add('au-in');
  }
  el.focus({preventScroll:true});
}

function auFinish(st,opts){
  const o=opts||{};
  if(st.el&&st.el.parentNode) st.el.remove();
  if(au===st) au=null;
  document.body.style.overflow=st.bodyOv;
  ['#app','nav.bottom'].forEach(s=>{ const n=$(s); if(n) n.inert=false; });
  if(o.goDaily){
    if(typeof setView==='function') setView('daily');
    else { if(typeof renderHeader==='function') renderHeader(); if(typeof renderView==='function') renderView(true); }
  } else {
    if(o.refresh){
      if(typeof renderHeader==='function') renderHeader();
      if(typeof renderView==='function') renderView();
    }
    if(st.prev&&st.prev.isConnected&&st.prev.focus) st.prev.focus({preventScroll:true});
  }
}

function closeAuth(opts){
  if(!au||au.closing) return;
  const st=au; st.closing=true;
  document.removeEventListener('keydown',auKey,true);
  const reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduced&&typeof gsap!=='undefined'){
    gsap.to(st.el,{autoAlpha:0,duration:.22,ease:'power2.in',onComplete:()=>auFinish(st,opts)});
  } else {
    auFinish(st,opts);
  }
}

onAct({
  openauth:d=>openAuth({mode:(d&&d.k)||'signup'}),
  authmode:d=>setAuthMode(d&&d.k),
  authguest:()=>handleAuthGuest(),
  authclose:()=>handleAuthClose(),
  authflag:d=>setAuthFlag(d&&d.k),
  authflagtoggle:()=>toggleAuthFlagPicker(),
  authtogglepw:()=>toggleAuthPw(),
  authoauth:d=>handleOAuth(d&&d.k),
  authoauthback:()=>closeOAuthPanel(),
  authsignout:()=>handleAuthSignOut()
});
