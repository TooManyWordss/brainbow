'use strict';
/* Slip Out — slide the bars along their own lines until the red one can slip out of the door.
   Boards come from slip-data.js: each was solved by computer, so the target is the fewest moves possible. */
GEN.slip=function(lv,opts){
  const L=typeof lv==='number'?lv:diffLv();
  const bank=SLIP_BOARDS[L];
  if(opts&&opts.pickRandom){
    return {code:bank[rnd(bank.length)],flip:rnd(2)===1};
  }
  const day=dayNo();
  const idx=((day%bank.length)+bank.length)%bank.length;
  const flip=(Math.floor(day/bank.length)&1)===1;
  return {code:bank[idx],flip};
};
IMPL.slip=function(el,preset){
  const raw=preset||GEN.slip(diffLv());
  const code=raw.code, flip=!!raw.flip;
  /* four digits per bar: upright?, length, line, start. The first bar is the red one. Every second lap through the set is mirrored. */
  const bars=code.match(/\d{4}/g).map(q=>{ const v=+q[0], len=+q[1], f=+q[2], p=+q[3]; return flip?{v,len,f:v?f:5-f,p:v?6-len-p:p}:{v,len,f,p}; });
  const start=bars.map(b=>b.p), EXIT=bars[0].f, M=bars.length;
  const bv=new Uint8Array(M), blen=new Uint8Array(M), bf=new Uint8Array(M), W=new Float64Array(M);
  for(let i=0;i<M;i++){ bv[i]=bars[i].v; blen[i]=bars[i].len; bf[i]=bars[i].f; W[i]=5**i; }
  const occ=new Uint8Array(36);
  function fillOcc(a){
    occ.fill(0);
    for(let i=0;i<M;i++){
      const v=bv[i], l=blen[i], f=bf[i], p=a[i];
      if(v){ for(let k=0;k<l;k++) occ[(p+k)*6+f]=1; }
      else { const row=f*6+p; for(let k=0;k<l;k++) occ[row+k]=1; }
    }
  }
  /* shortest way out from any position, as [bar, newStart] steps */
  function solve(from){
    let kStart=0; for(let i=0;i<M;i++) kStart+=from[i]*W[i];
    const seen=new Set([kStart]), q=[from.slice()], qk=[kStart], par=[-1], mvI=[-1], mvP=[-1];
    for(let h=0;h<q.length;h++){
      const a=q[h], k0=qk[h];
      if(a[0]===4){
        const path=[];
        for(let c=h;c>0;c=par[c]) path.push([mvI[c],mvP[c]]);
        path.reverse();
        return path;
      }
      fillOcc(a);
      for(let i=0;i<M;i++){
        const v=bv[i], l=blen[i], f=bf[i], ai=a[i], wi=W[i];
        if(v){
          for(let p=ai-1;p>=0&&!occ[p*6+f];p--){
            const k=k0+(p-ai)*wi;
            if(!seen.has(k)){ seen.add(k); const b=a.slice(); b[i]=p; q.push(b); qk.push(k); par.push(h); mvI.push(i); mvP.push(p); }
          }
          for(let p=ai+1;p+l<=6&&!occ[(p+l-1)*6+f];p++){
            const k=k0+(p-ai)*wi;
            if(!seen.has(k)){ seen.add(k); const b=a.slice(); b[i]=p; q.push(b); qk.push(k); par.push(h); mvI.push(i); mvP.push(p); }
          }
        } else {
          const row=f*6;
          for(let p=ai-1;p>=0&&!occ[row+p];p--){
            const k=k0+(p-ai)*wi;
            if(!seen.has(k)){ seen.add(k); const b=a.slice(); b[i]=p; q.push(b); qk.push(k); par.push(h); mvI.push(i); mvP.push(p); }
          }
          for(let p=ai+1;p+l<=6&&!occ[row+p+l-1];p++){
            const k=k0+(p-ai)*wi;
            if(!seen.has(k)){ seen.add(k); const b=a.slice(); b[i]=p; q.push(b); qk.push(k); par.push(h); mvI.push(i); mvP.push(p); }
          }
        }
      }
    }
    return null;
  }
  const par=solve(start).length;
  let pos=start.slice(), past=[], hints=0, busy=false;
  const COL=['#2F7CF6','#0FA3A3','#8E4EC6','#3E9E4F','#D98A00','#5B6B8C'];
  pips(0,1);
  let boardEl=null, nodes=[], movesEl=null, msgEl=null, abtnEls=[];
  function draw(msg,kind){
    el.innerHTML='<div class="gwrap"><div class="ppbar"><span>Moves <b class="num">'+past.length+'</b></span><span>Best possible <b class="num">'+par+'</b></span></div>'+
      '<div class="slwrap"><div class="slb" role="group" aria-label="Board. The red bar leaves on the right of row '+(EXIT+1)+'">'+
      [...Array(36)].map((_,i)=>'<i class="slc" style="left:'+(i%6)*100/6+'%;top:'+((i/6)|0)*100/6+'%"></i>').join('')+
      bars.map((b,i)=>'<button class="slk'+(i?'':' me')+(b.v?' v':'')+'" data-i="'+i+'" style="width:'+(b.v?1:b.len)*100/6+'%;height:'+(b.v?b.len:1)*100/6+'%;--k:'+(i?COL[(i-1)%COL.length]:'#E5484D')+'" aria-label="'+(i?(b.v?'Upright':'Flat')+' bar, '+b.len+' long':'Red bar')+'. Arrow keys slide it"><span>'+(i?'':'<i></i><i></i>')+'</span></button>').join('')+
      '</div><i class="slx" style="top:'+(EXIT+.5)*100/6+'%" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></i></div>'+
      gMsg(msg,kind)+gBar([['undo','Undo',!past.length],['reset','Start over',!past.length]])+'</div>';
    boardEl=el.querySelector('.slb');
    nodes=bars.map((_,i)=>el.querySelector('.slk[data-i="'+i+'"]'));
    movesEl=el.querySelector('.ppbar b');
    msgEl=el.querySelector('.gmsg');
    abtnEls=[...el.querySelectorAll('.abtn')];
    for(let i=0;i<M;i++) put(i);
  }
  function put(i,at){ const b=bars[i], x=at==null?pos[i]:at; nodes[i].style.transform=b.v?'translate('+b.f*100+'%,'+x*100/b.len+'%)':'translate('+x*100/b.len+'%,'+b.f*100+'%)'; }
  function refresh(){
    for(let i=0;i<M;i++){ put(i); nodes[i].classList.remove('hintglow'); }
    if(movesEl) movesEl.textContent=past.length;
    abtnEls.forEach(x=>{ x.disabled=!past.length||busy; });
    if(msgEl){ msgEl.className='gmsg'; msgEl.textContent=''; }
  }
  function reach(i){
    fillOcc(pos);
    const v=bv[i], l=blen[i], f=bf[i];
    let a=pos[i], z=pos[i];
    if(v){
      while(a>0&&!occ[(a-1)*6+f]) a--;
      while(z+l<6&&!occ[(z+l)*6+f]) z++;
    } else {
      const row=f*6;
      while(a>0&&!occ[row+a-1]) a--;
      while(z+l<6&&!occ[row+z+l]) z++;
    }
    return [a,z];
  }
  function undo(){ if(!past.length||busy||gPaused) return; const h=past.pop(); if(h[0]==='all') pos=h[1]; else pos[h[0]]=h[1]; sfx('tap'); refresh(); }
  function reset(){ if(!past.length||busy||gPaused) return; past.push(['all',pos.slice()]); pos=start.slice(); sfx('tap'); refresh(); }
  function move(i,p){
    if(!Number.isFinite(p)||p===pos[i]){ put(i); return; }
    /* pushing the same bar again carries on the same move */
    const last=past[past.length-1];
    if(last&&last[0]===i){ if(last[1]===p) past.pop(); } else past.push([i,pos[i]]);
    pos[i]=p; sfx('tap'); refresh();
    if(pos[0]===4){ busy=true; refresh(); const m=past.length; sfx('good');
      gLater(()=>{ const b=nodes[0]; b.classList.add('out'); b.style.transform='translate(420%,'+EXIT*100+'%)'; },180);
      const score=100-Math.min(45,Math.max(0,m-par)*50/par)-hints*8;
      gLater(()=>stageClear('✓ Slipped out!',m+' moves · best possible '+par,()=>showResult(Math.max(30,Math.round(score)))),750); }
  }
  el.onclick=e=>{ const r=e.target.closest('[data-r]'); if(!r||busy||gPaused||!past.length) return;
    if(r.dataset.r==='undo') undo(); else reset(); };
  el.onpointerdown=e=>{
    const k=e.target.closest('.slk'); if(!k||busy||gPaused||e.button>0||!e.isPrimary) return;
    const i=+k.dataset.i, b=bars[i], rect=boardEl.getBoundingClientRect(), size=(b.v?rect.height:rect.width)/6;
    if(!(size>0)) return;
    const [a,z]=reach(i), p0=pos[i], c0=b.v?e.clientY:e.clientX, ses=gSession;
    let at=p0, dir=0, moved=false;
    k.classList.add('drag'); holdPointer(el,e.pointerId);
    const end=ok=>{
      untrack(); gestureStop=null; releasePointer(el,e.pointerId);
      if(ses!==gSession) return;
      k.classList.remove('drag');
      if(moved) swallowClick();
      if(ok&&!gPaused){
        const bias=dir||(at>p0?1:at<p0?-1:0);
        const dest=Math.max(a,Math.min(z,Math.round(at+bias*.25)));
        move(i,dest);
      } else put(i);
    };
    const untrack=trackPointer(e.pointerId,ev=>{
      if(ses!==gSession||gPaused) return end(false);
      ev.preventDefault();
      const delta=(b.v?ev.clientY:ev.clientX)-c0;
      if(!moved&&Math.abs(delta)>4) moved=true;
      const nd=Math.max(a,Math.min(z,p0+delta/size));
      if(Math.abs(nd-at)>.02) dir=nd>at?1:-1;
      at=nd; put(i,at);
    },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  el.onkeydown=e=>{ const k=e.target.closest('.slk'); if(!k||busy||gPaused) return; const i=+k.dataset.i, b=bars[i];
    const d=(b.v?{ArrowUp:-1,ArrowDown:1}:{ArrowLeft:-1,ArrowRight:1})[e.key]; if(!d) return; e.preventDefault();
    const [a,z]=reach(i), p=pos[i]+d; if(p>=a&&p<=z) move(i,p); else sfx('bad'); };
  function onKey(e){
    if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
    if(e.key==='z'||e.key==='Z'){ if(past.length){ e.preventDefault(); undo(); } }
    else if(e.key==='r'||e.key==='R'){ if(past.length){ e.preventDefault(); reset(); } }
  }
  gOn(document,'keydown',onKey);
  gSolve(()=>{ const way=solve(start); if(!way) return null; const PC=['#E5484D','#2F7CF6','#2FA84F','#8E4EC6','#D98A00','#0FA3A3','#C2378F','#5B6B8C','#7A4A33','#1D4ED8'], cells=(p,i)=>Array.from({length:blen[i]},(_,k)=>bv[i]?[p[i]+k,bf[i]]:[bf[i],p[i]+k]);
    const name=i=>i?'bar '+i:'the red bar', board=Array.from({length:6},()=>Array.from({length:6},()=>['','']));
    start.forEach((_,i)=>cells(start,i).forEach(([r,c])=>{ board[r][c]=[i?String(i):'R',i?PC[1+(i-1)%9]:PC[0]]; }));
    const at=start.slice(), steps=way.map(([i,p])=>{ const d=p-at[i]; at[i]=p; return 'Slide '+name(i)+' '+(bv[i]?(d<0?'up':'down'):(d<0?'left':'right'))+' '+Math.abs(d); });
    return {a:['The puzzle as it started. The fewest slides is '+way.length+'.',{g:board}],s:steps}; });
  gHint(()=>{
    if(busy) return null;
    const path=solve(pos); if(!path||!path.length) return null;
    const [i,p]=path[0], b=bars[i], d=p-pos[i], dir=b.v?(d<0?'up':'down'):(d<0?'left':'right');
    return ()=>{ hints++; hintShow(el,'Slide the glowing bar '+dir+' '+Math.abs(d)+'. '+(path.length>1?path.length-1+' more after that.':'Then it is free!'),'.slk[data-i="'+i+'"]'); };
  });
  draw('Slide the bars so the red one can leave');
};
