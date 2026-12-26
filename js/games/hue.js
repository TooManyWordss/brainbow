'use strict';
/* Hue Crew — every row, every column and every outlined patch holds each colour exactly once. */
const HUES=[['red','#D93636','<circle cx="20" cy="20" r="7.5"/>'],['orange','#F08A24','<path d="M20 11l9.5 16h-19z"/>'],['yellow','#F7CF2E','<rect x="13" y="13" width="14" height="14" rx="1.5"/>'],
  ['green','#2F9E4C','<path d="M20 10l10 10-10 10-10-10z"/>'],['blue','#2B7BE4','<path d="M16.5 11h7v5.5H29v7h-5.5V29h-7v-5.5H11v-7h5.5z"/>'],['violet','#8447C9','<path d="M20 9.5l3.1 6.7 7.3.9-5.4 5 1.4 7.2-6.4-3.6-6.4 3.6 1.4-7.2-5.4-5 7.3-.9z"/>'],
  ['pink','#F08DB8','<path d="M20 29.5C8 21.5 11 11.5 16 11.5q3 0 4 3 1-3 4-3c5 0 8 10-4 18z"/>']];
const hueArt=k=>'<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="'+HUES[k][1]+'"/><g fill="'+(k===1||k===2||k===6?'#2B2140':'#fff')+'">'+HUES[k][2]+'</g></svg>';
(function(){
  /* extra = spare colours shown; deep = allow boards that need more than one-step thinking */
  const CFGS=[{n:4,extra:1},{n:5,extra:2},{n:6,extra:3},{n:6,extra:0},{n:7,extra:0,deep:true}];
  const near=(i,n)=>{ const r=(i/n)|0, c=i%n; return [r?i-n:-1,r<n-1?i+n:-1,c?i-1:-1,c<n-1?i+1:-1].filter(x=>x>=0); };
  const groups=(n,reg)=>{ const g=[]; for(let k=0;k<n;k++){ g.push([],[],[]); for(let i=0;i<n*n;i++){ if(((i/n)|0)===k) g[k*3].push(i); if(i%n===k) g[k*3+1].push(i); if(reg[i]===k) g[k*3+2].push(i); } } return g; };

  GEN.hue=function(lv){
    const {n,extra,deep}=CFGS[typeof lv==='number'?lv:diffLv()], N=n*n, ALL=(1<<n)-1;
    const whole=(reg,k)=>{ const cs=[]; reg.forEach((v,i)=>{ if(v===k) cs.push(i); }); const seen=new Set([cs[0]]), q=[cs[0]]; while(q.length) near(q.pop(),n).forEach(j=>{ if(reg[j]===k&&!seen.has(j)){ seen.add(j); q.push(j); } }); return seen.size===cs.length; };
    /* start from plain rows and trade squares between touching patches until the shapes are nicely crooked */
    function patches(){
      const reg=Array.from({length:N},(_,i)=>(i/n)|0);
      for(let t=0,done=0;t<4000&&done<n*12;t++){
        const i=rnd(N), a=reg[i], to=near(i,n).filter(j=>reg[j]!==a); if(!to.length) continue;
        const b=reg[pick(to)]; reg[i]=b;
        const back=[...reg.keys()].filter(j=>j!==i&&reg[j]===b&&near(j,n).some(x=>reg[x]===a)), j=back.length?pick(back):-1;
        if(j>=0) reg[j]=a;
        if(j>=0&&whole(reg,a)&&whole(reg,b)) done++; else { if(j>=0) reg[j]=b; reg[i]=a; }
      }
      return reg;
    }
    /* up to `max` ways to finish a board; null when it takes too long to tell */
    function answers(reg,g0,max){
      const g=g0.slice(), R=Array(n).fill(0), C=Array(n).fill(0), K=Array(n).fill(0), out=[]; let steps=0;
      g.forEach((v,i)=>{ if(v>=0){ R[(i/n)|0]|=1<<v; C[i%n]|=1<<v; K[reg[i]]|=1<<v; } });
      const go=()=>{
        if(out.length>=max||++steps>2000) return;
        let b=-1, bm=0, bc=99;
        for(let i=0;i<N;i++) if(g[i]<0){ const m=ALL&~(R[(i/n)|0]|C[i%n]|K[reg[i]]); let c=0; for(let x=m;x;x&=x-1) c++; if(c<bc){ b=i; bm=m; bc=c; } if(!c) return; }
        if(b<0){ out.push(g.slice()); return; }
        for(const v of shuffle([...Array(n).keys()])){ const q=1<<v; if(!(bm&q)) continue; g[b]=v; R[(b/n)|0]|=q; C[b%n]|=q; K[reg[b]]|=q; go(); g[b]=-1; R[(b/n)|0]&=~q; C[b%n]&=~q; K[reg[b]]&=~q; }
      };
      go(); return steps>2000?null:out;
    }
    /* one-step thinking: a square with one colour left, or a colour with one square left */
    function easy(reg,g0,G){
      const g=g0.slice(), can=(i,v)=>g[i]<0&&!G.some(L=>L.includes(i)&&L.some(j=>g[j]===v));
      for(let moved=true;moved;){ moved=false;
        for(let i=0;i<N;i++) if(g[i]<0){ const vs=[...Array(n).keys()].filter(v=>can(i,v)); if(vs.length===1){ g[i]=vs[0]; moved=true; } }
        for(const L of G) for(let v=0;v<n;v++) if(!L.some(i=>g[i]===v)){ const at=L.filter(i=>can(i,v)); if(at.length===1){ g[at[0]]=v; moved=true; } }
      }
      return !g.includes(-1);
    }
    for(;;){
      const reg=patches(), full=answers(reg,Array(N).fill(-1),1); if(!full||!full.length) continue;
      const sol=full[0], g=sol.slice(), G=groups(n,reg), gone=[];
      for(const i of shuffle([...sol.keys()])){ g[i]=-1; let ok; if(deep&&!easy(reg,g,G)){ const a=answers(reg,g,2); ok=!!a&&a.length===1; } else ok=deep||easy(reg,g,G); if(ok) gone.push(i); else g[i]=sol[i]; }
      gone.slice(0,extra).forEach(i=>{ g[i]=sol[i]; });
      return {n,reg,sol,given:[...g.keys()].filter(i=>g[i]>=0)};
    }
  };

  IMPL.hue=function(el,preset){
    const P=preset||GEN.hue(diffLv()), n=P.n, G=groups(n,P.reg), kind=['row','column','patch'];
    brushGrid(el,{kind:'hue',n,sol:P.sol,given:P.given,vals:HUES.slice(0,n).map(([name],k)=>({name,art:hueArt(k)})),
      cls:i=>'h'+P.reg[i]%2+(i>=n&&P.reg[i-n]!==P.reg[i]?' t':'')+(i%n&&P.reg[i-1]!==P.reg[i]?' l':''),
      inner:()=>'', say:i=>', patch '+(P.reg[i]+1),
      clash:st=>{ const out=[]; G.forEach((L,q)=>{ for(let v=0;v<n;v++){ const at=L.filter(i=>st[i]===v); if(at.length>1) out.push({cells:at,msg:'Two '+HUES[v][0]+' in one '+kind[q%3]}); } }); return out; },
      start:'Pick a colour, then tap squares',win:'The whole crew is here!',title:'Every colour placed'});
  };
})();
