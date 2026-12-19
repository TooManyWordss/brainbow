'use strict';
/* Cat Naps — one cat in every row, every column and every coloured cushion, and no two cats may touch, even at a corner. */
const CAT_FACE='<svg class="cnf" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 22L9 6q1-3 4-1l8 6h6l8-6q3-2 4 1l1 16z" fill="#F0913A"/><path d="M12 14l1-5 5 4zM36 14l-1-5-5 4z" fill="#FFC9B8"/><ellipse cx="24" cy="27" rx="18" ry="15" fill="#F7A54A"/><path d="M24 12v6M18.5 13l1 5M29.5 13l-1 5" stroke="#C96A1E" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="24" cy="33" rx="9" ry="7" fill="#FFF3E0"/><path d="M11.5 26q3.5 4 7 0M29.5 26q3.5 4 7 0" fill="none" stroke="#3A2230" stroke-width="2.6" stroke-linecap="round"/><path d="M21.8 30h4.4L24 32.6z" fill="#E5657F"/><path d="M24 32.6q0 3-3.4 3M24 32.6q0 3 3.4 3" fill="none" stroke="#3A2230" stroke-width="1.8" stroke-linecap="round"/><path d="M5 29l7 1.5M5 35l7-1M43 29l-7 1.5M43 35l-7-1" stroke="#3A2230" stroke-width="1.5" stroke-linecap="round" opacity=".7"/></svg>';
IMPL.catnap=function(el){
  const n=byDiff([5,6,7,8,9]), N=n*n;
  const COL=['#FFD166','#8FD3F4','#F7A1B5','#A5DDA0','#CDB4F6','#FFB385','#8DE0D4','#D7DB72','#C6CBD8'];
  const near=i=>{ const r=(i/n)|0, c=i%n; return [r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1].filter(x=>x>=0); };
  function seats(){ for(;;){ const p=shuffle([...Array(n).keys()]); if(p.every((c,r)=>!r||Math.abs(c-p[r-1])>1)) return p; } }
  /* every arrangement that obeys the rules, stopping at two */
  function answers(g){
    const out=[], p=[]; const go=(r,cm,gm)=>{ if(out.length>1) return; if(r===n){ out.push(p.slice()); return; }
      for(let c=0;c<n;c++){ const k=1<<g[r*n+c]; if(cm&1<<c||gm&k||r&&Math.abs(c-p[r-1])<2) continue; p[r]=c; go(r+1,cm|1<<c,gm|k); } };
    go(0,0,0); return out;
  }
  const whole=(g,k,without)=>{ const all=[]; for(let i=0;i<N;i++) if(g[i]===k&&i!==without) all.push(i); if(!all.length) return false;
    const s=new Set([all[0]]), q=[all[0]]; for(const i of q) for(const j of near(i)) if(g[j]===k&&j!==without&&!s.has(j)){ s.add(j); q.push(j); } return s.size===all.length; };
  function make(){
    for(;;){ const sol=seats(), g=new Int8Array(N).fill(-1); sol.forEach((c,r)=>{ g[r*n+c]=r; });
      /* cushions grow outwards from their cat at different speeds */
      const pace=sol.map(()=>.35+rand()); let open=N-n;
      while(open){ const i=rnd(N); if(g[i]>=0) continue; const o=near(i).filter(j=>g[j]>=0); if(!o.length) continue; const k=g[pick(o)]; if(rand()<pace[k]){ g[i]=k; open--; } }
      /* while another answer exists, hand one of its squares to a neighbouring cushion so that answer breaks */
      for(let t=0;t<150;t++){ const a=answers(g); if(a.length===1) return {sol,g};
        const alt=a.find(p=>p.some((c,r)=>c!==sol[r])); let moved=false;
        for(const r of shuffle([...Array(n).keys()])){ if(alt[r]===sol[r]) continue; const i=r*n+alt[r], to=shuffle([...new Set(near(i).map(j=>g[j]))].filter(k=>k!==g[i]));
          if(to.length&&whole(g,g[i],i)){ g[i]=to[0]; moved=true; break; } }
        if(!moved) break; } }
  }
  const P=make(), g=P.g, isCat=i=>P.sol[(i/n)|0]===i%n;
  /* '' empty, 'x' marked by the player, 'o' ruled out by a placed cat, 'c' cat, 'b' a wrong guess */
  let st=Array(N).fill(''), past=[], lives=3, hints=0, mode='x', busy=false;
  const HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.5 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.2-8.5 11.2-8.5 11.2z"/></svg>';
  const XI='<svg class="cnx" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const NAMES=['yellow','blue','pink','green','purple','orange','teal','lime','grey'];
  const cats=()=>st.filter(x=>x==='c').length;
  pips(0,1);
  el.innerHTML='<div class="gwrap"><div class="ppbar"><span class="cncount">'+CAT_FACE+'<b class="num" id="cnc">0</b> / '+n+'</span><span class="cnlives" id="cnl"></span></div>'+
    '<div class="cnb" style="--n:'+n+'" role="group" aria-label="Board, '+n+' by '+n+'">'+[...g].map((k,i)=>{ const r=(i/n)|0, c=i%n;
      const edge=(r&&g[i-n]!==k?' t':'')+(c&&g[i-1]!==k?' l':''); return '<button class="cnc'+edge+'" data-i="'+i+'" style="--k:'+COL[k]+'"></button>'; }).join('')+'</div>'+
    '<div id="cnm"></div><div class="cntool"><div class="cnsw" role="group" aria-label="What a tap does"><button data-m="x">'+XI+'<span>Mark</span></button><button data-m="c">'+CAT_FACE+'<span>Cat</span></button></div><button class="abtn" data-r="undo">Undo</button></div></div>';
  const board=el.querySelector('.cnb'), node=[...board.children];
  function cell(i){ const s=st[i], b=node[i]; b.className=b.className.replace(/ (is-\w|shake|a-pop|hintglow)\b/g,'')+(s?' is-'+s:''); b.innerHTML=s==='c'?CAT_FACE:s?XI:'';
    b.setAttribute('aria-label','Row '+(((i/n)|0)+1)+', column '+(i%n+1)+', '+NAMES[g[i]]+(s==='c'?', cat':s?', ruled out':'')); }
  function draw(msg,kind){
    $('#cnc').textContent=cats(); $('#cnl').innerHTML=[0,1,2].map(k=>'<i class="'+(k<lives?'on':'')+'">'+HEART+'</i>').join(''); $('#cnl').setAttribute('aria-label',lives+' hearts left'); $('#cnl').setAttribute('role','img');
    $('#cnm').innerHTML=gMsg(msg,kind); el.querySelectorAll('[data-m]').forEach(b=>{ b.classList.toggle('on',b.dataset.m===mode); b.setAttribute('aria-pressed',b.dataset.m===mode); });
    el.querySelector('[data-r="undo"]').disabled=!past.length||busy;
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
    if(st[i]==='c'||st[i]==='b') return;
    if(isCat(i)){ settle(i); sfx('good'); if(!won()) draw(); return; }
    lives--; st[i]='b'; past=past.map(L=>L.filter(([j])=>j!==i)).filter(L=>L.length); cell(i); node[i].classList.add('shake'); sfx('bad');
    if(!lives){ busy=true; const got=cats(); draw('The cats wandered off','bad'); P.sol.forEach((c,r)=>{ const j=r*n+c; if(st[j]!=='c'){ st[j]='c'; cell(j); node[j].classList.add('late'); } });
      gLater(()=>showResult(Math.round(35*got/n),'Out of hearts with '+got+' of '+n+' cats placed'),1700); return; }
    draw('No cat naps there. '+lives+(lives===1?' heart':' hearts')+' left','bad');
  }
  const cellAt=(x,y)=>{ const b=board.getBoundingClientRect(), c=Math.floor((x-b.left)/b.width*n), r=Math.floor((y-b.top)/b.height*n); return r<0||c<0||r>=n||c>=n?-1:r*n+c; };
  /* marking: press and sweep to mark (or clear) several squares in one go */
  el.onpointerdown=e=>{
    if(mode!=='x'||busy||gPaused||e.button>0||!e.isPrimary||!e.target.closest('.cnc')) return;
    const a=cellAt(e.clientX,e.clientY); if(a<0||st[a]!==''&&st[a]!=='x') return;
    const to=st[a]===''?'x':'', from=st[a], log=[], ses=gSession; let px=e.clientX, py=e.clientY; holdPointer(el,e.pointerId); set(a,to,log); sfx('tap');
    const end=()=>{ untrack(); gestureStop=null; if(ses!==gSession) return; past.push(log); draw(); };
    const untrack=trackPointer(e.pointerId,ev=>{ if(ses!==gSession) return end(); ev.preventDefault();
      const d=Math.hypot(ev.clientX-px,ev.clientY-py), k=Math.max(1,Math.ceil(d/8)); /* step along the stroke so a fast sweep misses nothing */
      for(let t=1;t<=k;t++){ const i=cellAt(px+(ev.clientX-px)*t/k,py+(ev.clientY-py)*t/k); if(i>=0&&st[i]===from) set(i,to,log); } px=ev.clientX; py=ev.clientY; },end,end);
    gestureStop=end;
  };
  el.onclick=e=>{
    if(busy) return; const m=e.target.closest('[data-m]'), u=e.target.closest('[data-r]'), c=e.target.closest('.cnc');
    if(m){ mode=m.dataset.m; sfx('tap'); draw(); }
    else if(u){ if(past.length){ past.pop().reverse().forEach(([i,v])=>{ st[i]=v; cell(i); }); sfx('tap'); draw(); } }
    else if(c&&mode==='c') seat(+c.dataset.i);
    else if(c&&e.detail===0){ const i=+c.dataset.i; if(st[i]===''||st[i]==='x'){ const log=[]; set(i,st[i]?'':'x',log); past.push(log); sfx('tap'); draw(); } } /* keyboard press; touches were handled above */
  };
  el.onkeydown=e=>{ const b=e.target.closest('.cnc'); if(!b||busy||gPaused) return; const i=+b.dataset.i, r=(i/n)|0, c=i%n;
    const j={ArrowUp:r?i-n:i,ArrowDown:r<n-1?i+n:i,ArrowLeft:c?i-1:i,ArrowRight:c<n-1?i+1:i}[e.key]; if(j!==undefined){ e.preventDefault(); node[j].focus(); }
    else if(e.key==='c'||e.key==='C'){ e.preventDefault(); seat(i); } };
  gHint(()=>{
    if(busy) return null;
    const left=P.sol.map((c,r)=>r*n+c).filter(i=>st[i]!=='c'); if(!left.length) return null;
    /* give the cushion with the fewest squares still open, the one closest to being worked out */
    const free=k=>st.filter((s,j)=>s===''&&g[j]===k).length, i=left.sort((a,b)=>free(g[a])-free(g[b]))[0];
    return ()=>{ hints++; settle(i); sfx('good'); if(!won()){ draw(); hintShow(el,'A cat naps here.','.cnc[data-i="'+i+'"]'); } };
  });
  node.forEach((_,i)=>cell(i)); draw('Mark with ✕, then place your cats');
};
