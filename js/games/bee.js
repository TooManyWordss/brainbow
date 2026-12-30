'use strict';
/* Bee Line — one flight through the honeycomb: visit every open cell once, calling at the flowers in order. */
(function(){
  /* w x h cells, wax = sealed cells, fl = flowers */
  const CFGS=[{w:4,h:4,wax:1,fl:4},{w:5,h:5,wax:2,fl:5},{w:5,h:7,wax:3,fl:7},{w:6,h:8,wax:4,fl:9},{w:7,h:9,wax:6,fl:12}];
  /* the six neighbours, odd rows shifted right: left, right, up-left, up-right, down-left, down-right */
  const step=(i,d,w,h)=>{ const r=(i/w)|0, c=i%w, o=r&1, [a,b]=[[0,-1],[0,1],[-1,o-1],[-1,o],[1,o-1],[1,o]][d], y=r+a, x=c+b; return y<0||x<0||y>=h||x>=w?-1:y*w+x; };
  const near=(i,w,h)=>[0,1,2,3,4,5].map(d=>step(i,d,w,h)).filter(x=>x>=0);

  GEN.bee=function(lv){
    const {w,h,wax,fl}=CFGS[typeof lv==='number'?lv:diffLv()], N=w*h;
    /* begin with a plain back-and-forth route and keep re-tying its ends until it wanders */
    let p=Array.from({length:N},(_,i)=>{ const r=(i/w)|0; return r&1?r*w+w-1-i%w:i; });
    for(let t=0;t<N*30;t++){ if(rnd(2)) p.reverse(); const end=p[N-1], j=pick(near(end,w,h).filter(x=>x!==p[N-2])), k=p.indexOf(j); p=p.slice(0,k+1).concat(p.slice(k+1).reverse()); }
    /* the first and last few cells of the route are sealed with wax, so what is left is still one route */
    const cut=rnd(wax+1), sealed=p.slice(0,cut).concat(p.slice(N-(wax-cut))), sol=p.slice(cut,N-(wax-cut)), M=sol.length;
    /* one flower somewhere in each equal stretch, the first at the start and the last at the end */
    const at=Array.from({length:fl},(_,k)=>k===0?0:k===fl-1?M-1:Math.min(M-2,Math.max(1,Math.round(k*(M-1)/(fl-1))+rnd(3)-1)));
    return {w,h,wax:sealed.sort((a,b)=>a-b),flowers:at.map(k=>sol[k]),sol};
  };

  const PET=['#E5487A','#8E5BE0','#2F86E8','#E2631A','#1E9E7A','#C2379F'];
  const petal=(x,y,k)=>'<g transform="translate('+x+' '+y+')">'+[0,72,144,216,288].map(a=>'<circle cx="0" cy="-7.2" r="5.6" transform="rotate('+a+')" fill="'+PET[k%PET.length]+'"/>').join('')+'<circle r="7.8" fill="#fff"/><text y="3.7" text-anchor="middle">'+(k+1)+'</text></g>';
  IMPL.bee=function(el,preset){
    const P=preset||GEN.bee(diffLv()), {w,h,sol}=P, N=w*h, total=sol.length, wax=new Set(P.wax), F=P.flowers, order=new Map(F.map((i,k)=>[i,k]));
    const R=20, HW=R*Math.sqrt(3), W=(w+(h>1?.5:0))*HW+4, H=(h-1)*R*1.5+R*2+4;
    const X=i=>+(2+HW/2+(i%w)*HW+(((i/w)|0)&1?HW/2:0)).toFixed(2), Y=i=>2+R+((i/w)|0)*R*1.5;
    const hex=i=>[30,90,150,210,270,330].map(a=>(X(i)+Math.cos(a*Math.PI/180)*(R-1.2)).toFixed(1)+','+(Y(i)+Math.sin(a*Math.PI/180)*(R-1.2)).toFixed(1)).join(' ');
    let path=[F[0]], hints=0, busy=false;
    pips(0,1);
    el.innerHTML='<div class="gwrap"><div class="ppbar"><span>Cells <b class="num" id="bec"></b> / '+total+'</span><span>Next flower <b class="num" id="ben"></b></span></div>'+
      '<svg class="beb" style="--ar:'+(W/H).toFixed(4)+'" viewBox="0 0 '+W.toFixed(1)+' '+H+'" tabindex="0" role="application" aria-label="Honeycomb. Left and right arrows fly sideways; Q, W, Z and X fly diagonally; Backspace goes back">'+
      Array.from({length:N},(_,i)=>'<polygon data-i="'+i+'" class="bex'+(wax.has(i)?' wax':'')+'" points="'+hex(i)+'"/>').join('')+
      '<polyline class="bet"/>'+F.map((i,k)=>petal(X(i),Y(i),k)).join('')+
      '<g class="bee"><ellipse cx="-4" cy="-8" rx="4.5" ry="6.5" fill="#fff" opacity=".9"/><ellipse cx="4" cy="-8" rx="4.5" ry="6.5" fill="#fff" opacity=".9"/><ellipse rx="10" ry="7" fill="#FFD43B" stroke="#2B2140" stroke-width="2"/><path d="M-3-6V6M2-6V6" stroke="#2B2140" stroke-width="3"/><circle cx="6.5" cy="-1.5" r="1.3" fill="#2B2140"/></g></svg>'+
      '<div id="bem"></div><div id="bea"></div></div>';
    const svg=el.querySelector('.beb'), hexes=[...svg.querySelectorAll('.bex')], line=svg.querySelector('.bet'), bee=svg.querySelector('.bee'), cEl=$('#bec'), nEl=$('#ben'), mEl=$('#bem'), aEl=$('#bea');
    const next=()=>path.reduce((a,i)=>a+(order.has(i)?1:0),0);
    function draw(msg,kind){
      const on=new Set(path), head=path[path.length-1], nx=next();
      hexes.forEach((p,i)=>{ p.classList.toggle('on',on.has(i)); p.classList.toggle('next',nx<F.length&&i===F[nx]); p.classList.remove('hintglow'); });
      line.setAttribute('points',path.map(i=>X(i)+','+Y(i)).join(' ')); bee.setAttribute('transform','translate('+X(head)+' '+(Y(head)-(order.has(head)?15:0))+')');
      cEl.textContent=path.length; nEl.textContent=nx<F.length?nx+1:'✓'; mEl.innerHTML=gMsg(msg,kind);
      aEl.innerHTML=gBar([['undo','Back',path.length<2||busy],['reset','Clear',path.length<2||busy]]);
    }
    /* try to fly to a cell: true if the path changed */
    function fly(i){
      if(busy||i<0||wax.has(i)) return false;
      const k=path.indexOf(i);
      if(k>=0){ if(k===path.length-1) return false; path.length=k+1; draw(); return true; } /* back along the trail */
      if(!near(path[path.length-1],w,h).includes(i)) return false;
      if(order.has(i)){
        const f=order.get(i), nx=next();
        if(f!==nx){ draw('Flower '+(nx+1)+' comes first','bad'); return false; }
        if(f===F.length-1&&path.length<total-1){ draw('Fill every cell before the last flower','bad'); return false; }
      }
      path.push(i); if(!won()) draw(); return true;
    }
    function won(){
      if(path.length<total) return false;
      busy=true; draw('Home with the honey!','ok'); sfx('good');
      gLater(()=>stageClear('✓ Comb filled',total+' cells · '+F.length+' flowers',()=>showResult(Math.max(30,100-hints*8))),700); return true;
    }
    const cellIn=(m,x,y)=>{ const a=m.a*x+m.c*y+m.e, b=m.b*x+m.d*y+m.f; let best=-1, bd=(R*.86)**2; for(let i=0;i<N;i++){ const d=(X(i)-a)**2+(Y(i)-b)**2; if(d<bd){ bd=d; best=i; } } return best; };
    el.onpointerdown=e=>{
      if(busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.beb')) return;
      const ctm=svg.getScreenCTM(); if(!ctm) return;
      const m=ctm.inverse(), ses=gSession; let px=e.clientX, py=e.clientY, last=cellIn(m,px,py), moved=false;
      holdPointer(el,e.pointerId); if(fly(last)) sfx('tap');
      const end=()=>{ untrack(); gestureStop=null; releasePointer(el,e.pointerId); if(ses===gSession&&moved) swallowClick(); };
      const untrack=trackPointer(e.pointerId,ev=>{
        if(ses!==gSession||gPaused||busy) return end();
        ev.preventDefault();
        const k=Math.max(1,Math.ceil(Math.hypot(ev.clientX-px,ev.clientY-py)/6)); /* walk the stroke so a fast sweep skips no cell */
        for(let t=1;t<=k&&!busy;t++){ const i=cellIn(m,px+(ev.clientX-px)*t/k,py+(ev.clientY-py)*t/k); if(i>=0&&i!==last){ last=i; moved=true; if(fly(i)) sfx('tap'); } }
        px=ev.clientX; py=ev.clientY;
      },end,end);
      gestureStop=end;
    };
    function back(all){ if(path.length<2||busy||gPaused) return; path.length=all?1:path.length-1; sfx('tap'); draw(); }
    el.onclick=e=>{ const b=e.target.closest('[data-r]'); if(b&&!b.disabled) back(b.dataset.r==='reset'); };
    gOn(document,'keydown',e=>{
      if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key==='Backspace'){ e.preventDefault(); back(); return; }
      const d={ArrowLeft:0,ArrowRight:1,q:2,w:3,z:4,x:5}[e.key.length===1?e.key.toLowerCase():e.key]; if(d===undefined) return;
      e.preventDefault(); if(fly(step(path[path.length-1],d,w,h))) sfx('tap');
    });
    gSolve(()=>{ const at=new Map(sol.map((i,k)=>[i,k])), rows=Array.from({length:h},(_,r)=>Array.from({length:w},(_,c)=>{ const i=r*w+c; return at.has(i)?[String(at.get(i)+1),F.includes(i)?'#D98A00':'']:null; }));
      return {a:['Fly the cells in number order. Gold cells are the flowers.',{g:rows,hex:true}],s:F.slice(1).map((f,k)=>'From flower '+(k+1)+' to flower '+(k+2)+': cells '+(at.get(F[k])+1)+' to '+(at.get(f)+1))}; });
    gHint(()=>{
      if(busy) return null;
      return ()=>{ hints++; let k=0; while(k<path.length&&path[k]===sol[k]) k++;
        const undone=k<path.length, to=Math.min(total,k+3); path=sol.slice(0,to);
        if(!won()){ sfx('good'); draw(); hintShow(el,undone?'Back to a route that works, then on a little.':'The next few cells are filled.'); path.slice(k).forEach(i=>hexes[i].classList.add('hintglow')); } };
    });
    draw('Drag the bee through every cell');
  };
})();
