'use strict';
/* Sweet & Sour — fill the crate with strawberries and lemons. Every row and column holds the same number of each,
   never three alike side by side, and each marked punnet says how many lemons it holds. */
const FRUIT_ART=[
  '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 37C9 32 4 22 6 15q2-5 8-4h12q6-1 8 4c2 7-3 17-14 22z" fill="#E0344B"/><path d="M20 14l-9-1 4-4-3-4 6 2 2-5 2 5 6-2-3 4 4 4z" fill="#2E8B3D"/><path d="M13 19v3M20 20v3M27 19v3M16 27v3M24 27v3" stroke="#FFE0A3" stroke-width="2.4" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-28 20 20)"><path d="M2 20q3-1 5-4C10 9 15 8 20 8s10 1 13 8q2 3 5 4-3 1-5 4c-3 7-8 8-13 8S10 31 7 24q-2-3-5-4z" fill="#FFD02E" stroke="#C78F00" stroke-width="2"/><path d="M12 17q3-5 9-5" stroke="#FFF3B8" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>'];
(function(){
  /* n = size, trays = punnets, extra = spare fruit shown on top of the fewest that still leaves a no-guess puzzle */
  const CFGS=[{n:4,trays:1,extra:1},{n:6,trays:3,extra:5},{n:6,trays:4,extra:0},{n:8,trays:5,extra:5},{n:8,trays:7,extra:0}];
  const lines=n=>{ const o=[]; for(let i=0;i<n;i++){ o.push(Array.from({length:n},(_,k)=>i*n+k)); o.push(Array.from({length:n},(_,k)=>k*n+i)); } return o; };
  const patterns=n=>{ const o=[]; for(let m=0;m<1<<n;m++){ const p=Array.from({length:n},(_,k)=>m>>k&1);
    if(p.reduce((a,b)=>a+b,0)===n/2&&!p.some((v,k)=>k>1&&v===p[k-1]&&v===p[k-2])) o.push(p); } return o; };

  GEN.sour=function(lv){
    const {n,trays,extra}=CFGS[typeof lv==='number'?lv:diffLv()], N=n*n, LN=lines(n), PT=patterns(n);
    function fill(){
      const g=Array(N).fill(-1);
      const go=r=>{ if(r===n) return true;
        for(const p of shuffle(PT)){
          let ok=true;
          for(let c=0;c<n&&ok;c++){ let k=p[c]; for(let a=0;a<r;a++) k+=g[a*n+c]; if(k>n/2||r+1-k>n/2||r>1&&g[(r-1)*n+c]===p[c]&&g[(r-2)*n+c]===p[c]) ok=false; }
          if(!ok) continue;
          p.forEach((v,c)=>{ g[r*n+c]=v; }); if(go(r+1)) return true;
        }
        return false; };
      go(0); return g;
    }
    function punnets(sol){
      const used=new Set(), out=[];
      for(let t=0;t<200&&out.length<trays;t++){
        const s=rnd(N); if(used.has(s)) continue;
        const cs=[s], want=3+rnd(2);
        while(cs.length<want){ const nb=[...new Set(cs.flatMap(i=>{ const c=i%n; return [i-n,i+n,c?i-1:-1,c<n-1?i+1:-1]; }))].filter(i=>i>=0&&i<N&&!used.has(i)&&!cs.includes(i)); if(!nb.length) break; cs.push(pick(nb)); }
        if(cs.length<want) continue;
        cs.sort((a,b)=>a-b).forEach(i=>used.add(i)); out.push({cells:cs,k:cs.reduce((a,i)=>a+sol[i],0)});
      }
      return out;
    }
    /* can it be worked out without guessing? each line keeps only the patterns that still fit, each punnet counts its lemons */
    function solves(sol,shown,tr){
      const g=Array.from({length:N},(_,i)=>shown.has(i)?sol[i]:-1);
      for(let moved=true;moved;){ moved=false;
        for(const L of LN){ if(L.every(i=>g[i]>=0)) continue; const fit=PT.filter(p=>p.every((v,k)=>g[L[k]]<0||g[L[k]]===v));
          L.forEach((i,k)=>{ if(g[i]<0&&fit.every(p=>p[k]===fit[0][k])){ g[i]=fit[0][k]; moved=true; } }); }
        for(const t of tr){ const open=t.cells.filter(i=>g[i]<0), need=t.k-t.cells.filter(i=>g[i]===1).length;
          if(open.length&&(need===0||need===open.length)){ open.forEach(i=>{ g[i]=need?1:0; }); moved=true; } }
      }
      return !g.includes(-1);
    }
    const sol=fill(), tr=punnets(sol), shown=new Set(sol.keys()), gone=[];
    for(const i of shuffle([...sol.keys()])){ shown.delete(i); if(solves(sol,shown,tr)) gone.push(i); else shown.add(i); }
    gone.slice(0,extra).forEach(i=>shown.add(i));
    return {n,sol,given:[...shown].sort((a,b)=>a-b),trays:tr};
  };

  IMPL.sour=function(el,preset){
    const P=preset||GEN.sour(diffLv()), n=P.n, LN=lines(n), names=['strawberry','lemon'];
    const of=i=>P.trays.findIndex(t=>t.cells.includes(i));
    brushGrid(el,{kind:'sour',n,sol:P.sol,given:P.given,vals:names.map((name,k)=>({name,art:FRUIT_ART[k]})),
      cls:i=>{ const t=of(i); if(t<0) return ''; const c=i%n; return 'pun p'+t%4+(of(i-n)!==t?' pt':'')+(of(i+n)!==t?' pb':'')+(!c||of(i-1)!==t?' pl':'')+(c===n-1||of(i+1)!==t?' pr':''); },
      inner:i=>{ const t=P.trays[of(i)]; return t&&t.cells[0]===i?'<b class="punk">'+t.k+FRUIT_ART[1]+'</b>':''; },
      say:i=>{ const t=P.trays[of(i)]; return t?', in a punnet with '+t.k+(t.k===1?' lemon':' lemons'):''; },
      clash:st=>{ const out=[];
        LN.forEach((L,q)=>{ const where=q%2?'column':'row';
          for(let k=2;k<n;k++) if(st[L[k]]>=0&&st[L[k]]===st[L[k-1]]&&st[L[k]]===st[L[k-2]]) out.push({cells:[L[k-2],L[k-1],L[k]],msg:'Three alike side by side'});
          [0,1].forEach(v=>{ const at=L.filter(i=>st[i]===v); if(at.length>n/2) out.push({cells:at,msg:'Only '+n/2+(v?' lemons':' strawberries')+' in each '+where}); }); });
        P.trays.forEach(t=>{ const y=t.cells.filter(i=>st[i]===1).length, s=t.cells.filter(i=>st[i]===0).length;
          if(y>t.k||s>t.cells.length-t.k) out.push({cells:t.cells,msg:'That punnet needs '+t.k+(t.k===1?' lemon':' lemons')}); });
        return out; },
      start:'Pick a fruit, then tap squares',win:'A perfect mix!',title:'Crate packed'});
  };
})();
