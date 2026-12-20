'use strict';
/* Turn It — which shape is the same piece just turned around? The others are mirror images (flipped), which no turning can make. */
IMPL.rotate=function(el){
  /* rounds, cells per shape, answer choices, seconds per round (0 = untimed) */
  const CFG=byDiff([{r:5,k:4,o:3,sec:0},{r:6,k:5,o:3,sec:0},{r:6,k:5,o:4,sec:0},{r:7,k:6,o:4,sec:15},{r:7,k:7,o:5,sec:11}]);
  const norm=cs=>{ const mx=Math.min(...cs.map(c=>c[0])), my=Math.min(...cs.map(c=>c[1])); return cs.map(c=>[c[0]-mx,c[1]-my]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]); };
  const key=cs=>norm(cs).map(c=>c.join(',')).join(';');
  const rot=cs=>cs.map(([x,y])=>[y,-x]);
  const flip=cs=>cs.map(([x,y])=>[-x,y]);
  const rots=cs=>{ const out=[cs]; for(let i=0;i<3;i++) out.push(rot(out[out.length-1])); return out.map(norm); };
  const rotKey=cs=>rots(cs).map(key).sort()[0];
  const freeKey=cs=>rots(cs).concat(rots(flip(cs))).map(key).sort()[0];
  /* deterministic verified chiral non-half-turn-symmetric fallbacks per cell count */
  const FALLBACKS={
    4:[
      [[0,0],[0,1],[0,2],[1,2]]
    ],
    5:[
      [[1,0],[2,0],[0,1],[1,1],[1,2]],
      [[0,0],[0,1],[0,2],[0,3],[1,3]],
      [[1,0],[1,1],[0,1],[0,2],[0,3]],
      [[0,0],[1,0],[0,1],[1,1],[0,2]],
      [[0,0],[0,1],[1,1],[0,2],[0,3]]
    ],
    6:[
      [[0,0],[0,1],[0,2],[0,3],[0,4],[1,4]],
      [[0,0],[1,0],[0,1],[1,1],[0,2],[0,3]],
      [[0,0],[0,1],[1,1],[0,2],[0,3],[0,4]],
      [[1,0],[2,0],[0,1],[1,1],[1,2],[1,3]],
      [[1,0],[1,1],[0,1],[0,2],[0,3],[0,4]],
      [[0,0],[1,0],[1,1],[1,2],[2,2],[0,2]],
      [[0,0],[1,0],[0,1],[0,2],[1,2],[1,3]]
    ],
    7:[
      [[0,0],[0,1],[0,2],[0,3],[0,4],[0,5],[1,5]],
      [[0,0],[1,0],[0,1],[1,1],[0,2],[0,3],[0,4]],
      [[0,0],[0,1],[1,1],[0,2],[0,3],[0,4],[0,5]],
      [[1,0],[2,0],[0,1],[1,1],[1,2],[1,3],[1,4]],
      [[1,0],[1,1],[0,1],[0,2],[0,3],[0,4],[0,5]],
      [[0,0],[1,0],[0,1],[1,1],[1,2],[2,2],[2,3]],
      [[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[0,2]]
    ]
  };
  function isValidPoly(cs){
    const R=rots(cs).map(key), M=rots(flip(cs)).map(key);
    /* must look different from its own mirror image and change under a half-turn */
    return !M.some(m=>R.includes(m)) && R[2]!==R[0];
  }
  function poly(k,usedFree,usedRot){
    const maxTries=240, maxGrow=k*20;
    let firstValid=null, firstRotUnique=null;
    for(let attempt=0;attempt<maxTries;attempt++){
      const cs=[[0,0]], has=new Set(['0,0']);
      for(let g=0;g<maxGrow&&cs.length<k;g++){
        const [x,y]=pick(cs), d=pick([[1,0],[-1,0],[0,1],[0,-1]]), n=[x+d[0],y+d[1]], nk=n[0]+','+n[1];
        if(has.has(nk)) continue;
        has.add(nk); cs.push(n);
      }
      if(cs.length<k||!isValidPoly(cs)) continue;
      const fk=freeKey(cs), rk=rotKey(cs);
      if(!usedFree.has(fk)){ usedFree.add(fk); usedRot.add(rk); return cs; }
      if(!firstRotUnique&&!usedRot.has(rk)) firstRotUnique=cs;
      if(!firstValid) firstValid=cs;
    }
    const fb=shuffle(FALLBACKS[k]||FALLBACKS[5]);
    for(const f of fb){
      const fk=freeKey(f), rk=rotKey(f);
      if(!usedFree.has(fk)){ usedFree.add(fk); usedRot.add(rk); return f; }
    }
    if(firstRotUnique){ usedRot.add(rotKey(firstRotUnique)); return firstRotUnique; }
    for(const f of fb){
      const mir=flip(f);
      if(!usedRot.has(rotKey(f))){ usedRot.add(rotKey(f)); return f; }
      if(!usedRot.has(rotKey(mir))){ usedRot.add(rotKey(mir)); return mir; }
    }
    const fallback=firstValid||fb[0];
    usedFree.add(freeKey(fallback)); usedRot.add(rotKey(fallback));
    return fallback;
  }
  const usedFree=new Set(), usedRot=new Set();
  const rounds=Array.from({length:CFG.r},(_,idx)=>{
    /* Easy mode mixes 4-cell (round 1) and 5-cell shapes so every round has a distinct silhouette */
    const k=(CFG.k===4&&idx>0)?5:CFG.k;
    const base=poly(k,usedFree,usedRot), R=rots(base), M=rots(flip(base));
    const ans=R[1+rnd(3)], wrong=shuffle([...new Map(M.map(m=>[key(m),m])).values()]).slice(0,CFG.o-1);
    const opts=shuffle([{cs:ans,ok:true}].concat(wrong.map(cs=>({cs,ok:false}))));
    return {base:R[0],opts}; });
  let ri=0,total=0,busy=false,picked=null,tok=0,hint=false,canSkip=false,advT=null,skipT=null;
  const per=100/CFG.r;
  function shapeHTML(cs,cls){
    const n=norm(cs), w=Math.max(...n.map(c=>c[0]))+1, h=Math.max(...n.map(c=>c[1]))+1, S=Math.max(w,h);
    const ox=Math.floor((S-w)/2), oy=Math.floor((S-h)/2);
    const set=new Set(n.map(c=>(c[0]+ox)+','+(c[1]+oy)));
    let s='<span class="shp '+(cls||'')+'" style="grid-template-columns:repeat('+S+',1fr)">';
    for(let y=0;y<S;y++) for(let x=0;x<S;x++) s+='<i class="'+(set.has(x+','+y)?'on':'')+'"></i>'; return s+'</span>';
  }
  function draw(){
    const Q=rounds[ri], n=Q.opts.length;
    pips(ri,rounds.length);
    const optCls='shpopts'+(n===5?' n5':n===4?' n4':'');
    const optSty=n===5?'':' style="grid-template-columns:repeat('+(n===4?2:n)+',1fr)"';
    el.innerHTML='<div class="gwrap">'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s"></i></div>':'')+
      '<div class="card shpbase">'+shapeHTML(Q.base,'big')+'</div>'+
      '<div class="'+optCls+'"'+optSty+'>'+Q.opts.map((o,i)=>
        '<button class="tac shpopt" data-i="'+i+'" aria-label="Choice '+(i+1)+'">'+shapeHTML(o.cs)+'</button>').join('')+'</div>'+
      gMsg('')+'</div>';
  }
  function begin(){ draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose(-1); },CFG.sec*1000); }
  function advance(){
    if(!busy) return;
    gCancel(advT); gCancel(skipT); advT=null; skipT=null;
    canSkip=false; ri++; picked=null; busy=false; hint=false;
    if(ri<rounds.length) begin(); else showResult(Math.round(total));
  }
  function choose(i){
    if(busy||gPaused) return;
    busy=true; tok++; picked=i; canSkip=false;
    const Q=rounds[ri], ok=i>=0&&Q.opts[i].ok;
    const bar=el.querySelector('.moodclock i');
    if(bar) bar.style.animationPlayState='paused';
    el.querySelectorAll('.shpopt').forEach(b=>{
      const idx=+b.dataset.i;
      if(Q.opts[idx].ok) b.classList.add('good');
      else if(idx===i) b.classList.add('bad','shake');
    });
    const m=el.querySelector('.gmsg');
    if(m){
      if(i===-1){ m.className='gmsg bad'; m.innerHTML='<span class="a-fade">Out of time</span>'; }
      else if(!ok){ m.className='gmsg bad'; m.innerHTML='<span class="a-fade">That one is flipped</span>'; }
    }
    if(ok){ total+=hint?per*.5:per; sfx('good'); }
    else {
      sfx('bad');
      const wrap=el.querySelector('.gwrap');
      if(wrap) wrap.classList.add('busy');
      skipT=gLater(()=>{ canSkip=true; },180);
    }
    advT=gLater(advance,ok?350:950);
  }
  el.onpointerdown=e=>{
    if(e.button>0||gPaused) return;
    if(busy){ if(canSkip){ e.preventDefault(); advance(); } return; }
    const b=e.target.closest('.shpopt');
    if(b&&!b.disabled){ e.preventDefault(); choose(+b.dataset.i); }
  };
  el.onclick=e=>{
    if(e.detail!==0||gPaused) return;
    if(busy){ if(canSkip) advance(); return; }
    const b=e.target.closest('.shpopt');
    if(b&&!b.disabled) choose(+b.dataset.i);
  };
  function onKey(e){
    if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
    if(busy){
      if(canSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
      return;
    }
    if(/^[1-5]$/.test(e.key)){
      const idx=+e.key-1;
      if(idx<rounds[ri].opts.length){
        const btn=el.querySelector('.shpopt[data-i="'+idx+'"]');
        if(btn&&!btn.disabled){ e.preventDefault(); choose(idx); }
      }
    }
  }
  gOn(document,'keydown',onKey);
  gHint(()=>{
    if(busy) return null;
    if(hint) return 'Flipped pieces already ruled out';
    const Q=rounds[ri], bad=Q.opts.map((o,i)=>o.ok?-1:i).filter(i=>i>=0);
    if(bad.length<2) return null;
    return ()=>{ hint=true; const out=bad.slice(0,bad.length-1); out.forEach(i=>{ const b=el.querySelector('.shpopt[data-i="'+i+'"]'); if(b) b.disabled=true; }); hintShow(el,'Ruled out '+out.length+' flipped piece'+(out.length>1?'s':'')); };
  });
  begin();
};
