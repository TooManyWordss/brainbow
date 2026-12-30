'use strict';
/* Globe Drop — spin the globe, tap where you think the city is and drop your pin. The closer, the more points. */
/* name|country|lat|lon|level 0 (anyone knows) … 4 (experts)|continent */
const GLOBE_CITIES=('Paris|France|48.86|2.35|0|Europe;London|United Kingdom|51.51|-0.13|0|Europe;Tokyo|Japan|35.68|139.69|0|Asia;'+
  'New York|USA|40.71|-74.01|0|North America;Sydney|Australia|-33.87|151.21|0|Oceania;Rio de Janeiro|Brazil|-22.91|-43.17|0|South America;'+
  'Cairo|Egypt|30.04|31.24|0|Africa;Moscow|Russia|55.76|37.62|0|Europe;Beijing|China|39.90|116.41|0|Asia;Mumbai|India|19.08|72.88|1|Asia;'+
  'Los Angeles|USA|34.05|-118.24|0|North America;Mexico City|Mexico|19.43|-99.13|0|North America;Rome|Italy|41.90|12.50|0|Europe;'+
  'Toronto|Canada|43.65|-79.38|1|North America;Buenos Aires|Argentina|-34.60|-58.38|1|South America;Cape Town|South Africa|-33.92|18.42|1|Africa;'+
  'Madrid|Spain|40.42|-3.70|0|Europe;Berlin|Germany|52.52|13.40|0|Europe;Bangkok|Thailand|13.76|100.50|1|Asia;Istanbul|Türkiye|41.01|28.98|1|Europe;'+
  'Singapore|Singapore|1.35|103.82|1|Asia;Dubai|United Arab Emirates|25.20|55.27|1|Asia;Seoul|South Korea|37.57|126.98|1|Asia;'+
  'Amsterdam|Netherlands|52.37|4.90|1|Europe;Nairobi|Kenya|-1.29|36.82|2|Africa;Lima|Peru|-12.05|-77.04|2|South America;'+
  'Lagos|Nigeria|6.52|3.38|2|Africa;Jakarta|Indonesia|-6.21|106.85|2|Asia;Manila|Philippines|14.60|120.98|2|Asia;Hanoi|Vietnam|21.03|105.85|2|Asia;'+
  'Karachi|Pakistan|24.86|67.01|2|Asia;Tehran|Iran|35.69|51.39|2|Asia;Riyadh|Saudi Arabia|24.71|46.68|2|Asia;Athens|Greece|37.98|23.73|1|Europe;'+
  'Stockholm|Sweden|59.33|18.07|1|Europe;Oslo|Norway|59.91|10.75|2|Europe;Helsinki|Finland|60.17|24.94|2|Europe;Warsaw|Poland|52.23|21.01|2|Europe;'+
  'Vienna|Austria|48.21|16.37|1|Europe;Lisbon|Portugal|38.72|-9.14|1|Europe;Dublin|Ireland|53.35|-6.26|1|Europe;Reykjavik|Iceland|64.15|-21.94|2|Europe;'+
  'Chicago|USA|41.88|-87.63|1|North America;Vancouver|Canada|49.28|-123.12|2|North America;Miami|USA|25.76|-80.19|1|North America;'+
  'Havana|Cuba|23.11|-82.37|1|North America;Bogotá|Colombia|4.71|-74.07|2|South America;Santiago|Chile|-33.45|-70.67|2|South America;'+
  'São Paulo|Brazil|-23.55|-46.63|2|South America;Casablanca|Morocco|33.57|-7.59|2|Africa;Addis Ababa|Ethiopia|9.03|38.74|3|Africa;'+
  'Johannesburg|South Africa|-26.20|28.05|2|Africa;Melbourne|Australia|-37.81|144.96|2|Oceania;Auckland|New Zealand|-36.85|174.76|2|Oceania;'+
  'Delhi|India|28.61|77.21|1|Asia;Shanghai|China|31.23|121.47|1|Asia;Hong Kong|China|22.32|114.17|1|Asia;Kuala Lumpur|Malaysia|3.14|101.69|3|Asia;'+
  'Anchorage|USA|61.22|-149.90|2|North America;Honolulu|USA|21.31|-157.86|1|Oceania;'+
  'Ulaanbaatar|Mongolia|47.89|106.91|4|Asia;Kathmandu|Nepal|27.72|85.32|3|Asia;Tashkent|Uzbekistan|41.30|69.24|4|Asia;Almaty|Kazakhstan|43.24|76.89|3|Asia;'+
  'Dhaka|Bangladesh|23.81|90.41|3|Asia;Colombo|Sri Lanka|6.93|79.86|3|Asia;Kabul|Afghanistan|34.56|69.21|3|Asia;Baku|Azerbaijan|40.41|49.87|4|Asia;'+
  'Tbilisi|Georgia|41.72|44.78|4|Asia;Baghdad|Iraq|33.31|44.36|2|Asia;Muscat|Oman|23.59|58.41|4|Asia;Khartoum|Sudan|15.50|32.56|4|Africa;'+
  'Dakar|Senegal|14.72|-17.47|3|Africa;Accra|Ghana|5.60|-0.19|3|Africa;Kinshasa|DR Congo|-4.44|15.27|4|Africa;Luanda|Angola|-8.84|13.23|4|Africa;'+
  'Antananarivo|Madagascar|-18.88|47.51|4|Africa;Dar es Salaam|Tanzania|-6.79|39.21|4|Africa;Lusaka|Zambia|-15.39|28.32|4|Africa;'+
  'Windhoek|Namibia|-22.56|17.08|4|Africa;Tunis|Tunisia|36.81|10.18|3|Africa;Timbuktu|Mali|16.77|-3.01|4|Africa;La Paz|Bolivia|-16.50|-68.15|4|South America;'+
  'Quito|Ecuador|-0.18|-78.47|3|South America;Caracas|Venezuela|10.48|-66.90|3|South America;Montevideo|Uruguay|-34.90|-56.16|3|South America;'+
  'Asunción|Paraguay|-25.26|-57.58|4|South America;Manaus|Brazil|-3.12|-60.02|3|South America;Panama City|Panama|8.98|-79.52|3|North America;'+
  'Guatemala City|Guatemala|14.63|-90.51|4|North America;Winnipeg|Canada|49.90|-97.14|3|North America;Denver|USA|39.74|-104.99|3|North America;'+
  'Perth|Australia|-31.95|115.86|3|Oceania;Darwin|Australia|-12.46|130.84|3|Oceania;Port Moresby|Papua New Guinea|-9.44|147.18|4|Oceania;'+
  'Nuuk|Greenland|64.18|-51.69|3|North America;Murmansk|Russia|68.97|33.08|4|Europe;Vladivostok|Russia|43.12|131.89|3|Asia;'+
  'Novosibirsk|Russia|55.01|82.93|4|Asia;Yakutsk|Russia|62.03|129.73|4|Asia;Bucharest|Romania|44.43|26.10|3|Europe;Kyiv|Ukraine|50.45|30.52|2|Europe;'+
  'Edinburgh|United Kingdom|55.95|-3.19|2|Europe;Marrakesh|Morocco|31.63|-8.01|3|Africa;'+
  'Washington, D.C.|USA|38.90|-77.04|0|North America;Ottawa|Canada|45.42|-75.70|1|North America;Canberra|Australia|-35.28|149.13|1|Oceania;'+
  'Brasília|Brazil|-15.79|-47.88|2|South America;Ankara|Türkiye|39.93|32.86|3|Asia;Copenhagen|Denmark|55.68|12.57|2|Europe;Brussels|Belgium|50.85|4.35|2|Europe').split(';').map(s=>{ const p=s.split('|'); return {name:p[0],country:p[1],lat:+p[2],lon:+p[3],tier:+p[4],cont:p[5]}; });

