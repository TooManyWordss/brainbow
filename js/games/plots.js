'use strict';
/* Plot It — split the field into rectangles. Each holds exactly one number, and the number is how many squares it covers. */
(function(){
  const CFGS=[{w:7,h:7,max:9},{w:7,h:8,max:10},{w:8,h:8,max:12},{w:8,h:9,max:12},{w:9,h:10,max:12}];
  /* each puzzle is the best of this many: the one with the fewest numbers that only fit one way from the start */
  const TRIES=5;
  const area=r=>(r.r2-r.r1+1)*(r.c2-r.c1+1);
  const hits=(a,b)=>a.r1<=b.r2&&b.r1<=a.r2&&a.c1<=b.c2&&b.c1<=a.c2;
  const same=(a,b)=>a.r1===b.r1&&a.r2===b.r2&&a.c1===b.c1&&a.c2===b.c2;

  GEN.plots=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L], {w,h}=CFG, N=w*h;
    const has=(r,i)=>{ const a=(i/w)|0, c=i%w; return a>=r.r1&&a<=r.r2&&c>=r.c1&&c<=r.c2; };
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
    /* every plot each number could take on an empty field */
    function shapes(clues){
      const at=new Map(clues.map((q,k)=>[q.i,k])); return clues.map(q=>{ const o=[], r=(q.i/w)|0, c=q.i%w;
        for(let a=1;a<=q.n;a++){ if(q.n%a) continue; const b=q.n/a; if(a>h||b>w) continue;
          for(let r1=Math.max(0,r-a+1);r1<=r&&r1+a<=h;r1++) for(let c1=Math.max(0,c-b+1);c1<=c&&c1+b<=w;c1++){ const x={r1,c1,r2:r1+a-1,c2:c1+b-1}; if(cells(x).every(j=>j===q.i||!at.has(j))) o.push(x); } } return o; });
    }
    /* all answers for a set of numbers, stopping at two */
    function answers(clues,cand){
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
    let best=null, least=Infinity;
    for(let made=0;made<TRIES;){ const sol=cut(), clues=sol.map(r=>({i:pick(cells(r)),n:area(r)}));
      for(let t=0;t<30;t++){ const cand=shapes(clues), a=answers(clues,cand); if(!a) break;
        if(a.length===1){ made++; const free=cand.filter(o=>o.length===1).length/cand.length; if(free<least){ least=free; best={w,h,sol:sol.map(r=>({r1:r.r1,c1:r.c1,r2:r.r2,c2:r.c2})),clues:clues.map(q=>({i:q.i,n:q.n}))}; } break; }
        /* a second answer exists: shift the number of one plot that differs, to a square the other answer gives to someone else */
        const odd=a.find(x=>x.some((r,k)=>!same(r,sol[k]))), ks=sol.map((_,k)=>k).filter(k=>!same(odd[k],sol[k])), k=pick(ks), away=cells(sol[k]).filter(i=>!has(odd[k],i));
        clues[k].i=pick(away.length?away:cells(sol[k])); } }
    return best;
  };

  IMPL.plots=function(el,preset){
    /* days saved on the server at the old, smaller sizes are made here instead, from the same day's seed */
    const lv=diffLv(), raw=preset&&preset.w===CFGS[lv].w&&preset.h===CFGS[lv].h?preset:GEN.plots(lv);
    const P={w:raw.w,h:raw.h,sol:raw.sol.map(r=>({r1:r.r1,c1:r.c1,r2:r.r2,c2:r.c2})),clues:raw.clues.map(q=>({i:q.i,n:q.n}))};
    const w=P.w, h=P.h, N=w*h;
    const has=(r,i)=>{ const a=(i/w)|0, c=i%w; return a>=r.r1&&a<=r.r2&&c>=r.c1&&c<=r.c2; };
    const cells=r=>{ const o=[]; for(let a=r.r1;a<=r.r2;a++) for(let c=r.c1;c<=r.c2;c++) o.push(a*w+c); return o; };
    const num=new Map(P.clues.map(q=>[q.i,q.n]));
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
    const board=el.querySelector('.plb'), draft=el.querySelector('.pld'), plrEl=el.querySelector('.plr'), curEl=el.querySelector('.plcur');
    const plcEl=$('#plc'), pllEl=$('#pll'), plmEl=$('#plm'), plxEl=$('#plx');
    function draw(msg,kind){
      plrEl.innerHTML=plots.map(r=>'<i class="plp'+(fits(r)?' ok':'')+(r.fresh?' new':'')+'" style="'+css(r)+(fits(r)?';--k:'+tint(r):'')+'"></i>').join('');
      plots.forEach(r=>{ r.fresh=false; });
      plcEl.textContent=plots.filter(fits).length; pllEl.textContent=N-plots.reduce((a,r)=>a+area(r),0);
      plmEl.innerHTML=gMsg(msg,kind); plxEl.innerHTML=gBar([['undo','Undo',!past.length||busy],['reset','Clear',!plots.length||busy]]);
    }
    const keep=()=>{ past.push(plots.map(r=>({...r}))); if(past.length>200) past.shift(); };
    function add(r,free,isExpand){
      keep(); plots=plots.filter(x=>!hits(x,r)); plots.push({...r,fresh:true}); if(!free&&!isExpand) drawn++; sfx('tap');
      const q=nums(r), a=area(r);
      if(plots.length===P.sol.length&&plots.every(fits)){
        busy=true; draw('Every square is used','ok'); sfx('good');
        const spare=Math.max(0,drawn-(P.sol.length-hints)-2), score=100-Math.min(45,spare*4)-hints*8;
        gLater(()=>stageClear('✓ Field divided',P.sol.length+' plots · '+drawn+' drawn',()=>showResult(Math.max(30,Math.round(score)))),700); return;
      }
      draw(fits(r)?'':!q.length?'A plot needs one number inside':q.length>1?'Only one number in each plot':a<num.get(q[0])?'Covers '+a+' of '+num.get(q[0])+' — drag out from it to expand':'Covers '+a+', its number is '+num.get(q[0]));
    }
    function drop(i){ const r=plots.find(x=>has(x,i)); if(!r) return; keep(); plots=plots.filter(x=>x!==r); sfx('tap'); draw(); }
    function undo(){ if(!past.length||busy||gPaused) return; anchor=-1; ghost(null); plots=past.pop(); sfx('tap'); draw(); }
    function reset(){ if(!plots.length||busy||gPaused) return; anchor=-1; ghost(null); keep(); plots=[]; sfx('tap'); draw(); }
    function ghost(r){ if(!r){ draft.hidden=true; return; } draft.hidden=false; draft.style.cssText=css(r); const q=nums(r); draft.className='pld'+(fits(r)?' ok':q.length>1?' no':''); draft.firstChild.textContent=area(r); }
    const cellIn=(rect,x,y)=>{ const f=(v,n)=>Math.max(0,Math.min(n-1,Math.floor(v*n))); return f((y-rect.top)/rect.height,h)*w+f((x-rect.left)/rect.width,w); };
    const expand=(r,i)=>{ const a=(i/w)|0, c=i%w; return {r1:Math.min(r.r1,a),r2:Math.max(r.r2,a),c1:Math.min(r.c1,c),c2:Math.max(r.c2,c)}; };
    el.onpointerdown=e=>{
      if(busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.plb')) return;
      const rect=board.getBoundingClientRect();
      if(!(rect.width>0&&rect.height>0)) return;
      const a=cellIn(rect,e.clientX,e.clientY), ses=gSession;
      /* if starting inside an unfinished (dashed) plot, dragging outside it expands that plot instead of resetting to a tiny box */
      const base=plots.find(x=>!fits(x)&&has(x,a))||null;
      const ar=(a/w)|0, ac=a%w, onClue=!base&&num.has(a), clueN=onClue?num.get(a):0;
      let b=a, moved=false, swept=box(a,a), curRect=box(a,a);
      const rectFor=c=>{
        if(base&&!has(base,c)) return expand(base,c);
        const bx=box(a,c);
        if(onClue){
          const cr=(c/w)|0, cc=c%w;
          const crossed=(cr>ar&&swept.r1<ar)||(cr<ar&&swept.r2>ar)||(cc>ac&&swept.c1<ac)||(cc<ac&&swept.c2>ac);
          if(crossed){
            const ex=expand(swept,c);
            if(area(ex)<=clueN&&nums(ex).length===1) return ex;
          }
        }
        return bx;
      };
      keys=false; anchor=-1; cursor(); ghost(curRect); holdPointer(el,e.pointerId);
      const end=ok=>{
        untrack(); gestureStop=null; releasePointer(el,e.pointerId);
        if(ses!==gSession) return;
        ghost(null);
        if(moved) swallowClick();
        if(!ok||gPaused) return;
        if(!moved&&a===b) drop(a);
        else if(a!==b&&!plots.some(x=>same(x,curRect))){
          const isExpand=!!(base&&curRect.r1<=base.r1&&curRect.r2>=base.r2&&curRect.c1<=base.c1&&curRect.c2>=base.c2);
          add(curRect,false,isExpand);
        }
      };
      const untrack=trackPointer(e.pointerId,ev=>{
        if(ses!==gSession||gPaused) return end(false);
        ev.preventDefault();
        const c=cellIn(rect,ev.clientX,ev.clientY);
        if(c!==b){ moved=true; b=c; swept=expand(swept,c); curRect=rectFor(c); ghost(curRect); }
      },()=>end(true),()=>end(false));
      gestureStop=()=>end(false);
    };
    function cursor(){ curEl.hidden=!keys; curEl.style.cssText=css(box(cur,cur)); }
    function onKey(e){
      if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
      if(e.key==='Escape'){
        if(anchor>=0){ e.preventDefault(); anchor=-1; ghost(null); }
        return;
      }
      if(e.key==='z'||e.key==='Z'||e.key==='Backspace'){
        if(past.length){ e.preventDefault(); undo(); }
        return;
      }
      if(!e.target||!e.target.closest||!e.target.closest('.plb')) return;
      const r=(cur/w)|0, c=cur%w, j={ArrowUp:r?cur-w:cur,ArrowDown:r<h-1?cur+w:cur,ArrowLeft:c?cur-1:cur,ArrowRight:c<w-1?cur+1:cur}[e.key];
      if(j!==undefined){ e.preventDefault(); keys=true; cur=j; cursor(); if(anchor>=0) ghost(box(anchor,cur)); }
      else if(e.key==='Enter'||e.key===' '){
        if(e.repeat) return;
        e.preventDefault(); keys=true; cursor();
        if(anchor<0){ anchor=cur; ghost(box(cur,cur)); }
        else { const a=anchor, rect=box(a,cur); anchor=-1; ghost(null); if(a===cur) drop(a); else if(!plots.some(x=>same(x,rect))) add(rect); }
      }
    }
    gOn(document,'keydown',onKey);
    el.onclick=e=>{ const b=e.target.closest('[data-r]'); if(!b||b.disabled||busy||gPaused) return;
      if(b.dataset.r==='undo') undo(); else reset(); };
    gSolve(()=>{ const PC=['#E5484D','#2F7CF6','#2FA84F','#8E4EC6','#D98A00','#0FA3A3','#C2378F','#5B6B8C','#7A4A33','#1D4ED8'], rows=Array.from({length:h},()=>Array.from({length:w},()=>['','']));
      const clueIn=r=>P.clues.find(q=>{ const a=(q.i/w)|0, c=q.i%w; return a>=r.r1&&a<=r.r2&&c>=r.c1&&c<=r.c2; });
      P.sol.forEach((s,k)=>{ for(let a=s.r1;a<=s.r2;a++) for(let c=s.c1;c<=s.c2;c++) rows[a][c]=['',PC[k%PC.length]]; const q=clueIn(s); if(q) rows[(q.i/w)|0][q.i%w]=[String(q.n),PC[k%PC.length]]; });
      return {a:[{g:rows}],s:P.sol.slice().sort((a,b)=>(b.r2-b.r1+1)*(b.c2-b.c1+1)-(a.r2-a.r1+1)*(a.c2-a.c1+1)).map(s=>'The '+(clueIn(s)||{}).n+': rows '+(s.r1+1)+' to '+(s.r2+1)+', columns '+(s.c1+1)+' to '+(s.c2+1))}; });
    gHint(()=>{
      if(busy) return null;
      const todo=P.sol.filter(r=>!plots.some(x=>same(x,r))); if(!todo.length) return null;
      return ()=>{ hints++; add(pick(todo),true); if(!busy) hintShow(el,'That plot is right.','.plp:last-child'); };
    });
    draw('Drag from corner to corner to draw a plot');
  };
})();
