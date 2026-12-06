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
  const AVKEYS=['skin','shape','cheeks','eyes','eyeC','brows','nose','mouth','facial','hair','hairC','hat','glasses','ears','gearC','shirt'];
  if(!ok) return {ok:false,key,hydrate(){},viewer:{mount(){},set(){}}};

  /* ----- materials & shared shapes ----- */
  const col=h=>new T.Color(h).convertSRGBToLinear();
  const MC={};
  function mat(hex,o){ const k=hex+'|'+JSON.stringify(o||{});
    return MC[k]||(MC[k]=new T.MeshStandardMaterial(Object.assign({color:col(hex),roughness:.62,metalness:0},o||{}))); }
  const shade=(hex,f)=>'#'+new T.Color(hex).multiplyScalar(f).getHexString();
  const SPH=new T.SphereGeometry(1,32,24);
  const GC={};
  const geo=(k,make)=>GC[k]||(GC[k]=make());
  function mesh(g,m,x,y,z,sx,sy,sz){ const o=new T.Mesh(g,m); o.position.set(x||0,y||0,z||0); o.scale.set(sx==null?1:sx,sy==null?(sx==null?1:sx):sy,sz==null?(sx==null?1:sx):sz); return o; }
  const sph=(m,x,y,z,sx,sy,sz)=>mesh(SPH,m,x,y,z,sx,sy,sz);
  const rx=(o,a)=>{ o.rotation.x=a; return o; }, rz=(o,a)=>{ o.rotation.z=a; return o; };
  const cap=(r,th,ps,pl)=>geo('cap'+[r,th,ps,pl],()=>new T.SphereGeometry(r,48,24,ps||0,pl||Math.PI*2,0,th));
  const torus=(r,t,arc,rs,ts)=>geo('tor'+[r,t,arc,rs,ts],()=>new T.TorusGeometry(r,t,rs||10,ts||28,arc||Math.PI*2));
  const cyl=(rt,rb,h,s,open,ts,tl)=>geo('cyl'+[rt,rb,h,s,open,ts,tl],()=>new T.CylinderGeometry(rt,rb,h,s||32,1,!!open,ts||0,tl||Math.PI*2));
  const cone=(r,h,s)=>geo('cone'+[r,h,s],()=>new T.ConeGeometry(r,h,s||20));

  /* ----- head shapes: a sphere pushed into shape ----- */
  const HS={round:[1,1,.98],oval:[.94,1.08,.97],long:[.88,1.14,.95],square:[1.02,1,1],heart:[1.03,1.05,.97],wide:[1.1,.94,1]};
  function headGeo(shape){ return geo('head'+shape,()=>{
    const g=new T.SphereGeometry(1,72,54), p=g.attributes.position, s=HS[shape]||HS.round;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(shape==='square'){ const n=Math.pow(Math.pow(Math.abs(x),4)+Math.pow(Math.abs(y),4)+Math.pow(Math.abs(z),4),.25); const k=.55+.45/n; x*=k*.93; y*=k*.93; z*=k*.93; }
      if(shape==='heart'){ const lo=Math.max(0,-y); x*=1-.24*lo+.04*Math.max(0,y); z*=1-.08*lo; }
      const lo=Math.max(0,-y); z*=1-.06*lo; /* gentle chin */
      p.setXYZ(i,x*s[0],y*s[1],z*s[2]);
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

  /* ----- face features (each built facing +z, centered on 0) ----- */
  const DARK='#2A1B17', LIP='#8E3A3F', MOUTHIN='#4A1A1E';
  function eyeOpen(av,big,squash){
    const g=new T.Group(), r=big?.235:.195;
    g.add(sph(mat('#FFFFFF',{roughness:.25}),0,0,0,r,r*squash,r*.55));
    g.add(sph(mat(AVD.eyeC[av.eyeC]||AVD.eyeC[0],{roughness:.3}),0,-.005,r*.4,r*.62,r*.62*Math.min(1,squash+.15),r*.3));
    g.add(sph(mat('#0E0B0A',{roughness:.2}),0,-.005,r*.55,r*.32,r*.32*Math.min(1,squash+.15),r*.2));
    g.add(sph(mat('#FFFFFF',{emissive:col('#FFFFFF'),emissiveIntensity:.6}),r*.22,r*.22*squash,r*.66,r*.13));
    return g;
  }
  function eyeArc(r){ const g=new T.Group(), m=new T.Mesh(torus(r||.13,.032,Math.PI,8,20),mat(DARK)); g.add(m); return g; }
  function eyes(av,grp,head,skin){
    [-1,1].forEach(side=>{
      let e, st=av.eyes;
      if(st==='wink'&&side>0) st='happy';
      if(st==='happy'||(st==='wink'&&side>0)) e=eyeArc();
      else if(st==='almond') e=eyeOpen(av,false,.68);
      else if(st==='wide') e=eyeOpen(av,true,1);
      else e=eyeOpen(av,false,1);
      if(st==='sleepy'){ const lid=new T.Mesh(cap(1,Math.PI/2),skin); lid.scale.set(.21,.21,.13); lid.rotation.x=.55; e.add(lid);
        const line=new T.Mesh(torus(.15,.014,Math.PI,6,16),mat(DARK)); line.rotation.z=Math.PI; line.position.set(0,-.005,.07); line.scale.set(1,.25,1); e.add(line); }
      if(st==='lashes'){ for(let i=0;i<3;i++){ const l=sph(mat(DARK),side*(.1+i*.035),.13-i*.03,.03,.045,.016,.02); l.rotation.z=side*(.5+i*.35); e.add(l); } }
      stick(grp,e,head,side*.34,.08,-.02,true);
    });
  }
  function brows(av,grp,head){
    const m=mat(shade(AVD.hairC[av.hairC]||'#3B2519',.85),{roughness:.9});
    [-1,1].forEach(side=>{
      let b;
      if(av.brows==='arched'){ b=new T.Group(); const t=new T.Mesh(torus(.16,.026,Math.PI*.6,8,16),m); t.rotation.z=Math.PI*.2; t.position.y=-.12; b.add(t); }
      else { b=new T.Group(); const sx={soft:.14,straight:.16,thick:.16,thin:.14,angled:.15}[av.brows]||.14, sy={soft:.032,straight:.028,thick:.055,thin:.017,angled:.032}[av.brows]||.03;
        const e=sph(m,0,0,0,sx,sy,.05); e.rotation.z={soft:-side*.1,straight:0,thick:-side*.05,thin:-side*.12,angled:side*.32}[av.brows]||0; b.add(e); }
      stick(grp,b,head,side*.34,.34,.01,true);
    });
  }
  function nose(av,grp,head,skin){
    const m=skin, n=new T.Group();
    switch(av.nose){
      case 'round': n.add(sph(m,0,0,.02,.13,.12,.1)); break;
      case 'long': { const e=sph(m,0,.04,.02,.085,.19,.11); e.rotation.x=-.25; n.add(e); break; }
      case 'pointed': { const c=new T.Mesh(cone(.085,.24),m); c.rotation.x=Math.PI/2; c.position.z=.08; n.add(c); n.add(sph(m,0,.05,0,.07,.13,.06)); break; }
      case 'wide': n.add(sph(m,0,0,.01,.16,.095,.09)); n.add(sph(m,-.1,-.02,0,.06)); n.add(sph(m,.1,-.02,0,.06)); break;
      case 'snub': { const e=sph(m,0,0,.03,.09,.08,.1); e.rotation.x=.5; n.add(e); break; }
      default: n.add(sph(m,0,0,.02,.085)); /* button */
    }
    n.add(sph(mat('#3A2420'),-.04,-.07,.05,.018,.012,.01)); n.add(sph(mat('#3A2420'),.04,-.07,.05,.018,.012,.01));
    stick(grp,n,head,0,-.1,-.02,true);
  }
  function mouth(av,grp,head){
    const g=new T.Group(), lip=mat(LIP,{roughness:.45}), inside=mat(MOUTHIN,{roughness:.5}), teeth=mat('#FFFFFF',{roughness:.3});
    switch(av.mouth){
      case 'grin': case 'tongue': {
        const half=new T.Mesh(geo('halfdisc',()=>new T.SphereGeometry(1,32,16,0,Math.PI*2,Math.PI/2,Math.PI/2)),inside); half.scale.set(.2,.15,.06); g.add(half);
        g.add(sph(teeth,0,-.025,.03,.17,.035,.02));
        if(av.mouth==='tongue') g.add(sph(mat('#E36B7A',{roughness:.4}),0,-.11,.035,.08,.05,.03));
        break; }
      case 'calm': g.add(sph(lip,0,0,0,.11,.022,.03)); break;
      case 'open': { const t=new T.Mesh(torus(.065,.03,Math.PI*2,10,24),lip); t.scale.set(1,1.15,1); g.add(t); g.add(sph(inside,0,0,-.01,.07,.08,.03)); break; }
      case 'smirk': { const t=new T.Mesh(torus(.13,.024,Math.PI*.7,8,20),lip); t.rotation.z=Math.PI*1.18; t.position.set(.03,.09,0); g.add(t); break; }
      default: { const t=new T.Mesh(torus(.14,.026,Math.PI,8,24),lip); t.rotation.z=Math.PI; t.position.y=.09; g.add(t); } /* smile */
    }
    stick(grp,g,head,0,-.42,-.005,true);
  }
  function cheeks(av,grp,head){
    if(av.cheeks==='blush'||av.cheeks==='both') [-1,1].forEach(s=>{ const b=sph(mat('#F07C8C',{transparent:true,opacity:.42,roughness:.8,depthWrite:false}),0,0,0,.14,.085,.03); stick(grp,b,head,s*.5,-.2,-.01); });
    if(av.cheeks==='freckles'||av.cheeks==='both') [-1,1].forEach(s=>{ [[0,0],[.07,.05],[-.06,.04],[.05,-.05],[-.03,-.06]].forEach(([dx,dy])=>{
      const f=sph(mat('#8A5536',{roughness:.9}),0,0,0,.018,.018,.008); stick(grp,f,head,s*(.48+dx),-.12+dy,0); }); });
  }
  function facial(av,grp,head){
    const m=mat(AVD.hairC[av.hairC]||'#3B2519',{roughness:.95});
    if(av.facial==='mustache'){ const g=new T.Group(); [-1,1].forEach(s=>{ const e=sph(m,s*.09,0,0,.11,.045,.05); e.rotation.z=s*.25; g.add(e); }); stick(grp,g,head,0,-.27,.01,true); }
    if(av.facial==='goatee'){ stick(grp,sph(m,0,0,0,.12,.13,.07),head,0,-.66,-.02,true); }
    if(av.facial==='stubble'||av.facial==='beard'){
      const st=av.facial==='stubble', r=st?1.008:1.06;
      const shell=new T.Mesh(geo('beard'+r,()=>new T.SphereGeometry(r,48,24,0,Math.PI*2,1.98,1.05)),st?mat(AVD.hairC[av.hairC]||'#3B2519',{transparent:true,opacity:.35,roughness:1,depthWrite:false}):m);
      const s=HS[av.shape]||HS.round; shell.scale.set(s[0]*(av.shape==='heart'?.9:1),s[1],s[2]); grp.add(shell);
      if(!st){ const g=new T.Group(); [-1,1].forEach(s2=>{ const e=sph(m,s2*.09,0,0,.11,.045,.05); e.rotation.z=s2*.25; g.add(e); }); stick(grp,g,head,0,-.27,.01,true); }
    }
  }

  /* ----- hair (built for a unit sphere, then scaled to the head shape) ----- */
  const HAIR_TOP={none:1,buzz:1.03,short:1.12,bob:1.12,quiff:1.3,long:1.12,ponytail:1.1,bun:1.4,curly:1.3,puffs:1.15,afro:1.75,spiky:1.35,mohawk:1.45};
  function fib(n){ const pts=[], g=Math.PI*(3-Math.sqrt(5)); for(let i=0;i<n;i++){ const y=1-(i/(n-1))*2, r=Math.sqrt(1-y*y), t=g*i; pts.push([Math.cos(t)*r,y,Math.sin(t)*r]); } return pts; }
  function scalp(h,m,r,front,back){
    h.add(new T.Mesh(cap(r,front),m));
    h.add(new T.Mesh(cap(r,back,Math.PI*1.5-1.35,2.7),m)); /* reaches lower at the back */
  }
  function hair(av,grp){
    const m=mat(AVD.hairC[av.hairC]||'#3B2519',{roughness:.78,side:T.DoubleSide}), h=new T.Group();
    switch(av.hair){
      case 'none': return;
      case 'buzz': scalp(h,mat(AVD.hairC[av.hairC],{roughness:.95}),1.02,1.12,1.95); break;
      case 'short': scalp(h,m,1.06,1.08,1.95); { const f=sph(m,0,.66,.6,.55,.2,.28); f.rotation.x=.55; h.add(f); } break;
      case 'quiff': scalp(h,m,1.05,1.12,1.95); { const q=sph(m,0,.95,.4,.48,.3,.48); q.rotation.x=-.35; h.add(q); } break;
      case 'spiky': scalp(h,m,1.04,1.15,1.95); fib(60).filter(p=>p[1]>.35).forEach(p=>{ const c=new T.Mesh(cone(.13,.42,10),m), v=new T.Vector3(...p);
          c.position.copy(v).multiplyScalar(1.12); c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().add(new T.Vector3(0,.4,0)).normalize()); h.add(c); }); break;
      case 'mohawk': scalp(h,mat(AVD.hairC[av.hairC],{roughness:.95,transparent:true,opacity:.55}),1.015,1.0,1.9);
        for(let a=-1.7;a<=.75;a+=.3){ const v=new T.Vector3(0,Math.cos(a),Math.sin(a)); const e=sph(m,0,0,0,.11,.2,.34); e.position.copy(v).multiplyScalar(1.12); e.lookAt(v.clone().multiplyScalar(3)); h.add(e); } break;
      case 'bob': case 'long': {
        h.add(new T.Mesh(cap(1.1,1.35),m));
        const lowT=av.hair==='bob'?2.15:2.5;
        h.add(new T.Mesh(cap(1.12,lowT,Math.PI/2+.95,Math.PI*2-1.9),m));
        const f=sph(m,0,.62,.66,.72,.2,.32); f.rotation.x=.5; h.add(f);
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
      if(av.glasses==='square'){ f=new T.Mesh(torus(.24,.03,Math.PI*2,8,4),fm); f.rotation.z=Math.PI/4; f.scale.set(1,.8,1); }
      else if(av.glasses==='star'){ const s=new T.Shape(); for(let i=0;i<10;i++){ const r=i%2?.12:.27, a=Math.PI/2+i*Math.PI/5; i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
        f=new T.Mesh(geo('star',()=>new T.ExtrudeGeometry(s,{depth:.04,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2})),mat(c,{roughness:.35})); }
      else f=new T.Mesh(torus(.2,.026,Math.PI*2,10,32),fm);
      f.position.x=x; g.add(f);
      if(av.glasses==='sun') g.add(rx(mesh(cyl(.2,.2,.02,32),mat('#151518',{roughness:.08,metalness:.6}),x,0,-.005),Math.PI/2));
      else if(av.glasses!=='star'){ const l=mesh(cyl(.19,.19,.01,32),mat('#BFE3F0',{transparent:true,opacity:.18,roughness:.05}),x,0,0); l.rotation.x=Math.PI/2; g.add(l); }
    };
    if(av.glasses==='visor'){ const v=new T.Mesh(cyl(1.1,1.1,.26,48,true,-1.15,2.3),mat(c,{transparent:true,opacity:.6,roughness:.05,metalness:.6,side:T.DoubleSide})); v.rotation.y=Math.PI; v.position.set(0,.09,-.12); grp.add(v);
      [-1,1].forEach(s=>grp.add(sph(mat('#C9CED6',{metalness:.8,roughness:.3}),s*1.02,.09,.32,.06))); return; }
    lens(-.34); lens(.34);
    g.add(rz(mesh(cyl(.02,.02,.2,8),fm,0,.03,0),Math.PI/2));
    const s=surf(head,0,.08); g.position.set(0,.08,s.p.z+.06); grp.add(g);
    [-1,1].forEach(sd=>{ const arm=mesh(geo('arm',()=>new T.BoxGeometry(.035,.035,.9)),fm,sd*.95*(HS[av.shape]||HS.round)[0],.1,s.p.z-.45); grp.add(arm); });
  }
  function earsAndRings(av,grp,head,skin){
    [-1,1].forEach(sd=>{ const s=surf(head,sd,.02,'side'); const e=sph(skin,0,0,0,.09,.17,.13); e.position.copy(s.p).add(new T.Vector3(sd*.02,0,0)); grp.add(e);
      if(av.ears==='studs') grp.add(sph(mat('#F1F3F5',{metalness:.9,roughness:.15}),s.p.x+sd*.06,s.p.y-.16,s.p.z+.03,.04));
      if(av.ears==='hoops'){ const t=mesh(torus(.08,.016,Math.PI*2,8,24),mat('#E9B949',{metalness:.9,roughness:.2}),s.p.x+sd*.06,s.p.y-.25,s.p.z+.02); t.rotation.y=Math.PI/2; grp.add(t); }
    });
  }

  function build(av){
    av=migrateAvatar(av);
    const grp=new T.Group(), skinHex=AVD.skin[av.skin]||AVD.skin[2], skin=mat(skinHex,{roughness:.58});
    const head=new T.Mesh(headGeo(av.shape),skin); grp.add(head); head.updateMatrixWorld(true);
    /* neck + shoulders */
    grp.add(mesh(cyl(.33,.38,.5,28),mat(shade(skinHex,.93),{roughness:.6}),0,-1.05,-.08));
    const shirt=mat(AVD.shirt[av.shirt]||AVD.shirt[0],{roughness:.8});
    grp.add(sph(shirt,0,-1.78,-.08,1.12,.66,.78));
    grp.add(rx(mesh(torus(.4,.07,Math.PI*2,10,28),shirt,0,-1.22,-.06),Math.PI/2*1.05));
    earsAndRings(av,grp,head,skin);
    cheeks(av,grp,head); eyes(av,grp,head,skin); brows(av,grp,head); nose(av,grp,head,mat(shade(skinHex,.97),{roughness:.55})); mouth(av,grp,head);
    facial(av,grp,head); hair(av,grp); hat(av,grp); glasses(av,grp,head);
    return grp;
  }

  /* ----- scene, lights, cameras ----- */
  function lights(scene){
    scene.add(new T.HemisphereLight(0xffffff,0x9c8a78,.75));
    const k=new T.DirectionalLight(0xffffff,1.05); k.position.set(2.5,4,5); scene.add(k);
    const f=new T.DirectionalLight(0xfff4e8,.38); f.position.set(-4,1,3); scene.add(f);
    const r=new T.DirectionalLight(0xffffff,.55); r.position.set(0,3,-5); scene.add(r);
  }
  /* framing per use: the icon shows head and shoulders; face options zoom in */
  const FRAMES={icon:[0,-.05,7.6,-.2],face:[0,.02,4.9,0],eyes:[0,.15,3.6,.12],mouth:[0,-.3,3.8,-.3],hair:[0,.25,7.2,.15],hat:[0,.5,6.8,.45],full:[0,-.2,8.8,-.32]};
  function camFor(fr){ const f=FRAMES[fr]||FRAMES.icon, c=new T.PerspectiveCamera(30,1,.1,50); c.position.set(f[0],f[1],f[2]); c.lookAt(0,f[3],0); return c; }

  /* snapshots for icons and option thumbnails */
  let snapR=null, snapScene=null; const cache={}; const SNAP=192;
  function snap(av,fr){
    const k=key(av,fr); if(cache[k]) return cache[k];
    if(!snapR){ snapR=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); snapR.setPixelRatio(1); snapR.setSize(SNAP,SNAP); snapR.outputEncoding=T.sRGBEncoding;
      snapScene=new T.Scene(); lights(snapScene); }
    const g=build(av); g.rotation.y=fr==='icon'?-.18:-.12; snapScene.add(g);
    snapR.render(snapScene,camFor(fr)); const url=snapR.domElement.toDataURL('image/png');
    snapScene.remove(g); return cache[k]=url;
  }
  /* avatars waiting to be drawn, keyed like the <img data-avk> that shows them */
  const want={};
  function register(av,fr){ const k=key(av,fr); want[k]=[av,fr||'icon']; return k; }
  let hyQ=false;
  function hydrate(){
    if(hyQ) return; hyQ=true;
    const step=()=>{ hyQ=false; const imgs=[...document.querySelectorAll('img[data-avk]:not([src])')].slice(0,6);
      imgs.forEach(im=>{ const w=want[im.dataset.avk]; if(!w){ im.removeAttribute('data-avk'); return; } try{ im.src=snap(w[0],w[1]); }catch(e){ im.removeAttribute('data-avk'); } });
      if(document.querySelector('img[data-avk]:not([src])')){ hyQ=true; requestAnimationFrame(step); } };
    requestAnimationFrame(step);
  }
  const cached=(av,fr)=>cache[key(av,fr)]||'';

  /* ----- the live, draggable preview on the profile ----- */
  const viewer=(()=>{
    let R=null, scene=null, cam=null, model=null, host=null, raf=0, rotY=-.25, rotX=0, vel=0, drag=null, t0=0, cur='';
    function mount(el,av){
      host=el; if(!R){ R=new T.WebGLRenderer({antialias:true,alpha:true}); R.outputEncoding=T.sRGBEncoding; scene=new T.Scene(); lights(scene); cam=camFor('full'); }
      R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      const sz=el.clientWidth||220; R.setSize(sz,sz); el.appendChild(R.domElement);
      R.domElement.setAttribute('aria-hidden','true'); cur=''; set(av);
      el.onpointerdown=e=>{ drag={x:e.clientX,y:e.clientY,ry:rotY,rx:rotX}; el.setPointerCapture(e.pointerId); };
      el.onpointermove=e=>{ if(!drag) return; const nx=drag.ry+(e.clientX-drag.x)*.012; vel=nx-rotY; rotY=nx; rotX=Math.max(-.35,Math.min(.35,drag.rx+(e.clientY-drag.y)*.006)); };
      el.onpointerup=el.onpointercancel=()=>{ drag=null; };
      if(!raf) loop();
    }
    function set(av){ const k=key(av,'full'); if(k===cur||!scene) return; cur=k; if(model) scene.remove(model); model=build(av); scene.add(model); }
    function loop(){
      raf=requestAnimationFrame(loop);
      if(!host||!document.body.contains(host)){ cancelAnimationFrame(raf); raf=0; host=null; return; }
      t0+=1/60;
      if(!drag){ rotY+=vel; vel*=.92; if(Math.abs(vel)<.001){ vel=0; if(!reducedMotion()) rotY+=Math.sin(t0*.8)*.0025; rotX*=.95; } }
      if(model){ model.rotation.y=rotY; model.rotation.x=rotX; }
      R.render(scene,cam);
    }
    return {mount,set};
  })();
  return {ok:true,key,register,hydrate,cached,snap,viewer,build};
})();
