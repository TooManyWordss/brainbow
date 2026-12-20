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

/* land mask, built once: an equirectangular 720×360 bitmap (half a degree a pixel) painted from LAND_RINGS */
let GLOBE_MASK=null;
function globeMask(){
  if(GLOBE_MASK) return GLOBE_MASK;
  const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const cv=document.createElement('canvas'); cv.width=720; cv.height=360;
  const g=cv.getContext('2d'); g.fillStyle='#fff';
  for(const part of LAND_RINGS.split(' ')){
    const nums=[]; let i=0;
    while(i<part.length){ let v=0,sh=0,c; do{ c=A.indexOf(part[i++]); v|=(c&31)<<sh; sh+=5; }while(c&32); nums.push(v&1?-(v+1)/2:v/2); }
    let x=0,y=0; g.beginPath();
    for(let k=0;k<nums.length;k+=2){ x+=nums[k]; y+=nums[k+1]; const px=(x/2+180)*2, py=(90-y/2)*2; k?g.lineTo(px,py):g.moveTo(px,py); }
    g.closePath(); g.fill();
  }
  /* Hawaii is too small for the simplified outlines, but Honolulu is one of the cities */
  for(const [lat,lon] of [[21.5,-158],[20.8,-156.5],[19.6,-155.5]]) g.fillRect(Math.round((lon+180)*2)-1,Math.round((90-lat)*2)-1,2,2);
  const d=g.getImageData(0,0,720,360).data, m=new Uint8Array(720*360);
  for(let j=0;j<m.length;j++) m[j]=d[j*4+3]>100?1:0;
  return GLOBE_MASK=m;
}
const globeKm=(a,b)=>{ const r=Math.PI/180, dl=(b.lat-a.lat)*r, dn=(b.lon-a.lon)*r;
  const h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2; return 2*6371*Math.asin(Math.min(1,Math.sqrt(h))); };
const GLOBE_LE=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;

