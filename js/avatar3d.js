'use strict';
/* ---------- 3D avatars (three.js) ----------
   build(av)    → a THREE.Group: head, face features, hair, hat, glasses, body
   AV3D.viewer  → the rotating preview on the profile
   AV3D.hydrate → fills every <img data-avk> on the page with a rendered snapshot (cached)
   Everything is made of simple rounded shapes with soft lighting, for a clay-toy look. */
const AV3D=(()=>{
  const T=window.THREE;
  let ok=false; try{ ok=!!(T && document.createElement('canvas').getContext('webgl')); }catch(e){}
  const key=(av,fr)=>(fr||'icon')+'|'+AVKEYS.map(k=>av[k]).join(',');
  const AVKEYS=['skin','shape','jaw','cheeks','eyes','eyeC','brows','nose','mouth','facial','hair','hairC','hat','glasses','ears','gearC','shirt'];
  if(!ok) return {ok:false,key,hydrate(){},viewer:{mount(){},set(){}}};

  /* ----- materials & shared shapes ----- */
  const col=h=>new T.Color(h).convertSRGBToLinear();
  /* cached materials and shapes are shared by every avatar; anything else a model makes is its own and is freed with it */
  const SHARED=new WeakSet(), keep=x=>(SHARED.add(x),x);
  const MC={};
  function mat(hex,o){ const k=hex+'|'+JSON.stringify(o||{});
    return MC[k]||(MC[k]=keep(new T.MeshStandardMaterial(Object.assign({color:col(hex),roughness:.62,metalness:0},o||{})))); }
  /* darker (f<1) or lighter (f>1, mixed toward white) version of a color */
  const shade=(hex,f)=>'#'+(f>1?new T.Color(hex).lerp(new T.Color('#ffffff'),f-1):new T.Color(hex).multiplyScalar(f)).getHexString();
  const SPH=keep(new T.SphereGeometry(1,32,24));
  const GC={};
  const geo=(k,make)=>GC[k]||(GC[k]=keep(make()));
  function free(grp){ grp.traverse(o=>{ if(!o.isMesh) return;
    if(!SHARED.has(o.geometry)) o.geometry.dispose();
    [].concat(o.material).forEach(m=>{ if(!SHARED.has(m)) m.dispose(); }); }); }
  /* a GPU reset (backgrounded app, driver hiccup) drops the WebGL context; three.js restores it when the browser
     allows, and until then nothing is drawn, so callers pause instead of caching blank pictures */
  function guard(R,onLost,onBack){ const c=R.domElement;
    c.addEventListener('webglcontextlost',e=>{ e.preventDefault(); onLost(); });
    c.addEventListener('webglcontextrestored',onBack); }
  function mesh(g,m,x,y,z,sx,sy,sz){ const o=new T.Mesh(g,m); o.position.set(x||0,y||0,z||0); o.scale.set(sx==null?1:sx,sy==null?(sx==null?1:sx):sy,sz==null?(sx==null?1:sx):sz); return o; }
  const sph=(m,x,y,z,sx,sy,sz)=>mesh(SPH,m,x,y,z,sx,sy,sz);
  const rx=(o,a)=>{ o.rotation.x=a; return o; }, rz=(o,a)=>{ o.rotation.z=a; return o; };
  const cap=(r,th,ps,pl)=>geo('cap'+[r,th,ps,pl],()=>new T.SphereGeometry(r,48,24,ps||0,pl||Math.PI*2,0,th));
  const torus=(r,t,arc,rs,ts)=>geo('tor'+[r,t,arc,rs,ts],()=>new T.TorusGeometry(r,t,rs||10,ts||28,arc||Math.PI*2));
  const cyl=(rt,rb,h,s,open,ts,tl)=>geo('cyl'+[rt,rb,h,s,open,ts,tl],()=>new T.CylinderGeometry(rt,rb,h,s||32,1,!!open,ts||0,tl||Math.PI*2));
  const cone=(r,h,s)=>geo('cone'+[r,h,s],()=>new T.ConeGeometry(r,h,s||20));

  /* ----- head shapes: a sphere sculpted into a cartoon head (big forehead, full cheeks, soft narrow chin) ----- */
  const HS={round:[1,1,.98],oval:[.94,1.07,.97],long:[.88,1.12,.95],square:[1.02,1,1],heart:[1.03,1.04,.97],wide:[1.08,.95,1]};
  function headGeo(shape,jawSt){ const J={soft:0,defined:.12,strong:.19}[jawSt]; return geo('head3'+shape+jawSt,()=>{
    const g=new T.SphereGeometry(1,80,60), p=g.attributes.position, s=HS[shape]||HS.round;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(shape==='square'){ const n=Math.pow(Math.pow(Math.abs(x),4)+Math.pow(Math.abs(y),4)+Math.pow(Math.abs(z),4),.25); const k=.6+.4/n; x*=k*.94; y*=k*.94; z*=k*.94; }
      const lo=Math.max(0,-y), hi=Math.max(0,y);
      /* jawline: corners pushed out just below the cheeks, a crisper taper to the chin, a firm chin and a flatter underside */
      if(J){ const ax=Math.min(1,Math.abs(x)/.75), back=z>-.35?1:Math.max(0,1+(z+.35)*2.5);
        const corner=Math.exp(-Math.pow((y+.6)/.15,2))*Math.pow(ax,1.5)*back;
        x*=1+J*corner;
        const below=Math.max(0,Math.min(1,(-y-.64)/.34)); x*=1-J*1.1*below*ax;
        z+=J*.35*Math.exp(-Math.pow((y+.86)/.13,2))*Math.exp(-Math.pow(x/.3,2))*Math.max(0,z);
        if(y<-.62&&z>-.4) y=-.62+(y+.62)*(1-J*.9); }
      /* soft jaw: narrows toward the chin; heart faces narrow more */
      const jaw=(shape==='heart'?.3:shape==='square'?.08:.17)*Math.pow(lo,1.6);
      x*=1-jaw; z*=1-.1*Math.pow(lo,1.4);
      /* full cheeks just below the eyes */
      const ch=Math.exp(-Math.pow((y+.22)/.24,2))*Math.max(0,z); x*=1+.07*ch; z*=1+.05*ch;
      /* roomy forehead, flatter face front */
      x*=1+.03*hi; y*=1+.04*hi;
      if(z>.55) z=.55+(z-.55)*.8;
      p.setXYZ(i,x*s[0],y*s[1]*1.04,z*s[2]);
    }
    g.computeVertexNormals(); return g; }); }
  /* a point on the head's surface (and its normal), found by casting a ray at it */
  const ray=new T.Raycaster();
  function surf(head,x,y,from){
    const o=from==='side'?new T.Vector3(x>0?5:-5,y,-.05):new T.Vector3(x,y,5), d=from==='side'?new T.Vector3(x>0?-1:1,0,0):new T.Vector3(0,0,-1);
    ray.set(o,d); const h=ray.intersectObject(head)[0];
    if(!h) return {p:new T.Vector3(x,y,.9),n:new T.Vector3(0,0,1)};
    return {p:h.point.clone(),n:h.face.normal.clone()};
  }
  /* put a feature group on the face: centered at the surface point, facing out along the normal */
  function stick(parent,obj,head,x,y,out,tiltOnly){
    const s=surf(head,x,y); const n=tiltOnly?new T.Vector3(s.n.x*.35,s.n.y*.35,1).normalize():s.n;
    obj.position.copy(s.p).addScaledVector(n,out||0);
    obj.lookAt(obj.position.clone().add(n)); parent.add(obj); return obj;
  }
  /* wrap a flat face part around the head's curve (z drops off to the sides) */
  function bend(g,k){ const p=g.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i); p.setZ(i,p.getZ(i)-x*x*(k||.55)); } g.computeVertexNormals(); return g; }
  /* a tapered stroke (brows, closed lips) made of overlapping soft blobs along a curve */
  function stroke(m,pts,r0,r1,flat){
    const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2]||0))), g=new T.Group(), n=44;
    for(let i=0;i<=n;i++){ const t=i/n, p=c.getPoint(t), r=r0+(r1-r0)*t, w=r*(1-.55*Math.pow(Math.abs(t-.4)*1.6,2));
      g.add(sph(m,p.x,p.y,p.z,Math.max(.01,w*1.3),Math.max(.008,w),Math.max(.008,w*(flat||.7)))); }
    return g;
  }

  /* ----- face features (each built facing +z, centered on 0) ----- */
  const DARK='#2B1A16', LIP='#B5525A', MOUTHIN='#5A1C24';
  function eyeball(av,skin,o){
    const g=new T.Group(), r=o.r, ic=AVD.eyeC[av.eyeC]||AVD.eyeC[0];
    g.add(sph(mat('#FBFBF8',{roughness:.18}),0,0,0,r,r,r*.8));
    /* iris: darker rim + lighter middle, pupil, two catch-lights */
    g.add(sph(mat(shade(ic,.62),{roughness:.15}),o.lx||0,-.008,r*.5,r*.68,r*.68,r*.36));
    g.add(sph(mat(shade(ic,1.18),{roughness:.15}),o.lx||0,-.012,r*.6,r*.52,r*.52,r*.3));
    g.add(sph(mat('#0B0908',{roughness:.12}),o.lx||0,-.01,r*.7,r*.3,r*.3,r*.22));
    const hl=mat('#FFFFFF',{emissive:col('#FFFFFF'),emissiveIntensity:.9});
    g.add(sph(hl,(o.lx||0)+r*.24,r*.24,r*.85,r*.15)); g.add(sph(hl,(o.lx||0)-r*.2,-r*.22,r*.84,r*.06));
    /* upper lid in skin color with a dark lash line along its rim; both tilt down by the same angle */
    const lg=new T.Group(); const lid=new T.Mesh(cap(1,Math.PI/2),skin); lid.scale.set(r*1.07,r*1.07,r*.9); lg.add(lid); g.add(lg);
    const line=new T.Mesh(torus(1,.11,Math.PI,8,32),mat(DARK,{roughness:.5})); line.rotation.x=Math.PI/2; line.scale.set(r*1.08,r*.92,r*1.08);
    const lineG=new T.Group(); lineG.add(line); g.add(lineG);
    return {g,lg,lineG};
  }
  function eyes(av,grp,head,skin){
    [-1,1].forEach(side=>{
      let st=av.eyes; if(st==='wink'&&side>0) st='happy';
      let e;
      if(st==='happy'){ e=new T.Group(); const a=new T.Mesh(bend(new T.TorusGeometry(.17,.038,10,24,Math.PI),.3),mat(DARK)); a.position.y=-.06; e.add(a); }
      else {
        const o={r:st==='wide'?.27:.245,lid:{round:.27,almond:.33,wide:.16,sleepy:.56,lashes:.3}[st]||.28};
        const E=eyeball(av,skin,o); e=E.g;
        /* lid rim height: rotate lid + lash line about the eye's x axis */
        const tilt=Math.asin(2*o.lid-1); E.lg.rotation.x=tilt; E.lineG.rotation.x=tilt;
        if(st==='almond') e.scale.set(1.1,.84,1);
        if(st==='lashes') for(let i=0;i<3;i++){ const l=sph(mat(DARK),side*(.17+i*.05),.13+(i===2?-.02:.03)-i*.04,.09,.065,.018,.022); l.rotation.z=side*(.35+i*.4); e.add(l); }
      }
      stick(grp,e,head,side*.32,.0,-.09,true);
    });
  }
  function brows(av,grp,head){
    const m=mat(shade(AVD.hairC[av.hairC]||'#3B2519',.8),{roughness:.85});
    const P={soft:[[-.15,-.01],[0,.03],[.15,0]],straight:[[-.16,0],[0,.01],[.16,0]],arched:[[-.15,-.04],[-.02,.05],[.15,-.02]],
      thick:[[-.16,-.01],[0,.025],[.16,0]],thin:[[-.14,-.01],[0,.03],[.14,-.005]],angled:[[-.15,-.05],[0,.0],[.15,.05]]}[av.brows]||[[-.15,0],[0,.03],[.15,0]];
    const R={soft:.034,straight:.03,arched:.032,thick:.052,thin:.019,angled:.034}[av.brows]||.032;
    [-1,1].forEach(side=>{
      const pts=P.map(([x,y])=>[side*x,y+(x*side>0?0:0),-(x*x)*.6]);
      if(side<0) pts.reverse();
      /* inner end (toward the nose) is thicker, the outer end tapers */
      const b=stroke(m,side>0?pts:pts.slice().reverse(),R,R*.45,.6);
      if(side<0) b.scale.x=1;
      b.scale.setScalar(1.15); stick(grp,b,head,side*.33,.37,.005,true);
    });
  }
  function nose(av,grp,head,skin){
    const m=skin, n=new T.Group();
    switch(av.nose){
      case 'round': n.add(sph(m,0,0,.02,.11,.095,.09)); break;
      case 'long': { const e=sph(m,0,.05,.0,.065,.17,.09); e.rotation.x=-.2; n.add(e); n.add(sph(m,0,-.06,.03,.075,.06,.07)); break; }
      case 'pointed': { const c=new T.Mesh(cone(.07,.2,24),m); c.rotation.x=Math.PI/2; c.position.set(0,-.02,.07); n.add(c); n.add(sph(m,0,.04,0,.06,.12,.06)); break; }
      case 'wide': n.add(sph(m,0,-.01,.01,.085,.07,.08)); n.add(sph(m,-.075,-.035,-.01,.055,.045,.05)); n.add(sph(m,.075,-.035,-.01,.055,.045,.05)); break;
      case 'snub': { const e=sph(m,0,0,.03,.075,.065,.08); e.rotation.x=.55; n.add(e); break; }
      default: n.add(sph(m,0,0,.015,.07,.06,.065)); /* button */
    }
    stick(grp,n,head,0,-.2,-.03,true);
  }
  /* open smile: a crescent of dark mouth with a band of teeth along the top */
  function crescent(w,top,bot,lift){ const s=new T.Shape(); s.moveTo(-w,lift||0); s.quadraticCurveTo(0,-top*2+(lift||0),w,lift||0); s.quadraticCurveTo(0,-bot*2,-w,lift||0); return s; }
  function flatShape(k,shape,d){ return geo(k,()=>bend(new T.ExtrudeGeometry(shape,{depth:d||.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:3,curveSegments:24}),.55)); }
  function mouth(av,grp,head){
    const g=new T.Group(), lip=mat(LIP,{roughness:.4}), inside=mat(MOUTHIN,{roughness:.55}), teeth=mat('#FFFFFF',{roughness:.25}), tongue=mat('#E0707E',{roughness:.45});
    const openMouth=(w,top,bot,withTongue)=>{
      g.add(new T.Mesh(flatShape('m'+[w,top,bot],crescent(w,top,bot)),inside));
      const tb=Math.min(bot*.45,.05);
      const tm=new T.Mesh(flatShape('t'+[w,top,tb],crescent(w*.9,top,top+tb,-.004)),teeth); tm.position.z=.012; tm.scale.set(.98,1,1); g.add(tm);
      if(withTongue){ const tg=sph(tongue,0,-bot*1.35,.02,w*.42,bot*.45,.04); g.add(tg); }
    };
    switch(av.mouth){
      case 'grin': openMouth(.28,.045,.17,true); break;
      case 'tongue': { openMouth(.21,.035,.13,false); const tg=sph(tongue,0,-.2,.05,.085,.1,.05); g.add(tg); break; }
      case 'calm': g.add(stroke(lip,[[-.13,.005,-.009],[0,-.012,0],[.13,.005,-.009]],.028,.028,.6)); break;
      case 'open': { g.add(sph(inside,0,-.03,0,.085,.1,.03)); const t=new T.Mesh(torus(.085,.026,Math.PI*2,10,28),lip); t.scale.set(1,1.18,.7); t.position.y=-.03; g.add(t); break; }
      case 'smirk': g.add(stroke(lip,[[-.12,-.005,-.008],[0,-.02,0],[.1,.01,-.006],[.15,.04,-.012]],.027,.022,.6)); break;
      default: openMouth(.24,.035,.12,false); /* smile */
    }
    stick(grp,g,head,0,-.47,-.01,true);
  }
  function cheeks(av,grp,head){
    const k=av.cheeks==='blush'||av.cheeks==='both'?.42:.16;  /* everyone gets a hint of warmth */
    [-1,1].forEach(s=>{ const b=sph(mat('#EE7685',{transparent:true,opacity:k,roughness:.8,depthWrite:false}),0,0,0,.15,.09,.03); stick(grp,b,head,s*.52,-.26,-.012); });
    if(av.cheeks==='freckles'||av.cheeks==='both') [-1,1].forEach(s=>{ [[0,0],[.07,.05],[-.06,.04],[.05,-.05],[-.03,-.06],[.1,-.01]].forEach(([dx,dy])=>{
      const f=sph(mat('#8A5536',{roughness:.9}),0,0,0,.016,.016,.008); stick(grp,f,head,s*(.5+dx),-.1+dy,0); }); });
  }
  function facial(av,grp,head){
    const m=mat(AVD.hairC[av.hairC]||'#3B2519',{roughness:.7});
    const stache=()=>{ const g=new T.Group(); [-1,1].forEach(s=>g.add(stroke(m,[[0,0,0],[s*.1,-.005,-.006],[s*.2,-.05,-.022]],.045,.022,.7))); stick(grp,g,head,0,-.3,.0,true); };
    if(av.facial==='mustache') stache();
    if(av.facial==='goatee'){ stick(grp,sph(m,0,0,0,.11,.12,.06),head,0,-.72,-.02,true); }
    if(av.facial==='stubble'||av.facial==='beard'){
      const st=av.facial==='stubble', r=st?1.008:1.05;
      const shell=new T.Mesh(geo('beard2'+r+av.shape,()=>{ const g=new T.SphereGeometry(r,56,28,0,Math.PI*2,2.14,.95); return g; }),st?mat(AVD.hairC[av.hairC]||'#3B2519',{transparent:true,opacity:.3,roughness:1,depthWrite:false}):m);
      const s=HS[av.shape]||HS.round; shell.scale.set(s[0]*(av.shape==='heart'?.82:.9),s[1]*1.04,s[2]*.97); grp.add(shell);
      if(!st) stache();
    }
  }

  /* ----- hair (built for a unit sphere, then scaled to the head shape) ----- */
  const HAIR_TOP={none:1,buzz:1.03,short:1.12,bob:1.12,quiff:1.3,long:1.12,ponytail:1.1,bun:1.4,curly:1.3,puffs:1.15,afro:1.75,spiky:1.35,mohawk:1.45};
  function fib(n){ const pts=[], g=Math.PI*(3-Math.sqrt(5)); for(let i=0;i<n;i++){ const y=1-(i/(n-1))*2, r=Math.sqrt(1-y*y), t=g*i; pts.push([Math.cos(t)*r,y,Math.sin(t)*r]); } return pts; }
  function scalp(h,m,r,front,back,bare){
    h.add(new T.Mesh(cap(r,front),m));
    h.add(new T.Mesh(cap(r,back,Math.PI*1.5-1.35,2.7),m)); /* reaches lower at the back */
    if(!bare) [-1,1].forEach(s=>h.add(sph(m,s*.86*r,.3,-.05,.24,.42,.6))); /* temples / over the ears */
  }
  function hair(av,grp){
    const hc=AVD.hairC[av.hairC]||'#3B2519', m=mat(hc,{roughness:.45,side:T.DoubleSide,emissive:col(shade(hc,.6)),emissiveIntensity:.12}), h=new T.Group();
    switch(av.hair){
      case 'none': return;
      case 'buzz': scalp(h,mat(AVD.hairC[av.hairC],{roughness:.95}),1.02,1.15,1.95,true); break;
      case 'short': scalp(h,m,1.07,1.22,1.95); { const f=sph(m,-.12,.6,.6,.7,.26,.36); f.rotation.set(.6,0,.18); h.add(f); h.add(sph(m,.35,.72,.45,.45,.24,.34)); } break;
      case 'quiff': scalp(h,m,1.06,1.18,1.95); { const q=sph(m,0,.98,.42,.6,.36,.55); q.rotation.x=-.35; h.add(q); } break;
      case 'spiky': scalp(h,m,1.04,1.15,1.95); fib(60).filter(p=>p[1]>.35).forEach(p=>{ const c=new T.Mesh(cone(.13,.42,10),m), v=new T.Vector3(...p);
          c.position.copy(v).multiplyScalar(1.12); c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().add(new T.Vector3(0,.4,0)).normalize()); h.add(c); }); break;
      case 'mohawk': scalp(h,mat(AVD.hairC[av.hairC],{roughness:.95,transparent:true,opacity:.55}),1.015,1.0,1.9,true);
        for(let a=-1.7;a<=.75;a+=.3){ const v=new T.Vector3(0,Math.cos(a),Math.sin(a)); const e=sph(m,0,0,0,.11,.2,.34); e.position.copy(v).multiplyScalar(1.12); e.lookAt(v.clone().multiplyScalar(3)); h.add(e); } break;
      case 'bob': case 'long': {
        h.add(new T.Mesh(cap(1.1,1.35),m));
        const lowT=av.hair==='bob'?2.15:2.5;
        h.add(new T.Mesh(cap(1.12,lowT,Math.PI/2+.95,Math.PI*2-1.9),m));
        const f=sph(m,0,.6,.66,.8,.26,.36); f.rotation.x=.5; h.add(f);
        if(av.hair==='long'){ h.add(sph(m,0,-.95,-.5,.95,1.05,.38)); [-1,1].forEach(s=>h.add(sph(m,s*.86,-.72,.18,.22,.72,.26))); }
        break; }
      case 'ponytail': scalp(h,m,1.05,1.2,2.0);
        h.add(mesh(torus(.13,.05),mat(AVD.gearC[av.gearC]||'#E03131'),0,.35,-1.03));
        { const t=sph(m,0,-.25,-1.25,.24,.62,.24); t.rotation.x=.45; h.add(t); } break;
      case 'bun': scalp(h,m,1.05,1.25,1.95); h.add(sph(m,0,1.08,-.42,.38)); break;
      case 'puffs': scalp(h,m,1.05,1.2,1.95); [-1,1].forEach(s=>h.add(sph(m,s*.86,.8,-.2,.42))); break;
      case 'curly': scalp(h,m,1.03,1.2,1.95);
        fib(110).filter(p=>!(p[2]>.42&&p[1]<.48)&&p[1]>-.25).forEach(p=>h.add(sph(m,p[0]*1.1,p[1]*1.1,p[2]*1.1,.22))); break;
      case 'afro': h.add(sph(m,0,.42,-.42,1.22,1.18,1.08));
        fib(140).forEach(p=>{ const x=p[0]*1.3,y=.42+p[1]*1.25,z=-.38+p[2]*1.15; if(z>.25&&y<.62) return; if(y<-.35) return; h.add(sph(m,x,y,z,.32)); }); break;
    }
    const s=HS[av.shape]||HS.round; h.scale.set(s[0],s[1],s[2]); grp.add(h);
  }

  /* ----- hats ----- */
  function hat(av,grp){
    if(av.hat==='none') return;
    const c=AVD.gearC[av.gearC]||'#1C7ED6', m=mat(c,{roughness:.55}), gold=mat('#E9B949',{metalness:.85,roughness:.25}), g=new T.Group();
    const top=HAIR_TOP[av.hair]||1.1, big=av.hair==='afro'?1.32:av.hair==='curly'?1.1:1;
    switch(av.hat){
      case 'cap': g.add(new T.Mesh(cap(1.12,1.2),m)); { const b=mesh(cyl(.62,.62,.05,32),m,0,.48,.98,1,1,1.45); b.rotation.x=.22; g.add(b); } g.add(sph(m,0,1.12,0,.07)); break;
      case 'beanie': g.add(new T.Mesh(cap(1.13,1.32),m)); { const t=new T.Mesh(torus(1.08,.13,Math.PI*2,12,40),m); t.rotation.x=Math.PI/2; t.position.y=.27; g.add(t); } g.add(sph(mat('#FFFFFF',{roughness:.9}),0,1.2,0,.22)); break;
      case 'party': { const k=new T.Group(); k.add(mesh(cone(.45,1.0,28),m,0,.5,0)); k.add(sph(mat('#FFFFFF',{roughness:.9}),0,1.02,0,.13));
        [.15,.45].forEach(y=>k.add(rx(mesh(torus(.45*(1-y)+.02,.03,Math.PI*2,6,28),mat('#FFFFFF'),0,y,0),Math.PI/2))); k.position.set(.15,.88,0); k.rotation.z=-.25; g.add(k); break; }
      case 'tophat': { const d=mat('#1E1E24',{roughness:.5}); g.add(mesh(cyl(.6,.62,.9,32),d,0,1.38,0)); g.add(mesh(cyl(1.0,1.0,.05,40),d,0,.95,0)); g.add(mesh(cyl(.625,.63,.16,32),m,0,1.03,0)); break; }
      case 'grad': { const d=mat('#1E1E24',{roughness:.55}); g.add(new T.Mesh(cap(1.1,.95),d)); const bd=mesh(geo('board',()=>new T.BoxGeometry(1.6,.06,1.6)),d,0,1.06,0); bd.rotation.y=Math.PI/4; g.add(bd);
        g.add(sph(gold,0,1.1,0,.06)); g.add(mesh(cyl(.02,.02,.55,8),gold,.75,.85,.3)); g.add(sph(gold,.75,.55,.3,.07,.12,.07)); break; }
      case 'headphones': { const band=new T.Mesh(torus(1.13,.075,Math.PI,10,40),m); band.position.y=.12; g.add(band);
        [-1,1].forEach(s=>{ const cup=mesh(cyl(.3,.3,.2,28),m,s*1.12,.06,0); cup.rotation.z=Math.PI/2; g.add(cup); const pad=mesh(cyl(.24,.24,.06,28),mat('#26262B',{roughness:.9}),s*1.0,.06,0); pad.rotation.z=Math.PI/2; g.add(pad); }); break; }
      case 'flower': { const f=new T.Group(); for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; f.add(sph(m,Math.cos(a)*.15,Math.sin(a)*.15,0,.13,.13,.07)); }
        f.add(sph(mat('#F5C518',{roughness:.6}),0,0,.04,.09)); f.position.set(.62,.72,.6); f.lookAt(new T.Vector3(1.4,1.6,1.4)); g.add(f); break; }
      case 'crown': { const ring=mesh(cyl(.7,.72,.34,40,true),gold,0,1.02,0); ring.material=mat('#E9B949',{metalness:.85,roughness:.25,side:T.DoubleSide}); g.add(ring);
        for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; g.add(mesh(cone(.13,.32,12),gold,Math.cos(a)*.7,1.34,Math.sin(a)*.7)); g.add(sph(gold,Math.cos(a)*.7,1.52,Math.sin(a)*.7,.06));
          g.add(sph(mat(c,{metalness:.2,roughness:.15}),Math.cos(a+Math.PI/6)*.72,1.02,Math.sin(a+Math.PI/6)*.72,.075)); } break; }
      case 'halo': { const t=new T.Mesh(torus(.62,.065,Math.PI*2,12,48),mat('#F5D76E',{emissive:col('#F5C518'),emissiveIntensity:.7,metalness:.5,roughness:.3})); t.rotation.x=Math.PI/2; t.position.y=1.62; g.add(t); break; }
      case 'horns': [-1,1].forEach(s=>{ const k=mesh(cone(.16,.55,18),m,s*.52,1.08,.15); k.rotation.z=-s*.45; g.add(k); }); break;
    }
    /* sit on top of big hair */
    const lift=Math.max(0,top-1.12)*(av.hat==='headphones'?.15:.85);
    g.position.y=lift; g.scale.setScalar(big); if(big>1) g.position.y+= (av.hat==='headphones'?0:-.35*(big-1));
    grp.add(g);
  }
  function glasses(av,grp,head){
    if(av.glasses==='none') return;
    const c=AVD.gearC[av.gearC]||'#212529', fm=mat(c,{roughness:.35,metalness:.3}), g=new T.Group();
    const lens=(x)=>{ let f;
      if(av.glasses==='square'){ f=new T.Mesh(torus(.33,.034,Math.PI*2,8,4),fm); f.rotation.z=Math.PI/4; f.scale.set(1,.78,1); }
      else if(av.glasses==='star'){ const s=new T.Shape(); for(let i=0;i<10;i++){ const r=i%2?.15:.33, a=Math.PI/2+i*Math.PI/5; i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
        f=new T.Mesh(geo('star',()=>new T.ExtrudeGeometry(s,{depth:.04,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2})),mat(c,{roughness:.35})); }
      else f=new T.Mesh(torus(.26,.03,Math.PI*2,10,36),fm);
      f.position.x=x; g.add(f);
      if(av.glasses==='sun') g.add(rx(mesh(cyl(.255,.255,.02,32),mat('#151518',{roughness:.08,metalness:.6}),x,0,-.005),Math.PI/2));
      else if(av.glasses!=='star'){ const l=mesh(cyl(.25,.25,.01,32),mat('#BFE3F0',{transparent:true,opacity:.18,roughness:.05}),x,0,0); l.rotation.x=Math.PI/2; g.add(l); }
    };
    if(av.glasses==='visor'){ const v=new T.Mesh(cyl(1.1,1.1,.26,48,true,-1.15,2.3),mat(c,{transparent:true,opacity:.6,roughness:.05,metalness:.6,side:T.DoubleSide})); v.rotation.y=Math.PI; v.position.set(0,.09,-.12); grp.add(v);
      [-1,1].forEach(s=>grp.add(sph(mat('#C9CED6',{metalness:.8,roughness:.3}),s*1.02,.09,.32,.06))); return; }
    lens(-.36); lens(.36);
    g.add(rz(mesh(cyl(.022,.022,.16,8),fm,0,.04,0),Math.PI/2));
    const s=surf(head,.32,0); const zf=s.p.z+.1; g.position.set(0,.0,zf); grp.add(g);
    const hx=(HS[av.shape]||HS.round)[0];
    [-1,1].forEach(sd=>{ const a=new T.Vector3(sd*.62,.04,zf-.02), e=surf(head,sd,0,'side').p, b2=new T.Vector3(e.x+sd*.04,.06,-.12);
      const len=a.distanceTo(b2), arm=mesh(geo('arm',()=>new T.BoxGeometry(.04,.04,1)),fm); arm.scale.z=len;
      arm.position.copy(a).add(b2).multiplyScalar(.5); arm.lookAt(b2); grp.add(arm); });
  }
  function earsAndRings(av,grp,head,skin){
    [-1,1].forEach(sd=>{ const s=surf(head,sd,-.02,'side'); const ear=new T.Group(); ear.position.copy(s.p).add(new T.Vector3(sd*.03,0,.02));
      ear.add(sph(skin,0,0,0,.1,.2,.15)); const inner=sph(mat(shade(AVD.skin[av.skin]||AVD.skin[2],.82),{roughness:.7}),sd*.045,0,.03,.045,.13,.09); ear.add(inner);
      ear.rotation.y=sd*.35; grp.add(ear);
      if(av.ears==='studs') grp.add(sph(mat('#F1F3F5',{metalness:.9,roughness:.15}),s.p.x+sd*.06,s.p.y-.16,s.p.z+.03,.04));
      if(av.ears==='hoops'){ const t=mesh(torus(.08,.016,Math.PI*2,8,24),mat('#E9B949',{metalness:.9,roughness:.2}),s.p.x+sd*.06,s.p.y-.25,s.p.z+.02); t.rotation.y=Math.PI/2; grp.add(t); }
    });
  }

  function build(av){
    av=migrateAvatar(av);
    const grp=new T.Group(), skinHex=AVD.skin[av.skin]||AVD.skin[2], skin=mat(skinHex,{roughness:.52,emissive:col(shade(skinHex,.55)),emissiveIntensity:.22});
    const head=new T.Mesh(headGeo(av.shape,av.jaw),skin); grp.add(head); head.updateMatrixWorld(true);
    /* neck + shoulders */
    grp.add(mesh(cyl(.3,.36,.55,28),mat(shade(skinHex,.9),{roughness:.6,emissive:col(shade(skinHex,.5)),emissiveIntensity:.15}),0,-1.08,-.1));
    const shirt=mat(AVD.shirt[av.shirt]||AVD.shirt[0],{roughness:.8});
    grp.add(sph(shirt,0,-1.82,-.1,1.05,.6,.72));
    grp.add(rx(mesh(torus(.4,.07,Math.PI*2,10,28),shirt,0,-1.3,-.08),Math.PI/2*1.05));
    earsAndRings(av,grp,head,skin);
    cheeks(av,grp,head); eyes(av,grp,head,skin); brows(av,grp,head); nose(av,grp,head,mat(shade(skinHex,.98),{roughness:.5,emissive:col(shade(skinHex,.55)),emissiveIntensity:.22})); mouth(av,grp,head);
    facial(av,grp,head); hair(av,grp); hat(av,grp); glasses(av,grp,head);
    return grp;
  }

  /* ----- scene, lights, cameras ----- */
  function lights(scene){
    scene.add(new T.HemisphereLight(0xffffff,0xb8a48e,.9));
    const k=new T.DirectionalLight(0xfff6ec,.95); k.position.set(2,3.5,6); scene.add(k);
    const f=new T.DirectionalLight(0xf0f4ff,.42); f.position.set(-5,1.5,3); scene.add(f);
    const r=new T.DirectionalLight(0xffffff,.6); r.position.set(0,4,-5); scene.add(r);
  }
  /* framing per use: the icon shows head and shoulders; face options zoom in */
  const FRAMES={icon:[0,.1,6.3,-.06],face:[0,.02,4.9,0],eyes:[0,.15,3.6,.12],mouth:[0,-.3,3.8,-.3],hair:[0,.25,7.2,.15],hat:[0,.5,6.8,.45],full:[0,-.1,7.9,-.22]};
  function camFor(fr){ const f=FRAMES[fr]||FRAMES.icon, c=new T.PerspectiveCamera(30,1,.1,50); c.position.set(f[0],f[1],f[2]); c.lookAt(0,f[3],0); return c; }

  /* snapshots for icons and option thumbnails: the most recently used ones are kept (pictures already on screen stay) */
  let snapR=null, snapScene=null, snapLost=false; const cache=new Map(), SNAP=192, CACHE_MAX=80;
  function fromCache(k){ const u=cache.get(k); if(u){ cache.delete(k); cache.set(k,u); } return u; }
  function snap(av,fr){
    const k=key(av,fr), hit=fromCache(k); if(hit) return hit;
    if(snapLost) throw new Error('webgl context lost');
    if(!snapR){ snapR=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); snapR.setPixelRatio(1); snapR.setSize(SNAP,SNAP); snapR.outputEncoding=T.sRGBEncoding;
      snapScene=new T.Scene(); lights(snapScene);
      guard(snapR,()=>{ snapLost=true; },()=>{ snapLost=false; hydrate(); }); }
    const g=build(av); g.rotation.y=fr==='icon'?-.18:-.12; snapScene.add(g);
    snapR.render(snapScene,camFor(fr)); const url=snapR.domElement.toDataURL('image/png');
    snapScene.remove(g); free(g);
    cache.set(k,url); if(cache.size>CACHE_MAX) cache.delete(cache.keys().next().value);
    return url;
  }
  /* avatars waiting to be drawn, keyed like the <img data-avk> that shows them */
  const want={};
  function register(av,fr){ const k=key(av,fr); want[k]=[av,fr||'icon']; return k; }
  let hyQ=false;
  function hydrate(){
    if(hyQ) return; hyQ=true;
    const step=()=>{ hyQ=false; if(snapLost) return; /* picked up again when the context is back */
      const imgs=[...document.querySelectorAll('img[data-avk]:not([src])')].slice(0,6);
      imgs.forEach(im=>{ const w=want[im.dataset.avk]; if(!w){ im.removeAttribute('data-avk'); return; } try{ im.src=snap(w[0],w[1]); }catch(e){ im.removeAttribute('data-avk'); } });
      if(document.querySelector('img[data-avk]:not([src])')){ hyQ=true; requestAnimationFrame(step); } };
    requestAnimationFrame(step);
  }
  const cached=(av,fr)=>fromCache(key(av,fr))||'';

  /* ----- the live, draggable preview on the profile -----
     One renderer is kept and reused across visits. It only draws while its stage is on the page, on screen and the
     tab is visible; when Profile is left (the view's HTML is replaced) the loop stops and the model is freed. */
  const viewer=(()=>{
    let R=null, scene=null, cam=null, model=null, host=null, raf=0, rotY=-.25, rotX=0, vel=0, drag=null, t0=0, cur='', lost=false, inView=true, io=null, mo=null;
    const live=()=>host&&host.isConnected&&inView&&!document.hidden&&!lost;
    function wake(){ if(!raf&&live()) raf=requestAnimationFrame(loop); }
    function sleep(){ cancelAnimationFrame(raf); raf=0; }
    function unmount(){ sleep(); if(io) io.disconnect(); if(mo) mo.disconnect(); io=mo=null;
      if(host){ host.onpointerdown=host.onpointermove=host.onpointerup=host.onpointercancel=host.onlostpointercapture=null; }
      if(model){ scene.remove(model); free(model); model=null; } host=null; cur=''; drag=null; }
    function mount(el,av){
      if(host&&host!==el) unmount();
      host=el; if(!R){ R=new T.WebGLRenderer({antialias:true,alpha:true}); R.outputEncoding=T.sRGBEncoding; scene=new T.Scene(); lights(scene); cam=camFor('full');
        R.domElement.setAttribute('aria-hidden','true'); guard(R,()=>{ lost=true; sleep(); },()=>{ lost=false; wake(); }); }
      R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      const sz=el.clientWidth||220; R.setSize(sz,sz); el.appendChild(R.domElement); set(av);
      /* sideways drags turn the avatar; up/down swipes still scroll the page */
      el.style.touchAction='pan-y';
      el.onpointerdown=e=>{ if(drag) return; drag={id:e.pointerId,x:e.clientX,y:e.clientY,ry:rotY,rx:rotX}; try{ el.setPointerCapture(e.pointerId); }catch(err){} };
      el.onpointermove=e=>{ if(!drag||e.pointerId!==drag.id) return; const nx=drag.ry+(e.clientX-drag.x)*.012; vel=nx-rotY; rotY=nx; rotX=Math.max(-.35,Math.min(.35,drag.rx+(e.clientY-drag.y)*.006)); };
      el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{ if(!drag||e.pointerId!==drag.id) return; drag=null; try{ el.releasePointerCapture(e.pointerId); }catch(err){} };
      inView=true;
      if(!io&&'IntersectionObserver' in window){ io=new IntersectionObserver(es=>{ inView=es[es.length-1].isIntersecting; inView?wake():sleep(); }); io.observe(el); }
      /* renderView swaps the whole view: notice the stage leaving even while the loop is paused */
      if(!mo){ const root=el.closest('#view')||document.body; mo=new MutationObserver(()=>{ if(host&&!host.isConnected) unmount(); });
        mo.observe(root,{childList:true,subtree:root===document.body}); }
      wake();
    }
    function set(av){ const k=key(av,'full'); if(k===cur||!scene||!host) return; cur=k; if(model){ scene.remove(model); free(model); } model=build(av); scene.add(model); }
    function loop(){
      raf=0;
      if(!host||!host.isConnected){ unmount(); return; }
      if(!live()) return;
      raf=requestAnimationFrame(loop);
      t0+=1/60;
      if(!drag){ rotY+=vel; vel*=.92; if(Math.abs(vel)<.001){ vel=0; if(!reducedMotion()) rotY+=Math.sin(t0*.8)*.0025; rotX*=.95; } }
      if(model){ model.rotation.y=rotY; model.rotation.x=rotX; }
      R.render(scene,cam);
    }
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) sleep(); else if(host&&!host.isConnected) unmount(); else wake(); });
    return {mount,set};
  })();
  return {ok:true,key,register,hydrate,cached,snap,viewer,build};
})();
