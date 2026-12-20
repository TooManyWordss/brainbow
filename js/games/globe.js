'use strict';
/* Globe Drop — spin the globe, tap where you think the city is and drop your pin. The closer, the more points. */
/* name|country|lat|lon|tier (0 famous … 2 tricky)|continent */
const GLOBE_CITIES=('Paris|France|48.86|2.35|0|Europe;London|United Kingdom|51.51|-0.13|0|Europe;Tokyo|Japan|35.68|139.69|0|Asia;'+
  'New York|USA|40.71|-74.01|0|North America;Sydney|Australia|-33.87|151.21|0|Oceania;Rio de Janeiro|Brazil|-22.91|-43.17|0|South America;'+
  'Cairo|Egypt|30.04|31.24|0|Africa;Moscow|Russia|55.76|37.62|0|Europe;Beijing|China|39.90|116.41|0|Asia;Mumbai|India|19.08|72.88|0|Asia;'+
  'Los Angeles|USA|34.05|-118.24|0|North America;Mexico City|Mexico|19.43|-99.13|0|North America;Rome|Italy|41.90|12.50|0|Europe;'+
  'Toronto|Canada|43.65|-79.38|0|North America;Buenos Aires|Argentina|-34.60|-58.38|0|South America;Cape Town|South Africa|-33.92|18.42|0|Africa;'+
  'Madrid|Spain|40.42|-3.70|0|Europe;Berlin|Germany|52.52|13.40|0|Europe;Bangkok|Thailand|13.76|100.50|0|Asia;Istanbul|Türkiye|41.01|28.98|0|Europe;'+
  'Singapore|Singapore|1.35|103.82|0|Asia;Dubai|United Arab Emirates|25.20|55.27|0|Asia;Seoul|South Korea|37.57|126.98|0|Asia;'+
  'Amsterdam|Netherlands|52.37|4.90|0|Europe;Nairobi|Kenya|-1.29|36.82|0|Africa;Lima|Peru|-12.05|-77.04|0|South America;'+
  'Lagos|Nigeria|6.52|3.38|1|Africa;Jakarta|Indonesia|-6.21|106.85|1|Asia;Manila|Philippines|14.60|120.98|1|Asia;Hanoi|Vietnam|21.03|105.85|1|Asia;'+
  'Karachi|Pakistan|24.86|67.01|1|Asia;Tehran|Iran|35.69|51.39|1|Asia;Riyadh|Saudi Arabia|24.71|46.68|1|Asia;Athens|Greece|37.98|23.73|1|Europe;'+
  'Stockholm|Sweden|59.33|18.07|1|Europe;Oslo|Norway|59.91|10.75|1|Europe;Helsinki|Finland|60.17|24.94|1|Europe;Warsaw|Poland|52.23|21.01|1|Europe;'+
  'Vienna|Austria|48.21|16.37|1|Europe;Lisbon|Portugal|38.72|-9.14|1|Europe;Dublin|Ireland|53.35|-6.26|1|Europe;Reykjavik|Iceland|64.15|-21.94|1|Europe;'+
  'Chicago|USA|41.88|-87.63|1|North America;Vancouver|Canada|49.28|-123.12|1|North America;Miami|USA|25.76|-80.19|1|North America;'+
  'Havana|Cuba|23.11|-82.37|1|North America;Bogotá|Colombia|4.71|-74.07|1|South America;Santiago|Chile|-33.45|-70.67|1|South America;'+
  'São Paulo|Brazil|-23.55|-46.63|1|South America;Casablanca|Morocco|33.57|-7.59|1|Africa;Addis Ababa|Ethiopia|9.03|38.74|1|Africa;'+
  'Johannesburg|South Africa|-26.20|28.05|1|Africa;Melbourne|Australia|-37.81|144.96|1|Oceania;Auckland|New Zealand|-36.85|174.76|1|Oceania;'+
  'Delhi|India|28.61|77.21|1|Asia;Shanghai|China|31.23|121.47|1|Asia;Hong Kong|China|22.32|114.17|1|Asia;Kuala Lumpur|Malaysia|3.14|101.69|1|Asia;'+
  'Anchorage|USA|61.22|-149.90|1|North America;Honolulu|USA|21.31|-157.86|1|Oceania;'+
  'Ulaanbaatar|Mongolia|47.89|106.91|2|Asia;Kathmandu|Nepal|27.72|85.32|2|Asia;Tashkent|Uzbekistan|41.30|69.24|2|Asia;Almaty|Kazakhstan|43.24|76.89|2|Asia;'+
  'Dhaka|Bangladesh|23.81|90.41|2|Asia;Colombo|Sri Lanka|6.93|79.86|2|Asia;Kabul|Afghanistan|34.56|69.21|2|Asia;Baku|Azerbaijan|40.41|49.87|2|Asia;'+
  'Tbilisi|Georgia|41.72|44.78|2|Asia;Baghdad|Iraq|33.31|44.36|2|Asia;Muscat|Oman|23.59|58.41|2|Asia;Khartoum|Sudan|15.50|32.56|2|Africa;'+
  'Dakar|Senegal|14.72|-17.47|2|Africa;Accra|Ghana|5.60|-0.19|2|Africa;Kinshasa|DR Congo|-4.44|15.27|2|Africa;Luanda|Angola|-8.84|13.23|2|Africa;'+
  'Antananarivo|Madagascar|-18.88|47.51|2|Africa;Dar es Salaam|Tanzania|-6.79|39.21|2|Africa;Lusaka|Zambia|-15.39|28.32|2|Africa;'+
  'Windhoek|Namibia|-22.56|17.08|2|Africa;Tunis|Tunisia|36.81|10.18|2|Africa;Timbuktu|Mali|16.77|-3.01|2|Africa;La Paz|Bolivia|-16.50|-68.15|2|South America;'+
  'Quito|Ecuador|-0.18|-78.47|2|South America;Caracas|Venezuela|10.48|-66.90|2|South America;Montevideo|Uruguay|-34.90|-56.16|2|South America;'+
  'Asunción|Paraguay|-25.26|-57.58|2|South America;Manaus|Brazil|-3.12|-60.02|2|South America;Panama City|Panama|8.98|-79.52|2|North America;'+
  'Guatemala City|Guatemala|14.63|-90.51|2|North America;Winnipeg|Canada|49.90|-97.14|2|North America;Denver|USA|39.74|-104.99|2|North America;'+
  'Perth|Australia|-31.95|115.86|2|Oceania;Darwin|Australia|-12.46|130.84|2|Oceania;Port Moresby|Papua New Guinea|-9.44|147.18|2|Oceania;'+
  'Nuuk|Greenland|64.18|-51.69|2|North America;Murmansk|Russia|68.97|33.08|2|Europe;Vladivostok|Russia|43.12|131.89|2|Asia;'+
  'Novosibirsk|Russia|55.01|82.93|2|Asia;Yakutsk|Russia|62.03|129.73|2|Asia;Bucharest|Romania|44.43|26.10|2|Europe;Kyiv|Ukraine|50.45|30.52|2|Europe;'+
  'Edinburgh|United Kingdom|55.95|-3.19|2|Europe;Marrakesh|Morocco|31.63|-8.01|2|Africa').split(';').map(s=>{ const p=s.split('|'); return {name:p[0],country:p[1],lat:+p[2],lon:+p[3],tier:+p[4],cont:p[5]}; });

