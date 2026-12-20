'use strict';
/* ---------- personal admin ----------
   The owner's account can switch the Today board from the daily 14 to every game in GAMES (for testing them all).
   Admins are matched by the SHA-256 of their signed-in email, so no address sits in the source. Local dev servers
   (http://localhost, not the https://localhost Capacitor apps run on) count as admin too. To add an admin: sha256 of the lowercased, trimmed email. */
const ADMIN_HASHES=['ada6ebb668fedcb4a2051409489d5d9be84953f716cf28802d718fa975337f14'];
const ADMIN_DEV=location.protocol==='http:'&&/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
let adminFor=null, adminOk=false, adminBusy=false;

function isAdmin(){
  if(ADMIN_DEV) return true;
  const email=String((S.account&&S.account.email)||'').trim().toLowerCase();
  if(!email||!isSignedInAccount()) return false;
  if(adminFor===email) return adminOk;
  if(!adminBusy&&window.crypto&&crypto.subtle){
    adminBusy=true;
    crypto.subtle.digest('SHA-256',new TextEncoder().encode(email)).then(buf=>{
      const hex=Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
      adminFor=email; adminOk=ADMIN_HASHES.includes(hex); adminBusy=false;
      if(adminOk&&typeof renderView==='function') renderView(); /* the check is async: show the admin bits once it lands */
    },()=>{ adminBusy=false; });
  }
  return false;
}
/* admin mode on: Today shows every game instead of the day's rotating 14 */
function adminAll(){ return isAdmin()&&!!S.prefs.adminAll; }
/* every game, in the board's LOBBY order (new games not yet in LOBBY join at the end) */
function allGamesBoard(){
  return LOBBY.concat(GAMES.map(g=>g.id).filter(id=>!LOBBY.includes(id))).map(id=>GAMES.find(g=>g.id===id)).filter(Boolean);
}
function adminSectionHTML(){
  if(!isAdmin()) return '';
  return '<div class="secthead">Admin</div><div class="card setcard">'+
    switchRow('adminAll','Show all '+GAMES.length+' games on Today','Only on your account. Everyone else sees the daily '+BOARD_MAX+'.')+
  '</div>';
}
