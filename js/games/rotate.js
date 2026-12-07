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
  function poly(k){
    for(;;){ const cs=[[0,0]], has=new Set(['0,0']);
      while(cs.length<k){ const [x,y]=pick(cs), d=pick([[1,0],[-1,0],[0,1],[0,-1]]), n=[x+d[0],y+d[1]]; if(has.has(n+'')) continue; has.add(n+''); cs.push(n); }
      /* must look different from its own mirror image, or the question has no answer */
      const R=rots(cs).map(key), M=rots(flip(cs)).map(key); if(M.some(m=>R.includes(m))) continue;
      return cs; }
  }
  const rounds=Array.from({length:CFG.r},()=>{
    const base=poly(CFG.k), R=rots(base), M=rots(flip(base));
    const ans=R[1+rnd(3)], wrong=shuffle([...new Map(M.map(m=>[key(m),m])).values()]).slice(0,CFG.o-1);
    const opts=shuffle([{cs:ans,ok:true}].concat(wrong.map(cs=>({cs,ok:false}))));
    return {base:R[0],opts}; });
  let ri=0,total=0,busy=false,picked=null,tok=0,hint=false;
  const per=100/CFG.r;
  function shapeHTML(cs,cls){ const n=norm(cs), w=Math.max(...n.map(c=>c[0]))+1, h=Math.max(...n.map(c=>c[1]))+1, S=Math.max(w,h);
    const set=new Set(n.map(c=>c.join(',')));
    let s='<span class="shp '+(cls||'')+'" style="grid-template-columns:repeat('+S+',1fr)">';
    for(let y=0;y<S;y++) for(let x=0;x<S;x++) s+='<i class="'+(set.has(x+','+y)?'on':'')+'"></i>'; return s+'</span>'; }
  function draw(){
    const Q=rounds[ri];
    el.innerHTML='<div class="gwrap"><div class="gstatus">'+pips(ri,CFG.r)+'<span class="gstat num">'+Math.round(total)+' pts</span></div>'+
      '<div class="ghint">Which piece is this shape <b>turned</b>? The others are flipped like a mirror image.'+(CFG.sec?' '+CFG.sec+' seconds each.':'')+'</div>'+
      (CFG.sec?'<div class="prog moodclock"><i style="animation-duration:'+CFG.sec+'s'+(picked!=null?';animation-play-state:paused':'')+'"></i></div>':'')+
      '<div class="card shpbase">'+shapeHTML(Q.base,'big')+'</div>'+
      '<div class="shpopts" style="grid-template-columns:repeat('+Math.min(Q.opts.length,5)+',1fr)">'+Q.opts.map((o,i)=>{ let c=''; if(picked!=null){ if(o.ok) c=' good'; else if(i===picked) c=' bad'; }
        return '<button class="tac shpopt'+c+'" data-i="'+i+'" aria-label="Choice '+(i+1)+'">'+shapeHTML(o.cs)+'</button>'; }).join('')+'</div>'+
      gMsg(picked!=null?(picked>=0&&Q.opts[picked].ok?'Yes — that’s the same piece, turned':picked===-1?'Out of time':'That one is flipped, not turned'):'',picked!=null?(picked>=0&&Q.opts[picked].ok?'ok':'bad'):'')+gBar()+'</div>';
  }
  function begin(){ draw(); const t=++tok; if(CFG.sec) gLater(()=>{ if(t===tok&&!busy) choose(-1); },CFG.sec*1000); }
  function choose(i){ if(busy) return; busy=true; tok++; picked=i; const ok=i>=0&&rounds[ri].opts[i].ok;
    if(ok){ total+=hint?per*.5:per; sfx('good'); } else sfx('bad'); draw();
    gLater(()=>{ ri++; picked=null; busy=false; hint=false; if(ri<rounds.length) begin(); else showResult(Math.round(total)); },1300); }
  el.onclick=e=>{ const b=e.target.closest('.shpopt'); if(b) choose(+b.dataset.i); };
  gHint(()=>{ if(busy) return null; const Q=rounds[ri], bad=Q.opts.map((o,i)=>o.ok?-1:i).filter(i=>i>=0); if(bad.length<2) return null;
    return ()=>{ hint=true; const out=bad.slice(0,bad.length-1); out.forEach(i=>{ const b=el.querySelector('.shpopt[data-i="'+i+'"]'); if(b) b.disabled=true; }); hintShow(el,'Ruled out '+out.length+' flipped piece'+(out.length>1?'s':'')); }; });
  begin();
};
