'use strict';
/* ---------- economy ---------- */
function tryBuy(kind,key,price){
  const ownArr = kind==='f'?S.owned.f:kind==='a'?S.owned.a:S.owned.b;
  const k = kind==='b'?Number(key):key;
  const owned = S.premium || ownArr.includes(k);
  if(owned){ equip(kind,k); return; }
  if(S.coins<price){ toast('Not enough gold — solve puzzles to earn more'); openGold(); return; }
  S.coins-=price; ownArr.push(k); equip(kind,k); toast('Unlocked for '+price+' gold');
}
function equip(kind,k){ if(kind==='f')S.avatar.face=k; else if(kind==='a')S.avatar.acc=k; else S.avatar.bg=Number(k);
  S.updated=Date.now(); save(); syncUp(); renderView(); }
