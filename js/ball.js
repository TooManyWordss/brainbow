'use strict';
/* ---------- the game ball ----------
   A truncated icosahedron (football) drawn with CSS 3D: 20 hexagons + 12 pentagons.
   Opposite hexagons share a game, so every game shows up on both sides; the last pair is "Surprise me".
   Drag to spin it, tap a hexagon to play. */
const BALL=(()=>{
  const phi=(1+Math.sqrt(5))/2;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/Math.hypot(...a));
  /* icosahedron */
  const V=[];
  for(const s1 of [-1,1]) for(const s2 of [-1,1]) V.push([0,s1,s2*phi],[s1,s2*phi,0],[s2*phi,0,s1]);
  const adj=V.map(()=>[]);
  for(let i=0;i<12;i++) for(let j=i+1;j<12;j++){ const d=sub(V[i],V[j]); if(Math.abs(dot(d,d)-4)<1e-6){ adj[i].push(j); adj[j].push(i); } }
  const P=(a,b)=>add(V[a],mul(sub(V[b],V[a]),1/3));
  const faces=[];
  for(let a=0;a<12;a++) for(const b of adj[a]) if(b>a) for(const c of adj[b]) if(c>b && adj[a].includes(c))
    faces.push({hex:true,pts:[P(a,b),P(b,a),P(b,c),P(c,b),P(c,a),P(a,c)]});
  for(let a=0;a<12;a++){ const n=norm(V[a]); const ref=norm(sub(P(a,adj[a][0]),V[a])), ref2=cross(n,ref);
    const pts=adj[a].map(b=>P(a,b)).sort((p,q)=>{ const dp=sub(p,V[a]), dq=sub(q,V[a]);
      return Math.atan2(dot(dp,ref2),dot(dp,ref))-Math.atan2(dot(dq,ref2),dot(dq,ref)); });
    faces.push({hex:false,pts}); }
  const RAD=Math.hypot(...faces[0].pts[0]);
  /* local frame per face: N outward, V "down" (projected world down), U = V × N so U×V = N */
  faces.forEach(f=>{
    f.pts=f.pts.map(p=>mul(p,1/RAD));
    f.c=mul(f.pts.reduce(add,[0,0,0]),1/f.pts.length); f.n=norm(f.c);
    let down=sub([0,1,0],mul(f.n,f.n[1])); if(Math.hypot(...down)<.2) down=sub([0,0,1],mul(f.n,f.n[2]));
    f.v=norm(down); f.u=cross(f.v,f.n);
    f.loc=f.pts.map(p=>{ const d=sub(p,f.c); return [dot(d,f.u),dot(d,f.v)]; });
  });
  /* assign games to antipodal hexagon pairs */
  const hexes=faces.filter(f=>f.hex); const seen=new Set(); let slot=0;
  hexes.forEach(h=>{ if(seen.has(h)) return;
    const opp=hexes.find(o=>o!==h&&dot(o.n,h.n)<-.99); seen.add(h); seen.add(opp);
    const id=slot<GAMES.length?GAMES[slot].id:'?'; h.g=id; if(opp) opp.g=id; slot++; });
  /* start with a hexagon facing the viewer */
  let M=(()=>{ const f=hexes[0], z=f.n, y0=norm(sub([0,1,0],mul(z,z[1]))), x=cross(y0,z);
    return [x,y0,z]; })(); /* rows: world axes expressed in ball space, i.e. a rotation taking f.n to +z */
  const rotP=p=>[dot(M[0],p),dot(M[1],p),dot(M[2],p)];
  function rotate(axis,ang){ /* M = R(axis,ang) · M */
    if(!ang) return; const [x,y,z]=norm(axis), c=Math.cos(ang), s=Math.sin(ang), t=1-c;
    const R=[[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]];
    M=R.map(r=>[0,1,2].map(j=>r[0]*M[0][j]+r[1]*M[1][j]+r[2]*M[2][j]));
    /* keep it a clean rotation */
    const a=norm(M[0]), b=norm(sub(M[1],mul(a,dot(a,M[1])))); M=[a,b,cross(a,b)]; }

  let el=null, ballEl=null, capEl=null, R=160, raf=0, vel=[0,0], drag=null, lastFront=null, idle=0, aim=null, settle=false, touched=false, selFace=null, faceEls=[];
  const f6=n=>n.toFixed(5);
  function faceHTML(f,i){
    const xs=f.loc.map(p=>p[0]*R), ys=f.loc.map(p=>p[1]*R);
    const minx=Math.min(...xs), miny=Math.min(...ys), w=Math.max(...xs)-minx, h=Math.max(...ys)-miny;
    const k=.955; /* shrink a touch so the seams show */
    const poly=kk=>'polygon('+f.loc.map(p=>((p[0]*R*kk-minx)/w*100).toFixed(2)+'% '+((p[1]*R*kk-miny)/h*100).toFixed(2)+'%').join(',')+')';
    const clip=poly(k), clipIn=poly(k*.86); /* the gap between the two is the hexagon's lining */
    const C=mul(f.c,R);
    /* translateZ/scale sit in the face's own frame, so --pz lifts it straight out of the ball */
    const m='matrix3d('+[...f.u,0,...f.v,0,...f.n,0,...C,1].map(f6).join(',')+') translateZ(var(--pz,0px)) scale(var(--ps,1)) translate('+minx.toFixed(2)+'px,'+miny.toFixed(2)+'px)';
    const st='width:'+w.toFixed(2)+'px;height:'+h.toFixed(2)+'px;transform:'+m+';clip-path:'+clip+';-webkit-clip-path:'+clip;
    const fill='<span class="hfill" style="clip-path:'+clipIn+';-webkit-clip-path:'+clipIn+'"></span>';
    if(!f.hex) return '<div class="bface pent" style="'+st+'"></div>';
    if(f.g==='?') return '<button class="bface hex surprise" data-act="open" data-g="?" data-f="'+i+'" style="'+st+';--c:var(--accent)" aria-label="Surprise me: a random game">'+fill+
      '<span class="hin"><b class="q">?</b><span class="hn">Surprise</span></span></button>';
    const g=GAMES.find(x=>x.id===f.g), done=freshToday().ids.includes(g.id);
    return '<button class="bface hex'+(done?' done':'')+'" data-act="open" data-g="'+g.id+'" data-f="'+i+'" style="'+st+';--c:'+INTEL[g.intel].c+'" aria-label="Play '+esc(g.name)+(done?', solved today, best '+S.best[g.id]:'')+'">'+fill+
      '<span class="hin">'+glyphSVG(g.id)+'<span class="hn">'+esc(g.name)+'</span>'+(done?'<span class="hok">✓ '+S.best[g.id]+'</span>':'')+'</span></button>';
  }
  function apply(){
    if(!ballEl) return;
    /* CSS matrix3d is column-major; the columns of M are its images of the x/y/z axes */
    ballEl.style.transform='matrix3d('+[M[0][0],M[1][0],M[2][0],0,M[0][1],M[1][1],M[2][1],0,M[0][2],M[1][2],M[2][2],0,0,0,0,1].map(f6).join(',')+')';
    /* caption: the hexagon facing you */
    let best=null,bz=-2; hexes.forEach(h=>{ const z=dot(M[2],h.n); if(z>bz){ bz=z; best=h; } });
    if(best&&best!==selFace){
      if(selFace&&faceEls[faces.indexOf(selFace)]) faceEls[faces.indexOf(selFace)].classList.remove('sel');
      selFace=best; const fe=faceEls[faces.indexOf(best)]; if(fe) fe.classList.add('sel');
      if(touched) tone(720,.03);
    }
    /* keep the selected label level on screen, whatever way the ball landed */
    if(selFace){ const fe=faceEls[faces.indexOf(selFace)], hin=fe&&fe.querySelector('.hin');
      if(hin){ const u=rotP(selFace.u); hin.style.transform='rotate('+(-Math.atan2(u[1],u[0])).toFixed(4)+'rad)'; } }
    faceEls.forEach(x=>{ if(x!==faceEls[faces.indexOf(selFace)]){ const h=x.querySelector&&x.querySelector('.hin'); if(h&&h.style.transform) h.style.transform=''; } });
    if(best&&best.g!==lastFront){ lastFront=best.g;
      if(capEl){ const play='<button class="btn primary sm bplay" data-act="open" data-g="'+best.g+'">Play ▸</button>';
        if(best.g==='?') capEl.innerHTML='<b>Surprise me</b><span>a random game</span>'+play;
        else { const g=GAMES.find(x=>x.id===best.g); capEl.innerHTML='<b style="color:color-mix(in srgb,'+INTEL[g.intel].c+' 70%,var(--ink))">'+esc(g.name)+'</b><span>'+INTEL[g.intel].n+' · '+esc(g.tag)+'</span>'+play; } } }
  }
  /* turn the ball so face f looks straight at the viewer */
  function spinTo(f){
    const z=rotP(f.n), ang=Math.acos(Math.max(-1,Math.min(1,z[2]))); if(ang<1e-3){ aim=null; return; }
    let ax=cross(z,[0,0,1]); if(Math.hypot(...ax)<1e-3) ax=[0,1,0];
    vel=[0,0]; if(reducedMotion()){ rotate(ax,ang); aim=null; apply(); return; }
    aim={ax,left:ang};
  }
  function frontHex(){ let best=null,bz=-2; hexes.forEach(h=>{ const z=dot(M[2],h.n); if(z>bz){ bz=z; best=h; } }); return best; }
  function frame(){
    raf=0; if(!el||!document.body.contains(el)){ el=null; return; }
    if(!document.hidden && $('#gameovl').hidden && !drag){
      const sp=Math.hypot(vel[0],vel[1]);
      if(aim){ const st=Math.min(aim.left,Math.max(.012,aim.left*.18)); rotate(aim.ax,st); aim.left-=st; if(aim.left<=1e-4) aim=null; idle=0; }
      else if(sp>.02){ rotate([-vel[1],vel[0],0],sp/R); vel=[vel[0]*.94,vel[1]*.94]; idle=0; }
      else if(settle){ settle=false; spinTo(frontHex()); }
      else if(!touched&&!reducedMotion()){ idle++; if(idle>40) rotate([.18,1,0],.0032); }
      apply();
    }
    raf=requestAnimationFrame(frame);
  }
  function mount(host){
    el=host; if(!el) return;
    R=Math.max(120,Math.min(175,Math.floor((el.clientWidth||340)/2)-14));
    el.style.setProperty('--R',R+'px');
    el.innerHTML='<div class="bstage"><div class="bback"></div><div class="ball">'+faces.map(faceHTML).join('')+'</div><div class="bshine" aria-hidden="true"></div></div>';
    ballEl=el.querySelector('.ball'); capEl=document.getElementById('ballcap'); lastFront=null; selFace=null; aim=null;
    faceEls=[]; ballEl.querySelectorAll('.bface').forEach((x,i)=>{ faceEls[i]=x; }); apply();
    const stage=el.querySelector('.bstage');
    stage.onpointerdown=e=>{
      if(e.button>0) return;
      drag={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,t:performance.now(),moved:false}; vel=[0,0]; aim=null; touched=true;
      const move=ev=>{ if(!drag) return;
        const dx=ev.clientX-drag.lx, dy=ev.clientY-drag.ly;
        if(!drag.moved && Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<6) return;
        drag.moved=true; ev.preventDefault();
        rotate([-dy,dx,0],Math.hypot(dx,dy)/R); apply();
        const now=performance.now(), dt=Math.max(8,now-drag.t);
        vel=[dx/dt*16,dy/dt*16]; drag.lx=ev.clientX; drag.ly=ev.clientY; drag.t=now; };
      const up=()=>{ window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up);
        if(drag&&drag.moved){ swallowClick(); if(performance.now()-drag.t>90) vel=[0,0]; settle=true; }
        drag=null; idle=0; };
      window.addEventListener('pointermove',move,{passive:false}); window.addEventListener('pointerup',up); window.addEventListener('pointercancel',up);
    };
    stage.addEventListener('click',e=>{ const b=e.target.closest('.bface.hex'); if(!b) return;
      if(!b.classList.contains('sel')){ e.preventDefault(); e.stopPropagation(); touched=true; spinTo(faces[+b.dataset.f]); } },true);
    /* keyboard: turn the ball to show the focused hexagon */
    stage.addEventListener('focusin',e=>{ const b=e.target.closest('[data-f]'); if(!b) return; const f=faces[+b.dataset.f];
      const z=rotP(f.n); if(z[2]<.85){ let ax=cross(z,[0,0,1]); if(Math.hypot(...ax)<1e-3) ax=[0,1,0]; rotate(ax,Math.acos(Math.max(-1,Math.min(1,z[2])))); apply(); } });
    if(!raf) raf=requestAnimationFrame(frame);
  }
  return {mount};
})();