/* which of those cities are their country's capital */
const GLOBE_CAPITALS=new Set(('Paris;London;Tokyo;Cairo;Moscow;Beijing;Mexico City;Rome;Buenos Aires;Madrid;Berlin;Bangkok;Seoul;Amsterdam;Nairobi;Lima;Washington, D.C.;'+
  'Jakarta;Manila;Hanoi;Tehran;Riyadh;Athens;Stockholm;Oslo;Helsinki;Warsaw;Vienna;Lisbon;Dublin;Reykjavik;Havana;Bogotá;Santiago;Addis Ababa;Delhi;Kuala Lumpur;Ottawa;Canberra;Brasília;Ankara;Copenhagen;Brussels;'+
  'Ulaanbaatar;Kathmandu;Tashkent;Dhaka;Kabul;Baku;Tbilisi;Baghdad;Muscat;Khartoum;Dakar;Accra;Kinshasa;Luanda;Antananarivo;Lusaka;Windhoek;Tunis;Quito;Caracas;Montevideo;Asunción;Panama City;Guatemala City;Port Moresby;Bucharest;Kyiv').split(';'));

/* country outlines (globe-borders.js), unpacked once: every ring as lon/lat pairs and as points on a ball */
let GLOBE_LINES=null;
function globeLines(){
  if(GLOBE_LINES) return GLOBE_LINES;
  const D=Math.PI/180;
  return GLOBE_LINES=GLOBE_SHAPES.map(([name,rings])=>({name,rings:rings.map(r=>{
    const n=r.length/2, ll=new Float32Array(n*2), v=new Float32Array(n*3);
    for(let i=0,x=0,y=0;i<n;i++){ x+=r[i*2]; y+=r[i*2+1]; const lon=x/20, lat=y/20; ll[i*2]=lon; ll[i*2+1]=lat;
      v[i*3]=Math.cos(lat*D)*Math.sin(lon*D); v[i*3+1]=Math.sin(lat*D); v[i*3+2]=Math.cos(lat*D)*Math.cos(lon*D); }
    return {ll,v};
  })}));
}
/* the country under a spot, or null at sea. Counting every ring together leaves out holes such as Lesotho. */
function globeCountryAt(p){
  return globeLines().find(c=>{ let inside=false;
    for(const {ll} of c.rings) for(let i=0,j=ll.length-2;i<ll.length;j=i,i+=2){
      const yi=ll[i+1], yj=ll[j+1];
      if((yi>p.lat)!==(yj>p.lat) && p.lon<(ll[j]-ll[i])*(p.lat-yi)/(yj-yi)+ll[i]) inside=!inside; }
    return inside; })||null;
}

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
    const R=(58+t*14)*(1-ice)+226*ice, G=(106+t*4)*(1-ice)+233*ice, B=(50+t*6)*(1-ice)+240*ice;
    for(let u=0;u<1440;u++,k+=3){ const land=d[(v*1440+u)*4+3]/255, grid=row||col[u], r=grid?30:16, g=grid?72:52, b=grid?122:98;
      m[k]=r+(R-r)*land; m[k+1]=g+(G-g)*land; m[k+2]=b+(B-b)*land; } }
  return GLOBE_MAP=m;
}
/* The relief globe, drawn by the graphics chip: one canvas kept between rounds. sat.webp is the whole world; sat<row><col>.webp are
   eight sharper pieces, fetched only when zoomed in on them. Painted from NASA's Blue Marble (public domain) by
   scripts/gen_globe.py.
   Without WebGL 2 this is null, and the game paints globeMap() on a plain canvas instead. */
