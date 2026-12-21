'use strict';
/* Cat Naps — one cat in every row, every column and every coloured cushion, and no two cats may touch, even at a corner. */
const CAT_FACE='<svg class="cnf" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 22L9 6q1-3 4-1l8 6h6l8-6q3-2 4 1l1 16z" fill="#F0913A"/><path d="M12 14l1-5 5 4zM36 14l-1-5-5 4z" fill="#FFC9B8"/><ellipse cx="24" cy="27" rx="18" ry="15" fill="#F7A54A"/><path d="M24 12v6M18.5 13l1 5M29.5 13l-1 5" stroke="#C96A1E" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="24" cy="33" rx="9" ry="7" fill="#FFF3E0"/><path d="M11.5 26q3.5 4 7 0M29.5 26q3.5 4 7 0" fill="none" stroke="#3A2230" stroke-width="2.6" stroke-linecap="round"/><path d="M21.8 30h4.4L24 32.6z" fill="#E5657F"/><path d="M24 32.6q0 3-3.4 3M24 32.6q0 3 3.4 3" fill="none" stroke="#3A2230" stroke-width="1.8" stroke-linecap="round"/><path d="M5 29l7 1.5M5 35l7-1M43 29l-7 1.5M43 35l-7-1" stroke="#3A2230" stroke-width="1.5" stroke-linecap="round" opacity=".7"/></svg>';
(function(){
  const SIZES=[5,6,7,8,9];

  GEN.catnap=function(lv,opts){
    const L=typeof lv==='number'?lv:diffLv();
    const n=SIZES[L], N=n*n;
    const near=i=>{ const r=(i/n)|0, c=i%n; return [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1].filter(x=>x>=0); };
    const NEAR=Array.from({length:N},(_,i)=>near(i));
    const ALL=(1<<n)-1, POP=new Uint8Array(1<<n), BIT=new Int8Array(1<<n);
    for(let m=1;m<=ALL;m++){ POP[m]=POP[m>>1]+(m&1); BIT[m]=(m&1)?0:BIT[m>>1]+1; }
    const availBuf=new Uint16Array((n+1)*n), regRow=new Uint16Array(n*n);
    const vis=new Uint8Array(N), bfsQ=new Int16Array(N);
    function seats(){ for(;;){ const p=shuffle([...Array(n).keys()]); if(p.every((c,r)=>!r||Math.abs(c-p[r-1])>1)) return p; } }
    /* MRV backtracking solver: picks the most constrained row or cushion at each step, stopping at two solutions */
    function answers(g){
      regRow.fill(0);
      for(let r=0;r<n;r++){ const base=r*n; for(let c=0;c<n;c++) regRow[g[base+c]*n+r]|=1<<c; }
      for(let r=0;r<n;r++) availBuf[r]=ALL;
      const out=[], p=new Int8Array(n);
      const go=(depth,uR,uC,uK)=>{
        if(out.length>1) return;
        if(depth===n){ out.push(Array.from(p)); return; }
        const off=depth*n, nextOff=off+n;
        let bestType=0, bestIdx=-1, bestCnt=99, orCols=0;
        for(let r=0;r<n;r++){
          if(uR&(1<<r)) continue;
          const m=availBuf[off+r];
          if(!m) return;
          orCols|=m;
          const cnt=POP[m];
          if(cnt<bestCnt){ bestCnt=cnt; bestType=0; bestIdx=r; }
        }
        if((orCols|uC)!==ALL) return;
        if(bestCnt>1){
          for(let k=0;k<n;k++){
            if(uK&(1<<k)) continue;
            let sum=0; const kBase=k*n;
            for(let r=0;r<n;r++){ if(!(uR&(1<<r))) sum+=POP[availBuf[off+r]&regRow[kBase+r]]; }
            if(!sum) return;
            if(sum<bestCnt){ bestCnt=sum; bestType=1; bestIdx=k; if(sum===1) break; }
          }
        }
        const place=(r,c)=>{
          const k=g[r*n+c], colBit=1<<c, adjMask=(colBit|(c>0?colBit>>1:0)|(c<n-1?colBit<<1:0)), kBase=k*n;
          p[r]=c;
          for(let rr=0;rr<n;rr++){
            let m=availBuf[off+rr]&~colBit&~regRow[kBase+rr];
            if(rr===r-1||rr===r+1) m&=~adjMask;
            availBuf[nextOff+rr]=m;
          }
          go(depth+1,uR|(1<<r),uC|colBit,uK|(1<<k));
        };
        if(bestType===0){
          let m=availBuf[off+bestIdx];
          while(m&&out.length<2){ const lb=m&-m, c=BIT[lb]; m^=lb; place(bestIdx,c); }
        } else {
          const kBase=bestIdx*n;
          for(let r=0;r<n&&out.length<2;r++){
            if(uR&(1<<r)) continue;
            let m=availBuf[off+r]&regRow[kBase+r];
            while(m&&out.length<2){ const lb=m&-m, c=BIT[lb]; m^=lb; place(r,c); }
          }
        }
      };
      go(0,0,0,0);
      return out;
    }
    function whole(g,k,without){
      let total=0, start=-1;
      for(let i=0;i<N;i++) if(g[i]===k&&i!==without){ total++; if(start<0) start=i; }
      if(!total) return false;
      vis.fill(0); vis[start]=1; bfsQ[0]=start;
      let head=0, tail=1;
      while(head<tail){
        const nbrs=NEAR[bfsQ[head++]];
        for(let u=0;u<nbrs.length;u++){
          const j=nbrs[u];
          if(g[j]===k&&j!==without&&!vis[j]){ vis[j]=1; bfsQ[tail++]=j; }
        }
      }
      return tail===total;
    }
    const inFr=new Uint8Array(N), adj=new Int8Array(4), rows=Array.from({length:n},(_,r)=>r);
    for(;;){
      const sol=seats(), g=new Int8Array(N).fill(-1);
      const pace=sol.map(()=>.35+rand()), fr=[];
      inFr.fill(0);
      for(let r=0;r<n;r++){
        const seed=r*n+sol[r]; g[seed]=r;
      }
      for(let r=0;r<n;r++){
        const nbrs=NEAR[r*n+sol[r]];
        for(let u=0;u<nbrs.length;u++){ const j=nbrs[u]; if(g[j]<0&&!inFr[j]){ inFr[j]=1; fr.push(j); } }
      }
      /* frontier-based cushion growth: O(N) instead of random-rejection polling */
      while(fr.length){
        const fi=rnd(fr.length), i=fr[fi], nbrs=NEAR[i];
        let ac=0;
        for(let u=0;u<nbrs.length;u++){ const j=nbrs[u]; if(g[j]>=0) adj[ac++]=g[j]; }
        const k=adj[rnd(ac)];
        if(fr.length>2&&rand()>=pace[k]) continue;
        g[i]=k;
        fr[fi]=fr[fr.length-1]; fr.pop();
        for(let u=0;u<nbrs.length;u++){ const j=nbrs[u]; if(g[j]<0&&!inFr[j]){ inFr[j]=1; fr.push(j); } }
      }
      /* while another answer exists, hand one of its squares to a neighbouring cushion so that answer breaks */
      for(let t=0;t<150;t++){
        const a=answers(g); if(a.length===1) return {n,reg:Array.from(g),cats:sol.slice()};
        const alt=a.find(p=>p.some((c,r)=>c!==sol[r])); let moved=false;
        for(const r of shuffle(rows)){
          if(alt[r]===sol[r]) continue;
          const i=r*n+alt[r], gi=g[i], nbrs=NEAR[i], to=[];
          for(let u=0;u<nbrs.length;u++){ const k=g[nbrs[u]]; if(k!==gi&&!to.includes(k)) to.push(k); }
          if(to.length&&whole(g,gi,i)){ g[i]=pick(to); moved=true; break; }
        }
        if(!moved) break;
      }
    }
  };

  IMPL.catnap=function(el,preset){
    const raw=preset||GEN.catnap(diffLv());
    const n=raw.n, N=n*n, g=raw.reg.slice(), sol=raw.cats.slice();
    const COL=['#FFD166','#8FD3F4','#F7A1B5','#A5DDA0','#CDB4F6','#FFB385','#8DE0D4','#D7DB72','#C6CBD8'];
    const isCat=i=>sol[(i/n)|0]===i%n;
    /* '' empty, 'x' marked by the player, 'o' ruled out by a placed cat, 'c' cat, 'b' a wrong guess */
    let st=Array(N).fill(''), past=[], lives=3, hints=0, mode='x', busy=false;
    const HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.5 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.2-8.5 11.2-8.5 11.2z"/></svg>';
    const XI='<svg class="cnx" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
    const NAMES=['yellow','blue','pink','green','purple','orange','teal','lime','grey'];
    const cats=()=>st.filter(x=>x==='c').length;
    const pushPast=log=>{ if(!log.length) return; past.push(log); if(past.length>200) past.shift(); };
    pips(0,1);
    el.innerHTML='<div class="gwrap"><div class="ppbar"><span class="cncount">'+CAT_FACE+'<b class="num" id="cnc">0</b> / '+n+'</span><span class="cnlives" id="cnl" role="img" aria-label="3 hearts left">'+[0,1,2].map(()=>'<i class="on">'+HEART+'</i>').join('')+'</span></div>'+
      '<div class="cnb" style="--n:'+n+'" role="group" aria-label="Board, '+n+' by '+n+'">'+g.map((k,i)=>{ const r=(i/n)|0, c=i%n;
        const edge=(r&&g[i-n]!==k?' t':'')+(c&&g[i-1]!==k?' l':''); return '<button class="cnc'+edge+'" data-i="'+i+'" style="--k:'+COL[k]+'"></button>'; }).join('')+'</div>'+
      '<div id="cnm"></div><div class="cntool"><div class="cnsw" role="group" aria-label="What a tap does"><button data-m="x">'+XI+'<span>Mark</span></button><button data-m="c">'+CAT_FACE+'<span>Cat</span></button></div><button class="abtn" data-r="undo">Undo</button></div></div>';
    const board=el.querySelector('.cnb'), node=[...board.children];
    const cncEl=$('#cnc'), cnlEl=$('#cnl'), hearts=[...cnlEl.children], cnmEl=$('#cnm');
    const modeBtns=[...el.querySelectorAll('[data-m]')], undoBtn=el.querySelector('[data-r="undo"]');
    function cell(i){ const s=st[i], b=node[i]; b.className=b.className.replace(/ (is-\w|shake|a-pop|hintglow)\b/g,'')+(s?' is-'+s:''); b.innerHTML=s==='c'?CAT_FACE:s?XI:'';
      b.setAttribute('aria-label','Row '+(((i/n)|0)+1)+', column '+(i%n+1)+', '+NAMES[g[i]]+(s==='c'?', cat':s?', ruled out':'')); }
    function draw(msg,kind){
      cncEl.textContent=cats();
      hearts.forEach((h,k)=>h.classList.toggle('on',k<lives));
      cnlEl.setAttribute('aria-label',lives+' hearts left');
      cnmEl.innerHTML=gMsg(msg,kind);
      modeBtns.forEach(b=>{ const on=b.dataset.m===mode; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); });
      undoBtn.disabled=!past.length||busy;
    }
    const set=(i,v,log)=>{ log.push([i,st[i]]); st[i]=v; cell(i); };
    function settle(i){ /* a right cat rules out its row, column, cushion and the squares around it; that cannot be undone */
      st[i]='c'; const r=(i/n)|0, c=i%n; cell(i); node[i].classList.add('a-pop');
      for(let j=0;j<N;j++){ const a=(j/n)|0, b=j%n; if(j!==i&&(st[j]===''||st[j]==='x')&&(a===r||b===c||g[j]===g[i]||Math.abs(a-r)<2&&Math.abs(b-c)<2)){ st[j]='o'; cell(j); } }
      past=past.map(L=>L.filter(([j])=>st[j]===''||st[j]==='x')).filter(L=>L.length);
    }
    function won(){ if(cats()<n) return false; busy=true; draw('Sweet dreams!','ok'); sfx('good');
      const score=100-(3-lives)*15-hints*8; gLater(()=>stageClear('✓ All cats napping',lives===3?'No hearts lost':lives+(lives===1?' heart':' hearts')+' left',()=>showResult(Math.max(30,Math.round(score)))),750); return true; }
    function seat(i){
      if(st[i]==='c'||st[i]==='b'||st[i]==='o') return;
      if(isCat(i)){ settle(i); if(!won()){ sfx('good'); draw(); } return; }
      lives--; st[i]='b'; past=past.map(L=>L.filter(([j])=>j!==i)).filter(L=>L.length); cell(i); node[i].classList.add('shake'); sfx('bad');
      if(!lives){ busy=true; const got=cats(); draw('The cats wandered off','bad'); sol.forEach((c,r)=>{ const j=r*n+c; if(st[j]!=='c'){ st[j]='c'; cell(j); node[j].classList.add('late'); } });
        gLater(()=>showResult(Math.round(35*got/n),'Out of hearts with '+got+' of '+n+' cats placed'),1700); return; }
      draw('No cat naps there. '+lives+(lives===1?' heart':' hearts')+' left','bad');
    }
    function undo(){ if(!past.length||busy||gPaused) return; past.pop().reverse().forEach(([i,v])=>{ st[i]=v; cell(i); }); sfx('tap'); draw(); }
    const cellIn=(rect,x,y)=>{ const c=Math.floor((x-rect.left)/rect.width*n), r=Math.floor((y-rect.top)/rect.height*n); return r<0||c<0||r>=n||c>=n?-1:r*n+c; };
    /* marking: press and sweep to mark (or clear) several squares in one go */
    el.onpointerdown=e=>{
      if(mode!=='x'||busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.cnc')) return;
      const rect=board.getBoundingClientRect();
      if(!(rect.width>0&&rect.height>0)) return;
      const a=cellIn(rect,e.clientX,e.clientY); if(a<0||st[a]!==''&&st[a]!=='x') return;
      const to=st[a]===''?'x':'', from=st[a], log=[], ses=gSession; let px=e.clientX, py=e.clientY, moved=false;
      holdPointer(el,e.pointerId); set(a,to,log); sfx('tap');
      const end=()=>{ untrack(); gestureStop=null; releasePointer(el,e.pointerId); if(ses!==gSession) return; if(moved) swallowClick(); pushPast(log); draw(); };
      const untrack=trackPointer(e.pointerId,ev=>{
        if(ses!==gSession||gPaused) return end();
        ev.preventDefault();
        const d=Math.hypot(ev.clientX-px,ev.clientY-py), k=Math.max(1,Math.ceil(d/8)); /* step along the stroke so a fast sweep misses nothing */
        if(!moved&&d>4) moved=true;
        for(let t=1;t<=k;t++){ const i=cellIn(rect,px+(ev.clientX-px)*t/k,py+(ev.clientY-py)*t/k); if(i>=0&&st[i]===from){ moved=true; set(i,to,log); } }
        px=ev.clientX; py=ev.clientY;
      },end,end);
      gestureStop=end;
    };
    el.onclick=e=>{
      if(busy||gPaused) return;
      const m=e.target.closest('[data-m]'), u=e.target.closest('[data-r]'), c=e.target.closest('.cnc');
      if(m){ mode=m.dataset.m; sfx('tap'); draw(); }
      else if(u){ undo(); }
      else if(c&&mode==='c') seat(+c.dataset.i);
      else if(c&&e.detail===0){ const i=+c.dataset.i; if(st[i]===''||st[i]==='x'){ const log=[]; set(i,st[i]?'':'x',log); pushPast(log); sfx('tap'); draw(); } } /* keyboard press; touches were handled above */
    };
    function onKey(e){
      if(gPaused||busy||gStage!=='play'||e.metaKey||e.ctrlKey||e.altKey) return;
      if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')) return;
      if(e.key==='x'||e.key==='X'){ e.preventDefault(); mode=mode==='x'?'c':'x'; sfx('tap'); draw(); return; }
      if(e.key==='z'||e.key==='Z'){ if(past.length){ e.preventDefault(); undo(); } return; }
      const b=e.target&&e.target.closest&&e.target.closest('.cnc'); if(!b) return;
      const i=+b.dataset.i, r=(i/n)|0, c=i%n;
      const j={ArrowUp:r?i-n:i,ArrowDown:r<n-1?i+n:i,ArrowLeft:c?i-1:i,ArrowRight:c<n-1?i+1:i}[e.key];
      if(j!==undefined){ e.preventDefault(); node[j].focus(); }
      else if(e.key==='c'||e.key==='C'){ e.preventDefault(); seat(i); }
    }
    gOn(document,'keydown',onKey);
    gHint(()=>{
      if(busy) return null;
      const left=sol.map((c,r)=>r*n+c).filter(i=>st[i]!=='c'); if(!left.length) return null;
      /* give the cushion with the fewest squares still open, the one closest to being worked out */
      const free=k=>st.filter((s,j)=>s===''&&g[j]===k).length, i=left.sort((a,b)=>free(g[a])-free(g[b]))[0];
      return ()=>{ hints++; settle(i); if(!won()){ sfx('good'); draw(); hintShow(el,'A cat naps here.','.cnc[data-i="'+i+'"]'); } };
    });
    node.forEach((_,i)=>cell(i)); draw('Mark with ✕, then place your cats');
  };
})();
