'use strict';
/* ---------- 3D avatars (three.js r128) — Brainbow v3 Stylized Chibi Character Engine ----------
   build(av)    → a THREE.Group: full-body stylized chibi character with articulated head, arms,
                  blinking eyes, layered chunky hair, headwear, layered outfits, chunky shoes,
                  grounded studio shadow, and dual render finishes (Toon Ink / Soft Clay).
   AV3D.viewer  → interactive live 3D studio preview (360° drag, smooth camera focus, blink, wave)
   AV3D.hydrate → fills every <img data-avk> on the page with cached rendered snapshots. */
window.AV3D=(()=>{
  const T=window.THREE;
  let ok=false; try{ ok=!!(T && document.createElement('canvas').getContext('webgl')); }catch(e){}
  const AVKEYS=['skin','shape','jaw','cheeks','detail','eyes','eyeC','brows','nose','mouth','facial',
    'hair','hairC','hat','glasses','ears','gearC','top','shirt','bottom','bottomC','shoes','shoeC','style'];
  const normMode=o=>{
    if(typeof o==='string') return o==='head'||o==='bust'||o==='full'?o:'full';
    if(o&&o.mode) return o.mode==='head'||o.mode==='bust'||o.mode==='full'?o.mode:'full';
    if(o&&o.headOnly) return 'head';
    return 'full';
  };
  const key=(av,fr,m)=>(fr||'icon')+'|'+(m?m[0]+'|':'')+AVKEYS.map(k=>av[k]).join(',');
  if(!ok) return {ok:false,key,hydrate(){},viewer:{mount(){},set(){},focus(){},wave(){},pulse(){}}};

  /* ----- color & material helpers ----- */
  const col=h=>new T.Color(h).convertSRGBToLinear();
  const shade=(hex,f)=>'#'+(f>1?new T.Color(hex).lerp(new T.Color('#ffffff'),Math.min(1,f-1)):new T.Color(hex).multiplyScalar(Math.max(0,f))).getHexString();
  const mixCol=(a,b,t)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString();
  const SHARED=new WeakSet(), keep=x=>(SHARED.add(x),x);
  const MC={}, GC={}, TC={};

  function mat(hex,o){
    const k=hex+'|'+(o?JSON.stringify(o):'');
    if(MC[k]) return MC[k];
    const cfg=Object.assign({color:col(hex),roughness:.72,metalness:0},o||{});
    if(cfg.emissive && typeof cfg.emissive==='string') cfg.emissive=col(cfg.emissive);
    return (MC[k]=keep(new T.MeshStandardMaterial(cfg)));
  }
  function basicMat(hex,o){
    const k='B|'+hex+'|'+(o?JSON.stringify(o):'');
    if(MC[k]) return MC[k];
    const cfg=Object.assign({color:col(hex)},o||{});
    return (MC[k]=keep(new T.MeshBasicMaterial(cfg)));
  }
  const INK_COL='#2A1B1A';
  const INK_MAT=keep(new T.MeshBasicMaterial({color:col(INK_COL),side:T.BackSide}));
  const geo=(k,make)=>GC[k]||(GC[k]=keep(make()));
  const tex=(k,make)=>TC[k]||(TC[k]=keep(make()));

  function free(grp){
    grp.traverse(o=>{
      if(!o.isMesh) return;
      if(!SHARED.has(o.geometry)) o.geometry.dispose();
      [].concat(o.material).forEach(m=>{ if(!SHARED.has(m)) m.dispose(); });
    });
  }
  function guard(R,onLost,onBack){
    const c=R.domElement;
    c.addEventListener('webglcontextlost',e=>{ e.preventDefault(); onLost(); });
    c.addEventListener('webglcontextrestored',onBack);
  }

  /* ----- procedural textures (cached) ----- */
  function shadowTex(){
    return tex('shadow',()=>{
      const c=document.createElement('canvas'); c.width=128; c.height=128;
      const x=c.getContext('2d'), g=x.createRadialGradient(64,64,6,64,64,60);
      g.addColorStop(0,'rgba(28,20,24,0.34)');
      g.addColorStop(0.55,'rgba(28,20,24,0.14)');
      g.addColorStop(1,'rgba(28,20,24,0)');
      x.fillStyle=g; x.fillRect(0,0,128,128);
      const t=new T.CanvasTexture(c); t.needsUpdate=true; return t;
    });
  }
  function beretBadgeTex(){
    return tex('badge',()=>{
      const c=document.createElement('canvas'); c.width=128; c.height=128;
      const x=c.getContext('2d');
      /* warm ochre embroidered circle with original cheerful Brainbow spark face */
      x.fillStyle='#E4942C'; x.beginPath(); x.arc(64,64,58,0,Math.PI*2); x.fill();
      x.strokeStyle='#3A241A'; x.lineWidth=6; x.stroke();
      /* inner teal rainbow-arc cheek badge */
      x.fillStyle='#2E8E7D'; x.beginPath(); x.arc(64,74,26,0,Math.PI*2); x.fill();
      /* two playful round eyes */
      x.fillStyle='#FAF7F0';
      x.beginPath(); x.arc(46,54,15,0,Math.PI*2); x.fill();
      x.beginPath(); x.arc(82,54,15,0,Math.PI*2); x.fill();
      x.fillStyle='#241816';
      x.beginPath(); x.arc(48,55,7,0,Math.PI*2); x.fill();
      x.beginPath(); x.arc(80,55,7,0,Math.PI*2); x.fill();
      /* tiny happy smile */
      x.strokeStyle='#241816'; x.lineWidth=5; x.lineCap='round';
      x.beginPath(); x.arc(64,73,10,0.15*Math.PI,0.85*Math.PI); x.stroke();
      /* tiny spectrum dots along top */
      const dots=['#E8590C','#F0B429','#45C2B3','#7A6AC9'];
      dots.forEach((dc,i)=>{ x.fillStyle=dc; x.beginPath(); x.arc(38+i*17.3,26,4.5,0,Math.PI*2); x.fill(); });
      const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.needsUpdate=true; return t;
    });
  }
  function knitTex(hex){
    return tex('knit|'+hex,()=>{
      const c=document.createElement('canvas'); c.width=128; c.height=64;
      const x=c.getContext('2d');
      x.fillStyle=hex; x.fillRect(0,0,128,64);
      x.fillStyle='rgba(0,0,0,0.12)';
      for(let i=0;i<128;i+=8) x.fillRect(i,0,3,64);
      x.fillStyle='rgba(255,255,255,0.08)';
      for(let i=3;i<128;i+=8) x.fillRect(i,0,2,64);
      const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(3,1); t.encoding=T.sRGBEncoding; return t;
    });
  }
  function stripeWrapTex(skinHex){
    return tex('wrap|'+skinHex,()=>{
      const c=document.createElement('canvas'); c.width=128; c.height=128;
      const x=c.getContext('2d');
      x.fillStyle=skinHex; x.fillRect(0,0,128,128);
      x.fillStyle='#F3E7D3';
      for(let y=10;y<120;y+=24){
        x.save(); x.translate(64,y); x.rotate((y%48?1:-1)*0.09);
        x.fillRect(-70,-7,140,14);
        x.fillStyle='rgba(90,60,40,0.14)'; x.fillRect(-70,6,140,2);
        x.restore(); x.fillStyle='#F3E7D3';
      }
      const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; return t;
    });
  }

  /* ----- core low-poly geometry primitives & smooth inverted-hull outline ----- */
  const SPH=keep(new T.SphereGeometry(1,14,10));
  const FIST_GEO=keep(new T.DodecahedronGeometry(1,0));
  const cap=(r,th,ps,pl,ws,hs)=>geo('capL|'+[r,th,ps,pl,ws,hs],()=>new T.SphereGeometry(r,ws||12,hs||7,ps||0,pl||Math.PI*2,0,th));
  const torus=(r,t,arc,rs,ts)=>geo('torL|'+[r,t,arc,rs,ts],()=>new T.TorusGeometry(r,t,rs||7,ts||14,arc||Math.PI*2));
  const cyl=(rt,rb,h,s,open,ts,tl)=>geo('cylL|'+[rt,rb,h,s,open,ts,tl],()=>new T.CylinderGeometry(rt,rb,h,s||10,1,!!open,ts||0,tl||Math.PI*2));
  const cone=(r,h,s)=>geo('coneL|'+[r,h,s],()=>new T.ConeGeometry(r,h,s||8));

  /* low-poly rounded capsule built with LatheGeometry (8-10 radial segments for crisp polygonal silhouette) */
  function capsuleGeo(r,len,segs){
    return geo('capsL|'+[r,len,segs],()=>{
      const pts=[], h=len/2, cs=4;
      for(let i=0;i<=cs;i++){ const a=-Math.PI/2+(i/cs)*(Math.PI/2); pts.push(new T.Vector2(Math.max(0.0005,Math.cos(a)*r), -h+Math.sin(a)*r)); }
      for(let i=0;i<=cs;i++){ const a=(i/cs)*(Math.PI/2); pts.push(new T.Vector2(Math.max(0.0005,Math.cos(a)*r), h+Math.sin(a)*r)); }
      return new T.LatheGeometry(pts,segs||8);
    });
  }
  /* crisp low-poly chamfered box for pockets, sneakers, props */
  function roundedBoxGeo(w,h,d,r,seg){
    return geo('rboxL|'+[w,h,d,r,seg],()=>{
      const s=new T.Shape(), hw=w/2-r, hh=h/2-r;
      s.moveTo(-hw,-h/2); s.lineTo(hw,-h/2); s.lineTo(w/2,-hh);
      s.lineTo(w/2,hh); s.lineTo(hw,h/2);
      s.lineTo(-hw,h/2); s.lineTo(-w/2,hh);
      s.lineTo(-w/2,-hh); s.closePath();
      const g=new T.ExtrudeGeometry(s,{depth:Math.max(0.01,d-2*r),bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:seg||1,curveSegments:3});
      g.center(); return g;
    });
  }
  /* crisp low-poly triangular hair wedge / lock pointing downward (-Y) from pivot */
  function hairClumpGeo(w,len,thick,curveZ,curveX,waveAmp){
    const keyS='hclLP|'+[w,len,thick,curveZ||0,curveX||0,waveAmp||0];
    return geo(keyS,()=>{
      /* 5-sided diamond-ridge prism tapered to a crisp triangular point */
      const g=new T.CylinderGeometry(1,1,1,5,5,false);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        let x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        const t=0.5-y; /* 0 at root (top), 1 at sharp tip (bottom) */
        const widthProfile=Math.max(0.015, (1-Math.pow(t,1.15)) * (0.92+0.25*Math.sin(t*Math.PI*0.75)));
        x*=w*widthProfile;
        z*=thick*widthProfile*(z>0?1.15:0.45);
        const yy=-t*len;
        const cz=(curveZ||0)*Math.sin(t*Math.PI*0.75)+(curveZ||0)*0.18*t*t;
        const wv=(waveAmp||0)*Math.sin(t*Math.PI*2.0)*Math.min(1,t*2.0);
        const cx=(curveX||0)*t*t+wv;
        p.setXYZ(i,x+cx,yy,z+cz);
      }
      g.computeVertexNormals(); return g;
    });
  }
  /* chunky faceted low-poly pentagonal ear geometry (matches angular chibi ear silhouette) */
  function lowPolyEarGeo(){
    return geo('earLP',()=>{
      const s=new T.Shape();
      s.moveTo(-0.08, 0.22);
      s.lineTo( 0.14, 0.24);
      s.lineTo( 0.26, 0.08);
      s.lineTo( 0.22,-0.16);
      s.lineTo( 0.06,-0.25);
      s.lineTo(-0.10,-0.20);
      s.closePath();
      const g=new T.ExtrudeGeometry(s,{depth:0.12,bevelEnabled:true,bevelThickness:0.05,bevelSize:0.045,bevelSegments:1,curveSegments:1});
      g.center(); return g;
    });
  }
  /* Shared low-poly head ring cross-section helper so head, buzz cut, and hair crowns match 100% with ZERO clipping! */
  function headRingPt(ui,rad,rx0,rz0,pwr,s,scale){
    const a=(ui/rad)*Math.PI*2; /* 0 = +Z front center */
    const sa=Math.sin(a), ca=Math.cos(a);
    const sc=rx0>0?1/Math.pow(Math.pow(Math.abs(sa),pwr)+Math.pow(Math.abs(ca),pwr)+1e-6, 1/pwr):0;
    const k=scale||1;
    let x=sa*sc*rx0*s[0]*k;
    let z=ca*sc*rz0*s[2]*k;
    if(z>0.54*s[2]*k) z=0.54*s[2]*k+(z-0.54*s[2]*k)*0.76;
    return [x,z,ca];
  }
  function headRingsFor(shape,jawSt){
    const J={soft:0,defined:.07,strong:.13}[jawSt]||0;
    const isSq=shape==='square', isHrt=shape==='heart', isRnd=shape==='round';
    const pMid=isSq?2.8:isRnd?2.15:2.38;
    return [
      [ 0.88, 0.00, 0.00, 2.0],
      [ 0.80, 0.78, 0.72, isSq?2.7:2.25],
      [ 0.56, 1.06, 0.90, pMid],
      [ 0.16, 1.13, 0.92, pMid],
      [-0.20, 1.18+(J*0.32), 0.90, isSq?2.9:isRnd?2.2:2.48], /* wide angular cheek/jaw corner */
      [-0.49, (isHrt?0.64:isSq?0.85:0.74)+(J*0.45), 0.66, isSq?2.8:2.35], /* crisp inward jaw bevel */
      [-0.65, isHrt?0.24:isSq?0.42:0.32, 0.30, 2.2], /* small blunt chin */
      [-0.68, 0.00, 0.00, 2.0]
    ];
  }
  /* Unified low-poly shell matching headGeo's exact ring Ys & 12-sided superellipse cross-section.
     Guaranteed mathematically outside headGeo at every vertex & chord (ZERO skin or hair bleed!). */
  function hairShellGeo(shape,jawSt,offset,frontY,backY){
    const k='hshell2|'+[shape,jawSt,offset,frontY,backY];
    return geo(k,()=>{
      const s=HS[shape]||HS.chibi, rad=12;
      const base=headRingsFor(shape,jawSt);
      const off=offset||1.06;
      const verts=[], uvs=[], indices=[];
      const sampleAt=ty=>{
        for(let i=0;i<base.length-1;i++){
          const r0=base[i], r1=base[i+1];
          if(ty<=r0[0]+1e-4 && ty>=r1[0]-1e-4){
            const span=Math.max(1e-5, r0[0]-r1[0]), t=(r0[0]-ty)/span;
            return [r0[1]+(r1[1]-r0[1])*t, r0[2]+(r1[2]-r0[2])*t, r0[3]+(r1[3]-r0[3])*t];
          }
        }
        return [base[4][1],base[4][2],base[4][3]];
      };
      /* Use the exact upper rings of headGeo [0..4] + 1 hairline rim ring so no face ever cuts inside a head chord */
      const ringCount=6;
      for(let ri=0;ri<ringCount;ri++){
        for(let ui=0;ui<=rad;ui++){
          const a=(ui/rad)*Math.PI*2, ca=Math.cos(a);
          const frontMix=Math.pow(Math.max(0,(ca+0.15)/1.15), 1.35);
          const endY=backY+(frontY-backY)*frontMix;
          const y0=ri<5?Math.max(endY, base[ri][0]):endY;
          const [rx0,rz0,pwr]=sampleAt(y0);
          const [x,z]=headRingPt(ui,rad,rx0,rz0,pwr,s,ri===0?1:off);
          /* push Y smoothly outward above the equator so upper dome sits cleanly above headGeo */
          const yOut=y0*s[1]+(y0>0?Math.min(0.08,y0*(off-1)*1.08):0);
          verts.push(x, yOut, z);
          uvs.push(ui/rad, 1-ri/(ringCount-1));
        }
      }
      const stride=rad+1;
      for(let ri=0;ri<ringCount-1;ri++){
        for(let ui=0;ui<rad;ui++){
          const a=ri*stride+ui, b=a+1, c=(ri+1)*stride+ui, d=c+1;
          indices.push(a,c,b, b,c,d);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(verts,3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    });
  }

  /* smooth welded-normal extruded geometry for crisp gap-free inverted-hull toon outlines */
  const OL_CACHE=new WeakMap();
  function outlineGeo(src,t){
    let map=OL_CACHE.get(src); if(!map){ map={}; OL_CACHE.set(src,map); }
    const k=String(t); if(map[k]) return map[k];
    const g=src.clone();
    const pos=g.attributes.position;
    if(!g.attributes.normal) g.computeVertexNormals();
    const norm=g.attributes.normal;
    /* average normals at shared vertex positions so UV/cylinder seams never crack open */
    const acc=new Map();
    for(let i=0;i<pos.count;i++){
      const keyP=Math.round(pos.getX(i)*1000)+','+Math.round(pos.getY(i)*1000)+','+Math.round(pos.getZ(i)*1000);
      let v=acc.get(keyP);
      if(!v){ v=[0,0,0]; acc.set(keyP,v); }
      v[0]+=norm.getX(i); v[1]+=norm.getY(i); v[2]+=norm.getZ(i);
    }
    for(let i=0;i<pos.count;i++){
      const keyP=Math.round(pos.getX(i)*1000)+','+Math.round(pos.getY(i)*1000)+','+Math.round(pos.getZ(i)*1000);
      const v=acc.get(keyP);
      const l=Math.hypot(v[0],v[1],v[2])||1;
      pos.setXYZ(i, pos.getX(i)+v[0]/l*t, pos.getY(i)+v[1]/l*t, pos.getZ(i)+v[2]/l*t);
    }
    pos.needsUpdate=true;
    keep(g); map[k]=g; return g;
  }

  /* helper to create a mesh (with optional crisp toon ink outline when style==='ink') */
  let curInk=false;
  function mk(g,m,x,y,z,sx,sy,sz,ol){
    const o=new T.Mesh(g,m);
    o.position.set(x||0,y||0,z||0);
    const sX=sx==null?1:sx, sY=sy==null?sX:sy, sZ=sz==null?sX:sz;
    o.scale.set(sX,sY,sZ);
    if(curInk && ol!==0){
      const th=(ol==null?0.032:ol)/Math.max(0.28,Math.cbrt(Math.abs(sX*sY*sZ)));
      const om=new T.Mesh(outlineGeo(g,Math.min(0.085,th)),INK_MAT);
      om.renderOrder=-1;
      o.add(om);
    }
    return o;
  }
  const sph=(m,x,y,z,sx,sy,sz,ol)=>mk(SPH,m,x,y,z,sx,sy,sz,ol);
  const rx=(o,a)=>{ o.rotation.x=a; return o; };
  const ry=(o,a)=>{ o.rotation.y=a; return o; };
  const rz=(o,a)=>{ o.rotation.z=a; return o; };

  /* ----- low-poly box-modeled chibi head geometry (crisp polygonal silhouette, NOT a round sphere!) ----- */
  const HS={
    chibi: [1.02, 0.96, 0.96],
    round: [0.97, 1.03, 0.99],
    square:[1.02, 0.99, 0.98],
    oval:  [0.92, 1.08, 0.95],
    heart: [1.03, 1.00, 0.95],
    wide:  [1.09, 0.92, 0.96]
  };
  /* Sculpted 12-sided × 7-ring low-poly cage:
     broad flat-ish face plane, crisp cheekbone corners at y=-0.22, clean angled jaw slopes into a compact blunt chin */
  function headGeo(shape,jawSt){
    return geo('headLP4|'+shape+'|'+jawSt,()=>{
      const s=HS[shape]||HS.chibi;
      const rad=12;
      const rings=headRingsFor(shape,jawSt);
      const verts=[], indices=[];
      for(let ri=0;ri<rings.length;ri++){
        const [ry0,rx0,rz0,pwr]=rings[ri];
        for(let ui=0;ui<=rad;ui++){
          const [x,z0,ca]=headRingPt(ui,rad,rx0,rz0,pwr,s,1);
          const z=z0+(ri===4 && ca>0.1?0.028*ca:0);
          verts.push(x, ry0*s[1], z);
        }
      }
      const stride=rad+1;
      for(let ri=0;ri<rings.length-1;ri++){
        for(let ui=0;ui<rad;ui++){
          const a=ri*stride+ui, b=a+1, c=(ri+1)*stride+ui, d=c+1;
          indices.push(a,c,b, b,c,d);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(verts,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    });
  }

  /* raycast onto the head surface for exact flush feature placement */
  const ray=new T.Raycaster();
  function surf(head,x,y,from){
    const o=from==='side'?new T.Vector3(x>0?5:-5,y,-.04):new T.Vector3(x,y,5);
    const d=from==='side'?new T.Vector3(x>0?-1:1,0,0):new T.Vector3(0,0,-1);
    ray.set(o,d);
    const h=ray.intersectObject(head,false)[0];
    if(!h) return {p:new T.Vector3(x,y,.88),n:new T.Vector3(0,0,1)};
    return {p:h.point.clone(),n:h.face.normal.clone()};
  }
  function stick(parent,obj,head,x,y,out,tiltFactor){
    const s=surf(head,x,y);
    const tf=tiltFactor==null?0.35:tiltFactor;
    const n=new T.Vector3(s.n.x*tf,s.n.y*tf,1).normalize();
    obj.position.copy(s.p).addScaledVector(n,out||0);
    obj.lookAt(obj.position.clone().add(n));
    parent.add(obj); return obj;
  }
  function bend(g,kx,ky){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i);
      p.setZ(i, p.getZ(i) - x*x*(kx||.42) - y*y*(ky||.18));
    }
    g.computeVertexNormals(); return g;
  }
  function curvedPlaque(k,shape,depth,kx){
    return geo(k,()=>{
      const g=new T.ExtrudeGeometry(shape,{depth:depth||.025,bevelEnabled:true,bevelSize:.009,bevelThickness:.009,bevelSegments:2,curveSegments:20});
      return bend(g,kx||.46,.14);
    });
  }

  /* ----- stylized eyes & expressions ----- */
  const DARK='#241816', LASH='#221614';

  function roundedRectShape(w,h,rTop,rBot){
    const s=new T.Shape(), hw=w/2, hh=h/2;
    const rt=Math.min(rTop,hw,hh), rb=Math.min(rBot,hw,hh);
    s.moveTo(-hw+rb,-hh);
    s.lineTo(hw-rb,-hh);
    s.quadraticCurveTo(hw,-hh,hw,-hh+rb);
    s.lineTo(hw,hh-rt);
    s.quadraticCurveTo(hw,hh,hw-rt,hh);
    s.lineTo(-hw+rt,hh);
    s.quadraticCurveTo(-hw,hh,-hw,hh-rt);
    s.lineTo(-hw,-hh+rb);
    s.quadraticCurveTo(-hw,-hh,-hw+rb,-hh);
    return s;
  }

  function buildSingleEye(av,side,st,skinHex){
    const g=new T.Group();
    const darkM=mat(DARK,{roughness:.35});
    const scleraM=mat('#FBF7EF',{roughness:.28,emissive:'#FFFBF2',emissiveIntensity:.08});
    const eyeHex=AVD.eyeC[av.eyeC]||AVD.eyeC[0];
    const irisM=mat(eyeHex,{roughness:.18});
    const pupilM=mat('#181110',{roughness:.12});
    const hiM=basicMat('#FFFFFF');
    const rimM=mat(DARK,{roughness:.45});
    const lidSkin=mat(shade(skinHex,.93),{roughness:.74});

    /* Happy / Wink closed arc */
    if(st==='happy'){
      const arcS=new T.Shape();
      arcS.absarc(0,-.04,.16,0.12*Math.PI,0.88*Math.PI,false);
      const pts=[];
      for(let i=0;i<=16;i++){ const a=0.1*Math.PI+(i/16)*0.8*Math.PI; pts.push(new T.Vector3(Math.cos(a)*.17,Math.sin(a)*.12-.05,-Math.pow(Math.cos(a)*.17,2)*.5)); }
      const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts),16,.028,8,false);
      g.add(new T.Mesh(tg,darkM));
      return g;
    }

    /* Stylized flat-curved eye configurations (bold, big & expressive on the squat low-poly face!) */
    const cfg={
      chill:  {w:.40,h:.25,rt:.03, rb:.11, pr:.128, py:-.014, lidH:.058, rim:.024, tilt:0,     cat:false, star:false},
      sleepy: {w:.40,h:.19,rt:.026,rb:.09, pr:.112, py:-.014, lidH:.068, rim:.024, tilt:-.05,  cat:false, star:false},
      bright: {w:.36,h:.31,rt:.13, rb:.13, pr:.134, py:-.004, lidH:.044, rim:.022, tilt:0,     cat:false, star:false},
      wide:   {w:.37,h:.34,rt:.15, rb:.15, pr:.140, py:0,     lidH:.038, rim:.02,  tilt:0,     cat:false, star:false},
      cat:    {w:.39,h:.27,rt:.08, rb:.12, pr:.124, py:-.004, lidH:.052, rim:.022, tilt:.12,   cat:true,  star:false},
      sparkle:{w:.36,h:.32,rt:.14, rb:.14, pr:.134, py:0,     lidH:.045, rim:.022, tilt:0,     cat:false, star:true}
    }[st] || {w:.40,h:.25,rt:.03,rb:.11, pr:.128, py:-.014, lidH:.058, rim:.024, tilt:0, cat:false, star:false};

    const inner=new T.Group();
    if(cfg.tilt) inner.rotation.z=side*cfg.tilt;

    /* dark eye border backing plaque */
    const backG=curvedPlaque('eb|'+st, roundedRectShape(cfg.w+cfg.rim*2, cfg.h+cfg.rim*2, cfg.rt+cfg.rim*.7, cfg.rb+cfg.rim*.8), .018, .48);
    inner.add(new T.Mesh(backG, rimM));

    /* warm ivory sclera plaque */
    const scG=curvedPlaque('es|'+st, roundedRectShape(cfg.w, cfg.h, cfg.rt, cfg.rb), .022, .48);
    const scM=new T.Mesh(scG, scleraM); scM.position.z=.009; inner.add(scM);

    /* large expressive iris + deep pupil (positioned subtly inward for charming gaze!) */
    const lookX=-side*(st==='chill'||st==='sleepy'?0.032:0.012);
    const ir=sph(irisM, lookX, cfg.py, .024, cfg.pr, Math.min(cfg.pr, cfg.h*0.44), .024, 0);
    inner.add(ir);
    const pu=sph(pupilM, lookX, cfg.py, .034, cfg.pr*0.72, Math.min(cfg.pr*0.72, cfg.h*0.34), .02, 0);
    inner.add(pu);

    /* crisp catchlights */
    if(cfg.star){
      const stS=new T.Shape();
      for(let i=0;i<8;i++){ const a=i*Math.PI/4, rr=i%2?.018:.048; i?stS.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):stS.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); }
      const starM=new T.Mesh(geo('estar',()=>new T.ExtrudeGeometry(stS,{depth:.008,bevelEnabled:false})),hiM);
      starM.position.set(lookX+0.032, cfg.py+0.035, .048); inner.add(starM);
      inner.add(sph(hiM, lookX-0.038, cfg.py-0.035, .046, .016,.016,.008, 0));
    } else {
      inner.add(sph(hiM, lookX+0.034, cfg.py+0.032, .047, .026,.026,.009, 0));
      if(st==='bright'||st==='wide'||st==='cat'){
        inner.add(sph(hiM, lookX-0.032, cfg.py-0.03, .046, .013,.013,.007, 0));
      }
    }

    /* crisp upper lid bar (defines the relaxed / half-lidded character!) */
    const lidW=cfg.w+cfg.rim*2.6;
    const lidBarG=curvedPlaque('elid|'+st, roundedRectShape(lidW, cfg.lidH, cfg.lidH*.45, cfg.lidH*.3), .028, .48);
    const lidBar=new T.Mesh(lidBarG, darkM);
    lidBar.position.set(0, cfg.h/2 + cfg.rim*.25, .022);
    inner.add(lidBar);

    /* subtle warm skin upper eyelid hood for chill/sleepy */
    if(st==='chill'||st==='sleepy'){
      const hoodG=curvedPlaque('ehood|'+st, roundedRectShape(lidW*.98, cfg.lidH*1.1, cfg.lidH*.5, .01), .022, .48);
      const hood=new T.Mesh(hoodG, lidSkin);
      hood.position.set(0, cfg.h/2 + cfg.lidH*0.82, .012);
      inner.add(hood);
    }
    /* playful outer cat-lash flick */
    if(cfg.cat){
      const wing=sph(darkM, side*(cfg.w*0.56), cfg.h*0.36, .028, .062,.022,.015, 0);
      wing.rotation.z=side*0.48;
      inner.add(wing);
    }
    g.add(inner);
    return g;
  }

  function buildEyes(av,headGrp,head,skinHex){
    const eyeRefs=[];
    [-1,1].forEach(side=>{
      let st=av.eyes;
      if(st==='wink' && side>0) st='happy';
      else if(st==='wink') st='bright';
      const e=buildSingleEye(av,side,st,skinHex);
      const holder=new T.Group();
      holder.add(e);
      stick(headGrp, holder, head, side*0.39, -0.05, 0.015, 0.24);
      if(st!=='happy') eyeRefs.push(e);
    });
    return eyeRefs;
  }

  function buildBrows(av,headGrp,head){
    const hc=AVD.hairC[av.hairC]||'#3E2720';
    /* keep brows rich & readable even with platinum/pastel hair */
    const cObj=new T.Color(hc), lum=cObj.r*0.299+cObj.g*0.587+cObj.b*0.114;
    const browHex=lum>0.55?mixCol(hc,DARK,0.48):shade(hc,0.72);
    const m=mat(browHex,{roughness:.75});

    const P={
      thick:   {w:.30,h:.088,r:.022,ang:-.12,y:.22},
      soft:    {w:.29,h:.060,r:.024,ang:-.09,y:.23},
      straight:{w:.31,h:.064,r:.018,ang:0,   y:.21},
      arched:  {w:.29,h:.058,r:.022,ang:-.15,y:.25},
      angled:  {w:.30,h:.076,r:.018,ang:.18, y:.22},
      thin:    {w:.27,h:.038,r:.015,ang:-.05,y:.23}
    }[av.brows] || {w:.30,h:.082,r:.022,ang:-.10,y:.22};

    [-1,1].forEach(side=>{
      const g=new T.Group();
      const bG=curvedPlaque('br|'+av.brows, roundedRectShape(P.w, P.h, P.r, P.r*0.85), .024, .35);
      const bM=new T.Mesh(bG, m);
      bM.rotation.z=side*P.ang;
      g.add(bM);
      stick(headGrp, g, head, side*0.39, P.y, 0.022, 0.25);
    });
  }

  function buildNose(av,headGrp,head,skinHex){
    const m=mat(shade(skinHex,0.96),{roughness:.68});
    const darkM=mat(DARK,{roughness:.4});
    const g=new T.Group();
    switch(av.nose){
      case 'soft':
        g.add(sph(m,0,0,.01,.058,.044,.044,0));
        break;
      case 'round':
        g.add(sph(m,0,0,.025,.088,.076,.072,0.015));
        break;
      case 'snub': {
        const e=sph(m,0,.01,.025,.068,.055,.068,0.012); e.rotation.x=.45; g.add(e);
        break;
      }
      case 'pointed': {
        const c=mk(cone(.058,.15,14),m,0,0,.05,1,1,1,0.012); c.rotation.x=Math.PI/2; g.add(c);
        break;
      }
      case 'wide':
        g.add(sph(m,0,0,.02,.082,.06,.062,0.012));
        g.add(sph(m,-.058,-.02,0,.042,.036,.038,0));
        g.add(sph(m,.058,-.02,0,.042,.036,.038,0));
        break;
      default: { /* signature cute stylized chibi button nose with crisp tiny u-shadow */
        g.add(sph(m,0,.01,.018,.062,.05,.055,0));
        const uPts=[];
        for(let i=0;i<=10;i++){ const a=Math.PI*1.12+(i/10)*Math.PI*0.76; uPts.push(new T.Vector3(Math.cos(a)*.042,Math.sin(a)*.032-.01,.03)); }
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(uPts),10,.012,6,false),darkM));
      }
    }
    stick(headGrp, g, head, 0, -0.17, 0.008, 0.22);
  }

  function buildMouth(av,headGrp,head){
    const g=new T.Group();
    const darkM=mat(DARK,{roughness:.38});
    const insideM=mat('#6B232B',{roughness:.55});
    const tongueM=mat('#E67885',{roughness:.45});
    const teethM=mat('#FAF7F0',{roughness:.25});

    const tubeCurve=(pts,rad)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2]||0))),18,rad,8,false),darkM);

    switch(av.mouth){
      case 'chill':
        /* Ref 2 iconic calm pill line */
        g.add(tubeCurve([[-.11,0,-.01],[0,-.006,.005],[.11,0,-.01]], .024));
        break;
      case 'smirk':
        g.add(tubeCurve([[-.11,-.01,-.01],[0,-.022,.004],[.10,.008,-.004],[.15,.042,-.014]], .023));
        break;
      case 'cat': {
        /* adorable :3 mouth */
        g.add(tubeCurve([[-.15,.02,-.012],[-.075,-.03,.002],[0,.005,.006],[.075,-.03,.002],[.15,.02,-.012]], .021));
        break;
      }
      case 'grin': {
        const s=new T.Shape();
        s.moveTo(-.18,.025); s.quadraticCurveTo(0,-.01,.18,.025); s.quadraticCurveTo(0,-.19,-.18,.025);
        g.add(new T.Mesh(curvedPlaque('mgrin',s,.02,.42),insideM));
        const ts=new T.Shape();
        ts.moveTo(-.15,.018); ts.quadraticCurveTo(0,-.008,.15,.018); ts.quadraticCurveTo(0,-.045,-.15,.018);
        const tm=new T.Mesh(curvedPlaque('mgrint',ts,.016,.42),teethM); tm.position.z=.012; g.add(tm);
        g.add(sph(tongueM,0,-.065,.022,.075,.038,.018,0));
        g.add(tubeCurve([[-.19,.028,-.01],[0,-.002,.018],[.19,.028,-.01]], .016));
        break;
      }
      case 'open': {
        g.add(sph(insideM,0,-.02,.005,.085,.095,.024,0));
        const ring=new T.Mesh(torus(.085,.02,Math.PI*2,8,24),darkM);
        ring.scale.set(1,1.12,.6); ring.position.set(0,-.02,.015); g.add(ring);
        g.add(sph(tongueM,0,-.065,.022,.048,.032,.015,0));
        break;
      }
      case 'tongue': {
        g.add(tubeCurve([[-.15,.03,-.012],[0,-.038,.006],[.15,.03,-.012]], .024));
        const tg=sph(tongueM,.02,-.075,.02,.068,.065,.03,0.012);
        tg.rotation.z=-.12; g.add(tg);
        break;
      }
      default: { /* signature warm curved chibi smile (Ref 1 charm) */
        g.add(tubeCurve([[-.15,.042,-.014],[-.075,-.022,.002],[0,-.038,.008],[.075,-.022,.002],[.15,.042,-.014]], .024));
      }
    }
    stick(headGrp, g, head, 0, -0.34, 0.014, 0.22);
  }

  function buildCheeksAndDetails(av,headGrp,head,skinHex){
    /* warm elliptical blush tinted naturally to complement the skin tone */
    const blushHex=mixCol('#F0666B',skinHex,0.18);
    const hasBlush=av.cheeks==='blush'||av.cheeks==='both';
    const blushOp=hasBlush?0.62:0.16;
    [-1,1].forEach(side=>{
      const b=sph(mat(blushHex,{transparent:true,opacity:blushOp,roughness:.9,depthWrite:false}),0,0,0,.175,.115,.02,0);
      stick(headGrp, b, head, side*0.58, -0.32, -0.002, 0.45);
    });
    if(av.cheeks==='freckles'||av.cheeks==='both'){
      const fM=mat(shade(skinHex,0.58),{roughness:.9});
      [-1,1].forEach(side=>{
        [[0,0],[.07,.04],[-.06,.035],[.04,-.045],[-.04,-.04]].forEach(([dx,dy])=>{
          const f=sph(fM,0,0,0,.017,.017,.008,0);
          stick(headGrp, f, head, side*(0.52+dx), -0.22+dy, 0.008, 0.45);
        });
      });
    }
    /* charming signature face details */
    if(av.detail==='bandaid'){
      const g=new T.Group();
      const padM=mat('#F2DFC4',{roughness:.85});
      const cenM=mat('#E6CBA8',{roughness:.9});
      g.add(new T.Mesh(curvedPlaque('band1',roundedRectShape(.21,.088,.032,.032),.016,.35),padM));
      const mid=new T.Mesh(curvedPlaque('band2',roundedRectShape(.078,.076,.01,.01),.018,.35),cenM);
      mid.position.z=.006; g.add(mid);
      stick(headGrp, g, head, 0, -0.09, 0.022, 0.20);
    } else if(av.detail==='mole'){
      stick(headGrp, sph(mat(DARK,{roughness:.6}),0,0,0,.022,.022,.01,0), head, 0.44, -0.36, 0.008, 0.42);
    } else if(av.detail==='star'){
      const s=new T.Shape();
      for(let i=0;i<10;i++){ const a=Math.PI/2+i*Math.PI/5, r=i%2?.038:.085; i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
      const st=new T.Mesh(curvedPlaque('fstar',s,.016,.35),mat('#F5C842',{roughness:.35}));
      st.rotation.z=-.18;
      stick(headGrp, st, head, -0.54, -0.26, 0.015, 0.45);
    }
  }

  function buildFacialHair(av,headGrp,head){
    if(!av.facial || av.facial==='none') return;
    const hc=AVD.hairC[av.hairC]||'#3E2720';
    const m=mat(hc,{roughness:.82});
    const stache=()=>{
      const g=new T.Group();
      [-1,1].forEach(side=>{
        const pts=[[0,.01,.01],[side*.09,.005,.005],[side*.18,-.035,-.012]];
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),12,.034,8,false),m));
      });
      stick(headGrp, g, head, 0, -0.24, 0.018, 0.25);
    };
    if(av.facial==='mustache') stache();
    if(av.facial==='goatee') stick(headGrp, sph(m,0,0,0,.11,.09,.05,0.012), head, 0, -0.50, 0.005, 0.30);
    if(av.facial==='stubble'||av.facial==='beard'){
      const isStub=av.facial==='stubble';
      const s=HS[av.shape]||HS.chibi;
      const g=geo('bdLP|'+isStub,()=>new T.SphereGeometry(isStub?1.02:1.06,12,7,0,Math.PI*2,2.05,1.08));
      const bm=isStub?mat(hc,{transparent:true,opacity:.26,roughness:1,depthWrite:false}):m;
      const sh=mk(g,bm,0,0,0,s[0]*1.10,s[1]*0.72,s[2]*0.90,isStub?0:0.024);
      headGrp.add(sh);
      if(!isStub) stache();
    }
  }

  /* ----- chunky low-poly faceted ears + earrings ----- */
  function buildEars(av,headGrp,head,skinHex){
    const skinM=mat(skinHex,{roughness:.74});
    const innerM=mat(shade(skinHex,0.82),{roughness:.85});
    const gearHex=AVD.gearC[av.gearC]||'#F2EFE6';
    const eGeo=lowPolyEarGeo();

    [-1,1].forEach(side=>{
      const s=surf(head, side, -0.14, 'side');
      const ear=new T.Group();
      ear.position.set(s.p.x + side*0.09, -0.14, -0.02);
      ear.rotation.y=side*0.22;
      ear.rotation.z=-side*0.08;
      /* chunky angular low-poly faceted ear block! */
      const em=mk(eGeo,skinM, 0,0,0, side*0.90,0.96,0.92, 0.028);
      ear.add(em);
      ear.add(sph(innerM, side*0.035,-0.01,0.085, .08,.11,.035, 0));
      headGrp.add(ear);

      if(av.ears==='studs'){
        const gemG=geo('fstud',()=>new T.IcosahedronGeometry(0.052,0));
        const gemM=mat(gearHex,{roughness:.28,metalness:.25});
        headGrp.add(mk(gemG,gemM, s.p.x+side*0.21, -0.28, 0.06, 1,1,1, 0.012));
        headGrp.add(mk(gemG,gemM, s.p.x+side*0.14, -0.32, 0.10, .88,.88,.88, 0.012));
      } else if(av.ears==='hoops'){
        const hp=mk(torus(.09,.022,Math.PI*2,8,16), mat('#E9B949',{roughness:.22,metalness:.8}), s.p.x+side*0.16, -0.37, 0.04, 1,1,1, 0.012);
        hp.rotation.y=Math.PI/2; headGrp.add(hp);
      } else if(av.ears==='drops'){
        const dG=geo('edrop',()=>new T.OctahedronGeometry(0.065,0));
        headGrp.add(mk(dG, mat(gearHex,{roughness:.2,metalness:.4}), s.p.x+side*0.16, -0.38, 0.04, .75,1.25,.75, 0.012));
      }
    });
  }

  /* ----- chunky layered sculpted hair ----- */
  const TIGHT_HATS=new Set(['beret','beanie','cap','bucket','grad','tophat']);
  const HAIR_TOP={none:0.96,buzz:1.0,short:1.08,fluffy:1.18,bob:1.1,wavy:1.1,long:1.1,quiff:1.25,curls:1.22,ponytail:1.1,bun:1.34,puffs:1.18,afro:1.45,spiky:1.28,locs:1.12,mohawk:1.3};

  function buildHair(av,headGrp){
    if(av.hair==='none') return;
    const hc=AVD.hairC[av.hairC]||'#422921';
    const hm=mat(hc,{roughness:.58,side:T.DoubleSide});
    const buzzM=mat(hc,{roughness:.92});
    const hiHex=mixCol(hc,'#FFF0D8',0.38);
    const hiM=mat(hiHex,{roughness:.55});
    const tieM=mat(AVD.gearC[av.gearC]||'#E2A530',{roughness:.5});

    const h=new T.Group();
    const s=HS[av.shape]||HS.chibi;
    const underHat=TIGHT_HATS.has(av.hat);

    const addCrown=(offset,frontY,backY)=>{
      /* unified 12-sided hair shell matching headGeo's exact cross-section: ZERO bald-spot or corner bleed! */
      const off=underHat?Math.min(offset||1.055,1.032):(offset||1.058);
      const shell=mk(hairShellGeo(av.shape,av.jaw,off,frontY==null?0.34:frontY,backY==null?-0.38:backY),hm,0,0,0,1/s[0],1/s[1],1/s[2],0.024);
      h.add(shell);
    };

    const addPartedBangs=(lenScale)=>{
      const ls=lenScale||1;
      const yOff=underHat?-0.04:0, zOff=underHat?0.00:0.035;
      /* 5 crisp angular low-poly triangular bangs hovering cleanly over the forehead/brows! */
      const bangs=[
        [-.82,.45,.61, .28,.64*ls,.12, .11,-.08, .22,.22],
        [-.36,.54,.84, .31,.52*ls,.12, .08,-.04, .10,.06],
        [ .02,.57,.90, .26,.41*ls,.11, .09, .02, -.04,-.02],
        [ .40,.54,.83, .30,.50*ls,.12, .08, .05, -.12,-.08],
        [ .82,.45,.60, .27,.64*ls,.12, .11, .08, -.22,-.22]
      ];
      bangs.forEach(([x,y,z,w,l,th,cz,cx,rzA,ryA])=>{
        const cl=mk(hairClumpGeo(w,l,th,cz,cx),hm,x,y+yOff,z+zOff,1,1,1,0.02);
        cl.rotation.set(-0.14, ryA, rzA);
        h.add(cl);
      });
      /* subtle warm stylized painted sheen spots on bangs (signature hand-painted charm!) */
      if(curInk){
        h.add(sph(hiM,-.62,.39+yOff,.83+zOff,.062,.040,.018,0));
        h.add(sph(hiM,-.73,.34+yOff,.76+zOff,.032,.024,.014,0));
        h.add(sph(hiM, .62,.39+yOff,.82+zOff,.058,.038,.018,0));
      }
    };

    switch(av.hair){
      case 'buzz': {
        /* razor-clean low-poly buzz cut matched to the exact 12-sided box-modeled head cage */
        h.add(mk(hairShellGeo(av.shape,av.jaw,1.045,0.36,-0.24),buzzM,0,0,0,1/s[0],1/s[1],1/s[2],0.022));
        break;
      }
      case 'short': {
        addCrown(1.06,0.34,-0.40);
        addPartedBangs(1.0);
        /* angular temple locks tucking neatly right in front of the ears */
        [-1,1].forEach(sd=>{
          const sb=mk(hairClumpGeo(.20,.48,.11,.06,sd*.04),hm,sd*1.04,.34,.26,1,1,1,0.018);
          sb.rotation.set(0, sd*.22, -sd*.06); h.add(sb);
        });
        /* cute playful cowlick tuft peeking out cleanly */
        if(!underHat || av.hat==='beret'){
          const ah=mk(hairClumpGeo(.12,.28,.08,.12,.06),hm,-.03, underHat?.50:.92, underHat?.92:.24,1,1,1,0.016);
          ah.rotation.set(underHat?-2.10:-2.75, .08, -.22);
          h.add(ah);
        }
        break;
      }
      case 'fluffy': {
        addCrown(1.065,0.34,-0.40);
        addPartedBangs(1.04);
        if(!underHat){
          const puffs=[[0,.90,.18,.40],[-.56,.78,.22,.34],[.56,.78,.22,.34],[-.84,.48,-.05,.32],[.84,.48,-.05,.32],[0,.82,-.48,.44],[-.54,.68,-.50,.36],[.54,.68,-.50,.36]];
          puffs.forEach(([x,y,z,r])=>h.add(sph(hm,x,y,z,r,r*.85,r*.90,0.022)));
        }
        [-1,1].forEach(sd=>{
          const sideT=mk(hairClumpGeo(.22,.50,.13,.06,sd*.05),hm,sd*1.04,.32,.22,1,1,1,0.018);
          h.add(sideT);
        });
        break;
      }
      case 'bob': {
        addCrown(1.07,0.34,-0.46);
        addPartedBangs(0.95);
        [-1,1].forEach(sd=>{
          const sideL=mk(hairClumpGeo(.36,1.10,.24,-.14,-sd*.08),hm,sd*1.06,.48,.06,1,1,1,0.024);
          sideL.rotation.z=-sd*.05; h.add(sideL);
          const midB=mk(hairClumpGeo(.38,1.08,.26,-.10,-sd*.05),hm,sd*.72,.46,-.66,1,1,1,0.024);
          h.add(midB);
        });
        h.add(mk(hairClumpGeo(.54,1.06,.28,-.10,0),hm,0,.46,-.80,1,1,1,0.024));
        break;
      }
      case 'wavy':
      case 'long': {
        const isLong=av.hair==='long';
        addCrown(1.068,0.34,-0.44);
        addPartedBangs(0.92);
        const len=isLong?1.72:1.36, wv=isLong?0.06:0.13;
        [-1,1].forEach(sd=>{
          const fL=mk(hairClumpGeo(.30,len*.88,.20,.14,-sd*.06,sd*wv),hm,sd*1.05,.48,.18,1,1,1,0.024);
          fL.rotation.z=-sd*.08; h.add(fL);
          const sL=mk(hairClumpGeo(.36,len,.24,-.10,sd*.06,-sd*wv*.8),hm,sd*.86,.44,-.44,1,1,1,0.024);
          h.add(sL);
        });
        h.add(mk(hairClumpGeo(.60,len*1.02,.28,-.12,0,0),hm,0,.44,-.76,1,1,1,0.026));
        break;
      }
      case 'quiff': {
        addCrown(1.05,0.38,-0.32);
        if(!underHat){
          const q1=sph(hm,0,.86,.42,.52,.32,.48,0.028); q1.rotation.x=-.35; h.add(q1);
          const q2=mk(hairClumpGeo(.34,.52,.24,.20,.12),hm,-.12,.94,.50,1,1,1,0.024); q2.rotation.set(-1.7,.2,-.35); h.add(q2);
        }
        break;
      }
      case 'spiky': {
        addCrown(1.055,0.34,-0.36);
        addPartedBangs(0.9);
        if(!underHat){
          const spikes=[[0,.94,.26,0,-.25],[-.48,.86,.20,-.35,-.2],[.48,.86,.20,.35,-.2],[0,.96,-.22,0,.35],[-.58,.76,-.26,-.5,.2],[.58,.76,-.26,.5,.2],[-.86,.56,.05,-.85,0],[.86,.56,.05,.85,0]];
          spikes.forEach(([x,y,z,rzA,rxA])=>{
            const sp=mk(hairClumpGeo(.24,.54,.18,.12,0),hm,x,y,z,1,1,1,0.022);
            sp.rotation.set(Math.PI+rxA,0,rzA); h.add(sp);
          });
        }
        break;
      }
      case 'curls': {
        addCrown(1.05,0.34,-0.38);
        const pts=[[0,.88,.54,.26],[-.40,.82,.60,.25],[.40,.82,.60,.25],[-.80,.60,.46,.24],[.80,.60,.46,.24],
                   [-1.04,.34,.12,.24],[1.04,.34,.12,.24],[-1.00,.06,-.28,.25],[1.00,.06,-.28,.25],
                   [0,.98,.05,.32],[-.56,.90,-.15,.30],[.56,.90,-.15,.30],[0,.82,-.60,.34],[-.62,.68,-.62,.30],[.62,.68,-.62,.30],
                   [0,.34,-.88,.32],[-.62,.24,-.80,.28],[.62,.24,-.80,.28]];
        pts.forEach(([x,y,z,r])=>{ if(underHat && y>.36) return; h.add(sph(hm,x,y,z,r,r,r,0.022)); });
        break;
      }
      case 'afro': {
        addCrown(1.05,0.36,-0.34);
        if(!underHat){
          h.add(sph(hm,0,.32,-.22,1.38,1.08,1.12,0.032));
          const lobes=[[-.78,.72,.15,.44],[.78,.72,.15,.44],[0,1.00,.05,.50],[-1.08,.26,-.12,.46],[1.08,.26,-.12,.46],[0,.72,-.78,.52],[-.74,.48,-.74,.44],[.74,.48,-.74,.44]];
          lobes.forEach(([x,y,z,r])=>h.add(sph(hm,x,y,z,r,r,r,0.024)));
        } else {
          [-1,1].forEach(sd=>h.add(sph(hm,sd*1.08,.14,-.15,.38,.40,.40,0.024)));
        }
        break;
      }
      case 'puffs': {
        addCrown(1.055,0.34,-0.36);
        addPartedBangs(0.75);
        [-1,1].forEach(sd=>{
          const py=underHat?.48:.82, px=sd*(underHat?1.18:1.02);
          h.add(mk(torus(.18,.055,Math.PI*2,7,14),tieM,px*.9,py-.08,-.15,1,1,1,0.015));
          h.add(sph(hm,px,py,-.16,.42,.40,.40,0.028));
        });
        break;
      }
      case 'ponytail': {
        addCrown(1.06,0.34,-0.38);
        addPartedBangs(0.88);
        h.add(mk(torus(.16,.055,Math.PI*2,7,14),tieM,0,.32,-.96,1,1,1,0.016));
        const tail=mk(hairClumpGeo(.36,1.06,.26,-.30,0),hm,0,.32,-1.00,1,1,1,0.026);
        tail.rotation.x=-.35; h.add(tail);
        break;
      }
      case 'bun': {
        addCrown(1.06,0.34,-0.38);
        addPartedBangs(0.85);
        if(!underHat){
          h.add(rx(mk(torus(.22,.055,Math.PI*2,7,14),tieM,0,.90,-.24,1,1,1,0.016),Math.PI/2));
          h.add(sph(hm,0,1.04,-.26,.38,.30,.36,0.028));
        }
        break;
      }
      case 'locs': {
        addCrown(1.06,0.34,-0.36);
        const locAngles=[-2.4,-2.0,-1.6,-1.2,-.85,.85,1.2,1.6,2.0,2.4,Math.PI];
        locAngles.forEach((a,idx)=>{
          const lx=Math.sin(a)*1.14, lz=Math.cos(a)*0.96;
          const loc=mk(capsuleGeo(.115,.94+(idx%2)*.14,7),hm,lx,.00,lz,1,1,1,0.02);
          loc.rotation.z=-Math.sin(a)*.12; loc.rotation.x=Math.cos(a)*.1;
          h.add(loc);
        });
        break;
      }
      case 'mohawk': {
        addCrown(1.032,0.40,-0.28);
        if(!underHat){
          for(let a=-1.4;a<=0.65;a+=0.34){
            const v=new T.Vector3(0,Math.cos(a),Math.sin(a));
            const fin=sph(hm,v.x*1.08,v.y*1.02,v.z*1.02,.14,.26,.30,0.022);
            fin.lookAt(v.clone().multiplyScalar(3)); h.add(fin);
          }
        }
        break;
      }
    }
    h.scale.set(s[0],s[1],s[2]);
    headGrp.add(h);
  }

  /* ----- stylized low-poly headwear ----- */
  function buildHat(av,headGrp){
    if(!av.hat || av.hat==='none') return;
    const c=AVD.gearC[av.gearC]||'#3E313B';
    const m=mat(c,{roughness:.76});
    const darkRim=mat(shade(c,0.72),{roughness:.84});
    const gold=mat('#EBB844',{metalness:.75,roughness:.24});
    const s=HS[av.shape]||HS.chibi;
    const g=new T.Group();

    switch(av.hat){
      case 'beret': {
        /* crisp 10-sided low-poly artist beret (angular faceted crown silhouette like Ref 1!) */
        const band=mk(cyl(1.12,1.16,.20,10),darkRim,0,.40,-.02,1,1,.88,0.026);
        g.add(band);
        const puff=mk(geo('beretLP',()=>new T.SphereGeometry(1,10,6)),m,0,.64,-.04,1.32,.42,1.10,0.032);
        puff.rotation.set(-0.08,Math.PI/10,-0.07);
        g.add(puff);
        g.add(mk(capsuleGeo(.04,.09,6),darkRim,-.04,1.04,-.06,1,1,1,0.014));
        /* crisp upright Brainbow embroidered circular badge on the front */
        const bGrp=new T.Group();
        bGrp.position.set(0,.68,1.08);
        bGrp.rotation.x=-0.34;
        bGrp.add(rx(mk(cyl(.25,.25,.045,14),darkRim,0,0,-.01,1,1,1,0.014),Math.PI/2));
        const faceM=mat('#FFFFFF',{map:beretBadgeTex(),roughness:.55});
        const face=new T.Mesh(geo('bdisc',()=>new T.CircleGeometry(.24,18)),faceM);
        face.position.z=.018;
        bGrp.add(face);
        g.add(bGrp);
        break;
      }
      case 'beanie': {
        const km=mat('#FFFFFF',{map:knitTex(c),roughness:.92});
        /* matched low-poly superellipse beanie dome so hair NEVER pokes through on any head shape */
        g.add(mk(hairShellGeo(av.shape,av.jaw,1.115,0.30,0.06),km,0,.02,0,1/s[0],1/s[1],1/s[2],0.028));
        const cuff=rx(mk(torus(1.12,.175,Math.PI*2,8,14),km,0,.32,-.01,1.12,.98,1.04,0.026),Math.PI/2);
        g.add(cuff);
        g.add(sph(mat(shade(c,1.15),{roughness:.95}),0,1.08,-.02,.22,.20,.22,0.024));
        break;
      }
      case 'cap': {
        g.add(mk(hairShellGeo(av.shape,av.jaw,1.10,0.34,0.14),m,0,.02,0,1/s[0],1/s[1],1/s[2],0.028));
        const brim=mk(cyl(.80,.84,.07,10),darkRim,0,.38,.86,1.06,1,1.14,0.024);
        brim.rotation.x=.16; g.add(brim);
        g.add(sph(darkRim,0,1.02,-.02,.08,.06,.08,0.016));
        const patch=mk(roundedBoxGeo(.24,.18,.04,.03,1),mat('#FAF5EA',{roughness:.6}),0,.58,1.02,1,1,1,0.012);
        patch.rotation.x=-.24; g.add(patch);
        break;
      }
      case 'bucket': {
        g.add(mk(cyl(.94,1.12,.52,10),m,0,.66,-.02,1.06,1,.92,0.028));
        g.add(mk(cyl(.94,.94,.08,10),m,0,.92,-.02,1.06,1,.92,0));
        g.add(mk(cyl(1.12,1.50,.24,10,true),m,0,.34,-.02,1.06,1,.92,0.026));
        g.add(mk(cyl(1.125,1.15,.10,10),darkRim,0,.46,-.02,1.06,1,.92,0));
        break;
      }
      case 'headphones': {
        const band=mk(torus(1.18,.09,Math.PI,8,16),m,0,.04,0,1.06,.92,1,0.024);
        g.add(band);
        [-1,1].forEach(sd=>{
          const cup=rz(mk(cyl(.30,.30,.24,10),m,sd*1.26,-.12,-.02,1,1,1,0.026),Math.PI/2);
          g.add(cup);
          const pad=rz(mk(cyl(.25,.25,.09,10),mat('#26242A',{roughness:.92}),sd*1.12,-.12,-.02,1,1,1,0),Math.PI/2);
          g.add(pad);
        });
        break;
      }
      case 'headband': {
        const arc=mk(torus(1.12,.065,Math.PI*1.06,7,14),m,0,.00,.06,1.06,.86,1,0.02);
        arc.rotation.z=-0.03*Math.PI; g.add(arc);
        [-1,1].forEach(sd=>{
          const ear=mk(cone(.22,.44,6),m,sd*.62,.92,.10,1,1,.65,0.024);
          ear.rotation.z=-sd*.34; g.add(ear);
          const inn=mk(cone(.13,.28,6),mat('#F2A6B3',{roughness:.7}),sd*.62,.90,.16,1,1,.5,0);
          inn.rotation.z=-sd*.34; g.add(inn);
        });
        break;
      }
      case 'flower': {
        const f=new T.Group();
        for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; f.add(sph(m,Math.cos(a)*.17,Math.sin(a)*.17,0,.14,.14,.07,0.016)); }
        f.add(sph(mat('#F5C842',{roughness:.55}),0,0,.04,.10,.10,.07,0.012));
        f.position.set(.82,.56,.54); f.lookAt(new T.Vector3(1.5,1.2,1.5)); g.add(f);
        break;
      }
      case 'party': {
        const k=new T.Group();
        k.add(mk(cone(.42,.88,10),m,0,.44,0,1,1,1,0.026));
        k.add(sph(mat('#FAF7F0',{roughness:.9}),0,.90,0,.14,.14,.14,0.018));
        k.position.set(.16,.74,.06); k.rotation.z=-.26; g.add(k);
        break;
      }
      case 'grad': {
        const blk=mat('#23252C',{roughness:.7});
        g.add(mk(cap(1.08,1.0,0,Math.PI*2,10,5),blk,0,.04,0,1.08,.86,.94,0.026));
        const bd=ry(mk(roundedBoxGeo(1.62,.08,1.62,.02,1),blk,0,.94,0,1,1,1,0.026),Math.PI/4);
        g.add(bd);
        g.add(sph(gold,0,1.00,0,.07,.06,.07,0.012));
        g.add(mk(cyl(.025,.025,.52,6),gold,.78,.70,.28,1,1,1,0.01));
        g.add(sph(gold,.78,.40,.28,.07,.12,.07,0.014));
        break;
      }
      case 'tophat': {
        const blk=mat('#23222A',{roughness:.65});
        g.add(mk(cyl(.64,.60,.82,10),blk,0,1.20,0,1,1,1,0.028));
        g.add(mk(cyl(1.12,1.12,.07,12),blk,0,.80,0,1,1,1,0.024));
        g.add(mk(cyl(.62,.63,.16,10),m,0,.88,0,1,1,1,0));
        break;
      }
      case 'horns': {
        [-1,1].forEach(sd=>{
          const h1=mk(cone(.17,.50,7),m,sd*.60,.90,.12,1,1,1,0.022);
          h1.rotation.z=-sd*.42; h1.rotation.x=.12; g.add(h1);
        });
        break;
      }
      case 'halo': {
        const t=rx(mk(torus(.66,.068,Math.PI*2,8,18),mat('#F7DC79',{emissive:'#F5C518',emissiveIntensity:.55,metalness:.35,roughness:.3}),0,1.28,0,1,1,1,0.016),Math.PI/2);
        g.add(t);
        break;
      }
      case 'crown': {
        g.add(mk(cyl(.66,.64,.30,12),gold,0,.88,0,1,1,1,0.024));
        for(let i=0;i<6;i++){
          const a=i/6*Math.PI*2;
          g.add(mk(cone(.13,.28,6),gold,Math.cos(a)*.62,1.12,Math.sin(a)*.62,1,1,1,0.018));
          g.add(sph(gold,Math.cos(a)*.62,1.28,Math.sin(a)*.62,.058,.058,.058,0.012));
          g.add(sph(mat(c,{roughness:.2,metalness:.2}),Math.cos(a+Math.PI/6)*.66,.88,Math.sin(a+Math.PI/6)*.66,.07,.07,.07,0.01));
        }
        break;
      }
    }

    const topH=HAIR_TOP[av.hair]||1.06;
    const lift=TIGHT_HATS.has(av.hat)?0:Math.max(0,topH-1.08)*(av.hat==='headphones'?.12:.62);
    g.position.y=lift;
    g.scale.set(s[0],s[1],s[2]);
    headGrp.add(g);
  }

  /* ----- chunky stylized glasses ----- */
  function buildGlasses(av,headGrp,head){
    if(!av.glasses || av.glasses==='none') return;
    const c=AVD.gearC[av.gearC]||'#2A272D';
    const fm=mat(c,{roughness:.38,metalness:.22});
    const g=new T.Group();
    const sF=surf(head,0.36,-0.02);
    const zf=sF.p.z+0.13;

    if(av.glasses==='visor'){
      const v=mk(cyl(1.16,1.16,.30,36,true,-1.1,2.2),mat(c,{transparent:true,opacity:.68,roughness:.08,metalness:.5,side:T.DoubleSide}),0,-.01,-.10,1,1,1,0);
      v.rotation.y=Math.PI; headGrp.add(v);
      [-1,1].forEach(sd=>headGrp.add(sph(mat('#D2D6DC',{metalness:.75,roughness:.25}),sd*1.08,-.01,.28,.07,.07,.07,0.012)));
      return;
    }

    const makeLens=(x)=>{
      let frame;
      if(av.glasses==='square'){
        frame=mk(torus(.28,.042,Math.PI*2,10,4),fm,x,0,0,1.08,.82,1,0.012);
        frame.rotation.z=Math.PI/4;
      } else if(av.glasses==='star'){
        const st=new T.Shape();
        for(let i=0;i<10;i++){ const r=i%2?.14:.30, a=Math.PI/2+i*Math.PI/5; i?st.lineTo(Math.cos(a)*r,Math.sin(a)*r):st.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
        frame=mk(geo('gstar',()=>new T.ExtrudeGeometry(st,{depth:.045,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:2})),fm,x,0,-.02,1,1,1,0.012);
      } else {
        frame=mk(torus(.25,.038,Math.PI*2,10,32),fm,x,0,0,1,1,1,0.012);
      }
      g.add(frame);
      if(av.glasses==='sun'){
        g.add(rx(mk(cyl(.24,.24,.02,24),mat('#1A181C',{roughness:.08,metalness:.55}),x,0,-.004,1,1,1,0),Math.PI/2));
      } else if(av.glasses!=='star'){
        g.add(rx(mk(cyl(.23,.23,.01,24),mat('#D8EEF8',{transparent:true,opacity:.2,roughness:.06}),x,0,0,1,1,1,0),Math.PI/2));
      }
    };
    makeLens(-0.40); makeLens(0.40);
    g.add(rz(mk(cyl(.026,.026,.24,6),fm,0,.04,0,1,1,1,0.008),Math.PI/2));
    g.position.set(0,-0.05,zf);
    headGrp.add(g);

    /* side temple arms */
    [-1,1].forEach(sd=>{
      const a=new T.Vector3(sd*.66,-.01,zf-.02), e=surf(head,sd,-.05,'side').p, b2=new T.Vector3(e.x+sd*.04,-.01,-.06);
      const len=a.distanceTo(b2), arm=mk(geo('garm',()=>new T.BoxGeometry(.042,.042,1)),fm,0,0,0,1,1,len,0);
      arm.position.copy(a).add(b2).multiplyScalar(.5); arm.lookAt(b2); headGrp.add(arm);
    });
  }

  /* ----- stylized outfit, limbs & footwear (upperOnly skips bottoms, legs & shoes for bust mode!) ----- */
  function buildBody(av,root,skinHex,upperOnly){
    const skinM=mat(skinHex,{roughness:.72});
    const neckSkinM=mat(shade(skinHex,0.92),{roughness:.76});
    const topHex=AVD.shirt[av.shirt]||AVD.shirt[0];
    const botHex=AVD.bottomC[av.bottomC]||AVD.bottomC[0];
    const shoeHex=AVD.shoeC[av.shoeC]||AVD.shoeC[0];
    const gearHex=AVD.gearC[av.gearC]||'#E2A530';

    const topM=mat(topHex,{roughness:.84});
    const topDarkM=mat(shade(topHex,0.72),{roughness:.88});
    const creamM=mat('#F3ECE0',{roughness:.84});
    const botM=mat(botHex,{roughness:.86});
    const botDarkM=mat(shade(botHex,0.62),{roughness:.9});
    const shoeM=mat(shoeHex,{roughness:.68});
    const soleM=mat('#F4EFE6',{roughness:.58});
    const laceM=mat('#FAF6EE',{roughness:.5});

    const torsoGrp=new T.Group();
    root.add(torsoGrp);

    /* short tucked neck */
    torsoGrp.add(mk(cyl(.21,.24,.34,18),neckSkinM,0,.14,-.02,1,1,1,0.022));

    /* low-poly boxy trapezoidal torso silhouette (10-sided with crisp shoulder slopes!) */
    const torsoG=geo('torsoLP3',()=>{
      const g=new T.CylinderGeometry(.48,.60,.92,10,4,false);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        let x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        const t=(y+.46)/.92;
        z*=0.72;
        if(t>0.82){ const k=(t-0.82)/0.18; const s=1-0.28*k*k; x*=s; z*=s; }
        if(t<0.12){ const k=(0.12-t)/0.12; const s=1-0.10*k*k; x*=s; z*=s; }
        p.setXYZ(i,x,y,z);
      }
      g.computeVertexNormals(); return g;
    });

    const isOveralls=av.top==='overalls';
    const baseTorsoM=isOveralls?creamM:topM;
    torsoGrp.add(mk(torsoG,baseTorsoM,0,-.40,-.01,1,1,1,0.032));

    /* top-specific architectural layering */
    if(av.top==='sweater'){
      /* cozy mock-neck turtleneck collar (Ref 1 signature!) */
      torsoGrp.add(mk(cyl(.26,.30,.20,20),topDarkM,0,.08,-.01,1,1,1,0.024));
      torsoGrp.add(rx(mk(torus(.52,.055,Math.PI*2,8,26),topDarkM,0,-.82,-.01,1.06,.78,1,0.02),Math.PI/2));
    } else if(av.top==='hoodie'){
      /* plush layered hood collar, front pouch pocket & drawstrings */
      torsoGrp.add(rx(mk(torus(.34,.11,Math.PI*2,10,24),topM,0,.04,-.05,1.05,.96,1,0.024),Math.PI/2+0.18));
      torsoGrp.add(sph(topM,0,-.06,-.32,.36,.24,.24,0.024)); /* hood resting at back */
      torsoGrp.add(mk(roundedBoxGeo(.62,.28,.12,.05,2),topDarkM,0,-.62,.36,1,1,1,0.02));
      [-1,1].forEach(sd=>torsoGrp.add(mk(capsuleGeo(.022,.26,6),creamM,sd*.11,-.22,.42,1,1,1,0.01)));
      torsoGrp.add(rx(mk(torus(.53,.058,Math.PI*2,8,26),topDarkM,0,-.83,-.01,1.06,.78,1,0.02),Math.PI/2));
    } else if(av.top==='layered'){
      /* crisp ribbed collar trim */
      torsoGrp.add(rx(mk(torus(.27,.045,Math.PI*2,8,24),topDarkM,0,.05,-.01,1.02,.92,1,0.018),Math.PI/2));
    } else if(av.top==='varsity'){
      /* striped ribbed collar, button placket & chest badge */
      torsoGrp.add(rx(mk(torus(.29,.055,Math.PI*2,8,24),topDarkM,0,.06,-.01,1.02,.92,1,0.02),Math.PI/2));
      torsoGrp.add(mk(roundedBoxGeo(.10,.82,.06,.02,2),creamM,0,-.41,.41,1,1,1,0.014));
      [-.18,-.38,-.58].forEach(by=>torsoGrp.add(sph(topDarkM,0,by,.45,.032,.032,.02,0)));
      torsoGrp.add(mk(roundedBoxGeo(.16,.16,.04,.03,2),mat(gearHex,{roughness:.6}),.24,-.26,.40,1,1,1,0.012));
      torsoGrp.add(rx(mk(torus(.53,.06,Math.PI*2,8,26),topDarkM,0,-.83,-.01,1.06,.78,1,0.02),Math.PI/2));
    } else if(av.top==='overalls'){
      /* denim/canvas bib & shoulder straps layered over tee */
      torsoGrp.add(mk(roundedBoxGeo(.66,.46,.12,.05,2),topM,0,-.52,.38,1,1,1,0.02));
      torsoGrp.add(mk(roundedBoxGeo(.32,.20,.06,.03,2),topDarkM,0,-.52,.44,1,1,1,0.014));
      [-1,1].forEach(sd=>{
        const st=mk(roundedBoxGeo(.12,.44,.42,.03,2),topM,sd*.26,-.12,0,1,1,1,0.018);
        torsoGrp.add(st);
        torsoGrp.add(sph(mat('#E6B84C',{metalness:.7,roughness:.3}),sd*.26,-.32,.44,.042,.042,.025,0.01));
      });
    } else { /* boxy tee */
      torsoGrp.add(rx(mk(torus(.27,.045,Math.PI*2,8,24),topDarkM,0,.05,-.01,1.02,.92,1,0.018),Math.PI/2));
      torsoGrp.add(mk(roundedBoxGeo(.14,.14,.04,.03,2),mat(gearHex,{roughness:.6}),.24,-.28,.39,1,1,1,0.01));
    }

    /* ----- articulated arms & charming oversized mitten hands ----- */
    const arms={};
    [-1,1].forEach(side=>{
      const pivot=new T.Group();
      pivot.position.set(side*0.56, -0.10, 0.0);
      pivot.rotation.z=side*0.28; /* relaxed friendly A-pose with clean silhouette separation */

      const sleeveM=av.top==='varsity'?creamM:(av.top==='overalls'?creamM:topM);
      const isLongSleeve=av.top==='hoodie'||av.top==='varsity';
      const isLayered=av.top==='layered';
      const isSweater=av.top==='sweater';

      if(isLayered){
        /* Ref 2-inspired short tee sleeve + dark contrast cuff + long cream inner sleeve! */
        pivot.add(mk(capsuleGeo(.175,.24,16),sleeveM,0,-.13,0,1.06,1,1.02,0.026));
        pivot.add(rx(mk(torus(.17,.036,Math.PI*2,8,20),topDarkM,0,-.26,0,1,1,1,0.016),Math.PI/2));
        pivot.add(mk(capsuleGeo(.132,.52,14),creamM,0,-.54,0,1,1,1,0.022));
      } else if(isLongSleeve){
        pivot.add(mk(capsuleGeo(.175,.36,16),sleeveM,0,-.18,0,1.06,1,1.02,0.026));
        pivot.add(mk(capsuleGeo(.148,.46,14),sleeveM,0,-.54,0,1,1,1,0.024));
        pivot.add(rx(mk(torus(.14,.04,Math.PI*2,8,20),topDarkM,0,-.75,0,1,1,1,0.016),Math.PI/2));
      } else {
        /* cozy roomy short/mid sleeve + stylized forearm (Ref 1 subtle wrap charm on sweater!) */
        const sR=isSweater?0.19:0.175;
        pivot.add(mk(capsuleGeo(sR,.34,16),sleeveM,0,-.17,0,1.08,1,1.02,0.026));
        pivot.add(rx(mk(torus(sR-.005,.036,Math.PI*2,8,20),topDarkM,0,-.34,0,1,1,1,0.016),Math.PI/2));
        const foreM=(isSweater && curInk)?mat('#FFFFFF',{map:stripeWrapTex(skinHex),roughness:.84}):skinM;
        pivot.add(mk(capsuleGeo(.122,.46,14),foreM,0,-.55,0,1,1,1,0.022));
      }

      /* exaggerated oversized chunky low-poly faceted mitten hand! */
      const hand=new T.Group();
      hand.position.set(0,-0.86,0.02);
      hand.add(mk(FIST_GEO,skinM,0,0,0,.19,.19,.18,0.026));
      hand.add(mk(FIST_GEO,skinM,-side*0.135,0.04,0.075,.07,.065,.062,0.014));
      pivot.add(hand);

      torsoGrp.add(pivot);
      arms[side>0?'R':'L']=pivot;
    });

    if(upperOnly) return {torsoGrp, arms};

    /* ----- bottoms (cargo shorts, wide baggy pants, joggers, pleated) ----- */
    const botGrp=new T.Group();
    root.add(botGrp);
    /* hip block / waistband */
    botGrp.add(mk(cyl(.54,.57,.34,24),botM,0,-.92,-.01,1.02,1,.76,0.028));

    if(av.bottom==='cargo'){
      /* Ref 1-inspired chunky cargo shorts with belt loops & oversized 3D side flap pockets! */
      [-.28,.28,-.06].forEach(bx=>botGrp.add(mk(roundedBoxGeo(.08,.12,.08,.02,1),botDarkM,bx,-.82,.42,1,1,1,0.012)));
      [-1,1].forEach(sd=>{
        /* roomy short leg with slight flare */
        botGrp.add(mk(cyl(.27,.33,.60,18),botM,sd*.29,-1.25,-.01,1,1,.95,0.028));
        /* chunky 3D cargo pocket on outer thigh with contrast flap & lower loop trim */
        const pk=new T.Group();
        pk.position.set(sd*.51,-1.30,.05);
        pk.rotation.z=sd*.14;
        pk.add(mk(roundedBoxGeo(.18,.36,.30,.04,2),botDarkM,0,0,0,1,1,1,0.02));
        pk.add(mk(roundedBoxGeo(.195,.12,.31,.03,2),botM,0,.12,0,1,1,1,0.016));
        pk.add(mk(roundedBoxGeo(.195,.08,.22,.02,2),botM,0,-.10,0,1,1,1,0.012));
        botGrp.add(pk);
        /* lower bare shin */
        botGrp.add(mk(cyl(.15,.14,.42,14),skinM,sd*.29,-1.65,-.01,1,1,1,0.022));
      });
    } else if(av.bottom==='baggy'){
      /* Ref 2-inspired clean wide-leg streetwear pants flaring cleanly over sneakers */
      [-1,1].forEach(sd=>{
        botGrp.add(mk(cyl(.26,.34,1.00,20),botM,sd*.29,-1.45,-.01,1.02,1,.98,0.03));
      });
    } else if(av.bottom==='joggers'){
      /* tapered cozy joggers with gathered ankle cuffs */
      [-1,1].forEach(sd=>{
        botGrp.add(mk(cyl(.26,.20,.88,18),botM,sd*.29,-1.40,-.01,1,1,.96,0.028));
        botGrp.add(rx(mk(torus(.19,.055,Math.PI*2,8,20),botDarkM,sd*.29,-1.82,-.01,1,1,1,0.018),Math.PI/2));
      });
    } else { /* pleated */
      const sk=mk(cyl(.50,.72,.62,14),botM,0,-1.18,-.01,1.04,1,.84,0.03);
      botGrp.add(sk);
      botGrp.add(mk(cyl(.51,.52,.10,20),botDarkM,0,-.86,-.01,1.04,1,.80,0.018));
      [-1,1].forEach(sd=>{
        botGrp.add(mk(cyl(.15,.14,.52,14),skinM,sd*.29,-1.60,-.01,1,1,1,0.022));
      });
    }

    /* ----- chunky oversized stylized footwear ----- */
    [-1,1].forEach(sd=>{
      const sh=new T.Group();
      sh.position.set(sd*0.30, -2.02, 0.08);
      sh.rotation.y=sd*0.14;

      if(av.shoes==='boots'){
        const lugM=mat('#1F1D22',{roughness:.85});
        sh.add(mk(roundedBoxGeo(.40,.14,.62,.05,2),lugM,0,-.19,0,1,1,1,0.024));
        sh.add(mk(roundedBoxGeo(.38,.32,.56,.11,3),shoeM,0,.0,.02,1,1,1,0.028));
        sh.add(mk(cyl(.20,.21,.34,16),shoeM,0,.22,-.10,1,1,1,0.024));
        sh.add(rx(mk(torus(.20,.05,Math.PI*2,8,20),mat(shade(shoeHex,0.72),{roughness:.85}),0,.36,-.10,1,1,1,0.018),Math.PI/2));
      } else if(av.shoes==='loafers'){
        sh.add(mk(cyl(.16,.15,.26,14),creamM,0,.24,-.10,1,1,1,0.02));
        sh.add(mk(roundedBoxGeo(.39,.12,.60,.05,2),mat('#262228',{roughness:.7}),0,-.20,0,1,1,1,0.022));
        sh.add(mk(roundedBoxGeo(.37,.22,.56,.09,3),shoeM,0,-.04,.02,1,1,1,0.026));
        sh.add(mk(roundedBoxGeo(.30,.05,.12,.02,2),mat(shade(shoeHex,0.7),{roughness:.6}),0,.07,.06,1,1,1,0.012));
      } else {
        /* sneakers & hightops — chunky white rubber midsole, sleek toe bumper & crisp front lace stripes! */
        const isHigh=av.shoes==='hightops';
        sh.add(mk(roundedBoxGeo(.42,.13,.66,.05,2),soleM,0,-.19,.01,1,1,1,0.024));
        sh.add(mk(roundedBoxGeo(.39,.27,.58,.11,3),shoeM,0,-.02,.01,1,1,1,0.028));
        /* sleek rubber toe bumper hugging the front curve */
        sh.add(mk(roundedBoxGeo(.34,.11,.14,.05,2),soleM,0,-.11,.25,1,1,1,0.014));
        /* 3 crisp white lace stripes sitting clearly atop the vamp! */
        [.05,.13,.21].forEach((lz,idx)=>{
          const bar=mk(roundedBoxGeo(.23,.036,.042,.012,1),laceM,0,.118-idx*.024,lz,1,1,1,0);
          bar.rotation.x=.26; sh.add(bar);
        });
        /* ankle collar */
        sh.add(mk(cyl(.20,.22,isHigh?.34:.20,16),shoeM,0,isHigh?.20:.12,-.10,1,1,1,0.024));
        if(isHigh){
          sh.add(rx(mk(torus(.20,.045,Math.PI*2,8,20),soleM,0,.34,-.10,1,1,1,0.016),Math.PI/2));
        }
      }
      root.add(sh);
    });

    return {torsoGrp, arms};
  }

  /* ----- assemble character (modes: 'head' = head only, 'bust' = head + upper body, 'full' = full body) ----- */
  function build(av,opts){
    av=migrateAvatar(av);
    const mode=normMode(opts);
    curInk=(av.style!=='clay');

    const root=new T.Group();
    const char=new T.Group();
    root.add(char);

    const skinHex=AVD.skin[av.skin]||AVD.skin[3];
    /* warm tactile vinyl skin material */
    const skinM=mat(skinHex,{
      roughness: curInk?0.78:0.70,
      emissive: shade(skinHex,0.52),
      emissiveIntensity: curInk?0.16:0.09
    });

    let torsoGrp, arms={};
    if(mode==='head'){
      /* lightest head-only mode: skips neck, torso, arms, bottoms, shoes & floor */
      torsoGrp=new T.Group();
      char.add(torsoGrp);
    } else {
      /* 'bust' builds upper body (torso + arms/hands); 'full' also adds bottoms & shoes */
      const b=buildBody(av,char,skinHex,mode==='bust');
      torsoGrp=b.torsoGrp; arms=b.arms;
    }

    /* articulated head group pivoted at the top of the neck (chin at -0.68 sits cleanly on neck!) */
    const headPivot=new T.Group();
    headPivot.position.set(0, 0.22, 0);
    const headGrp=new T.Group();
    headGrp.position.set(0, 0.72, 0);
    headPivot.add(headGrp);
    torsoGrp.add(headPivot);

    const head=mk(headGeo(av.shape,av.jaw),skinM,0,0,0,1,1,1,0.036);
    headGrp.add(head);
    head.updateMatrixWorld(true);

    buildEars(av,headGrp,head,skinHex);
    buildCheeksAndDetails(av,headGrp,head,skinHex);
    const eyeRefs=buildEyes(av,headGrp,head,skinHex);
    buildBrows(av,headGrp,head);
    buildNose(av,headGrp,head,skinHex);
    buildMouth(av,headGrp,head);
    buildFacialHair(av,headGrp,head);
    buildHair(av,headGrp);
    buildHat(av,headGrp);
    buildGlasses(av,headGrp,head);

    if(mode==='full'){
      /* soft studio contact shadow grounded under the shoes */
      const shDisc=new T.Mesh(geo('shdisc',()=>new T.CircleGeometry(1.12,32)),
        keep(new T.MeshBasicMaterial({map:shadowTex(),transparent:true,depthWrite:false})));
      shDisc.rotation.x=-Math.PI/2;
      shDisc.position.set(0,-2.28,0.04);
      root.add(shDisc);
    }

    root.userData.rig={char, torsoGrp, headPivot, arms, eyeRefs, mode};
    root.userData.fit=measureHead(root,headGrp);
    return root;
  }

  /* how far the head reaches with its hair and headwear: top (highest point), rad (widest reach around the
     vertical axis, so any turn of the 360° stage is covered) and topRad (reach near the top, where a hat brim
     sits closer to the camera). Big hair under a party hat or top hat stands far above a bare head. */
  const _v=new T.Vector3();
  function measureHead(root,headGrp){
    root.updateMatrixWorld(true);
    let top=-9, rad=0;
    const pts=[];
    headGrp.traverse(o=>{
      if(!o.isMesh||!o.visible||!o.geometry||!o.geometry.attributes.position) return;
      const pa=o.geometry.attributes.position, step=pa.count>600?3:1;
      for(let i=0;i<pa.count;i+=step){
        _v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);
        const r=Math.hypot(_v.x,_v.z);
        if(_v.y>top) top=_v.y;
        if(r>rad) rad=r;
        pts.push(_v.y,r);
      }
    });
    let topRad=0;
    for(let i=0;i<pts.length;i+=2) if(pts[i]>top-0.3&&pts[i+1]>topRad) topRad=pts[i+1];
    return {top,rad,topRad};
  }

  /* ----- warm studio lighting & cameras ----- */
  function lights(scene){
    /* warm cream sky + soft cocoa-taupe bounce floor */
    scene.add(new T.HemisphereLight(0xFFFDF8, 0x9C897B, 0.92));
    /* soft warm key light from front-top-right */
    const keyL=new T.DirectionalLight(0xFFF4E4, 0.92);
    keyL.position.set(2.8, 4.6, 5.8);
    scene.add(keyL);
    /* cool soft studio fill from left */
    const fillL=new T.DirectionalLight(0xDFE9FF, 0.36);
    fillL.position.set(-4.8, 1.8, 3.2);
    scene.add(fillL);
    /* warm subtle rim light from behind-top to sculpt the chunky silhouette */
    const rimL=new T.DirectionalLight(0xFFE7CC, 0.56);
    rimL.position.set(-1.2, 4.2, -5.2);
    scene.add(rimL);
  }
  function setupRenderer(R){
    R.outputEncoding=T.sRGBEncoding;
    R.toneMapping=T.ACESFilmicToneMapping;
    R.toneMappingExposure=1.06;
  }

  /* Camera framings: [camX, camY, camZ, targetY]
     Squat low-poly head center is Y=+0.94, torso spans Y=+0.06..-0.86, full body spans Y=-2.28..+1.96 */
  const FRAMES={
    icon:     [0, 0.98, 6.2,  0.94],  /* crisp portrait for circular leaderboard/profile icons */
    preset:   [0, 0.06, 10.3, -0.14], /* full-body hero preview for preset cards */
    presetB:  [0, 0.72, 5.7,  0.66],  /* half-body cropped cleanly at bottom edge */
    presetH:  [0, 1.00, 6.5,  0.96],  /* head-only hero preview */
    face:     [0, 0.94, 4.9,  0.86],  /* close-up face (eyes, nose, mouth) */
    eyes:     [0, 0.92, 4.2,  0.90],  /* tight eyes & brows thumbnail */
    mouth:    [0, 0.68, 4.1,  0.66],  /* mouth, nose & facial hair thumbnail */
    hair:     [0, 1.06, 6.5,  0.98],  /* hairstyle thumbnail */
    hat:      [0, 1.24, 6.8,  1.12],  /* headwear thumbnail */
    outfit:   [0,-0.32, 6.2, -0.36],  /* zoomed to upper torso & top */
    bottom:   [0,-1.28, 6.6, -1.42],  /* zoomed to bottoms & shoes */
    shoes:    [0,-1.65, 5.8, -1.85],  /* chunky sneakers & boots thumbnail */
    full:     [0, 0.04, 10.4, -0.26], /* full-body studio stage (default on Customize!) */
    bust:     [0, 0.68, 6.0,  0.60],  /* cropped half-body studio framing */
    head:     [0, 1.04, 6.4,  0.94],  /* zoomed to head, hair & headwear */
    card:     [0, 1.00, 6.6,  0.96],  /* compact profile tile — head only */
    cardBust: [0, 0.72, 5.55, 0.66]   /* compact profile tile — half body cleanly cut at bottom edge! */
  };
  /* Auto-framing: each framing is a starting point that grows to fit the model it shows.
     'feet' framings keep the shoes and the top of the head in view (sliding into spare room before zooming out);
     'crop' framings keep their bottom cut line where it is (half body, head only) and pull back just enough
     that the hair or headwear is never cut at the top or sides. Close-ups (face, outfit, shoes) stay as they are. */
  const TAN=Math.tan(14*Math.PI/180), FEET=-2.34;
  const FIT={full:'feet',preset:'feet',bust:'crop',cardBust:'crop',presetB:'crop',head:'crop',card:'crop',presetH:'crop',icon:'crop',hat:'crop',hair:'crop'};
  const SIDES={card:1,cardBust:1,presetH:1,head:1,hat:1,hair:1,bust:1,presetB:1};
  function frameFor(fr,fit,aspect){
    const f=(FRAMES[fr]||FRAMES.icon).slice(), how=FIT[fr];
    if(!how||!fit||!isFinite(fit.top)) return f;
    const a=Math.max(0.5,aspect||1), lift=f[1]-f[3], cz=f[2];
    const T0=fit.top+0.1, r=Math.min(fit.topRad,1.6);
    let z=cz, ty=f[3];
    if(how==='feet'){
      /* the toes and the soft floor shadow reach toward the camera as the figure turns */
      const B=FEET-0.1, rb=0.8;
      z=Math.max(cz,((T0-B)/TAN+r+rb)/2);
      /* slide up into spare room before pulling back */
      const lo=T0-(z-r)*TAN, hi=B+(z-rb)*TAN;
      ty=Math.min(hi,Math.max(lo,f[3]));
    } else {
      const B=f[3]-cz*TAN;
      z=Math.max(cz,(T0+r*TAN-B)/(2*TAN));
      if(SIDES[fr]) z=Math.max(z,(fit.rad+0.08)/(TAN*a)+fit.rad*0.5);
      ty=B+z*TAN;
    }
    if(z===cz&&ty===f[3]) return f;
    return [f[0], ty+lift*(z/cz), z, ty];
  }
  function camFor(fr,aspect,fit){
    const f=frameFor(fr,fit,aspect);
    const c=new T.PerspectiveCamera(28, aspect||1, 0.1, 60);
    c.position.set(f[0],f[1],f[2]);
    c.lookAt(0,f[3],0);
    return c;
  }

  /* ----- cached offscreen snapshots for icons & customizer thumbnails ----- */
  let snapR=null, snapScene=null, snapLost=false;
  const cache=new Map(), SNAP=192, CACHE_MAX=140;
  function fromCache(k){ const u=cache.get(k); if(u){ cache.delete(k); cache.set(k,u); } return u; }
  function snapModeFor(fr){
    if(fr==='icon'||fr==='presetH'||fr==='face'||fr==='eyes'||fr==='mouth'||fr==='hair'||fr==='hat'||fr==='card') return 'head';
    if(fr==='presetB'||fr==='cardBust'||fr==='bust'||fr==='outfit') return 'bust';
    return 'full';
  }
  function snap(av,fr){
    const m=snapModeFor(fr);
    const k=key(av,fr,m), hit=fromCache(k); if(hit) return hit;
    if(snapLost) throw new Error('webgl context lost');
    if(!snapR){
      snapR=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
      snapR.setPixelRatio(1); snapR.setSize(SNAP,SNAP); setupRenderer(snapR);
      snapScene=new T.Scene(); lights(snapScene);
      guard(snapR,()=>{ snapLost=true; },()=>{ snapLost=false; hydrate(); });
    }
    const g=build(av,{mode:m});
    /* lively slight 3/4 pose for snapshots (and cheerful wave on preset cards!) */
    g.rotation.y=(fr==='icon'||fr==='preset'||fr==='presetB'||fr==='presetH')?-0.22:-0.14;
    if((fr==='preset'||fr==='presetB') && g.userData.rig && g.userData.rig.arms.R){
      g.userData.rig.arms.R.rotation.z=2.15;
      g.userData.rig.arms.R.rotation.x=-0.22;
      g.userData.rig.headPivot.rotation.z=-0.05;
    }
    snapScene.add(g);
    snapR.render(snapScene, camFor(fr,1,g.userData.fit));
    const url=snapR.domElement.toDataURL('image/png');
    snapScene.remove(g); free(g);
    cache.set(k,url); if(cache.size>CACHE_MAX) cache.delete(cache.keys().next().value);
    return url;
  }

  /* keys the page asked for, oldest first; capped so a long customizing session can't grow it forever */
  const want=new Map(), WANT_MAX=600;
  function register(av,fr){
    const m=snapModeFor(fr);
    const k=key(av,fr,m);
    want.delete(k); want.set(k,[Object.assign({},av),fr||'icon']);
    if(want.size>WANT_MAX) want.delete(want.keys().next().value);
    return k;
  }
  let hyQ=false;
  function hydrate(){
    if(hyQ) return; hyQ=true;
    const step=()=>{
      hyQ=false; if(snapLost) return;
      const imgs=[...document.querySelectorAll('img[data-avk]:not([src])')].slice(0,6);
      imgs.forEach(im=>{
        const w=want.get(im.dataset.avk);
        if(!w){ im.removeAttribute('data-avk'); return; }
        try{ im.src=snap(w[0],w[1]); }catch(e){ im.removeAttribute('data-avk'); }
      });
      if(document.querySelector('img[data-avk]:not([src])')){ hyQ=true; requestAnimationFrame(step); }
    };
    requestAnimationFrame(step);
  }
  const cached=(av,fr)=>{
    const m=snapModeFor(fr);
    return fromCache(key(av,fr,m))||'';
  };

  /* ----- live interactive 3D Character Creator stage ----- */
  const viewer=(()=>{
    let R=null, scene=null, cam=null, model=null, host=null, raf=0, ro=null;
    let rotY=-0.24, rotX=0, vel=0, drag=null, t0=0, last=0, cur='', lost=false, inView=true, io=null, mo=null;
    let camMode='bust', curCam=[0,0.62,7.2,0.46], tgtCam=[0,0.62,7.2,0.46], bodyMode='bust', turnTo=null;
    let popT=0, waveT=0, nextBlink=2.8, blinkT=0;
    const WAVE_LEN=1.85;

    const live=()=>host&&host.isConnected&&inView&&!document.hidden&&!lost;
    const calmNow=()=>typeof reducedMotion==='function'&&reducedMotion();
    function wake(){ if(!raf&&live()){ last=0; raf=requestAnimationFrame(loop); } }
    function sleep(){ cancelAnimationFrame(raf); raf=0; }
    /* the framing for the current zone, fitted to the model on stage and the canvas shape */
    const aim=()=>frameFor(camMode,model&&model.userData.fit,cam?cam.aspect:1);

    function resize(){
      if(!R||!host||!cam) return;
      const w=host.clientWidth||280, h=host.clientHeight||300;
      R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      R.setSize(w,h,false);
      cam.aspect=w/Math.max(1,h);
      cam.updateProjectionMatrix();
      tgtCam=aim();
      wake();
    }

    function unmount(){
      sleep();
      if(io) io.disconnect(); if(mo) mo.disconnect(); if(ro) ro.disconnect();
      io=mo=ro=null;
      if(host){ host.onpointerdown=host.onpointermove=host.onpointerup=host.onpointercancel=host.onlostpointercapture=host.onkeydown=null; }
      if(model){ scene.remove(model); free(model); model=null; }
      host=null; cur=''; drag=null; turnTo=null;
    }

    function focus(mode){
      camMode=FRAMES[mode]?mode:'full';
      tgtCam=aim();
      wake();
    }
    function pulse(withWave){
      popT=1.0;
      if(withWave) waveT=WAVE_LEN;
      wake();
    }
    /* wave hello: turn back to face the viewer the short way round, then wave */
    function wave(){
      waveT=WAVE_LEN; vel=0;
      const tgt=-0.22, k=Math.round((rotY-tgt)/(Math.PI*2));
      rotY-=k*Math.PI*2; turnTo=tgt;
      wake();
    }
    function resetView(){
      rotY=-0.24; rotX=0; vel=0; turnTo=null;
      wake();
    }

    function mount(el,av,mode,opts){
      if(host&&host!==el) unmount();
      host=el;
      bodyMode=normMode(opts);
      if(!R){
        R=new T.WebGLRenderer({antialias:true,alpha:true});
        setupRenderer(R);
        scene=new T.Scene(); lights(scene);
        cam=new T.PerspectiveCamera(28,1,0.1,60);
        R.domElement.setAttribute('aria-hidden','true');
        guard(R,()=>{ lost=true; sleep(); },()=>{ lost=false; cur=''; if(host&&lastAv) set(lastAv); wake(); });
      }
      el.appendChild(R.domElement);
      camMode=FRAMES[mode]?mode:bodyMode;
      resize();
      set(av, bodyMode);
      curCam=aim(); tgtCam=curCam.slice();
      /* a friendly wave when the upper or full body opens (not for head only, nor with reduced motion) */
      waveT=(bodyMode==='head'||calmNow())?0:1.05;

      el.style.touchAction='pan-y';
      /* keyboard: the stage is focusable and turns with the arrow keys */
      if(!el.hasAttribute('tabindex')) el.tabIndex=0;
      /* a group, not an image: the Studio's stage also holds the finish and wave buttons */
      el.setAttribute('role','group');
      el.setAttribute('aria-label','Your 3D avatar. Drag or use the arrow keys to turn it.');
      el.onkeydown=e=>{
        if(e.target!==el) return;
        const k=e.key;
        if(k==='ArrowLeft'||k==='ArrowRight'){ e.preventDefault(); turnTo=null; vel=0; rotY+=(k==='ArrowLeft'?-1:1)*0.35; wake(); }
        else if(k==='ArrowUp'||k==='ArrowDown'){ e.preventDefault(); rotX=Math.max(-0.28,Math.min(0.28,rotX+(k==='ArrowUp'?-0.08:0.08))); wake(); }
        else if(k==='Home'){ e.preventDefault(); resetView(); }
      };
      el.onpointerdown=e=>{
        if(e.target.closest('button')) return;
        if(drag) return;
        turnTo=null;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,ry:rotY,rx:rotX,t:performance.now()};
        try{ el.setPointerCapture(e.pointerId); }catch(err){}
        wake();
      };
      el.onpointermove=e=>{
        if(!drag||e.pointerId!==drag.id) return;
        const nx=drag.ry+(e.clientX-drag.x)*0.012, now=performance.now();
        /* fling speed in radians per 1/60 s, whatever the pointer's event rate */
        vel=(nx-rotY)*Math.min(1,16.7/Math.max(1,now-drag.t)); drag.t=now; rotY=nx;
        rotX=Math.max(-0.28,Math.min(0.28,drag.rx+(e.clientY-drag.y)*0.005));
        wake();
      };
      el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
        if(!drag||e.pointerId!==drag.id) return;
        drag=null;
        try{ el.releasePointerCapture(e.pointerId); }catch(err){}
      };

      inView=true;
      if(!io&&'IntersectionObserver' in window){
        io=new IntersectionObserver(es=>{ inView=es[es.length-1].isIntersecting; inView?wake():sleep(); });
        io.observe(el);
      }
      if(!ro&&'ResizeObserver' in window){
        ro=new ResizeObserver(()=>resize());
        ro.observe(el);
      }
      if(!mo){
        const root=el.closest('#view')||document.body;
        mo=new MutationObserver(()=>{ if(host&&!host.isConnected) unmount(); });
        mo.observe(root,{childList:true,subtree:root===document.body});
      }
      wake();
    }

    let lastAv=null;
    function set(av,m){
      if(m!=null) bodyMode=normMode(m);
      if(!scene||!host) return;
      lastAv=Object.assign({},av);
      const k=key(av,bodyMode,bodyMode);
      if(k===cur) return;
      cur=k;
      if(model){ scene.remove(model); free(model); }
      model=build(av,{mode:bodyMode});
      scene.add(model);
      /* new hair or headwear can be taller or wider: glide the camera to keep it all in frame */
      tgtCam=aim();
      wake();
    }

    function loop(now){
      raf=0;
      if(!host||!host.isConnected){ unmount(); return; }
      if(!live()) return;
      raf=requestAnimationFrame(loop);

      /* real frame time, so motion runs at the same speed on 60, 90 and 120 Hz screens */
      const dt=last?Math.min(0.05,Math.max(0.001,(now-last)/1000)):1/60; last=now;
      const f60=dt*60; t0+=dt;
      const calm=calmNow();
      const ease=k=>1-Math.pow(1-k,f60);

      /* smooth camera glide between framings */
      const ck=calm?1:ease(0.12);
      for(let i=0;i<4;i++) curCam[i]+=(tgtCam[i]-curCam[i])*ck;
      /* only pull back for very narrow portrait canvases; keep cardBust/bust cropped cleanly */
      const fitZ=(cam.aspect<0.88 && camMode!=='cardBust' && camMode!=='bust')?curCam[2]*(0.92/Math.max(0.6,cam.aspect)):curCam[2];
      cam.position.set(curCam[0], curCam[1], fitZ);
      cam.lookAt(0, curCam[3], 0);

      if(!drag){
        if(turnTo!=null){
          rotY+=(turnTo-rotY)*(calm?1:ease(0.16));
          if(Math.abs(turnTo-rotY)<0.002){ rotY=turnTo; turnTo=null; }
        } else {
          rotY+=vel*f60; vel*=Math.pow(0.91,f60);
          if(Math.abs(vel)<0.0008){ vel=0; if(!calm) rotY+=Math.sin(t0*0.65)*0.0018*f60; rotX*=Math.pow(0.94,f60); }
        }
      }

      if(model){
        model.rotation.y=rotY;
        model.rotation.x=rotX;
        const rig=model.userData.rig;
        if(rig){
          if(!calm){
            /* gentle idle breathing & subtle head sway */
            const br=Math.sin(t0*2.1);
            rig.torsoGrp.position.y=br*0.022;
            rig.headPivot.rotation.z=Math.sin(t0*1.05)*0.028;
            rig.headPivot.rotation.x=Math.sin(t0*1.4)*0.018;
            /* relaxed left arm idle sway */
            if(rig.arms.L) rig.arms.L.rotation.z=-0.24+Math.sin(t0*1.9)*0.025;
          } else {
            rig.torsoGrp.position.y=0; rig.headPivot.rotation.x=0; rig.headPivot.rotation.z=0;
          }

          /* right arm: a wave (always on request — it was asked for) or a gentle idle sway */
          if(rig.arms.R){
            if(waveT>0){
              waveT=Math.max(0,waveT-dt);
              const env=Math.min(1,waveT*3.5)*Math.min(1,(WAVE_LEN-waveT)*4.2+0.25);
              const wv=calm?0:Math.sin(t0*12.5)*0.24;
              rig.arms.R.rotation.z=0.24 + (2.05+wv)*Math.min(1,env);
              rig.arms.R.rotation.x=-0.26*Math.min(1,env);
              rig.headPivot.rotation.z-=0.06*Math.min(1,env);
            } else {
              const rest=calm?0.24:0.24-Math.sin(t0*1.9)*0.025, k=ease(0.12);
              rig.arms.R.rotation.z+=(rest-rig.arms.R.rotation.z)*k;
              rig.arms.R.rotation.x+=(0-rig.arms.R.rotation.x)*k;
            }
          }

          /* springy pop reaction when changing an avatar item */
          if(popT>0&&!calm){
            popT=Math.max(0,popT-dt*3.2);
            const sc=1+Math.sin(popT*Math.PI)*0.065;
            rig.char.scale.set(1/Math.sqrt(sc), sc, 1/Math.sqrt(sc));
          } else {
            popT=0; rig.char.scale.set(1,1,1);
          }

          /* natural periodic eye blink */
          if(rig.eyeRefs && rig.eyeRefs.length && !calm){
            nextBlink-=dt;
            if(nextBlink<=0 && blinkT<=0){ blinkT=0.16; nextBlink=3.0+Math.random()*2.8; }
            if(blinkT>0){
              blinkT=Math.max(0,blinkT-dt);
              const sy=1-0.92*Math.sin((blinkT/0.16)*Math.PI);
              rig.eyeRefs.forEach(e=>{ e.scale.y=Math.max(0.08,sy); });
            } else {
              rig.eyeRefs.forEach(e=>{ e.scale.y=1; });
            }
          }
        }
      }
      R.render(scene,cam);
    }

    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) sleep();
      else if(host&&!host.isConnected) unmount();
      else wake();
    });

    return {mount,set,focus,pulse,wave,resetView,get mode(){return camMode;},get camera(){return curCam.slice();}};
  })();

  return {ok:true,key,register,hydrate,cached,snap,viewer,build,frameFor};
})();