/* the coloured map, built once: flat, 1440×720 (a quarter degree a pixel), three bytes a pixel */
let GLOBE_MAP=null;
function globeMap(){
  if(GLOBE_MAP) return GLOBE_MAP;
  const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const cv=document.createElement('canvas'); cv.width=1440; cv.height=720;
  const g=cv.getContext('2d');
  const paint=rings=>{ for(const part of rings.split(' ')){
    const nums=[]; let i=0;
    while(i<part.length){ let v=0,sh=0,c; do{ c=A.indexOf(part[i++]); v|=(c&31)<<sh; sh+=5; }while(c&32); nums.push(v&1?-(v+1)/2:v/2); }
    let x=720,y=360,lo=1440,hi=0; const pts=[];
    for(let k=0;k<nums.length;k+=2){ x+=nums[k]; y-=nums[k+1]; pts.push(x,y); lo=Math.min(lo,x); hi=Math.max(hi,x); }
    /* outlines that run over the date line are drawn again on the other side of the map */
    for(const off of [0,lo<0?1440:0,hi>1440?-1440:0]){ g.beginPath(); for(let k=0;k<pts.length;k+=2) g.lineTo(pts[k]+off,pts[k+1]); g.closePath(); g.fill(); if(!off&&lo>=0&&hi<=1440) break; }
  } };
  g.fillStyle='#fff'; paint(LAND_RINGS); g.globalCompositeOperation='destination-out'; paint(LAKE_RINGS);
  const d=g.getImageData(0,0,1440,720).data, m=new Uint8Array(1440*720*3);
  const near=x=>{ x=((x%30)+30)%30; return Math.min(x,30-x)<.25; }, col=Array.from({length:1440},(_,u)=>near((u+.5)/4));
  for(let v=0,k=0;v<720;v++){
    const lat=90-(v+.5)/4, al=Math.abs(lat), t=Math.min(1,al/50), ice=Math.max(0,Math.min(1,(al-60)/16)), row=near(lat);
    const R=(88+t*40)*(1-ice)+228*ice, G=(168-t*10)*(1-ice)+236*ice, B=(84+t*20)*(1-ice)+240*ice;
    for(let u=0;u<1440;u++,k+=3){ const land=d[(v*1440+u)*4+3]/255, grid=row||col[u], r=grid?50:28, g=grid?118:92, b=grid?200:170;
      m[k]=r+(R-r)*land; m[k+1]=g+(G-g)*land; m[k+2]=b+(B-b)*land; } }
  return GLOBE_MAP=m;
}
const globeKm=(a,b)=>{ const r=Math.PI/180, dl=(b.lat-a.lat)*r, dn=(b.lon-a.lon)*r;
  const h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2; return 2*6371*Math.asin(Math.min(1,Math.sqrt(h))); };

