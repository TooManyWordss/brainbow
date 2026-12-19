'use strict';
/* Slip Out — slide the bars along their own lines until the red one can slip out of the door.
   Boards come from slip-data.js: each was solved by computer, so the target is the fewest moves possible. */
IMPL.slip=function(el){
  const bank=SLIP_BOARDS[diffLv()], day=dayNo(), code=bank[day%bank.length], flip=((day/bank.length)|0)%2===1;
  /* four digits per bar: upright?, length, line, start. The first bar is the red one. Every second lap through the set is mirrored. */
  const bars=code.match(/\d{4}/g).map(q=>{ const v=+q[0], len=+q[1], f=+q[2], p=+q[3]; return flip?{v,len,f:v?f:5-f,p:v?6-len-p:p}:{v,len,f,p}; });
  const start=bars.map(b=>b.p), EXIT=bars[0].f;
  /* every slide open from a position: cb(bar, newStart) */
  function slides(pos,cb){
    const g=new Uint8Array(36); bars.forEach((b,i)=>{ for(let k=0;k<b.len;k++) g[b.v?(pos[i]+k)*6+b.f:b.f*6+pos[i]+k]=1; });
    bars.forEach((b,i)=>{ const full=x=>g[b.v?x*6+b.f:b.f*6+x];
      for(let p=pos[i]-1;p>=0&&!full(p);p--) cb(i,p); for(let p=pos[i]+1;p+b.len<=6&&!full(p+b.len-1);p++) cb(i,p); });
  }
  /* shortest way out from any position, as [bar, newStart] steps */
  function solve(from){
    const W=bars.map((_,i)=>5**i), key=a=>a.reduce((s,x,i)=>s+x*W[i],0), seen=new Map([[key(from),null]]), q=[from];
    for(let h=0;h<q.length;h++){ const a=q[h], k0=key(a);
      if(a[0]===4){ const path=[]; for(let k=k0;seen.get(k);){ const [pk,i,p]=seen.get(k); path.unshift([i,p]); k=pk; } return path; }
      slides(a,(i,p)=>{ const k=k0+(p-a[i])*W[i]; if(!seen.has(k)){ seen.set(k,[k0,i,p]); const b=a.slice(); b[i]=p; q.push(b); } }); }
    return null;
  }
  const par=solve(start).length;
  let pos=start.slice(), past=[], hints=0, busy=false;
  const COL=['#2F7CF6','#0FA3A3','#8E4EC6','#3E9E4F','#D98A00','#5B6B8C'];
  pips(0,1);
  function draw(msg,kind){
    el.innerHTML='<div class="gwrap"><div class="ppbar"><span>Moves <b class="num">'+past.length+'</b></span><span>Best possible <b class="num">'+par+'</b></span></div>'+
      '<div class="slwrap"><div class="slb" role="group" aria-label="Board. The red bar leaves on the right of row '+(EXIT+1)+'">'+
      [...Array(36)].map((_,i)=>'<i class="slc" style="left:'+(i%6)*100/6+'%;top:'+((i/6)|0)*100/6+'%"></i>').join('')+
      bars.map((b,i)=>'<button class="slk'+(i?'':' me')+(b.v?' v':'')+'" data-i="'+i+'" style="width:'+(b.v?1:b.len)*100/6+'%;height:'+(b.v?b.len:1)*100/6+'%;--k:'+(i?COL[(i-1)%COL.length]:'#E5484D')+'" aria-label="'+(i?(b.v?'Upright':'Flat')+' bar, '+b.len+' long':'Red bar')+'. Arrow keys slide it"><span>'+(i?'':'<i></i><i></i>')+'</span></button>').join('')+
      '</div><i class="slx" style="top:'+(EXIT+.5)*100/6+'%" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></i></div>'+
      gMsg(msg,kind)+gBar([['undo','Undo',!past.length],['reset','Start over',!past.length]])+'</div>';
    bars.forEach((_,i)=>put(i));
  }
  const node=i=>el.querySelector('.slk[data-i="'+i+'"]');
  function put(i,at){ const b=bars[i], x=at==null?pos[i]:at; node(i).style.transform=b.v?'translate('+b.f*100+'%,'+x*100/b.len+'%)':'translate('+x*100/b.len+'%,'+b.f*100+'%)'; }
  function refresh(){ bars.forEach((_,i)=>put(i)); el.querySelector('.ppbar b').textContent=past.length; el.querySelectorAll('.abtn').forEach(x=>{ x.disabled=!past.length||busy; });
    el.querySelectorAll('.hintglow').forEach(x=>x.classList.remove('hintglow')); const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg'; m.textContent=''; } }
  const reach=i=>{ let a=pos[i], z=pos[i]; slides(pos,(j,p)=>{ if(j===i){ a=Math.min(a,p); z=Math.max(z,p); } }); return [a,z]; };
  function move(i,p){
    if(p===pos[i]){ put(i); return; }
    /* pushing the same bar again carries on the same move */
    const last=past[past.length-1];
    if(last&&last[0]===i){ if(last[1]===p) past.pop(); } else past.push([i,pos[i]]);
    pos[i]=p; sfx('tap'); refresh();
    if(pos[0]===4){ busy=true; refresh(); const m=past.length; sfx('good');
      gLater(()=>{ const b=node(0); b.classList.add('out'); b.style.transform='translate(420%,'+EXIT*100+'%)'; },180);
      const score=100-Math.min(45,Math.max(0,m-par)*50/par)-hints*8;
      gLater(()=>stageClear('✓ Slipped out!',m+' moves · best possible '+par,()=>showResult(Math.max(30,Math.round(score)))),750); }
  }
  el.onclick=e=>{ const r=e.target.closest('[data-r]'); if(!r||busy||!past.length) return; sfx('tap');
    if(r.dataset.r==='undo'){ const [i,p]=past.pop(); pos[i]=p; } else { pos=start.slice(); past=[]; } refresh(); };
  el.onpointerdown=e=>{
    const k=e.target.closest('.slk'); if(!k||busy||gPaused||e.button>0||!e.isPrimary) return;
    const i=+k.dataset.i, b=bars[i], [a,z]=reach(i), p0=pos[i], size=el.querySelector('.slb').clientWidth/6, c0=b.v?e.clientY:e.clientX, ses=gSession;
    let at=p0; k.classList.add('drag'); holdPointer(el,e.pointerId);
    const end=ok=>{ untrack(); gestureStop=null; if(ses!==gSession) return; k.classList.remove('drag'); ok?move(i,Math.round(at)):put(i); };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return end(false); ev.preventDefault();
      at=Math.max(a,Math.min(z,p0+((b.v?ev.clientY:ev.clientX)-c0)/size)); put(i,at); },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  el.onkeydown=e=>{ const k=e.target.closest('.slk'); if(!k||busy||gPaused) return; const i=+k.dataset.i, b=bars[i];
    const d=(b.v?{ArrowUp:-1,ArrowDown:1}:{ArrowLeft:-1,ArrowRight:1})[e.key]; if(!d) return; e.preventDefault();
    const [a,z]=reach(i), p=pos[i]+d; if(p>=a&&p<=z) move(i,p); else sfx('bad'); };
  gHint(()=>{
    if(busy) return null;
    const path=solve(pos); if(!path||!path.length) return null;
    const [i,p]=path[0], b=bars[i], d=p-pos[i], dir=b.v?(d<0?'up':'down'):(d<0?'left':'right');
    return ()=>{ hints++; hintShow(el,'Slide the glowing bar '+dir+' '+Math.abs(d)+'. '+(path.length>1?path.length-1+' more after that.':'Then it is free!'),'.slk[data-i="'+i+'"]'); };
  });
  draw('Slide the bars so the red one can leave');
};