IMPL.globe=function(el){
  /* tiers to draw from, whether the country is named, and the distance (km) for full points / no points */
  const CFG=byDiff([{t:[0],cty:1,full:500,zero:4000},{t:[0,1],cty:1,full:400,zero:3500},{t:[1],cty:1,full:300,zero:3000},{t:[1,2],cty:0,full:250,zero:2500},{t:[2],cty:0,full:200,zero:2000}]);
  const R5=5, rounds=shuffle(GLOBE_CITIES.filter(c=>CFG.t.includes(c.tier))).slice(0,R5);
  const per=100/R5, D=Math.PI/180, RAD2DEG=180/Math.PI;
  const normLon=l=>((((l+180)%360)+360)%360)-180;
  const clampLat=l=>l<-80?-80:l>80?80:l;
  const packRGBA=GLOBE_LE
    ?(r,g,b,a)=>((a&255)<<24)|((b&255)<<16)|((g&255)<<8)|(r&255)
    :(r,g,b,a)=>((r&255)<<24)|((g&255)<<16)|((b&255)<<8)|(a&255);

  let ri=0, total=0, guess=null, shown=false, hinted=false, canSkip=false;
  let view={lon:normLon(rnd(360)-180),lat:rnd(40)-20};
  let raf=0, spinRaf=0, spinId=0, revealT=null, skipT=null;
  let cv, ctx, baseCv, baseCtx, img, px32, S=0, R=0, cssSize=320, mask=null;
  let qEl, msgEl, goBtn;
  let cacheLon=NaN, cacheLat=NaN, cacheS=0, cacheQ=99;
  const ses=gSession;

  function setMsg(html,kind){
    if(!msgEl) return;
    msgEl.className='gmsg'+(kind?' '+kind:'');
    msgEl.innerHTML=html?'<span class="a-fade">'+html+'</span>':'';
  }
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
    return {lat:Math.asin(Math.max(-1,Math.min(1,y1)))*RAD2DEG, lon:Math.atan2(x2,z2)*RAD2DEG};
  }
  function rasterBase(q){
    const half=S*0.5, invR=1/R;
    const ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D), cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D);
    const stepOff=q*0.5;
    for(let j=0;j<S;j+=q){
      const y=-(j+stepOff-half)*invR, y2=y*y, rowOff=j*S;
      for(let i=0;i<S;i+=q){
        const x=(i+stepOff-half)*invR, d=x*x+y2;
        let col;
        if(d>1){
          const a=d<1.035?(((1.035-d)/0.035)*120)|0:0;
          col=a?packRGBA(120,170,255,a):0;
        } else {
          const z=Math.sqrt(1-d), y1=y*ca+z*sa, z1=-y*sa+z*ca, x2=x*cl+z1*sl, z2=-x*sl+z1*cl;
          const cy1=y1<-1?-1:y1>1?1:y1;
          const lat=Math.asin(cy1)*RAD2DEG, lon=Math.atan2(x2,z2)*RAD2DEG;
          let my=((90-lat)*2)|0; if(my<0) my=0; else if(my>359) my=359;
          let mx=((lon+180)*2)|0; if(mx<0) mx=(mx%720+720)%720; else if(mx>=720) mx%=720;
          const land=mask[my*720+mx];
          const lt=-0.35*x+0.45*y+0.82*z;
          const sh=0.55+0.45*(lt>0?lt:0);
          let r,g,b;
          if(land){
            const al=lat<0?-lat:lat, t=al<50?al*0.02:1;
            const ice=al<=60?0:al>=76?1:(al-60)*0.0625, keep=1-ice;
            r=(88+t*40)*keep+228*ice; g=(168-t*10)*keep+236*ice; b=(84+t*20)*keep+240*ice;
          } else {
            r=28; g=92; b=170;
            const glLat=((lat%30)+30)%30, glLon=((lon%30)+30)%30;
            if(glLat<0.5||glLat>29.5||glLon<0.5||glLon>29.5){ r+=22; g+=26; b+=30; }
          }
          col=packRGBA((r*sh)|0,(g*sh)|0,(b*sh)|0,255);
        }
        const o=rowOff+i;
        if(q===2){ px32[o]=px32[o+1]=px32[o+S]=px32[o+S+1]=col; }
        else { px32[o]=col; }
      }
    }
    baseCtx.putImageData(img,0,0);
    cacheLon=view.lon; cacheLat=view.lat; cacheS=S; cacheQ=q;
  }
  /* coarse = 2×2 blocks, four times quicker: used while the globe is moving; base bitmap is cached by (lon,lat,size) */
  function render(coarse){
    raf=0; const q=coarse===true?2:1;
    if(ses!==gSession||!cv||!cv.isConnected) return;
    if(view.lon!==cacheLon||view.lat!==cacheLat||S!==cacheS||q<cacheQ){ rasterBase(q); }
    ctx.clearRect(0,0,S,S);
    ctx.drawImage(baseCv,0,0);
    const Q=rounds[ri];
    if(shown&&guess&&Q){ /* great-circle arc from the pin to the real spot (handles antipodal points too) */
      ctx.strokeStyle='#fff'; ctx.lineWidth=S/150; ctx.setLineDash([S/60,S/90]); ctx.beginPath(); let pen=false;
      const ax=Math.cos(guess.lat*D)*Math.cos(guess.lon*D), ay=Math.cos(guess.lat*D)*Math.sin(guess.lon*D), az=Math.sin(guess.lat*D);
      const bx=Math.cos(Q.lat*D)*Math.cos(Q.lon*D), by=Math.cos(Q.lat*D)*Math.sin(Q.lon*D), bz=Math.sin(Q.lat*D);
      const dotAB=Math.max(-1,Math.min(1,ax*bx+ay*by+az*bz));
      const w=Math.acos(dotAB);
      if(w>Math.PI-1e-4){
        /* antipodal: build an orthogonal great-circle tangent u */
        const rx=Math.abs(az)<0.9?0:1, ry=0, rz=Math.abs(az)<0.9?1:0;
        let ux=ay*rz-az*ry, uy=az*rx-ax*rz, uz=ax*ry-ay*rx;
        const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul;
        for(let k=0;k<=48;k++){
          const ang=(k/48)*Math.PI, cA=Math.cos(ang), sA=Math.sin(ang);
          const vx=ax*cA+ux*sA, vy=ay*cA+uy*sA, vz=az*cA+uz*sA;
          const p=proj(Math.asin(Math.max(-1,Math.min(1,vz)))*RAD2DEG,Math.atan2(vy,vx)*RAD2DEG);
          if(p.vis){ pen?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); pen=true; } else pen=false;
        }
      } else {
        const s=Math.sin(w)||1;
        for(let k=0;k<=48;k++){
          const t=k/48, f1=w>1e-5?Math.sin((1-t)*w)/s:1-t, f2=w>1e-5?Math.sin(t*w)/s:t;
          const vx=ax*f1+bx*f2, vy=ay*f1+by*f2, vz=az*f1+bz*f2;
          const p=proj(Math.asin(Math.max(-1,Math.min(1,vz)))*RAD2DEG,Math.atan2(vy,vx)*RAD2DEG);
          if(p.vis){ pen?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); pen=true; } else pen=false;
        }
      }
      ctx.stroke(); ctx.setLineDash([]);
      dot(Q.lat,Q.lon,'#FFD43B','★');
    }
    if(guess) dot(guess.lat,guess.lon,'#E5484D','');
  }
  function dot(lat,lon,col,ch){
    const p=proj(lat,lon); if(!p.vis) return;
    const r=S/30; ctx.fillStyle=col; ctx.strokeStyle='#fff'; ctx.lineWidth=S/120;
    ctx.beginPath(); ctx.arc(p.x,p.y-r*1.3,r,0,7); ctx.moveTo(p.x-r*.6,p.y-r*.8); ctx.lineTo(p.x,p.y); ctx.lineTo(p.x+r*.6,p.y-r*.8); ctx.fill(); ctx.stroke();
    if(ch){ ctx.fillStyle='#5B3A00'; ctx.font='bold '+(r*1.3)+'px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(ch,p.x,p.y-r*1.3); }
  }
  const redraw=()=>{ if(!raf) raf=requestAnimationFrame(()=>render(true)); };
  /* smooth spin to a spot (shortest way round, safe across any number of turns, pause-aware) */
  function spinTo(lat,lon,ms){
    cancelAnimationFrame(spinRaf); spinRaf=0;
    const aLon=view.lon, aLat=view.lat;
    const dl=((((lon-aLon+180)%360)+360)%360)-180;
    const dLat=clampLat(lat)-aLat;
    const my=++spinId;
    if(reducedMotion()||ms<=0){
      view.lon=normLon(aLon+dl); view.lat=aLat+dLat; render(false); return;
    }
    const t0=gNow();
    function step(){
      spinRaf=0;
      if(my!==spinId||ses!==gSession) return;
      if(gPaused){ gLater(()=>{ if(my===spinId&&ses===gSession) spinRaf=requestAnimationFrame(step); },16); return; }
      const t=Math.min(1,(gNow()-t0)/ms), e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
      view.lon=normLon(aLon+dl*e); view.lat=aLat+dLat*e;
      render(t<1);
      if(t<1) spinRaf=requestAnimationFrame(step);
    }
    spinRaf=requestAnimationFrame(step);
  }
  function unprojMid(a,b){
    const ax=Math.cos(a.lat*D)*Math.cos(a.lon*D), ay=Math.cos(a.lat*D)*Math.sin(a.lon*D), az=Math.sin(a.lat*D);
    const bx=Math.cos(b.lat*D)*Math.cos(b.lon*D), by=Math.cos(b.lat*D)*Math.sin(b.lon*D), bz=Math.sin(b.lat*D);
    const vx=ax+bx, vy=ay+by, vz=az+bz, l=Math.hypot(vx,vy,vz);
    if(l<1e-4) return {lat:0,lon:normLon(a.lon+90)};
    return {lat:Math.max(-70,Math.min(70,Math.asin(Math.max(-1,Math.min(1,vz/l)))*RAD2DEG)),lon:Math.atan2(vy,vx)*RAD2DEG};
  }

  let activePid=null, p0=null, moved=false, v0=null;
  function stopDrag(sharpen){
    if(activePid!==null){ releasePointer(cv,activePid); activePid=null; }
    const was=moved; p0=null; moved=false; v0=null;
    if(gestureStop===dragCancel) gestureStop=null;
    cancelAnimationFrame(raf); raf=0;
    if(sharpen&&was) render(false);
  }
  const dragCancel=()=>stopDrag(true);

  function init(){
    el.innerHTML='<div class="gwrap glwrap">'+
      '<div class="glq"></div>'+
      '<div class="glbox"><canvas class="glcv" aria-label="Globe. Drag to spin, tap to place your pin."></canvas></div>'+
      gMsg('')+
      '<button class="btn glgo" disabled>Drop pin</button></div>';
    qEl=el.querySelector('.glq');
    msgEl=el.querySelector('.gmsg');
    goBtn=el.querySelector('.glgo');
    cv=el.querySelector('.glcv');
    const box=el.querySelector('.glbox');
    cssSize=Math.min(box.clientWidth||320,330);
    S=Math.min(520,Math.round(cssSize*Math.min(2,window.devicePixelRatio||1)/2)*2); /* even, so 2×2 blocks fit */
    cv.width=cv.height=S; cv.style.width=cv.style.height=cssSize+'px'; R=S/2*.94;
    ctx=cv.getContext('2d');
    baseCv=document.createElement('canvas'); baseCv.width=baseCv.height=S;
    baseCtx=baseCv.getContext('2d');
    img=baseCtx.createImageData(S,S);
    px32=new Uint32Array(img.data.buffer);
    mask=globeMask();
    bind();
    startRound();
  }
  function startRound(){
    pips(ri,R5);
    const Q=rounds[ri];
    guess=null; shown=false; hinted=false; canSkip=false;
    gCancel(revealT); revealT=null; gCancel(skipT); skipT=null;
    qEl.innerHTML='Where is <b>'+esc(Q.name)+'</b>?'+(CFG.cty&&Q.country!==Q.name?'<span>'+esc(Q.country)+'</span>':'');
    setMsg('Drag to spin the globe, then tap to place your pin.');
    goBtn.textContent='Drop pin';
    goBtn.disabled=true;
    render(false);
  }
  function nextRound(){
    gCancel(revealT); revealT=null; gCancel(skipT); skipT=null;
    canSkip=false;
    ri++;
    if(ri<R5) startRound(); else showResult(Math.round(total));
  }
  function placePin(g){
    if(!g||shown||gPaused) return;
    guess=g; sfx('tap'); render(false);
    goBtn.disabled=false;
    setMsg('Happy? Tap <b>Drop pin</b>. Or tap again to move it.');
  }
  function bind(){
    cv.onpointerdown=e=>{
      if(gPaused||!e.isPrimary||e.button!==0||activePid!==null) return;
      activePid=e.pointerId; p0=[e.clientX,e.clientY]; v0={lon:view.lon,lat:view.lat}; moved=false;
      spinId++; cancelAnimationFrame(spinRaf); spinRaf=0;
      gestureStop=dragCancel;
      holdPointer(cv,e.pointerId);
    };
    cv.onpointermove=e=>{
      if(e.pointerId!==activePid||!p0) return;
      if(gPaused){ stopDrag(false); return; }
      const dx=e.clientX-p0[0], dy=e.clientY-p0[1];
      if(!moved&&Math.hypot(dx,dy)<6) return;
      moved=true;
      const k=(S/cssSize)/R/D;
      view.lon=normLon(v0.lon-dx*k);
      view.lat=clampLat(v0.lat+dy*k);
      redraw();
    };
    cv.onpointerup=e=>{
      if(e.pointerId!==activePid||!p0) return;
      const was=moved;
      stopDrag(true);
      if(was||gPaused) return;
      if(shown){ if(canSkip) nextRound(); return; }
      const r=cv.getBoundingClientRect(), s=S/r.width, g=unproj((e.clientX-r.left)*s,(e.clientY-r.top)*s);
      placePin(g);
    };
    cv.onpointercancel=e=>{ if(e.pointerId===activePid) stopDrag(true); };
  }
  function drop(){
    if(!guess||shown||gPaused) return;
    shown=true; canSkip=false;
    const Q=rounds[ri];
    const km=Math.round(globeKm(guess,Q));
    let f=Math.max(0,Math.min(1,(CFG.zero-km)/(CFG.zero-CFG.full))); if(hinted) f*=.75;
    const pts=per*f; total+=pts;
    sfx(f>.5?'good':f>0?'tap':'bad');
    goBtn.disabled=true;
    goBtn.textContent=ri+1<R5?'Next city →':'Finish →';
    setMsg((km<=CFG.full?'Spot on! ':'')+km.toLocaleString()+' km away · +'+Math.round(pts)+' pts',f>.5?'ok':f>0?'':'bad');
    /* swing round to show both pins */
    const mid=unprojMid(guess,Q); spinTo(mid.lat,mid.lon,480);
    /* allow tap/Enter/Space to continue immediately after 250ms; total auto-advance ~1,200ms */
    skipT=gLater(()=>{ skipT=null; if(shown){ canSkip=true; goBtn.disabled=false; } },250);
    revealT=gLater(()=>{
      revealT=null; canSkip=false;
      stageClear(km<=CFG.full?'✓ Spot on':km.toLocaleString()+' km','+'+Math.round(pts)+' pts',nextRound,500);
    },700);
  }
  el.onclick=e=>{
    if(gPaused) return;
    if(e.target.closest('.glgo')){
      if(!shown) drop();
      else if(canSkip) nextRound();
    }
  };
  function onKey(e){
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(shown){
      if(canSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); e.stopPropagation(); nextRound(); }
      return;
    }
    const step=e.shiftKey?20:8;
    if(e.key==='ArrowLeft'){ e.preventDefault(); spinId++; view.lon=normLon(view.lon-step); render(false); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); spinId++; view.lon=normLon(view.lon+step); render(false); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); spinId++; view.lat=clampLat(view.lat+step); render(false); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); spinId++; view.lat=clampLat(view.lat-step); render(false); }
    else if(e.key===' '){
      const a=document.activeElement;
      if(!a||a.tagName!=='BUTTON'){ e.preventDefault(); placePin({lat:view.lat,lon:view.lon}); }
    } else if(e.key==='Enter'){
      if(guess){ e.preventDefault(); drop(); }
      else {
        const a=document.activeElement;
        if(!a||a.tagName!=='BUTTON'){ e.preventDefault(); placePin({lat:view.lat,lon:view.lon}); }
      }
    }
  }
  gOn(document,'keydown',onKey);
  gClean(()=>{
    spinId++;
    cancelAnimationFrame(raf); raf=0;
    cancelAnimationFrame(spinRaf); spinRaf=0;
    stopDrag(false);
  });
  gHint(()=>{
    if(shown||gPaused) return null; const Q=rounds[ri];
    if(hinted) return esc(Q.name)+' is in '+Q.cont+'.';
    return ()=>{ if(shown) return; hinted=true; spinTo(Q.lat+(rnd(21)-10),Q.lon+(rnd(31)-15),650); hintShow(el,esc(Q.name)+' is in '+Q.cont+'. The globe is facing the right part of the world.'); };
  });
  init();
};