IMPL.globe=function(el){
  /* tiers to draw from, whether the country is named, and the distance (km) for full points / no points */
  const CFG=byDiff([{t:[0],cty:1,full:500,zero:4000},{t:[0,1],cty:1,full:400,zero:3500},{t:[1],cty:1,full:300,zero:3000},{t:[1,2],cty:0,full:250,zero:2500},{t:[2],cty:0,full:200,zero:2000}]);
  const R5=5, rounds=shuffle(GLOBE_CITIES.filter(c=>CFG.t.includes(c.tier))).slice(0,R5);
  const per=100/R5, D=Math.PI/180;
  let ri=0, total=0, guess=null, shown=false, hinted=false, view={lon:rnd(360)-180,lat:rnd(40)-20}, raf=0;
  let cv, ctx, img, S=0, R=0, map=null;
  const ses=gSession;

  function proj(lat,lon){
    const cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D), ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D);
    const x=Math.cos(lat*D)*Math.sin(lon*D), y=Math.sin(lat*D), z=Math.cos(lat*D)*Math.cos(lon*D);
    const x1=x*cl-z*sl, z1=x*sl+z*cl, y2=y*ca-z1*sa, z2=y*sa+z1*ca;
    return {x:S/2+x1*R, y:S/2-y2*R, vis:z2>0};
  }
  function unproj(px,py){
    const x=(px-S/2)/R, y=-(py-S/2)/R, d=x*x+y*y; if(d>1) return null;
    const z=Math.sqrt(1-d), ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D), cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D);
    const y1=y*ca+z*sa, z1=-y*sa+z*ca, x2=x*cl+z1*sl, z2=-x*sl+z1*cl;
    return {lat:Math.asin(Math.max(-1,Math.min(1,y1)))/D, lon:Math.atan2(x2,z2)/D};
  }
  /* coarse = 3×3 blocks, many times quicker: used while the globe is moving */
  function render(coarse){
    raf=0; const q=coarse===true?3:1; if(ses!==gSession||!cv||!cv.isConnected) return;
    const px=img.data, ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D), cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D), K=720/Math.PI;
    for(let j=0;j<S;j+=q){ const y=-(j+q/2-S/2)/R;
      for(let i=0;i<S;i+=q){ const x=(i+q/2-S/2)/R, d=x*x+y*y, o=(j*S+i)*4;
        if(d>1){ { const a=d<1.035?(1.035-d)/.035:0; px[o]=120;px[o+1]=170;px[o+2]=255;px[o+3]=a*120; if(q>1) spread(px,o); } continue; }
        const z=Math.sqrt(1-d), z1=-y*sa+z*ca, u=(Math.atan2(x*cl+z1*sl,-x*sl+z1*cl)+Math.PI)*K, v=(Math.PI/2-Math.asin(y*ca+z*sa))*K, sh=.55+.45*Math.max(0,-.35*x+.45*y+.82*z);
        if(q>1){ const k=(Math.min(719,v|0)*1440+(u|0)%1440)*3; px[o]=map[k]*sh; px[o+1]=map[k+1]*sh; px[o+2]=map[k+2]*sh; px[o+3]=255; spread(px,o); continue; }
        /* at rest, blend the four nearest map pixels so coasts are smooth */
        const uu=u+1439.5, vv=Math.max(0,Math.min(718.999,v-.5)), u0=uu|0, v0=vv|0, fu=uu-u0, fv=vv-v0, w=v0*1440, a0=u0%1440, a1=(u0+1)%1440,
          k0=(w+a0)*3, k1=(w+a1)*3, k2=k0+4320, k3=k1+4320, f3=fu*fv, f2=fv-f3, f1=fu-f3, f0=1-fu-f2;
        for(let c=0;c<3;c++) px[o+c]=(map[k0+c]*f0+map[k1+c]*f1+map[k2+c]*f2+map[k3+c]*f3)*sh;
        px[o+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    const Q=rounds[ri];
    if(shown&&guess){ /* great-circle arc from the pin to the real spot */
      ctx.strokeStyle='#fff'; ctx.lineWidth=S/150; ctx.setLineDash([S/60,S/90]); ctx.beginPath(); let pen=false;
      const a=[Math.cos(guess.lat*D)*Math.cos(guess.lon*D),Math.cos(guess.lat*D)*Math.sin(guess.lon*D),Math.sin(guess.lat*D)];
      const b=[Math.cos(Q.lat*D)*Math.cos(Q.lon*D),Math.cos(Q.lat*D)*Math.sin(Q.lon*D),Math.sin(Q.lat*D)];
      const w=Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])));
      for(let k=0;k<=48;k++){ const t=k/48, s=Math.sin(w)||1, f1=w?Math.sin((1-t)*w)/s:1-t, f2=w?Math.sin(t*w)/s:t;
        const v=[a[0]*f1+b[0]*f2,a[1]*f1+b[1]*f2,a[2]*f1+b[2]*f2], p=proj(Math.asin(Math.max(-1,Math.min(1,v[2])))/D,Math.atan2(v[1],v[0])/D);
        if(p.vis){ pen?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); pen=true; } else pen=false; }
      ctx.stroke(); ctx.setLineDash([]);
      dot(Q.lat,Q.lon,'#FFD43B','★');
    }
    if(guess) dot(guess.lat,guess.lon,'#E5484D','');
  }
  function spread(px,o){ const w=S*4; for(let r=0;r<3;r++) for(let c=r?0:1;c<3;c++){ const t=o+r*w+c*4; px[t]=px[o]; px[t+1]=px[o+1]; px[t+2]=px[o+2]; px[t+3]=px[o+3]; } }
  function dot(lat,lon,col,ch){
    const p=proj(lat,lon); if(!p.vis) return;
    const r=S/30; ctx.fillStyle=col; ctx.strokeStyle='#fff'; ctx.lineWidth=S/120;
    ctx.lineJoin='round'; ctx.beginPath(); ctx.arc(p.x,p.y-r*1.7,r,Math.PI*.82,Math.PI*.18); ctx.lineTo(p.x,p.y); ctx.closePath(); ctx.stroke(); ctx.fill();
    if(ch){ ctx.fillStyle='#5B3A00'; ctx.font='bold '+(r*1.3)+'px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(ch,p.x,p.y-r*1.7); }
  }
  const redraw=()=>{ if(!raf) raf=requestAnimationFrame(()=>render(true)); };
  /* smooth spin to a spot (shortest way round) */
  function spinTo(lat,lon,ms){
    const a={...view}, dl=((lon-a.lon+540)%360)-180, t0=performance.now(), my=++spinId;
    (function step(now){ if(my!==spinId||ses!==gSession) return;
      const t=Math.min(1,(now-t0)/ms), e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
      view.lon=a.lon+dl*e; view.lat=a.lat+(lat-a.lat)*e; render(t<1); if(t<1) requestAnimationFrame(step); })(t0);
  }
  let spinId=0;
  function draw(msg,kind){
    pips(ri,R5); const Q=rounds[ri];
    el.innerHTML='<div class="gwrap glwrap">'+
      '<div class="glq">Where is <b>'+esc(Q.name)+'</b>?'+(CFG.cty&&Q.country!==Q.name?'<span>'+esc(Q.country)+'</span>':'')+'</div>'+
      '<div class="glbox"><canvas class="glcv" aria-label="Globe. Drag to spin, tap to place your pin."></canvas></div>'+
      gMsg(msg||(guess?'Drag to spin. Tap again to move your pin.':'Drag to spin the globe, then tap to place your pin.'),kind)+
      '<button class="btn glgo"'+(guess&&!shown?'':' disabled')+'>Drop pin</button></div>';
    cv=el.querySelector('.glcv'); const box=el.querySelector('.glbox');
    const css=Math.min(box.clientWidth||320,330); S=Math.min(660,Math.round(css*Math.min(2,window.devicePixelRatio||1)/6)*6); /* a multiple of 3, so 3×3 blocks fit */
    cv.width=cv.height=S; cv.style.width=cv.style.height=css+'px'; R=S/2*.94;
    ctx=cv.getContext('2d'); img=ctx.createImageData(S,S); map=globeMap();
    render(); bind(css);
  }
  function bind(css){
    let p0=null, moved=false, v0=null;
    cv.onpointerdown=e=>{ if(gPaused) return; p0=[e.clientX,e.clientY]; v0={...view}; moved=false; spinId++; try{ cv.setPointerCapture(e.pointerId); }catch(_){} };
    cv.onpointermove=e=>{ if(!p0) return; const dx=e.clientX-p0[0], dy=e.clientY-p0[1];
      if(!moved&&Math.hypot(dx,dy)<6) return; moved=true;
      const k=(S/css)/R/D; view.lon=v0.lon-dx*k; view.lat=Math.max(-80,Math.min(80,v0.lat+dy*k)); redraw(); };
    cv.onpointerup=e=>{ if(!p0) return; const was=moved; p0=null; if(was){ cancelAnimationFrame(raf); render(); } if(was||shown) return;
      const r=cv.getBoundingClientRect(), s=S/r.width, g=unproj((e.clientX-r.left)*s,(e.clientY-r.top)*s);
      if(!g) return; guess=g; sfx('tap'); render();
      const b=el.querySelector('.glgo'); if(b) b.disabled=false;
      const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg'; m.innerHTML='<span class="a-fade">Happy? Tap <b>Drop pin</b>. Or tap again to move it.</span>'; } };
    cv.onpointercancel=()=>{ p0=null; cancelAnimationFrame(raf); render(); };
  }
  function drop(){
    if(!guess||shown) return; shown=true; const Q=rounds[ri];
    const km=Math.round(globeKm(guess,Q));
    let f=Math.max(0,Math.min(1,(CFG.zero-km)/(CFG.zero-CFG.full))); if(hinted) f*=.75;
    const pts=per*f; total+=pts;
    sfx(f>.5?'good':f>0?'tap':'bad');
    const b=el.querySelector('.glgo'); if(b) b.disabled=true;
    const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg '+(f>.5?'ok':f>0?'':'bad'); m.innerHTML='<span class="a-fade">'+(km<=CFG.full?'Spot on! ':'')+km.toLocaleString()+' km away</span>'; }
    /* swing round to show both pins */
    const mid=unprojMid(guess,Q); spinTo(mid.lat,mid.lon,700);
    gLater(()=>stageClear(km<=CFG.full?'✓ Spot on':km.toLocaleString()+' km',gPts(pts),()=>{
      ri++; guess=null; shown=false; hinted=false;
      if(ri<R5) draw(); else showResult(Math.round(total)); }),1700);
  }
  function unprojMid(a,b){
    const va=[Math.cos(a.lat*D)*Math.cos(a.lon*D),Math.cos(a.lat*D)*Math.sin(a.lon*D),Math.sin(a.lat*D)];
    const vb=[Math.cos(b.lat*D)*Math.cos(b.lon*D),Math.cos(b.lat*D)*Math.sin(b.lon*D),Math.sin(b.lat*D)];
    const v=[va[0]+vb[0],va[1]+vb[1],va[2]+vb[2]], l=Math.hypot(...v)||1;
    return {lat:Math.max(-70,Math.min(70,Math.asin(v[2]/l)/D)),lon:Math.atan2(v[1],v[0])/D};
  }
  el.onclick=e=>{ if(e.target.closest('.glgo')) drop(); };
  gHint(()=>{
    if(shown) return null; const Q=rounds[ri];
    if(hinted) return esc(Q.name)+' is in '+Q.cont+'.';
    return ()=>{ hinted=true; spinTo(Q.lat+(rnd(21)-10),Q.lon+(rnd(31)-15),800); hintShow(el,esc(Q.name)+' is in '+Q.cont+'. The globe is facing the right part of the world.'); };
  });
  draw();
};