let GLOBE_GL;
function globeGL(){
  if(GLOBE_GL!==undefined) return GLOBE_GL;
  const cv=document.createElement('canvas'), gl=cv.getContext('webgl2',{alpha:true,antialias:false,depth:false}); if(!gl) return GLOBE_GL=null;
  const sh=(t,src)=>{ const o=gl.createShader(t); gl.shaderSource(o,src); gl.compileShader(o); return o; }, pr=gl.createProgram();
  gl.attachShader(pr,sh(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }'));
  gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float; uniform sampler2D t; uniform float S,R,W,tile; uniform vec4 rot,box; out vec4 o;
void main(){
  vec2 p=(gl_FragCoord.xy-S*.5)/R; float d=dot(p,p);
  if(d>1.){ if(tile>.5) discard; float a=max(0.,1.-(sqrt(d)-1.)/.05); a*=a*.55; o=vec4(vec3(.55,.78,1.)*a,a); return; }
  float z=sqrt(1.-d), y1=p.y*rot.x+z*rot.y, z1=-p.y*rot.y+z*rot.x;
  vec2 u=vec2(atan(p.x*rot.z+z1*rot.w,-p.x*rot.w+z1*rot.z)*.15915494+.5,.5-asin(clamp(y1,-1.,1.))*.31830989);
  if(tile>.5){ u=(u-box.xy)/box.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) discard; }
  /* how many map pixels fall on one screen pixel: worked out, not measured, so there is no seam at the date line */
  vec3 c=textureLod(t,u,max(0.,log2(W/(6.2831853*R*max(z,.25))))).rgb;
  float zoom=clamp((R/S-.47)/1.2,0.,1.), l=max(0.,dot(vec3(p,z),vec3(-.35,.45,.82)));
  c*=mix(.66+.42*l,1.,zoom*.8);
  c=mix(c,vec3(.55,.78,1.),pow(1.-z,3.)*.55);
  float a=min(1.,(1.-sqrt(d))*R+.5); o=vec4(c*a,a);
}`));
  gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) return GLOBE_GL=null;
  gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const U={}; ['S','R','W','tile','rot','box'].forEach(k=>U[k]=gl.getUniformLocation(pr,k));
  const tex=(src,w,h,wrap)=>{ const x=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,x); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    if(w) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,src); else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,src);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return x; };
  const G=GLOBE_GL={cv,changed:null,next:0,baseW:1440,base:tex(globeMap(),1440,720,true)}, tiles=new Map();
  const load=async name=>{ const im=new Image(); im.src='js/games/globe/'+name+'.webp'; await im.decode(); if(GLOBE_GL!==G||gl.isContextLost()) throw 0; return im; };
  const tell=()=>{ if(G.changed) G.changed(); };
  const getBase=()=>{ G.next=Infinity; load('sat').then(im=>{ const old=G.base; G.base=tex(im,0,0,true); G.baseW=im.width; gl.deleteTexture(old); tell(); }).catch(()=>{ G.next=Date.now()+5000; }); };
  /* need: the pieces on screen now. The five used most recently are kept */
  G.draw=(S,R,ca,sa,cl,sl,need)=>{
    if(G.baseW===1440&&Date.now()>G.next) getBase();
    if(cv.width!==S) cv.width=cv.height=S; gl.viewport(0,0,S,S); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.S,S); gl.uniform1f(U.R,R); gl.uniform4f(U.rot,ca,sa,cl,sl); gl.uniform1f(U.W,G.baseW); gl.uniform1f(U.tile,0);
    gl.bindTexture(gl.TEXTURE_2D,G.base); gl.drawArrays(gl.TRIANGLES,0,3);
    if(G.baseW===1440) return;
    gl.uniform1f(U.tile,1); gl.uniform1f(U.W,8192);
    for(const k of need){ let t=tiles.get(k);
      if(!t){ t={x:null}; tiles.set(k,t); load('sat'+k).then(im=>{ if(tiles.get(k)===t){ t.x=tex(im); tell(); } }).catch(()=>{ if(tiles.get(k)===t) setTimeout(()=>tiles.delete(k),4000); }); }
      else { tiles.delete(k); tiles.set(k,t); }
      if(t.x){ gl.uniform4f(U.box,+k[1]/4,+k[0]/2,.25,.5); gl.bindTexture(gl.TEXTURE_2D,t.x); gl.drawArrays(gl.TRIANGLES,0,3); } }
    for(const [k,t] of tiles){ if(tiles.size<=5) break; if(need.has(k)) continue; tiles.delete(k); if(t.x) gl.deleteTexture(t.x); }
  };
  cv.addEventListener('webglcontextlost',()=>{ if(GLOBE_GL===G) GLOBE_GL=undefined; tell(); });
  return G;
}
const globeKm=(a,b)=>{ const r=Math.PI/180, dl=(b.lat-a.lat)*r, dn=(b.lon-a.lon)*r;
  const h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2; return 2*6371*Math.asin(Math.min(1,Math.sqrt(h))); };

(function(){
  /* whether the country is named, the distance (km) for full points / no points, and the ten questions:
     [kind, tiers to draw from, how many]. N country, K capital, C other city, S site, B birthplace, M film, T show.
     Easy is countries and capitals only; the rest come in level by level. */
  const CFGS=[
    {cty:1,say:1,face:1,full:900,zero:7000,mix:[['N',[0],6],['K',[0],4]]},
    {cty:1,face:1,full:700,zero:5500,mix:[['N',[1],3],['K',[1],3],['C',[0,1],2],['S',[0,1],2]]},
    {cty:1,full:450,zero:4000,mix:[['N',[2],2],['K',[2],1],['C',[2],1],['S',[2],3],['B',[1,2],2],['M',[1,2],1]]},
    {cty:0,full:300,zero:3000,mix:[['N',[3],1],['K',[3],1],['C',[2,3],1],['S',[3],3],['B',[2,3],2],['M',[2,3],1],['T',[2,3],1]]},
    {cty:0,full:200,zero:2000,mix:[['N',[4],2],['K',[4],2],['S',[4],2],['B',[4],2],['M',[4],1],['T',[4],1]]}];
  /* where Easy and Medium turn the globe before you start: the answer's continent, lat then lon */
  const FACE={Europe:[50,15],Asia:[30,90],Africa:[5,20],'North America':[40,-100],'South America':[-20,-60],Oceania:[-25,140]};
  /* names shared by more than one well-known place keep their country on every tier */
  const AMBIG=new Set(['Perth','La Paz','Panama City','Santiago','San José','San Jose','Valencia','Hyderabad','Córdoba','Cordoba','Victoria','Kingston','Georgetown','Birmingham','Alexandria','Portland','London','Tripoli','San Juan','Guadalajara']);

  function dailyPick(arr,salt){
    if(typeof daily==='function') return daily(arr,1,salt)[0];
    let h=0; for(let i=0;i<salt.length;i++) h=Math.imul(h^salt.charCodeAt(i),2654435761);
    const r=()=>{ h=(h+0x6D2B79F5)|0; let t=Math.imul(h^(h>>>15),1|h); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
    const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    const d=typeof dayNo==='function'?dayNo():0;
    return a[((d%a.length)+a.length)%a.length];
  }

  const askText=Q=>Q.kind==='B'?'Where was <b>'+esc(Q.q)+'</b> born?':Q.kind==='M'?'Where is the film <b>'+esc(Q.q)+'</b> set?':
    Q.kind==='T'?'Where is the show <b>'+esc(Q.q)+'</b> set?':'Where is <b>'+esc(Q.q)+'</b>?';
  GEN.globe=function(lv,opts){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const CFG=CFGS[lvl];
    const all=GLOBE_CITIES.map(c=>({kind:GLOBE_CAPITALS.has(c.name)?'K':'C',q:c.name,name:c.name,country:c.country,cont:c.cont,lat:c.lat,lon:c.lon,tier:c.tier}))
      .concat(GLOBE_NATIONS.map(c=>({kind:'N',q:c.name,name:c.name,country:c.name,cont:c.cont,lat:c.lat,lon:c.lon,tier:c.tier})),GLOBE_PLACES);
    const picks=[], used=new Set();
    CFG.mix.forEach(([kind,tiers,n])=>{
      const pool=all.filter(c=>c.kind===kind&&tiers.includes(c.tier));
      /* today's share of each kind, then spares in case two answers are the same place */
      const order=(opts&&opts.pickRandom)?shuffle(pool):daily(pool,pool.length,'globe'+lvl+kind);
      let got=0; for(const c of order){ if(got>=n) break; if(used.has(c.name)) continue; used.add(c.name); picks.push(c); got++; }
    });
    const cities=shuffle(picks).map(c=>({kind:c.kind,q:c.q,city:c.name,country:c.country,cont:c.cont,lat:c.lat,lon:c.lon,tier:c.tier,
      view:CFG.face&&FACE[c.cont]?{lat:FACE[c.cont][0]+rnd(11)-5,lon:FACE[c.cont][1]+rnd(21)-10}:{lon:rnd(360)-180,lat:rnd(40)-20}}));
    /* the first one is also given on its own, for app versions that play just one city */
    return Object.assign({},cities[0],{v:3,cities,cty:CFG.cty,say:CFG.say||0,full:CFG.full,zero:CFG.zero});
  };

  IMPL.globe=function(el,preset){
    /* puzzles saved with the old difficulty ratings are made again */
    const data=preset&&preset.v===3&&Array.isArray(preset.cities)&&preset.cities.length?preset:GEN.globe(diffLv());
    const rounds=data.cities.map(c=>{
      const found=GLOBE_CITIES.find(x=>x.name===c.city&&x.country===c.country)||GLOBE_CITIES.find(x=>x.name===c.city);
      return {kind:c.kind||'C',q:c.q||c.city,name:c.city,country:c.country||(found?found.country:''),lat:c.lat,lon:c.lon,
        tier:c.tier!=null?c.tier:(found?found.tier:0),cont:c.cont||(found?found.cont:'the world'),view:c.view};
    });
    const CFG={
      cty:data.cty!=null?data.cty:1,
      say:data.say||0,
      full:data.full!=null?data.full:400,
      zero:data.zero!=null?data.zero:3500
    };
    const R5=rounds.length;
    const startView=v=>v?{lon:+v.lon||0,lat:+v.lat||0}:{lon:rnd(360)-180,lat:rnd(40)-20};
    const per=100/R5, D=Math.PI/180;
    let ri=0, total=0, guess=null, shown=false, hinted=false,
      view=startView(rounds[0].view),
      raf=0, zoom=1, GL=null;
    const ZMAX=8; let cv, ctx, img, css=330, S=0, R=0, map=null;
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
    const turn=()=>[Math.cos(view.lat*D),Math.sin(view.lat*D),Math.cos(view.lon*D),Math.sin(view.lon*D)];
    function render(coarse){
      raf=0; if(ses!==gSession||!cv||!cv.isConnected) return; R=S/2*.94*zoom;
      if(GL){ /* ask for the sharper pieces once the whole-world picture would look soft */
        const need=new Set(); if(R>700) for(let j=0;j<7;j++) for(let i=0;i<7;i++){ const g=unproj(S*i/6,S*j/6); if(g) need.add((g.lat<0?'1':'0')+Math.min(3,((g.lon+180)/90)|0)); }
        GL.draw(S,R,...turn(),need); ctx.clearRect(0,0,S,S);
      } else paint(coarse===true);
      marks();
    }
    /* without WebGL: coarse = 3×3 blocks, many times quicker, used while the globe is moving */
    function paint(coarse){
      const q=coarse?3:1;
      const px=img.data, ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D), cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D), K=720/Math.PI;
      for(let j=0;j<S;j+=q){ const y=-(j+q/2-S/2)/R;
        for(let i=0;i<S;i+=q){ const x=(i+q/2-S/2)/R, d=x*x+y*y, o=(j*S+i)*4;
          if(d>1){ { const a=d<1.035?(1.035-d)/.035:0; px[o]=120;px[o+1]=170;px[o+2]=255;px[o+3]=a*120; if(q>1) spread(px,o); } continue; }
          const z=Math.sqrt(1-d), z1=-y*sa+z*ca, u=(Math.atan2(x*cl+z1*sl,-x*sl+z1*cl)+Math.PI)*K, v=(Math.PI/2-Math.asin(y*ca+z*sa))*K, sh=.66+.4*Math.max(0,-.35*x+.45*y+.82*z);
          if(q>1){ const k=(Math.min(719,v|0)*1440+(u|0)%1440)*3; px[o]=map[k]*sh; px[o+1]=map[k+1]*sh; px[o+2]=map[k+2]*sh; px[o+3]=255; spread(px,o); continue; }
          /* at rest, blend the four nearest map pixels so coasts are smooth */
          const uu=u+1439.5, vv=Math.max(0,Math.min(718.999,v-.5)), u0=uu|0, v0=vv|0, fu=uu-u0, fv=vv-v0, w=v0*1440, a0=u0%1440, a1=(u0+1)%1440,
            k0=(w+a0)*3, k1=(w+a1)*3, k2=k0+4320, k3=k1+4320, f3=fu*fv, f2=fv-f3, f1=fu-f3, f0=1-fu-f2;
          for(let c=0;c<3;c++) px[o+c]=(map[k0+c]*f0+map[k1+c]*f1+map[k2+c]*f2+map[k3+c]*f3)*sh;
          px[o+3]=255;
        }
      }
      ctx.putImageData(img,0,0);
    }
    function marks(){
      const Q=rounds[ri];
      let right=null, tapped=null;
      if(shown&&guess){ /* by name first: a coastal city can fall just outside the simplified outline. Jerusalem is left unpicked, being disputed */
        right=globeLines().find(c=>c.name===Q.country)||(Q.country==='Jerusalem'?null:globeCountryAt(Q)); tapped=globeCountryAt(guess); }
      borders(right);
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
      /* names go on last, over the pins: the answer above its star, where you tapped below your pin */
      if(shown&&guess){
        const answer=Q.kind==='N'||Q.name===Q.country?Q.name:Q.name+', '+Q.country;
        if(tapped&&tapped!==right) label(guess,tapped.name,'#fff','#8A1C20',S/40);
        label(Q,answer,'#FFD43B','#3D2800',-S/6);
      }
    }
    /* every country's outline; the right one is picked out once the pin is down */
    function borders(hi){
      const ca=Math.cos(view.lat*D), sa=Math.sin(view.lat*D), cl=Math.cos(view.lon*D), sl=Math.sin(view.lon*D);
      const trace=c=>{ for(const {v} of c.rings){ let pen=false;
        for(let i=0;i<=v.length;i+=3){ const k=i%v.length, x=v[k], y=v[k+1], z=v[k+2], z1=x*sl+z*cl;
          if(y*sa+z1*ca<=0){ pen=false; continue; }
          const px=S/2+(x*cl-z*sl)*R, py=S/2-(y*ca-z1*sa)*R;
          if(pen) ctx.lineTo(px,py); else ctx.moveTo(px,py); pen=true; } } };
      ctx.lineJoin='round'; ctx.lineCap='round';
      ctx.beginPath(); globeLines().forEach(trace); ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=Math.max(1,S/520); ctx.stroke();
      if(hi){ ctx.beginPath(); trace(hi); ctx.strokeStyle='#FFD43B'; ctx.lineWidth=S/160; ctx.stroke(); }
    }
    function label(at,text,bg,ink,dy){
      const p=proj(at.lat,at.lon); if(!p.vis) return;
      const px=S/css, size=13*px; ctx.font='800 '+size+'px system-ui,sans-serif';
      const w=ctx.measureText(text).width+14*px, h=size+10*px;
      const x=Math.max(2,Math.min(S-w-2,p.x-w/2)), y=Math.max(2,Math.min(S-h-2,p.y+dy));
      ctx.fillStyle=bg; ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x,y,w,h,h/2); else ctx.rect(x,y,w,h); ctx.fill();
      ctx.fillStyle=ink; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(text,x+w/2,y+h/2+px*.5);
    }
    function spread(px,o){ const w=S*4; for(let r=0;r<3;r++) for(let c=r?0:1;c<3;c++){ const t=o+r*w+c*4; px[t]=px[o]; px[t+1]=px[o+1]; px[t+2]=px[o+2]; px[t+3]=px[o+3]; } }
    function dot(lat,lon,col,ch){
      const p=proj(lat,lon); if(!p.vis) return;
      const r=S/30; ctx.fillStyle=col; ctx.strokeStyle='#fff'; ctx.lineWidth=S/120;
      ctx.lineJoin='round'; ctx.beginPath(); ctx.arc(p.x,p.y-r*1.7,r,Math.PI*.82,Math.PI*.18); ctx.lineTo(p.x,p.y); ctx.closePath(); ctx.stroke(); ctx.fill();
      if(ch){ ctx.fillStyle='#5B3A00'; ctx.font='bold '+(r*1.3)+'px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(ch,p.x,p.y-r*1.7); }
    }
    const redraw=()=>{ if(!raf) raf=requestAnimationFrame(()=>render(true)); };
    /* smooth spin (shortest way round) and zoom to a spot */
    function spinTo(lat,lon,ms,zm){
      const a={...view}, z0=zoom, dl=((lon-a.lon+540)%360)-180, t0=performance.now(), my=++spinId;
      (function step(){ if(my!==spinId||ses!==gSession) return;
        const t=Math.min(1,(performance.now()-t0)/ms), e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
        view.lon=a.lon+dl*e; view.lat=a.lat+(lat-a.lat)*e; if(zm) zoom=z0*Math.pow(zm/z0,e); render(t<1); if(t<1) requestAnimationFrame(step); else zoomBtns(); })();
    }
    const clampView=()=>{ view.lat=Math.max(-85,Math.min(85,view.lat)); view.lon=((view.lon+540)%360+360)%360-180; };
    function zoomBtns(){ el.querySelectorAll('[data-z]').forEach(b=>{ b.disabled=b.dataset.z>0?zoom>ZMAX-.01:zoom<1.01; }); }
    /* zoom, keeping the spot under (px,py) where it is */
    function zoomAt(z,px,py){
      z=Math.max(1,Math.min(ZMAX,z)); const g=px==null?null:unproj(px,py); zoom=z; R=S/2*.94*zoom;
      if(g&&z>1) for(let k=0;k<3;k++){ const h=unproj(px,py); if(!h) break; view.lon+=((g.lon-h.lon+540)%360)-180; view.lat+=g.lat-h.lat; clampView(); }
      zoomBtns();
    }
    function pan(dx,dy){ const k=(S/css)/R/D; view.lat+=dy*k; view.lon-=dx*k/Math.max(.3,Math.cos(view.lat*D)); clampView(); }
    let spinId=0;
    function draw(msg,kind){
      pips(ri,R5); const Q=rounds[ri];
      el.innerHTML='<div class="gwrap glwrap">'+
        '<div class="glq"><small>'+(ri+1)+' of '+R5+(Q.kind==='N'?' · country':Q.kind==='K'?' · capital city':'')+'</small>'+askText(Q)+((Q.kind==='C'||Q.kind==='K')&&(CFG.cty||AMBIG.has(Q.name))&&Q.country!==Q.name?'<span>'+esc(Q.country)+'</span>':'')+(CFG.say&&Q.kind==='N'?'<span>in '+esc(Q.cont)+'</span>':'')+'</div>'+
        '<div class="glbox"><div class="glview"><canvas class="glcv" tabindex="0" role="application" aria-label="Globe. Drag or use the arrow keys to spin, plus and minus to zoom. Tap, or press Enter, to place your pin."></canvas>'+
          '<div class="glzoom"><button class="glz" data-z="1" aria-label="Zoom in">+</button><button class="glz" data-z="-1" aria-label="Zoom out">−</button></div></div></div>'+
        gMsg(msg||(guess?'Tap again to move your pin.':'Spin, pinch to zoom, then tap to place your pin.'),kind)+
        '<button class="btn primary glgo"'+(guess&&!shown?'':' disabled')+'>Drop pin</button></div>';
      cv=el.querySelector('.glcv'); const box=el.querySelector('.glbox');
      GL=globeGL(); css=Math.min(box.clientWidth||320,360,Math.max(250,innerHeight*.5));
      S=Math.round(Math.min(GL?1080:660,css*Math.min(GL?3:2,window.devicePixelRatio||1))/6)*6; /* a multiple of 3, so 3×3 blocks fit */
      const vw=el.querySelector('.glview'); vw.style.width=vw.style.height=css+'px'; cv.width=cv.height=S; ctx=cv.getContext('2d');
      if(GL){ GL.cv.className='glrelief'; GL.cv.setAttribute('aria-hidden','true'); vw.prepend(GL.cv); GL.changed=()=>{ if(ses===gSession&&cv.isConnected){ if(!globeGL()||globeGL()!==GL) draw(); else redraw(); } }; }
      else { img=ctx.createImageData(S,S); map=globeMap(); }
      zoom=1; R=S/2*.94; render(); zoomBtns(); bind();
    }
    function bind(){
      const on=new Map(); let moved=false, vx=0, vy=0, at=0, travel=0, pinch=null;
      const mid=()=>{ const p=[...on.values()], r=cv.getBoundingClientRect(), s=S/r.width; return {x:(p[0][0]+p[1][0])/2,y:(p[0][1]+p[1][1])/2,d:Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])||1,l:r.left,t:r.top,s}; };
      cv.onpointerdown=e=>{ if(gPaused||e.button>0||on.size>1) return; if(!on.size){ moved=false; travel=0; } spinId++; vx=vy=0; at=performance.now();
        on.set(e.pointerId,[e.clientX,e.clientY]); if(on.size===2){ moved=true; pinch=mid(); } try{ cv.setPointerCapture(e.pointerId); }catch(_){} };
      cv.onpointermove=e=>{ const p=on.get(e.pointerId); if(!p||gPaused) return; const dx=e.clientX-p[0], dy=e.clientY-p[1];
        if(on.size===2){ on.set(e.pointerId,[e.clientX,e.clientY]); const m=mid(); pan(m.x-pinch.x,m.y-pinch.y); zoomAt(zoom*m.d/pinch.d,(m.x-m.l)*m.s,(m.y-m.t)*m.s); pinch=m; redraw(); return; }
        if(!moved){ travel=Math.hypot(dx,dy); if(travel<6) return; moved=true; }
        on.set(e.pointerId,[e.clientX,e.clientY]); pan(dx,dy); const now=performance.now(), dt=Math.max(1,now-at); at=now; vx=vx*.6+dx/dt*.4; vy=vy*.6+dy/dt*.4; redraw(); };
      cv.onpointerup=e=>{ if(!on.delete(e.pointerId)) return; if(on.size){ vx=vy=0; return; }
        if(moved){ if(performance.now()-at>80) vx=vy=0; fling(vx,vy); return; } if(shown||gPaused) return;
        const r=cv.getBoundingClientRect(), s=S/r.width; place(unproj((e.clientX-r.left)*s,(e.clientY-r.top)*s)); };
      cv.onpointercancel=cv.onlostpointercapture=e=>{ if(on.delete(e.pointerId)){ moved=true; if(!on.size) rest(); } };
      cv.onwheel=e=>{ e.preventDefault(); if(gPaused) return; spinId++; const r=cv.getBoundingClientRect(), s=S/r.width, d=e.deltaY*(e.deltaMode===1?20:1);
        zoomAt(zoom*Math.exp(-Math.max(-400,Math.min(400,d))*(e.ctrlKey?.01:.003)),(e.clientX-r.left)*s,(e.clientY-r.top)*s); redraw(); if(!GL) gLater(rest,200); };
      cv.onkeydown=e=>{ if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return; const a={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]}[e.key];
        if(a){ spinId++; pan(...a); } else if(e.key==='+'||e.key==='=') zoomAt(zoom*1.4); else if(e.key==='-') zoomAt(zoom/1.4); else if(e.key==='Enter'&&!shown) place({...view}); else return;
        e.preventDefault(); e.stopPropagation(); render(); };
    }
    const rest=()=>{ if(!GL){ cancelAnimationFrame(raf); render(); } };
    /* the globe keeps turning a little after a quick swipe */
    function fling(vx,vy){
      if(Math.hypot(vx,vy)<.15||reducedMotion()){ rest(); return; }
      const cap=Math.min(1,1.2/Math.hypot(vx,vy)), my=++spinId; let t0=performance.now(); vx*=cap; vy*=cap;
      requestAnimationFrame(function step(){ if(my!==spinId||ses!==gSession) return; if(gPaused){ rest(); return; } const t=performance.now(), dt=Math.min(50,t-t0); t0=t;
        pan(vx*dt,vy*dt); const f=Math.exp(-dt/180); vx*=f; vy*=f; if(Math.hypot(vx,vy)<.02){ rest(); if(GL) render(); return; } render(true); requestAnimationFrame(step); });
    }
    function place(g){
      if(!g||shown) return; guess={lat:g.lat,lon:g.lon}; sfx('tap'); render();
      const b=el.querySelector('.glgo'); if(b) b.disabled=false;
      const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg'; m.innerHTML='<span class="a-fade">Happy? Tap <b>Drop pin</b>. Or tap again to move it.</span>'; }
    }
    function drop(){
      if(!guess||shown) return; shown=true; const Q=rounds[ri];
      let km=Math.round(globeKm(guess,Q));
      /* a country counts as hit anywhere inside it; outside, it is how far you are from its edge */
      if(Q.kind==='N'){
        const c=globeLines().find(x=>x.name===Q.name), at=globeCountryAt(guess);
        if(c&&at===c) km=0;
        else if(c) for(const {ll} of c.rings) for(let i=0;i<ll.length;i+=2) km=Math.min(km,Math.round(globeKm(guess,{lon:ll[i],lat:ll[i+1]})));
      }
      let f=Math.max(0,Math.min(1,(CFG.zero-km)/(CFG.zero-CFG.full))); if(hinted) f*=.75;
      const pts=per*f; total+=pts;
      sfx(f>.5?'good':f>0?'tap':'bad');
      const b=el.querySelector('.glgo'); if(b) b.disabled=true;
      const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg '+(f>.5?'ok':f>0?'':'bad'); m.innerHTML='<span class="a-fade">'+(km<=CFG.full?'Spot on! ':'')+(Q.kind==='N'?esc(Q.name)+' · ':esc(Q.name+', '+Q.country)+' · ')+km.toLocaleString()+' km away</span>'; }
      /* swing round and zoom so both pins fill the view */
      const mid=unprojMid(guess,Q), half=Math.sin(Math.min(90,globeKm(guess,Q)/111.2/2)*D); spinTo(mid.lat,mid.lon,700,Math.max(1,Math.min(4,.6/(half||.01))));
      gLater(()=>stageClear(km<=CFG.full?'✓ Spot on':km.toLocaleString()+' km',gPts(pts),()=>{
        ri++; guess=null; shown=false; hinted=false;
        if(ri<R5){ view=startView(rounds[ri].view); draw(); } else showResult(Math.round(total)); }),1700);
    }
    function unprojMid(a,b){
      const va=[Math.cos(a.lat*D)*Math.cos(a.lon*D),Math.cos(a.lat*D)*Math.sin(a.lon*D),Math.sin(a.lat*D)];
      const vb=[Math.cos(b.lat*D)*Math.cos(b.lon*D),Math.cos(b.lat*D)*Math.sin(b.lon*D),Math.sin(b.lat*D)];
      const v=[va[0]+vb[0],va[1]+vb[1],va[2]+vb[2]], l=Math.hypot(...v)||1;
      return {lat:Math.max(-70,Math.min(70,Math.asin(v[2]/l)/D)),lon:Math.atan2(v[1],v[0])/D};
    }
    el.onclick=e=>{ if(e.target.closest('.glgo')) drop(); const z=e.target.closest('.glz'); if(z&&!shown) spinTo(view.lat,view.lon,220,Math.max(1,Math.min(ZMAX,zoom*(z.dataset.z>0?1.7:1/1.7)))); };
    gSolve(()=>({a:rounds.map((Q,i)=>(i+1)+'. '+(Q.q===Q.name?Q.q:Q.q+': '+Q.name)+(Q.country!==Q.name?', '+Q.country:'')),
      s:rounds.map((Q,i)=>(i+1)+'. '+Q.q+': first turn the globe to '+Q.cont+(Q.country!==Q.name?', then find '+Q.country:', then find its outline'))}));
    gHint(()=>{
      if(shown) return null; const Q=rounds[ri];
      if(hinted) return 'It is in '+Q.cont+'.';
      return ()=>{ hinted=true; spinTo(Q.lat+(rnd(21)-10),Q.lon+(rnd(31)-15),800,1.3); hintShow(el,'It is in '+Q.cont+'. The globe is facing the right part of the world.'); };
    });
    draw();
  };
})();
