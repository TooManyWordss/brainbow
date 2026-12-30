'use strict';
/* Turn It — which shape is the same piece just turned around? The others are mirror images or have one block out of place. A puzzle is a set of shapes. */
(function(){
  /* rounds, cells per shape, answer choices, how many are near misses (one block moved) rather than flips, seconds per round (0 = untimed) */
  const CFGS=[{r:5,k:8,o:4,near:2,sec:0},{r:5,k:9,o:6,near:3,sec:0},{r:6,k:11,o:6,near:3,sec:0},{r:6,k:12,o:6,near:4,sec:16},{r:6,k:13,o:6,near:4,sec:12}];
  const norm=cs=>{ const mx=Math.min(...cs.map(c=>c[0])), my=Math.min(...cs.map(c=>c[1])); return cs.map(c=>[c[0]-mx,c[1]-my]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]); };
  const key=cs=>norm(cs).map(c=>c.join(',')).join(';');
  const rot=cs=>cs.map(([x,y])=>[y,-x]);
  const flip=cs=>cs.map(([x,y])=>[-x,y]);
  const rots=cs=>{ const out=[cs]; for(let i=0;i<3;i++) out.push(rot(out[out.length-1])); return out.map(norm); };
  const rotKey=cs=>rots(cs).map(key).sort()[0];
  const freeKey=cs=>rots(cs).concat(rots(flip(cs))).map(key).sort()[0];
  const FALLBACK_5=[
    [[1,0],[2,0],[0,1],[1,1],[1,2]],
    [[0,0],[0,1],[0,2],[0,3],[1,3]],
    [[1,0],[1,1],[0,1],[0,2],[0,3]],
    [[0,0],[1,0],[0,1],[1,1],[0,2]],
    [[0,0],[0,1],[1,1],[0,2],[0,3]]
  ];
  const joined=cs=>{ const all=new Set(cs.map(c=>c+'')), s=new Set([cs[0]+'']), q=[cs[0]]; for(const [x,y] of q) [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].forEach(c=>{ if(all.has(c+'')&&!s.has(c+'')){ s.add(c+''); q.push(c); } }); return s.size===cs.length; };

  GEN.rotate=function(lv){
    const lvl=Math.max(0,Math.min(4,lv==null?diffLv():lv));
    const CFG=CFGS[lvl];
    const SPAN=CFG.k>10?6:CFG.k>6?5:4; /* longest side, so big shapes stay chunky enough to read */
    const fitsSpan=cs=>![0,1].some(a=>Math.max(...cs.map(c=>c[a]))-Math.min(...cs.map(c=>c[a]))>=SPAN);
    function isValidPoly(cs){
      if(!fitsSpan(cs)) return false;
      const R=rots(cs).map(key), M=rots(flip(cs)).map(key);
      /* must look different from its own mirror image and change under a half-turn */
      return !M.some(m=>R.includes(m)) && R[2]!==R[0];
    }
    function poly(k,usedFree,usedRot){
      const maxTries=320, maxGrow=k*24;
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
      if(firstRotUnique){ usedRot.add(rotKey(firstRotUnique)); return firstRotUnique; }
      if(firstValid){ usedFree.add(freeKey(firstValid)); usedRot.add(rotKey(firstValid)); return firstValid; }
      const fb=FALLBACK_5[usedFree.size%FALLBACK_5.length];
      usedFree.add(freeKey(fb)); usedRot.add(rotKey(fb));
      return fb;
    }
    /* the shape with one block moved somewhere else, still in one piece and not the same shape turned or flipped.
       It keeps the shape's overall size if it can, so it never stands out at a glance */
    const box=cs=>[0,1].map(a=>Math.max(...cs.map(c=>c[a]))-Math.min(...cs.map(c=>c[a]))).sort().join();
    function nearMiss(base,seen){
      const size=box(base);
      for(let t=0;t<600;t++){ const keep=base.filter((_,i,a)=>i!==(t+a.length*7)%a.length), from=pick(keep), d=pick([[1,0],[-1,0],[0,1],[0,-1]]), n=[from[0]+d[0],from[1]+d[1]];
        if(base.some(c=>c[0]===n[0]&&c[1]===n[1])) continue; const cs=keep.concat([n]); if(t<400&&box(cs)!==size||!joined(cs)||!fitsSpan(cs)) continue;
        const turned=rots(cs), all=turned.concat(rots(flip(cs))).map(key); if(all.some(k=>seen.has(k))) continue; all.forEach(k=>seen.add(k)); return pick(turned); }
      return null;
    }
    const usedFree=new Set(), usedRot=new Set();
    function round(){
      const base=poly(CFG.k,usedFree,usedRot), R=rots(base), M=rots(flip(base));
      const ans=R[1+rnd(3)], seen=new Set(R.concat(M).map(key)), near=Array.from({length:CFG.near},()=>nearMiss(base,seen)).filter(Boolean),
        wrong=shuffle([...new Map(M.map(m=>[key(m),m])).values()]).slice(0,CFG.o-1-near.length).map(cs=>({cs,ok:false,near:false})).concat(near.map(cs=>({cs,ok:false,near:true})));
      const opts=shuffle([{cs:ans,ok:true,near:false}].concat(wrong));
      return {
        base:R[0].map(c=>[c[0],c[1]]),
        opts:opts.map(o=>({cs:o.cs.map(c=>[c[0],c[1]]),ok:!!o.ok,near:!!o.near}))
      };
    }
    /* a shape with too few believable near misses is swapped for another one */
    const rounds=Array.from({length:CFG.r},()=>{ let q=round(); for(let t=0;t<20&&q.opts.length<CFG.o;t++) q=round(); return q; });
    return {k:CFG.k,sec:CFG.sec,rounds};
  };

  IMPL.rotate=function(el,preset){
    /* days saved on the server before puzzles had several shapes hold just one: those are made here instead.
       The day's seed is already set, so everyone still gets the same shapes */
    const data=preset&&Array.isArray(preset.rounds)&&preset.rounds.length?preset:GEN.rotate(diffLv());
    const rounds=data.rounds, CFG={r:rounds.length,sec:data.sec||0};
    let ri=0,total=0,busy=false,picked=null,tok=0,hint=false,canSkip=false,advT=null,skipT=null,retried=false;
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
      const optCls='shpopts'+(n===4?' n4':'');
      const optSty=' style="grid-template-columns:repeat('+(n===4?2:3)+',1fr)"';
      el.innerHTML='<div class="gwrap">'+
        (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s"></i></div>':'')+
        '<div class="card shpbase">'+shapeHTML(Q.base,'big')+'</div>'+
        '<div class="'+optCls+'"'+optSty+'>'+Q.opts.map((o,i)=>
          '<button class="tac shpopt" data-i="'+i+'" aria-label="Choice '+(i+1)+'">'+shapeHTML(o.cs)+'</button>').join('')+'</div>'+
        gMsg('Shape '+(ri+1)+' of '+rounds.length)+'</div>';
    }
    let shownAt=0;
    function begin(){ draw(); shownAt=performance.now(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose(-1); },CFG.sec*1000); }
    function advance(){
      if(!busy) return;
      gCancel(advT); gCancel(skipT); advT=null; skipT=null;
      canSkip=false; ri++; picked=null; busy=false; hint=false; retried=false;
      if(ri<rounds.length) begin(); else showResult(Math.round(total));
    }
    function choose(i){
      if(busy||gPaused) return;
      /* the first wrong pick on each shape gets one more try for fewer points (running out of time does not) */
      if(i>=0&&!rounds[ri].opts[i].ok&&!retried){ retried=true; sfx('bad');
        const b=el.querySelector('.shpopt[data-i="'+i+'"]'); if(b){ b.classList.add('bad','shake'); b.disabled=true; }
        const m=el.querySelector('.gmsg'); if(m){ m.className='gmsg bad'; m.innerHTML='<span class="a-fade">'+(rounds[ri].opts[i].near?'That one has a block out of place':'That one is flipped')+' — one more try</span>'; }
        return; }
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
        else if(!ok){ m.className='gmsg bad'; m.innerHTML='<span class="a-fade">'+(Q.opts[i].near?'That one has a block out of place':'That one is flipped')+'</span>'; }
      }
      if(ok){ total+=(retried?.4:1)*(hint?per*.5:per); sfx('good'); }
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
      if(b&&!b.disabled){ e.preventDefault(); if(performance.now()-shownAt>=250) choose(+b.dataset.i); }
    };
    el.onclick=e=>{
      if(e.detail!==0||gPaused) return;
      if(busy){ if(canSkip) advance(); return; }
      const b=e.target.closest('.shpopt');
      if(b&&!b.disabled&&performance.now()-shownAt>=250) choose(+b.dataset.i);
    };
    function onKey(e){
      if(gPaused||e.repeat||e.metaKey||e.ctrlKey||e.altKey) return;
      if(busy){
        if(canSkip&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); advance(); }
        return;
      }
      if(/^[1-6]$/.test(e.key)){
        const idx=+e.key-1;
        if(idx<rounds[ri].opts.length){
          const btn=el.querySelector('.shpopt[data-i="'+idx+'"]');
          if(btn&&!btn.disabled){ e.preventDefault(); choose(idx); }
        }
      }
    }
    gOn(document,'keydown',onKey);
    gSolve(()=>{ const board=cs=>{ const w=Math.max(...cs.map(c=>c[0]))-Math.min(...cs.map(c=>c[0]))+1, x0=Math.min(...cs.map(c=>c[0])), y0=Math.min(...cs.map(c=>c[1])), h=Math.max(...cs.map(c=>c[1]))-y0+1;
        return {g:Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>cs.some(c=>c[0]-x0===x&&c[1]-y0===y)?['','#5B2EA6']:null))}; };
      return {a:rounds.flatMap((Q,i)=>['Shape '+(i+1)+': the start shape, then the choice that is the same shape turned',board(Q.base),board(Q.opts.find(o=>o.ok).cs)]),
        s:['Pick one arm or corner of the start shape and follow where it goes as the shape turns.','Cross out mirror images: turning can never flip a shape.','Count the blocks along each side to catch a choice with one block moved.']}; });
    gHint(()=>{
      if(busy) return null;
      if(hint) return 'Wrong pieces already ruled out';
      const Q=rounds[ri], bad=Q.opts.map((o,i)=>o.ok?-1:i).filter(i=>i>=0);
      if(bad.length<2) return null;
      return ()=>{ hint=true; const out=bad.slice(0,bad.length-1); out.forEach(i=>{ const b=el.querySelector('.shpopt[data-i="'+i+'"]'); if(b) b.disabled=true; }); hintShow(el,'Ruled out '+out.length+' wrong piece'+(out.length>1?'s':'')); };
    });
    begin();
  };
})();
