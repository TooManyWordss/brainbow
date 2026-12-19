'use strict';
/* Plot It — split the field into rectangles. Each holds exactly one number, and the number is how many squares it covers. */
IMPL.plots=function(el){
  const CFG=byDiff([{w:5,h:5,max:6},{w:6,h:6,max:8},{w:6,h:7,max:9},{w:7,h:8,max:10},{w:8,h:9,max:12}]);
  const {w,h}=CFG, N=w*h;
  const area=r=>(r.r2-r.r1+1)*(r.c2-r.c1+1), has=(r,i)=>{ const a=(i/w)|0, c=i%w; return a>=r.r1&&a<=r.r2&&c>=r.c1&&c<=r.c2; };
  const hits=(a,b)=>a.r1<=b.r2&&b.r1<=a.r2&&a.c1<=b.c2&&b.c1<=a.c2, same=(a,b)=>a.r1===b.r1&&a.r2===b.r2&&a.c1===b.c1&&a.c2===b.c2;
  const cells=r=>{ const o=[]; for(let a=r.r1;a<=r.r2;a++) for(let c=r.c1;c<=r.c2;c++) o.push(a*w+c); return o; };
  /* cut the field into rectangles at random, never leaving a single square on its own */
  function cut(){
    for(;;){ const g=new Int8Array(N).fill(-1), out=[]; let ok=true;
      for(let i=0;i<N&&ok;i++){ if(g[i]>=0) continue; const r=(i/w)|0, c=i%w, opt=[];
        let mw=w-c; for(let a=r;a<h&&mw;a++){ let k=0; while(k<mw&&g[a*w+c+k]<0) k++; mw=k; for(let x=1;x<=mw;x++){ const s=x*(a-r+1); if(s>1&&s<=CFG.max) opt.push({r1:r,c1:c,r2:a,c2:c+x-1}); } }
        if(!opt.length){ ok=false; break; }
        /* favour middling, chunky plots over long thin strips */
        const wt=opt.map(o=>{ const s=area(o), t=Math.min(o.r2-o.r1,o.c2-o.c1); return (t?3:1)*(s>3?2:1); }); let t=rand()*wt.reduce((a,b)=>a+b,0), k=0; while((t-=wt[k])>0&&k<opt.length-1) k++;
        cells(opt[k]).forEach(x=>{ g[x]=out.length; }); out.push(opt[k]); }
      if(ok) return out; }
  }
  /* all answers for a set of numbers, stopping at two */
  function answers(clues){
    const at=new Map(clues.map((q,k)=>[q.i,k])), cand=clues.map(q=>{ const o=[], r=(q.i/w)|0, c=q.i%w;
      for(let a=1;a<=q.n;a++){ if(q.n%a) continue; const b=q.n/a; if(a>h||b>w) continue;
        for(let r1=Math.max(0,r-a+1);r1<=r&&r1+a<=h;r1++) for(let c1=Math.max(0,c-b+1);c1<=c&&c1+b<=w;c1++){ const x={r1,c1,r2:r1+a-1,c2:c1+b-1}; if(cells(x).every(j=>j===q.i||!at.has(j))) o.push(x); } } return o; });
    const found=[]; let steps=0;
    const go=(live,got)=>{
      if(found.length>1||++steps>4000) return;
      let best=-1; for(let k=0;k<live.length;k++) if(!got[k]&&(best<0||live[k].length<live[best].length)) best=k;
      if(best<0){ found.push(got.slice()); return; }
      /* every open square must still be reachable by some plot */
      const cov=new Uint8Array(N); got.forEach(r=>{ if(r) cells(r).forEach(i=>{ cov[i]=1; }); }); live.forEach((L,k)=>{ if(!got[k]) L.forEach(r=>cells(r).forEach(i=>{ cov[i]=1; })); });
      if(cov.includes(0)) return;
      for(const r of live[best]){ const g2=got.slice(); g2[best]=r; const l2=live.map((L,k)=>g2[k]?L:L.filter(x=>!hits(x,r))); if(l2.every((L,k)=>g2[k]||L.length)) go(l2,g2); }
    };
    go(cand,clues.map(()=>null)); return steps>4000?null:found;
  }
  function make(){
    for(;;){ const sol=cut(), clues=sol.map(r=>({i:pick(cells(r)),n:area(r)}));
      for(let t=0;t<30;t++){ const a=answers(clues); if(!a) break; if(a.length===1) return {sol,clues};
        /* a second answer exists: shift the number of one plot that differs, to a square the other answer gives to someone else */
        const odd=a.find(x=>x.some((r,k)=>!same(r,sol[k]))), ks=sol.map((_,k)=>k).filter(k=>!same(odd[k],sol[k])), k=pick(ks), away=cells(sol[k]).filter(i=>!has(odd[k],i));
        clues[k].i=pick(away.length?away:cells(sol[k])); } }
  }
  const P=make(), num=new Map(P.clues.map(q=>[q.i,q.n]));
  const COL=['#F9C74F','#90DBA0','#8ECDF7','#F7A6C4','#C8B6FF','#FFB48A','#9BE3DC','#DDE27A'];
  let plots=[], past=[], drawn=0, hints=0, busy=false, cur=0, anchor=-1, keys=false;
  const nums=r=>cells(r).filter(i=>num.has(i)), fits=r=>{ const q=nums(r); return q.length===1&&num.get(q[0])===area(r); };
  const box=(a,b)=>({r1:Math.min((a/w)|0,(b/w)|0),r2:Math.max((a/w)|0,(b/w)|0),c1:Math.min(a%w,b%w),c2:Math.max(a%w,b%w)});
  const css=r=>'left:'+r.c1*100/w+'%;top:'+r.r1*100/h+'%;width:'+(r.c2-r.c1+1)*100/w+'%;height:'+(r.r2-r.r1+1)*100/h+'%';
  /* colour each plot by its number so a plot keeps its colour when it is redrawn */
  const tint=r=>{ const q=nums(r); return COL[P.clues.findIndex(c=>c.i===q[0])%COL.length]; };
  pips(0,1);
  el.innerHTML='<div class="gwrap"><div class="ppbar"><span>Plots <b class="num" id="plc">0</b> / '+P.sol.length+'</span><span>Squares left <b class="num" id="pll">'+N+'</b></span></div>'+
    '<div class="plb" style="--w:'+w+';--h:'+h+'" tabindex="0" role="application" aria-label="Field, '+w+' wide and '+h+' tall. Arrow keys move, Enter starts and finishes a plot"><div class="plr"></div>'+
    [...Array(N)].map((_,i)=>'<i class="plq">'+(num.has(i)?'<b>'+num.get(i)+'</b>':'')+'</i>').join('')+'<div class="pld" hidden><span></span></div><i class="plcur" hidden></i></div>'+
    '<div id="plm"></div><div id="plx"></div></div>';
  const board=el.querySelector('.plb'), draft=el.querySelector('.pld');
  function draw(msg,kind){
    el.querySelector('.plr').innerHTML=plots.map(r=>'<i class="plp'+(fits(r)?' ok':'')+(r.fresh?' new':'')+'" style="'+css(r)+(fits(r)?';--k:'+tint(r):'')+'"></i>').join('');
    plots.forEach(r=>{ r.fresh=false; });
    $('#plc').textContent=plots.filter(fits).length; $('#pll').textContent=N-plots.reduce((a,r)=>a+area(r),0);
    $('#plm').innerHTML=gMsg(msg,kind); $('#plx').innerHTML=gBar([['undo','Undo',!past.length||busy],['reset','Clear',!plots.length||busy]]);
  }
  const keep=()=>{ past.push(plots.map(r=>({...r}))); if(past.length>200) past.shift(); };
  function add(r,free){
    keep(); plots=plots.filter(x=>!hits(x,r)); plots.push({...r,fresh:true}); if(!free) drawn++; sfx('tap');
    const q=nums(r), a=area(r);
    if(plots.length===P.sol.length&&plots.every(fits)){
      busy=true; draw('Every square is used','ok'); sfx('good');
      const spare=Math.max(0,drawn-(P.sol.length-hints)-2), score=100-Math.min(45,spare*4)-hints*8;
      gLater(()=>stageClear('✓ Field divided',P.sol.length+' plots · '+drawn+' drawn',()=>showResult(Math.max(30,Math.round(score)))),700); return;
    }
    draw(fits(r)?'':!q.length?'A plot needs one number inside':q.length>1?'Only one number in each plot':'This one covers '+a+', its number is '+num.get(q[0]));
  }
  function drop(i){ const r=plots.find(x=>has(x,i)); if(!r) return; keep(); plots=plots.filter(x=>x!==r); sfx('tap'); draw(); }
  function ghost(r){ if(!r){ draft.hidden=true; return; } draft.hidden=false; draft.style.cssText=css(r); const q=nums(r); draft.className='pld'+(fits(r)?' ok':q.length>1?' no':''); draft.firstChild.textContent=area(r); }
  const cellAt=(x,y)=>{ const b=board.getBoundingClientRect(), f=(v,n)=>Math.max(0,Math.min(n-1,Math.floor(v*n))); return f((y-b.top)/b.height,h)*w+f((x-b.left)/b.width,w); };
  el.onpointerdown=e=>{
    if(busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.plb')) return;
    const a=cellAt(e.clientX,e.clientY), ses=gSession; let b=a; keys=false; anchor=-1; cursor(); ghost(box(a,a)); holdPointer(el,e.pointerId);
    const end=ok=>{ untrack(); gestureStop=null; if(ses!==gSession) return; ghost(null); if(!ok) return;
      if(a===b) drop(a); else { const r=box(a,b); if(!plots.some(x=>same(x,r))) add(r); } };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return end(false); ev.preventDefault(); const c=cellAt(ev.clientX,ev.clientY); if(c!==b){ b=c; ghost(box(a,b)); } },()=>end(true),()=>end(false));
    gestureStop=()=>end(false);
  };
  function cursor(){ const c=el.querySelector('.plcur'); c.hidden=!keys; c.style.cssText=css(box(cur,cur)); }
  el.onkeydown=e=>{
    if(busy||gPaused||!e.target.closest('.plb')) return;
    const r=(cur/w)|0, c=cur%w, j={ArrowUp:r?cur-w:cur,ArrowDown:r<h-1?cur+w:cur,ArrowLeft:c?cur-1:cur,ArrowRight:c<w-1?cur+1:cur}[e.key];
    if(j!==undefined){ e.preventDefault(); keys=true; cur=j; cursor(); if(anchor>=0) ghost(box(anchor,cur)); }
    else if(e.key==='Enter'||e.key===' '){ e.preventDefault(); keys=true; cursor(); if(anchor<0){ anchor=cur; ghost(box(cur,cur)); } else { const a=anchor; anchor=-1; ghost(null); if(a===cur) drop(a); else add(box(a,cur)); } }
  };
  el.onclick=e=>{ const b=e.target.closest('[data-r]'); if(!b||b.disabled||busy) return; sfx('tap');
    if(b.dataset.r==='undo') plots=past.pop(); else { keep(); plots=[]; } draw(); };
  gHint(()=>{
    if(busy) return null;
    const todo=P.sol.filter(r=>!plots.some(x=>same(x,r))); if(!todo.length) return null;
    return ()=>{ hints++; add(pick(todo),true); if(!busy) hintShow(el,'That plot is right.','.plp:last-child'); };
  });
  draw('Drag from corner to corner to draw a plot');
};
