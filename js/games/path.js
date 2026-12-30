'use strict';
/* Path & Paradox — connect every pair of matching dots and fill the whole board: no square may stay empty */
(function(){
  /* teal and sky sit closest to the board colour, so they come last */
  const COLS={rose:'var(--w5)',blue:'var(--w2)',gold:'var(--w3)',violet:'var(--w4)',orange:'var(--w1)',green:'var(--w7)',sky:'var(--w8)',teal:'var(--w6)'};
  /* grid size and number of pairs; bigger boards with long winding paths are harder */
  const CFGS=[{N:5,k:4},{N:6,k:5},{N:7,k:6},{N:8,k:7},{N:9,k:8}];
  const D=[[1,0],[-1,0],[0,1],[0,-1]], same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  const mdist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
  /* partition path p into k segments each with length >= 3 and endpoint Manhattan distance >= 2 */
  function partitionPath(p,k){
    const len=p.length, out=[], memo=new Set();
    const rec=(at,rem)=>{
      if(rem===1){
        const L=len-at;
        if(L>=3&&mdist(p[at],p[len-1])>=2){ out.push(L); return true; }
        return false;
      }
      const key=at+','+rem;
      if(memo.has(key)) return false;
      const maxL=len-at-3*(rem-1);
      const ideal=Math.round((len-at)/rem);
      const cands=[];
      for(let d=0;d<=maxL;d++){
        const a=ideal+d, b=ideal-d;
        if(a>=3&&a<=maxL) cands.push(a);
        if(d>0&&b>=3&&b<=maxL) cands.push(b);
      }
      for(let i=0;i<cands.length;i++){
        const L=cands[i];
        if(mdist(p[at],p[at+L-1])<2) continue;
        out.push(L);
        if(rec(at+L,rem-1)) return true;
        out.pop();
      }
      memo.add(key);
      return false;
    };
    return rec(0,k)?out:null;
  }

  /* One random path through every square (a snake reshaped by "backbite" moves), cut into k pieces.
     The pieces' ends become the dots, so the puzzle always has a full-board answer. */
  GEN.path=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const CFG=CFGS[L], N=CFG.N, k=CFG.k;
    const names=Object.keys(COLS).slice(0,k);
    for(let tries=0;tries<300;tries++){
      let p=[]; for(let r=0;r<N;r++) for(let c=0;c<N;c++) p.push([r,r%2?N-1-c:c]);
      if(rnd(2)) p=p.map(x=>[x[1],x[0]]);
      for(let m=0;m<N*N*40;m++){
        if(rnd(2)) p.reverse();
        const h=p[0], d=D[rnd(4)], n=[h[0]+d[0],h[1]+d[1]];
        if(n[0]<0||n[0]>=N||n[1]<0||n[1]>=N) continue;
        const i=p.findIndex(x=>same(x,n)); if(i<=1) continue;
        p=p.slice(0,i).reverse().concat(p.slice(i));
      }
      /* piece lengths: at least 3 each, the rest shared out unevenly */
      const lens=names.map(()=>3), w=names.map(()=>.4+rand()); let left=N*N-3*names.length;
      const ws=w.reduce((a,b)=>a+b,0); names.forEach((_,i)=>{ const a=Math.floor(left*w[i]/ws); lens[i]+=a; });
      for(let r=N*N-lens.reduce((a,b)=>a+b,0);r>0;r--) lens[rnd(lens.length)]++;
      const pairs={}, sol={}; let at=0, ok=true;
      names.forEach((nm,i)=>{ const seg=p.slice(at,at+lens[i]).map(x=>[x[0],x[1]]); at+=lens[i];
        const a=seg[0], z=seg[seg.length-1];
        if(mdist(a,z)<2) ok=false;
        pairs[nm]=[[a[0],a[1]],[z[0],z[1]]]; sol[nm]=seg; });
      if(ok) return {N,k,pairs,sol};
    }
    /* deterministic serpentine fallback with guaranteed endpoint distance >= 2 */
    const p=[]; for(let r=0;r<N;r++) for(let c=0;c<N;c++) p.push([r,r%2?N-1-c:c]);
    const lens=partitionPath(p,names.length)||(()=>{
      const base=Math.floor((N*N)/names.length), rem=(N*N)%names.length;
      return names.map((_,i)=>base+(i<rem?1:0));
    })();
    const pairs={}, sol={}; let at=0;
    names.forEach((nm,i)=>{ const seg=p.slice(at,at+lens[i]).map(x=>[x[0],x[1]]); at+=lens[i]; pairs[nm]=[[seg[0][0],seg[0][1]],[seg[seg.length-1][0],seg[seg.length-1][1]]]; sol[nm]=seg; });
    return {N,k,pairs,sol};
  };

  IMPL.path=function(el,preset){
    const raw=preset||GEN.path(diffLv());
    const N=raw.N;
    const cloneLevel=r=>{
      const pairs={}, sol={};
      for(const c in r.pairs) pairs[c]=r.pairs[c].map(x=>[x[0],x[1]]);
      for(const c in r.sol) sol[c]=r.sol[c].map(x=>[x[0],x[1]]);
      const blocks=Array.isArray(r.blocks)?r.blocks.map(x=>[x[0],x[1]]):[];
      return {pairs,sol,blocks};
    };
    const levels=[cloneLevel(raw)];
    let li=0,paths,active=null,hist=[],total=0,freshRC=null,busy=false;
    let gridEl=null,pairsEl=null,leftEl=null,msgEl=null,undoBtn=null,resetBtn=null;
    let cellEls=[],dotEls=[],epMap=[],blkSet=new Set();
    let traceSnap=null,traceDoneCol=null,traceClearSingle=null;
    let shakeRaf=0,popRaf=0;
    gClean(()=>{
      if(shakeRaf){ cancelAnimationFrame(shakeRaf); shakeRaf=0; }
      if(popRaf){ cancelAnimationFrame(popRaf); popRaf=0; }
    });

    function clonePaths(){
      const o={}; for(const k in paths) o[k]=paths[k].map(x=>x.slice()); return o;
    }
    function pathsEqual(a,b){
      for(const k in a){
        if(a[k].length!==b[k].length) return false;
        for(let i=0;i<a[k].length;i++) if(a[k][i][0]!==b[k][i][0]||a[k][i][1]!==b[k][i][1]) return false;
      }
      return true;
    }
    function cellOwner(r,c){ for(const k in paths){ if(paths[k].some(x=>x[0]===r&&x[1]===c)) return k; } return null; }
    function endpointAt(r,c){ return epMap[r*N+c]||null; }
    function doneColor(k){ const P=levels[li].pairs[k], p=paths[k];
      if(p.length<2) return false; const a=p[0], b=p[p.length-1];
      return P.some(x=>same(x,a)) && P.some(x=>same(x,b)) && !same(a,b); }
    const cellsTotal=()=>N*N-levels[li].blocks.length;
    const filled=()=>Object.keys(paths).reduce((n,k)=>n+paths[k].length,0);

    function setMsg(msg,kind){
      if(!msgEl) return;
      msgEl.className='gmsg'+(kind?' '+kind:'');
      msgEl.innerHTML=msg?'<span class="a-fade">'+msg+'</span>':'';
    }
    function shakeGrid(){
      if(!gridEl) return;
      gridEl.classList.remove('shake');
      if(shakeRaf) cancelAnimationFrame(shakeRaf);
      shakeRaf=requestAnimationFrame(()=>{ shakeRaf=0; if(gridEl&&gridEl.isConnected) gridEl.classList.add('shake'); });
    }
    function patchHudAndBar(){
      const keys=Object.keys(levels[li].pairs);
      const doneCount=keys.filter(doneColor).length;
      const empty=cellsTotal()-filled();
      if(pairsEl){
        pairsEl.innerHTML='Pairs <b>'+doneCount+'</b> / '+keys.length;
        pairsEl.className='gpill num'+(doneCount===keys.length?' good':'');
      }
      if(leftEl){
        leftEl.innerHTML='Squares left <b>'+empty+'</b>';
        leftEl.className='gpill num'+(empty===0?' good':doneCount===keys.length?' bad':'');
      }
      if(undoBtn) undoBtn.disabled=!hist.length||busy;
      if(resetBtn) resetBtn.disabled=filled()===0||busy;
    }
    function patchGrid(msg,kind,keepHints){
      const totalCells=N*N;
      const ownArr=new Array(totalCells).fill(null);
      const dirArr=new Uint8Array(totalCells);
      let headIdx=-1;
      for(const k in paths){
        const p=paths[k];
        for(let i=0;i<p.length;i++){
          const [r,c]=p[i], idx=r*N+c;
          ownArr[idx]=k;
          let mask=0;
          if(i>0){
            const pr=p[i-1][0], pc=p[i-1][1];
            if(pr===r-1) mask|=1; else if(pr===r+1) mask|=2;
            else if(pc===c-1) mask|=4; else if(pc===c+1) mask|=8;
          }
          if(i<p.length-1){
            const nr=p[i+1][0], nc=p[i+1][1];
            if(nr===r-1) mask|=1; else if(nr===r+1) mask|=2;
            else if(nc===c-1) mask|=4; else if(nc===c+1) mask|=8;
          }
          dirArr[idx]=mask;
        }
        if(k===active&&p.length>0&&!doneColor(k)){
          const tip=p[p.length-1];
          headIdx=tip[0]*N+tip[1];
        }
      }
      const freshIdx=freshRC?freshRC[0]*N+freshRC[1]:-1;
      let rePopCell=null;
      for(let idx=0;idx<totalCells;idx++){
        const cell=cellEls[idx]; if(!cell) continue;
        const own=ownArr[idx], mask=dirArr[idx], ep=epMap[idx];
        cell.classList.toggle('fill',!!own);
        cell.classList.toggle('pu',(mask&1)!==0);
        cell.classList.toggle('pd',(mask&2)!==0);
        cell.classList.toggle('pl',(mask&4)!==0);
        cell.classList.toggle('pr',(mask&8)!==0);
        cell.classList.toggle('phead',idx===headIdx);
        if(!keepHints) cell.classList.remove('hintglow');
        if(own){
          if(cell.style.getPropertyValue('--pc')!==COLS[own]) cell.style.setProperty('--pc',COLS[own]);
        } else if(cell.style.getPropertyValue('--pc')){
          cell.style.removeProperty('--pc');
        }
        if(idx===freshIdx){
          if(cell.classList.contains('a-pop')){
            cell.classList.remove('a-pop');
            rePopCell=cell;
          } else {
            cell.classList.add('a-pop');
          }
        } else if(cell.classList.contains('a-pop')){
          cell.classList.remove('a-pop');
        }
        const dot=dotEls[idx];
        if(dot) dot.classList.toggle('act',active===ep);
        const lbl=ep?ep+' endpoint':own?own+' path':'Empty square';
        if(cell.getAttribute('aria-label')!==lbl) cell.setAttribute('aria-label',lbl);
      }
      if(rePopCell){
        if(popRaf) cancelAnimationFrame(popRaf);
        const target=rePopCell;
        popRaf=requestAnimationFrame(()=>{ popRaf=0; if(target.isConnected) target.classList.add('a-pop'); });
      }
      freshRC=null;
      patchHudAndBar();
      if(msg!==undefined) setMsg(msg,kind);
      else if(!keepHints) setMsg('');
    }
    function buildGrid(){
      const L=levels[li];
      pips(li,levels.length);
      epMap=new Array(N*N).fill(null);
      for(const k in L.pairs) L.pairs[k].forEach(([r,c])=>{ epMap[r*N+c]=k; });
      blkSet=new Set(L.blocks.map(x=>x[0]+','+x[1]));
      el.innerHTML='<div class="gwrap">'+
        '<div class="ghud"><span class="gpill num" data-hud="pairs"></span><span class="gpill num" data-hud="left"></span></div>'+
        '<div class="grid5 trace" style="grid-template-columns:repeat('+N+',1fr);gap:'+(N>8?2:N>7?3:N>5?5:6)+'px">'+
          Array.from({length:N*N},(_,idx)=>{
            const r=Math.floor(idx/N), c=idx%N;
            if(blkSet.has(r+','+c)) return '<span class="gcell blk"></span>';
            const ep=epMap[idx];
            const inner=ep?'<span class="pdot" style="--pc:'+COLS[ep]+'"></span>':'';
            return '<button class="gcell" data-rc="'+r+','+c+'" aria-label="'+(ep?ep+' endpoint':'Empty square')+'">'+inner+'</button>';
          }).join('')+
        '</div>'+
        gMsg('')+
        gBar([['undo','Undo',true],['reset','Restart',true]])+'</div>';
      gridEl=el.querySelector('.grid5');
      pairsEl=el.querySelector('[data-hud="pairs"]');
      leftEl=el.querySelector('[data-hud="left"]');
      msgEl=el.querySelector('.gmsg');
      undoBtn=el.querySelector('[data-r="undo"]');
      resetBtn=el.querySelector('[data-r="reset"]');
      cellEls=new Array(N*N).fill(null);
      dotEls=new Array(N*N).fill(null);
      el.querySelectorAll('.grid5 .gcell[data-rc]').forEach(node=>{
        const [r,c]=node.dataset.rc.split(',').map(Number), idx=r*N+c;
        cellEls[idx]=node;
        dotEls[idx]=node.querySelector('.pdot');
      });
      patchGrid('');
    }
    function start(){
      paths={}; Object.keys(levels[li].pairs).forEach(k=>paths[k]=[]);
      active=null; hist=[]; busy=false; freshRC=null;
      traceSnap=null; traceDoneCol=null; traceClearSingle=null;
      buildGrid();
    }
    function bad(msg,quiet){ if(quiet) return; shakeGrid(); sfx('bad'); setMsg(msg,'bad'); }
    /* after a pair links up: win only when every pair is linked AND the board is full */
    function afterLink(keepHints){
      const L=levels[li];
      if(!Object.keys(L.pairs).every(doneColor)){ sfx('good'); patchGrid(undefined,undefined,keepHints); return; }
      const empty=cellsTotal()-filled();
      if(empty>0){ sfx('bad'); patchGrid(empty+' empty square'+(empty>1?'s':'')+' left','bad',keepHints); return; }
      busy=true; patchGrid('Board filled!','ok',keepHints);
      gLater(()=>stageClear('Board filled!',gPts(100),()=>{ total+=100; li++;
        if(li<levels.length) start(); else showResult(Math.min(100,total)); },480),220);
    }
    function canEnter(r,c){
      if(r<0||r>=N||c<0||c>=N||blkSet.has(r+','+c)) return false;
      const ep=endpointAt(r,c), own=cellOwner(r,c);
      return !own&&(!ep||ep===active);
    }
    function stepOne(r,c,quiet){
      if(!active||doneColor(active)) return false;
      const p=paths[active];
      if(!p.length) return false;
      const last=p[p.length-1];
      if(Math.abs(last[0]-r)+Math.abs(last[1]-c)!==1){ bad('Step one square at a time',quiet); return false; }
      const ep=endpointAt(r,c), own=cellOwner(r,c);
      if(own&&!(ep===active)){ bad('Paths can’t cross',quiet); return false; }
      if(ep&&ep!==active){ bad('Wrong endpoint',quiet); return false; }
      p.push([r,c]); freshRC=[r,c]; tone(300+p.length*35,.06);
      if(ep===active&&doneColor(active)){ active=null; afterLink(); return true; }
      patchGrid();
      return true;
    }
    function startTrace(r,c){
      traceSnap=clonePaths();
      traceDoneCol=null;
      traceClearSingle=null;
      const ep=endpointAt(r,c), own=cellOwner(r,c);
      /* pressing ANY cell of an existing path (finished or not) truncates to that cell to resume tracing */
      if(own){
        const wasDone=doneColor(own);
        if(wasDone) traceDoneCol=own;
        const p=paths[own], idx=p.findIndex(x=>x[0]===r&&x[1]===c);
        if(!wasDone&&p.length===1&&active===own&&idx===0) traceClearSingle=own;
        if(wasDone&&ep===own){
          paths[own]=[[r,c]];
        } else {
          p.length=idx+1;
        }
        active=own; freshRC=[r,c]; sfx('tap'); patchGrid(); return;
      }
      /* pressing an unowned endpoint: finish active path if adjacent, else start from this dot */
      if(ep){
        if(active===ep&&paths[ep].length>0){
          const last=paths[ep][paths[ep].length-1];
          if(Math.abs(last[0]-r)+Math.abs(last[1]-c)===1){ stepOne(r,c,false); return; }
        }
        active=ep; paths[ep]=[[r,c]]; freshRC=[r,c]; sfx('tap'); patchGrid(); return;
      }
      /* pressing an empty square while a path is active: allow single-step tap */
      if(active&&paths[active].length>0&&!doneColor(active)){
        stepOne(r,c,false);
        return;
      }
      traceSnap=null;
    }
    function moveTrace(r,c){
      if(!active||doneColor(active)) return;
      const p=paths[active];
      if(!p.length) return;
      /* dragging back onto an earlier cell of the same path trims it there */
      const backIdx=p.findIndex(x=>x[0]===r&&x[1]===c);
      if(backIdx>=0){
        if(backIdx<p.length-1){ p.length=backIdx+1; patchGrid(); }
        return;
      }
      const last=p[p.length-1];
      const dr=r-last[0], dc=c-last[1], dist=Math.abs(dr)+Math.abs(dc);
      if(dist===1){ stepOne(r,c,true); return; }
      /* 1-corner swipe interpolation for fast straight or diagonal swipes */
      if(dist===2&&canEnter(r,c)){
        const mids=(dr===0||dc===0)
          ?[[last[0]+dr/2,last[1]+dc/2]]
          :[[last[0]+dr,last[1]],[last[0],last[1]+dc]];
        const mid=mids.find(([mr,mc])=>canEnter(mr,mc)&&!same([mr,mc],[r,c]));
        if(mid&&stepOne(mid[0],mid[1],true)){
          if(active&&!doneColor(active)) stepOne(r,c,true);
        }
      }
    }
    function endTrace(moved){
      if(typeof swallowClick==='function') swallowClick();
      if(busy){ traceSnap=null; traceDoneCol=null; traceClearSingle=null; return; }
      if(!moved&&traceDoneCol){
        paths[traceDoneCol]=[]; active=null;
        if(traceSnap&&!pathsEqual(traceSnap,paths)) hist.push(traceSnap);
        sfx('tap'); patchGrid();
      } else if(!moved&&traceClearSingle){
        paths[traceClearSingle]=[]; active=null;
        if(traceSnap&&!pathsEqual(traceSnap,paths)) hist.push(traceSnap);
        sfx('tap'); patchGrid();
      } else if(traceSnap&&!pathsEqual(traceSnap,paths)){
        hist.push(traceSnap);
        patchHudAndBar();
      }
      traceSnap=null; traceDoneCol=null; traceClearSingle=null;
    }
    function undo(){
      if(!hist.length||busy) return;
      paths=hist.pop();
      active=null;
      sfx('tap');
      patchGrid();
    }
    el.onclick=e=>{
      const b=e.target.closest('button'); if(!b||b.disabled||busy||gPaused) return;
      if(b.dataset.r==='undo'){ undo(); return; }
      if(b.dataset.r==='reset'){
        if(filled()>0){ hist.push(clonePaths()); Object.keys(paths).forEach(k=>paths[k]=[]); active=null; sfx('tap'); patchGrid(); }
        return;
      }
      if(!b.dataset.rc) return;
      /* keyboard activation fallback only (pointer taps/drags are handled cleanly by gTrace) */
      if(e.detail!==0) return;
      const [r,c]=b.dataset.rc.split(',').map(Number);
      startTrace(r,c);
      endTrace(false);
    };
    gTrace(el,'.gcell[data-rc]',(cell,first)=>{
      if(busy) return;
      const [r,c]=cell.dataset.rc.split(',').map(Number);
      if(first) startTrace(r,c); else moveTrace(r,c);
    },moved=>endTrace(moved));
    function onKey(e){
      if(gPaused||busy||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.key==='Backspace'||e.key==='z'||e.key==='Z'){
        if(hist.length){ e.preventDefault(); undo(); }
      }
    }
    gOn(document,'keydown',onKey);
    /* hint: lay down the answer's route for one color, clearing anything in its way */
    const samePath=(a,b)=>a.length===b.length&&(a.every((x,i)=>same(x,b[i]))||a.every((x,i)=>same(x,b[b.length-1-i])));
    gSolve(()=>{ const PC=['#E5484D','#2F7CF6','#2FA84F','#8E4EC6','#D98A00','#0FA3A3','#C2378F','#5B6B8C','#7A4A33','#1D4ED8'], names=Object.keys(raw.sol), rows=Array.from({length:N},()=>Array.from({length:N},()=>['','']));
      names.forEach((k,i)=>raw.sol[k].forEach(([r,c],j)=>{ rows[r][c]=[j===0||j===raw.sol[k].length-1?'●':String.fromCharCode(65+i),PC[i%PC.length]]; }));
      const way=seg=>{ const out=[]; for(let i=1;i<seg.length;i++){ const d=seg[i][0]>seg[i-1][0]?'down':seg[i][0]<seg[i-1][0]?'up':seg[i][1]>seg[i-1][1]?'right':'left'; if(out.length&&out[out.length-1][0]===d) out[out.length-1][1]++; else out.push([d,1]); } return out.map(x=>x[0]+' '+x[1]).join(', '); };
      return {a:[{g:rows}],s:names.map((k,i)=>'Path '+String.fromCharCode(65+i)+': start at row '+(raw.sol[k][0][0]+1)+', column '+(raw.sol[k][0][1]+1)+', then go '+way(raw.sol[k]))}; });
    gHint(()=>{
      if(busy) return null;
      const L=levels[li], keys=Object.keys(L.pairs);
      const col=keys.find(c=>!doneColor(c)&&!samePath(paths[c],L.sol[c]))||keys.find(c=>!samePath(paths[c],L.sol[c]));
      if(!col) return null;
      return ()=>{
        hist.push(clonePaths());
        const route=L.sol[col].map(x=>x.slice());
        keys.forEach(c=>{ if(c===col) return; const p=paths[c], k=p.findIndex(x=>route.some(y=>same(x,y)));
          if(k>=0) paths[c]=k>1?p.slice(0,k):[]; });
        paths[col]=route; active=null;
        afterLink(true);
        if(busy) return;
        hintShow(el,'Here’s the '+col+' route');
        route.forEach(x=>{ const c=cellEls[x[0]*N+x[1]]; if(c) c.classList.add('hintglow'); });
      };
    });
    start();
  };
})();
