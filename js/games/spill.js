'use strict';
/* Color Spill — the paint starts in the top-left corner. Pick a colour and the spill takes it, soaking up every
   touching square of that colour. Cover the whole board within the move limit. */
IMPL.spill=function(el){
  const PAL=[['#E5484D','●'],['#F5A524','▲'],['#2FA84F','■'],['#2F7CF6','◆'],['#8E4EC6','★'],['#0FB5AE','✚']];
  /* n = board size, k = colours, slack = spare moves over the target */
  const CFG=byDiff([{n:8,k:4,slack:5},{n:10,k:5,slack:4},{n:12,k:5,slack:3},{n:12,k:6,slack:2},{n:14,k:6,slack:1}]);
  const n=CFG.n, K=CFG.k;
  const start=Array.from({length:n*n},()=>rnd(K));
  /* the cells joined to the corner: flood region of the corner colour */
  function region(g){
    const c=g[0], seen=new Uint8Array(n*n), q=[0]; seen[0]=1;
    for(let h=0;h<q.length;h++){ const i=q[h], r=(i/n)|0, cc=i%n;
      for(const j of [r>0?i-n:-1,r<n-1?i+n:-1,cc>0?i-1:-1,cc<n-1?i+1:-1]) if(j>=0&&!seen[j]&&g[j]===c){ seen[j]=1; q.push(j); } }
    return q;
  }
  const fill=(g,col)=>{ const out=g.slice(); for(const i of region(g)) out[i]=col; return out; };
  /* a good-but-not-perfect solver: looks two moves ahead, prefers whatever grows the spill most */
  function bestMove(g){
    let best=-1, bc=-1;
    for(let a=0;a<K;a++){ if(a===g[0]) continue;
      const g1=fill(g,a), s1=region(g1).length; if(s1===n*n) return a;
      let s2=s1; for(let b=0;b<K;b++){ if(b===a) continue; s2=Math.max(s2,region(fill(g1,b)).length); }
      const sc=s2*1000+s1; if(sc>best){ best=sc; bc=a; } }
    return bc;
  }
  function solveLen(g){ let m=0; while(region(g).length<n*n&&m<200){ g=fill(g,bestMove(g)); m++; } return m; }
  const par=solveLen(start), limit=par+CFG.slack;
  let grid=start.slice(), moves=0, hints=0, busy=false, lastWave=null;
  function draw(msg,kind){
    pips(0,1);
    const reg=new Set(region(grid));
    el.innerHTML='<div class="gwrap">'+
      '<div class="ppbar"><span>Moves <b class="num">'+moves+'</b> / '+limit+'</span><span>Spill <b class="num">'+Math.round(reg.size*100/(n*n))+'%</b></span></div>'+
      '<div class="spgrid" style="--n:'+n+'" role="img" aria-label="Board, '+Math.round(reg.size*100/(n*n))+' percent covered">'+grid.map((c,i)=>'<i class="spc'+(reg.has(i)?' in':'')+'" style="background:'+PAL[c][0]+(lastWave&&lastWave.has(i)?';--w:'+lastWave.get(i):'')+'"'+(lastWave&&lastWave.has(i)?' data-w':'')+'></i>').join('')+'</div>'+
      gMsg(msg,kind)+
      '<div class="sppal">'+PAL.slice(0,K).map(([c,s],k)=>'<button class="spk" data-c="'+k+'" style="--pc:'+c+'"'+(k===grid[0]||busy?' disabled':'')+' aria-label="Colour '+(k+1)+'"><span>'+s+'</span></button>').join('')+'</div></div>';
  }
  function play(col){
    if(busy||col===grid[0]) return;
    const before=new Set(region(grid));
    grid=fill(grid,col); moves++; sfx('tap');
    /* new cells ripple in by distance from the corner */
    const now=region(grid); lastWave=new Map();
    for(const i of now) if(!before.has(i)) lastWave.set(i,(((i/n)|0)+(i%n))*18+'ms');
    const full=now.length===n*n;
    if(full){
      busy=true; draw(moves<=par?'Perfect spill!':'Covered in '+moves+' moves','ok'); sfx('good');
      const score=moves<=par?100:Math.max(40,100-(moves-par)*12)-hints*8;
      gLater(()=>stageClear('✓ All one colour',moves+' moves · target '+par,()=>showResult(Math.max(30,Math.round(score)))),600);
    } else if(moves>=limit){
      busy=true; draw('Out of moves','bad'); sfx('bad');
      const pct=now.length/(n*n);
      gLater(()=>showResult(Math.round(35*pct),'Out of moves at '+Math.round(pct*100)+'%'),900);
    } else draw();
  }
  el.onclick=e=>{ const b=e.target.closest('[data-c]'); if(b&&!b.disabled) play(+b.dataset.c); };
  const ses=gSession;
  function onKey(e){
    if(ses!==gSession){ document.removeEventListener('keydown',onKey); return; }
    if(gPaused||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.key>='1'&&e.key<=String(K)){ e.preventDefault(); play(+e.key-1); }
  }
  document.addEventListener('keydown',onKey);
  gHint(()=>{
    if(busy) return null;
    const c=bestMove(grid);
    return ()=>{ hints++; hintShow(el,'Try this colour next.','.spk[data-c="'+c+'"]'); };
  });
  draw('Target: '+par+' moves. You have '+limit+'.');
};
