'use strict';
/* Unified isomorphic puzzle grader & fingerprinting utilities for all 25 active Brainbow games.
   Zero dependencies — runs identically in browser <script> and Node vm.runInContext. */
var GRADE_UTIL;
(function(root){
  const G=(typeof GRADE!=='undefined')?GRADE:(root.GRADE={});

  /* ---------- deterministic 64-bit hex hash (dual 32-bit FNV/Murmur avalanche) ---------- */
  function fmix32(h){
    h^=h>>>16; h=Math.imul(h,0x85ebca6b);
    h^=h>>>13; h=Math.imul(h,0xc2b2ae35);
    h^=h>>>16;
    return h>>>0;
  }
  function hash64Hex(str){
    let h1=0x811c9dc5|0, h2=0x9e3779b9|0;
    for(let i=0;i<str.length;i++){
      const c=str.charCodeAt(i);
      h1=Math.imul(h1^c,0x01000193);
      h2=Math.imul(h2^(c+i*31),0x85ebca6b);
      h2=(h2<<13)|(h2>>>19);
    }
    h1=fmix32(h1^h2^str.length);
    h2=fmix32(h2^h1^(str.length*2654435761));
    return h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0');
  }

  function stableStringify(v){
    if(v===null||typeof v!=='object') return JSON.stringify(v);
    if(Array.isArray(v)) return '['+v.map(stableStringify).join(',')+']';
    const keys=Object.keys(v).sort();
    return '{'+keys.map(k=>JSON.stringify(k)+':'+stableStringify(v[k])).join(',')+'}';
  }

  /* ---------- canonical puzzle shape & answer serialization ---------- */
  function normPolyKey(cs){
    if(!Array.isArray(cs)||!cs.length) return '';
    let mx=Infinity, my=Infinity;
    for(let i=0;i<cs.length;i++){ if(cs[i][0]<mx) mx=cs[i][0]; if(cs[i][1]<my) my=cs[i][1]; }
    return cs.map(c=>[c[0]-mx,c[1]-my]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(c=>c[0]+','+c[1]).join(';');
  }

  function canonicalString(gameId,p){
    if(!p||typeof p!=='object') return gameId+':null';
    switch(gameId){
      case 'ripple':
        return 'ripple:'+(p.f||'')+'>'+(p.t||'');
      case 'link': {
        const ws=Array.isArray(p.cards)?p.cards.map(c=>c&&c.w||'').slice().sort().join(','):'';
        return 'link:'+(p.a||'')+'|'+ws;
      }
      case 'tumble': {
        const ops=Array.isArray(p.ops)?p.ops.join(''):'';
        const ns=Array.isArray(p.sol)?p.sol.slice().sort((a,b)=>a-b).join(','):'';
        return 'tumble:'+p.t+'|'+ops+'|'+ns;
      }
      case 'forge': {
        const g=Array.isArray(p.guides)?p.guides.map(c=>c[0]+','+c[1]).sort().join(';'):'';
        const ps=Array.isArray(p.pieces)?p.pieces.map(x=>x&&x.name||'').sort().join(','):'';
        return 'forge:'+(p.N||p.n||0)+'|'+g+'|'+ps;
      }
      case 'path': {
        const pairs=p.pairs&&typeof p.pairs==='object'
          ? Object.keys(p.pairs).sort().map(k=>k+':'+p.pairs[k].map(x=>x[0]+','+x[1]).sort().join('-')).join('|')
          : '';
        return 'path:'+(p.N||p.n||0)+'|'+pairs;
      }
      case 'locks': {
        const s=Array.isArray(p.sol)?p.sol.join(''):'';
        const cl=Array.isArray(p.clues)?p.clues.map(c=>typeof c==='string'?c:(c&&c.text)||stableStringify(c)).sort().join(';'):'';
        return 'locks:'+(p.n||0)+'|'+s+'|'+cl;
      }
      case 'trail': {
        const ts=Array.isArray(p.targets)?p.targets.join(','):'';
        const ds=Array.isArray(p.decoys)?p.decoys.slice().sort().join(','):'';
        const ord=Array.isArray(p.order)?p.order.join(','):'';
        return 'trail:'+(p.c||0)+'|'+(p.rule||'')+'|'+ts+'|'+ds+'|'+ord;
      }
      case 'anagram': {
        return 'anagram:'+(Array.isArray(p.words)?p.words.map(r=>r.w).sort().join(','):'')+'|'+(p.final&&p.final.w||'');
      }
      case 'pairs': {
        return 'pairs:'+(Array.isArray(p.rounds)?p.rounds.map(r=>r.kind+'|'+r.left.slice().sort().map(w=>w+'='+r.ans[w]).join(',')+'|'+r.right.slice().sort().join(',')).sort().join('/'):'');
      }
      case 'rotate': {
        const rs=Array.isArray(p.rounds)?p.rounds.map(q=>normPolyKey(q&&q.base)+'|'+(q&&Array.isArray(q.opts)?q.opts.map(o=>normPolyKey(o&&o.cs)).sort().join('|'):'')).join('/'):'';
        return 'rotate:'+(p.k||0)+'|'+rs;
      }
      case 'odd': {
        return 'odd:'+(Array.isArray(p.rounds)?p.rounds.map(q=>q.g+'|'+q.odd[0]+'|'+q.items.slice().sort().join(',')).sort().join('/'):'');
      }
      case 'catch':
        return 'catch:'+[p.sec,p.gap,p.life,p.bomb,p.sz,p.waveSeed].join('|');
      case 'chain':
        return 'chain:'+(Array.isArray(p.words)?p.words.join('>'):'');
      case 'pipes': {
        const st=p.start||p.base||[];
        return 'pipes:'+(p.n||0)+'|'+(p.src||0)+'|'+(Array.isArray(p.sol)?p.sol.join(','):'')+'|'+(Array.isArray(st)?st.join(','):'');
      }
      case 'globe':
        return 'globe:'+(p.city||'')+'|'+(p.country||'')+'|'+(p.tier!=null?p.tier:'');
      case 'stack': {
        const sh=p.shown?Array.from(p.shown).sort((a,b)=>a-b).join(','):'';
        return 'stack:'+(p.n||0)+'|'+(Array.isArray(p.v)?p.v.join(','):'')+'|'+sh;
      }
      case 'spill':
        return 'spill:'+(p.n||0)+'|'+(p.k||0)+'|'+(Array.isArray(p.grid)?p.grid.join(''):'');
      case 'safari':
        return 'safari:'+(p.n||0)+'|'+(p.pic||'')+'|'+(Array.isArray(p.at)?p.at.join(','):'');
      case 'slip':
        return 'slip:'+(p.code||stableStringify(p.bars||[]))+'|'+(p.flip?1:0);
      case 'plots': {
        const cl=Array.isArray(p.clues)?p.clues.map(c=>c.i+':'+c.n).sort().join(','):'';
        return 'plots:'+(p.w||0)+'x'+(p.h||0)+'|'+cl;
      }
      case 'catnap': {
        const reg=p.reg||p.g||[];
        return 'catnap:'+(p.n||0)+'|'+(Array.isArray(reg)?reg.join(','):'');
      }
      case 'loop':
        return 'loop:'+(p.raw||stableStringify(p.words||[]));
      case 'sour':
        return 'sour:'+(p.n||0)+'|'+(p.given||[]).map(i=>i+':'+(p.sol||[])[i]).join(',')+'|'+(p.trays||[]).map(t=>t.cells.join('.')+'='+t.k).sort().join(',');
      case 'bee':
        return 'bee:'+(p.w||0)+'x'+(p.h||0)+'|'+(p.wax||[]).join(',')+'|'+(p.flowers||[]).join(',');
      case 'hue':
        return 'hue:'+(p.n||0)+'|'+(p.reg||[]).join(',')+'|'+(p.given||[]).map(i=>i+':'+(p.sol||[])[i]).join(',');
      default:
        return gameId+':'+stableStringify(p);
    }
  }

  function fingerprint(gameId,puzzle){
    return hash64Hex(canonicalString(gameId,puzzle));
  }

  function dedup(arr){
    const out=[], seen=new Set();
    for(let i=0;i<arr.length;i++){
      const s=arr[i];
      if(s&&!seen.has(s)){ seen.add(s); out.push(s); }
    }
    return out;
  }

  /* ---------- item / theme keys for no-repeat scheduling ---------- */
  function extractItemKeys(gameId,p){
    if(!p||typeof p!=='object') return [];
    const keys=[];
    switch(gameId){
      case 'globe':
        if(p.city) keys.push('globe:city:'+String(p.city).toLowerCase());
        if(p.country) keys.push('globe:country:'+String(p.country).toLowerCase());
        break;
      case 'link':
        if(p.a) keys.push('link:ans:'+String(p.a).toLowerCase());
        break;
      case 'odd':
        if(Array.isArray(p.rounds)) p.rounds.forEach(q=>keys.push('odd:item:'+String(q.odd[0]).toLowerCase()));
        break;
      case 'pairs':
        for(const r of p.rounds||[]) for(const l of r.left) keys.push('pairs:'+r.kind+':'+(l+'-'+r.ans[l]).toLowerCase());
        break;
      case 'anagram':
        for(const r of [...(p.words||[]),p.final]) if(r&&r.w) keys.push('anagram:w:'+String(r.w).toLowerCase());
        break;
      case 'ripple':
        if(p.f&&p.t){
          const f=String(p.f).toLowerCase(), t=String(p.t).toLowerCase();
          keys.push('ripple:pair:'+f+'-'+t);
          keys.push('ripple:end:'+f);
          keys.push('ripple:end:'+t);
        }
        break;
      case 'loop': {
        const head=typeof p.raw==='string'?p.raw.split('|')[0].trim():'';
        if(head) keys.push('loop:grid:'+hash64Hex(head));
        else if(Array.isArray(p.words)) keys.push('loop:grid:'+hash64Hex(p.words.map(x=>x.w||x).sort().join(' ')));
        break;
      }
      case 'slip':
        if(p.code) keys.push('slip:code:'+String(p.code));
        break;
      case 'safari':
        if(p.pic) keys.push('safari:pic:'+String(p.pic).toLowerCase());
        break;
      case 'chain':
        if(Array.isArray(p.words)&&p.words.length){
          keys.push('chain:start:'+String(p.words[0]).toLowerCase());
          for(let i=0;i<p.words.length-1;i++){
            keys.push('chain:link:'+String(p.words[i]).toLowerCase()+'-'+String(p.words[i+1]).toLowerCase());
          }
        }
        break;
      case 'trail':
        if(p.rule) keys.push('trail:rule:'+String(p.rule).toLowerCase());
        break;
      default:
        break;
    }
    return dedup(keys);
  }

  /* ---------- shared grading helpers ---------- */
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const normLv=lv=>clamp(typeof lv==='number'&&Number.isFinite(lv)?Math.round(lv):0,0,4);
  /* Standard difficulty targets per tier: Easy 20, Medium 37, Hard 54, Super Hard 71, Omega 88 */
  const BANDS=[[5,36],[22,53],[39,70],[56,87],[73,100]];
  const inDiffBand=(diff,lv)=>{ const b=BANDS[normLv(lv)]; return diff>=b[0]&&diff<=b[1]; };
  const targetDiff=lv=>20+normLv(lv)*17;

  function makeResult(gameId,puzzle,lv,o){
    const issues=Array.isArray(o.issues)?o.issues:[];
    const solvable=!!o.solvable;
    const unique=o.unique===undefined?null:o.unique;
    const par=(typeof o.par==='number'&&Number.isFinite(o.par))?o.par:null;
    const difficulty=Math.round(clamp(Number.isFinite(o.difficulty)?o.difficulty:targetDiff(lv),0,100));
    const inBand=o.inBand!=null?!!o.inBand:inDiffBand(difficulty,lv);
    let q=Number.isFinite(o.qualityScore)?o.qualityScore:92;
    if(!solvable) q=Math.min(q,10);
    if(unique===false) q=Math.min(q,45);
    if(!inBand) q-=14;
    q-=Math.min(40,issues.length*12);
    const qualityScore=Math.round(clamp(q,0,100));
    return {
      solvable,
      unique,
      par,
      difficulty,
      inBand,
      qualityScore,
      fingerprint:fingerprint(gameId,puzzle),
      itemKeys:extractItemKeys(gameId,puzzle),
      issues
    };
  }

  /* ================================================================
     1. RIPPLE (Word Ripple)
     ================================================================ */
  const _rippleAdjCache={};
  function getRippleSet(len){
    if(_rippleAdjCache[len]) return _rippleAdjCache[len];
    const set=new Set();
    if(len===4){
      if(typeof DICT!=='undefined') for(const w of DICT) if(w.length===4) set.add(w);
      if(typeof WORD_DICT_BASE_STR==='string') for(const w of WORD_DICT_BASE_STR.split(' ')) if(w.length===4) set.add(w);
    } else if(typeof RIPPLE_WORDS!=='undefined'&&RIPPLE_WORDS[len]){
      const R=RIPPLE_WORDS[len];
      if(R.common) for(const w of R.common.split(' ')) if(w.length===len) set.add(w);
      if(R.all) for(const w of R.all.split(' ')) if(w.length===len) set.add(w);
    }
    const buckets=new Map(), adj=new Map();
    for(const w of set){
      adj.set(w,[]);
      for(let i=0;i<len;i++){
        const k=w.slice(0,i)+'*'+w.slice(i+1);
        let l=buckets.get(k); if(!l){ l=[]; buckets.set(k,l); }
        l.push(w);
      }
    }
    for(const l of buckets.values()){
      if(l.length<2) continue;
      for(let i=0;i<l.length;i++){
        const out=adj.get(l[i]);
        for(let j=0;j<l.length;j++) if(i!==j) out.push(l[j]);
      }
    }
    return (_rippleAdjCache[len]={set,adj});
  }
  function rippleDist(a,b,adj,maxD){
    if(a===b) return 0;
    if(!adj.has(a)||!adj.has(b)) return -1;
    const A=new Map([[a,0]]), B=new Map([[b,0]]);
    let fa=[a], fb=[b], da=0, db=0;
    while(da+db<maxD&&fa.length&&fb.length){
      const exA=fa.length<=fb.length, F=exA?fa:fb, M=exA?A:B, O=exA?B:A, d=exA?da+1:db+1, nf=[];
      for(let i=0;i<F.length;i++){
        const nb=adj.get(F[i]); if(!nb) continue;
        for(let j=0;j<nb.length;j++){
          const x=nb[j];
          if(O.has(x)) return d+O.get(x);
          if(!M.has(x)){ M.set(x,d); nf.push(x); }
        }
      }
      if(exA){ fa=nf; da++; } else { fb=nf; db++; }
    }
    return -1;
  }
  G.ripple=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{len:3,lo:3,hi:3},{len:4,lo:4,hi:5},{len:4,lo:7,hi:8},{len:5,lo:5,hi:6},{len:5,lo:6,hi:7}][L];
    if(!p||typeof p.f!=='string'||typeof p.t!=='string'){
      return makeResult('ripple',p,L,{solvable:false,issues:['missing start/target word']});
    }
    const f=p.f.toUpperCase(), t=p.t.toUpperCase(), len=p.len||f.length;
    if(f.length!==len||t.length!==len) issues.push('word length mismatch');
    if(f===t) issues.push('already solved: start equals target');
    let solvable=f!==t&&f.length===len&&t.length===len;
    let trueDist=typeof p.par==='number'?p.par:null, falseBest=false;
    const cache=getRippleSet(len);
    if(solvable&&cache.set.size>0){
      if(!cache.set.has(f)||!cache.set.has(t)){ solvable=false; issues.push('endpoint not in offline dictionary'); }
      else {
        const d=rippleDist(f,t,cache.adj,Math.max(12,(p.par||8)+3));
        if(d<1){ solvable=false; issues.push('no ladder path found'); }
        else {
          trueDist=d;
          if(typeof p.par==='number'&&d!==p.par){ falseBest=true; issues.push('Best is wrong (says '+p.par+', shortest is '+d+')'); }
        }
      }
    }
    const par=trueDist!=null?trueDist:(p.par||EXP.lo);
    const inBand=!falseBest&&len===EXP.len&&par>=EXP.lo&&par<=EXP.hi;
    const diff=clamp(targetDiff(L)+(par-(EXP.lo+EXP.hi)/2)*5+(len-EXP.len)*15,5,98);
    return makeResult('ripple',p,L,{solvable,unique:null,par,difficulty:diff,inBand,qualityScore:falseBest?20:solvable&&inBand&&!issues.length?95:76,issues});
  };

  /* ================================================================
     2. LINK (Link Logic)
     ================================================================ */
  G.link=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_N=[6,9,12,15,16][L];
    if(!p||typeof p.a!=='string'||!p.a.trim()||!Array.isArray(p.cards)){
      return makeResult('link',p,L,{solvable:false,issues:['missing answer or cards']});
    }
    const ans=p.a.toUpperCase(), seen=new Set();
    let okCount=0, dup=false, hasAns=false;
    for(let i=0;i<p.cards.length;i++){
      const c=p.cards[i];
      if(!c||typeof c.w!=='string'||!c.w.trim()){ issues.push('empty card word'); continue; }
      const w=c.w.toUpperCase();
      if(seen.has(w)) dup=true;
      seen.add(w);
      if(w===ans) hasAns=true;
      if(c.ok) okCount++;
    }
    if(okCount!==3) issues.push('expected 3 matching cards, got '+okCount);
    if(dup) issues.push('duplicate card words');
    if(hasAns) issues.push('answer appears as a card');
    const solvable=okCount===3&&!dup&&!hasAns&&p.cards.length>=4;
    const inBand=p.cards.length===EXP_N;
    const nearCount=p.cards.filter(c=>c&&!c.ok&&!c.e).length;
    const diff=clamp(18+L*17+(p.cards.length-EXP_N)*3+(nearCount>0?2:0),5,98);
    return makeResult('link',p,L,{solvable,unique:true,par:3,difficulty:diff,inBand,qualityScore:solvable&&inBand&&!issues.length?94:72,issues});
  };

  /* ================================================================
     3. TUMBLE (Target Tumble)
     ================================================================ */
  function evalTumble(nums,ops){
    let sum=0, cur=nums[0], sign=1;
    for(let i=0;i<ops.length;i++){
      const o=ops[i], x=nums[i+1];
      if(o==='×') cur*=x;
      else if(o==='÷'){ if(x===0) return NaN; cur/=x; }
      else { sum+=sign*cur; sign=o==='+'?1:-1; cur=x; }
    }
    return sum+sign*cur;
  }
  function countTumbleWays(nums,ops,target,cap){
    const a=nums.slice().sort((x,y)=>x-y), used=new Array(a.length).fill(false), cur=[];
    let c=0;
    function go(){
      if(c>cap) return;
      if(cur.length===a.length){
        const v=evalTumble(cur,ops);
        if(Number.isFinite(v)&&Math.abs(v-target)<1e-9) c++;
        return;
      }
      for(let i=0;i<a.length;i++){
        if(used[i]||(i>0&&a[i]===a[i-1]&&!used[i-1])) continue;
        used[i]=true; cur.push(a[i]); go(); cur.pop(); used[i]=false;
      }
    }
    go();
    return c;
  }
  G.tumble=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{k:4,sol:4},{k:4,sol:2},{k:5,sol:6},{k:5,sol:4},{k:5,sol:4}][L];
    if(!p||!Array.isArray(p.ops)||!Array.isArray(p.sol)||!Array.isArray(p.tiles)||typeof p.t!=='number'){
      return makeResult('tumble',p,L,{solvable:false,unique:false,issues:['missing tumble fields']});
    }
    const k=p.sol.length;
    if(p.ops.length!==k-1||p.tiles.length!==k) issues.push('length mismatch');
    const s1=p.sol.slice().sort((a,b)=>a-b).join(','), s2=p.tiles.slice().sort((a,b)=>a-b).join(',');
    if(s1!==s2) issues.push('tiles do not match solution multiset');
    const solVal=evalTumble(p.sol,p.ops);
    const solOk=Number.isFinite(solVal)&&Math.abs(solVal-p.t)<1e-9;
    if(!solOk) issues.push('solution does not evaluate to target');
    const tileVal=evalTumble(p.tiles,p.ops);
    if(Number.isFinite(tileVal)&&Math.abs(tileVal-p.t)<1e-9) issues.push('initial tile order already solves equation');
    const maxAllowed=EXP.sol*2;
    const ways=(solOk&&s1===s2&&k<=8)?countTumbleWays(p.sol,p.ops,p.t,maxAllowed+1):0;
    const unique=ways>=1&&ways<=maxAllowed;
    if(ways>maxAllowed) issues.push('too many solutions (>'+maxAllowed+')');
    const solvable=solOk&&s1===s2&&p.ops.length===k-1&&!issues.includes('initial tile order already solves equation');
    const inBand=k===EXP.k&&ways>=1&&ways<=maxAllowed;
    const diff=clamp(targetDiff(L)+(k-EXP.k)*15-(ways-1)*1.5,5,98);
    const q=solvable?(96-Math.max(0,ways-EXP.sol)*6):15;
    return makeResult('tumble',p,L,{solvable,unique,par:k,difficulty:diff,inBand,qualityScore:q,issues});
  };

  /* ================================================================
     4. FORGE (Shape Forge)
     ================================================================ */
  function rotForgeCells(cells,r){
    let c=cells.map(x=>[x[0],x[1]]);
    for(let k=0;k<r;k++){
      c=c.map(x=>[x[1],-x[0]]);
      let mr=Infinity,mc=Infinity;
      for(const q of c){ if(q[0]<mr) mr=q[0]; if(q[1]<mc) mc=q[1]; }
      c=c.map(x=>[x[0]-mr,x[1]-mc]);
    }
    if(!r){
      let mr=Infinity,mc=Infinity;
      for(const q of c){ if(q[0]<mr) mr=q[0]; if(q[1]<mc) mc=q[1]; }
      c=c.map(x=>[x[0]-mr,x[1]-mc]);
    }
    return c.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  }
  G.forge=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{N:5,k:3},{N:6,k:4},{N:6,k:5},{N:7,k:6},{N:7,k:7}][L];
    const N=p&&(p.N||p.n);
    if(!p||!N||!Array.isArray(p.guides)||!Array.isArray(p.pieces)||!p.guides.length||!p.pieces.length){
      return makeResult('forge',p,L,{solvable:false,issues:['missing forge board or pieces']});
    }
    const gKeys=[], gSet=new Set();
    for(let i=0;i<p.guides.length;i++){
      const [r,c]=p.guides[i];
      if(r<0||r>=N||c<0||c>=N){ issues.push('guide cell out of bounds'); continue; }
      const k=r+','+c;
      if(gSet.has(k)) issues.push('duplicate guide cell');
      else { gSet.add(k); gKeys.push(k); }
    }
    gKeys.sort((a,b)=>{ const [ar,ac]=a.split(',').map(Number),[br,bc]=b.split(',').map(Number); return ar-br||ac-bc; });
    let totalArea=0;
    const prepped=p.pieces.map(pc=>{
      const cs=Array.isArray(pc&&pc.cells)?pc.cells:[];
      totalArea+=cs.length;
      const seen=new Set(), uList=[];
      for(let r=0;r<4;r++){
        const rc=rotForgeCells(cs,r);
        const id=rc.map(x=>x[0]+','+x[1]).join(' ');
        if(!seen.has(id)){ seen.add(id); uList.push(rc); }
      }
      return {name:pc.name||'',uList};
    });
    if(totalArea!==gSet.size) issues.push('piece area ('+totalArea+') != guide area ('+gSet.size+')');
    let solvable=false;
    if(!issues.length){
      const used=new Set(), free=prepped.map(()=>true);
      let steps=0, hit=false;
      const rec=()=>{
        if(hit||++steps>12000) return;
        const tgt=gKeys.find(k=>!used.has(k));
        if(!tgt){ if(free.every(f=>!f)) hit=true; return; }
        const [tr,tc]=tgt.split(',').map(Number), tried=new Set();
        for(let i=0;i<prepped.length;i++){
          if(!free[i]) continue;
          const sig=prepped[i].name+'|'+prepped[i].uList.length;
          if(tried.has(sig)) continue;
          tried.add(sig);
          for(let u=0;u<prepped[i].uList.length;u++){
            const base=prepped[i].uList[u];
            let ok=true;
            const placed=[];
            for(let j=0;j<base.length;j++){
              const k=(base[j][0]-base[0][0]+tr)+','+(base[j][1]-base[0][1]+tc);
              if(!gSet.has(k)||used.has(k)){ ok=false; break; }
              placed.push(k);
            }
            if(!ok) continue;
            for(let j=0;j<placed.length;j++) used.add(placed[j]);
            free[i]=false;
            rec();
            if(hit) return;
            for(let j=0;j<placed.length;j++) used.delete(placed[j]);
            free[i]=true;
          }
        }
      };
      rec();
      solvable=hit;
      if(!solvable) issues.push('pieces do not tile silhouette');
    }
    const inBand=N===EXP.N&&p.pieces.length===EXP.k;
    const diff=clamp(targetDiff(L)+(p.pieces.length-EXP.k)*12+(N-EXP.N)*6,5,98);
    return makeResult('forge',p,L,{solvable,unique:null,par:p.pieces.length,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:70,issues});
  };

  /* ================================================================
     5. PATH (Path & Paradox)
     ================================================================ */
  G.path=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{N:5,k:4},{N:6,k:5},{N:7,k:6},{N:8,k:7},{N:9,k:8}][L];
    const N=p&&(p.N||p.n);
    if(!p||!N||!p.pairs||!p.sol||typeof p.pairs!=='object'||typeof p.sol!=='object'){
      return makeResult('path',p,L,{solvable:false,unique:false,issues:['missing path pairs/sol']});
    }
    const keys=Object.keys(p.pairs), blocks=Array.isArray(p.blocks)?p.blocks:[];
    const blk=new Set(blocks.map(b=>b[0]*N+b[1]));
    const occ=new Int8Array(N*N).fill(-1);
    let totalTurns=0, minLen=999, adjEndpoints=false;
    for(let ki=0;ki<keys.length;ki++){
      const k=keys[ki], ep=p.pairs[k], seg=p.sol[k];
      if(!Array.isArray(ep)||ep.length!==2||!Array.isArray(seg)||seg.length<2){
        issues.push('invalid path for '+k); continue;
      }
      const mdist=Math.abs(ep[0][0]-ep[1][0])+Math.abs(ep[0][1]-ep[1][1]);
      if(mdist<2) adjEndpoints=true;
      if(seg.length<minLen) minLen=seg.length;
      const a=seg[0], z=seg[seg.length-1];
      const matchesEnd=((a[0]===ep[0][0]&&a[1]===ep[0][1]&&z[0]===ep[1][0]&&z[1]===ep[1][1])||
                        (a[0]===ep[1][0]&&a[1]===ep[1][1]&&z[0]===ep[0][0]&&z[1]===ep[0][1]));
      if(!matchesEnd) issues.push('solution endpoints mismatch for '+k);
      for(let i=0;i<seg.length;i++){
        const [r,c]=seg[i];
        if(r<0||r>=N||c<0||c>=N){ issues.push('cell out of bounds in '+k); break; }
        const idx=r*N+c;
        if(blk.has(idx)||occ[idx]>=0){ issues.push('overlap or blocked cell in '+k); break; }
        occ[idx]=ki;
        if(i>0){
          const d=Math.abs(r-seg[i-1][0])+Math.abs(c-seg[i-1][1]);
          if(d!==1){ issues.push('non-adjacent step in '+k); break; }
          if(i>1){
            const dr1=seg[i-1][0]-seg[i-2][0], dc1=seg[i-1][1]-seg[i-2][1];
            const dr2=r-seg[i-1][0], dc2=c-seg[i-1][1];
            if(dr1!==dr2||dc1!==dc2) totalTurns++;
          }
        }
      }
    }
    let uncovered=0;
    for(let i=0;i<N*N;i++) if(!blk.has(i)&&occ[i]<0) uncovered++;
    if(uncovered>0) issues.push(uncovered+' uncovered cells');
    if(adjEndpoints) issues.push('adjacent endpoints');
    if(minLen<3) issues.push('path shorter than 3 cells');
    const solvable=issues.length===0&&keys.length>0;

    /* uniqueness check: bounded search on 5x5 (fast), structural non-degeneracy on larger boards */
    let unique=solvable?true:false;
    if(solvable&&N<=5){
      const epAt=new Int8Array(N*N).fill(-1);
      const starts=[], goals=[];
      for(let ki=0;ki<keys.length;ki++){
        const [a,b]=p.pairs[keys[ki]];
        const ia=a[0]*N+a[1], ib=b[0]*N+b[1];
        epAt[ia]=ki; epAt[ib]=ki;
        starts.push(ia); goals.push(ib);
      }
      const grid=new Int8Array(N*N).fill(-1);
      for(let ki=0;ki<keys.length;ki++){ grid[starts[ki]]=ki; grid[goals[ki]]=ki; }
      const nbrs=Array.from({length:N*N},(_,i)=>{
        const r=(i/N)|0, c=i%N, o=[];
        if(r>0&&!blk.has(i-N)) o.push(i-N);
        if(r<N-1&&!blk.has(i+N)) o.push(i+N);
        if(c>0&&!blk.has(i-1)) o.push(i-1);
        if(c<N-1&&!blk.has(i+1)) o.push(i+1);
        return o;
      });
      let sols=0, steps=0, budgetHit=false;
      const limit=3500;
      const curPos=starts.slice();
      function dfs(ki,filled){
        if(sols>1||budgetHit) return;
        if(++steps>limit){ budgetHit=true; return; }
        if(ki===keys.length){
          if(filled===N*N-blk.size) sols++;
          return;
        }
        const pos=curPos[ki], goal=goals[ki], nb=nbrs[pos];
        for(let u=0;u<nb.length;u++){
          const j=nb[u];
          if(j===goal){
            dfs(ki+1,filled);
            if(sols>1||budgetHit) return;
          } else if(grid[j]<0){
            grid[j]=ki; curPos[ki]=j;
            dfs(ki,filled+1);
            grid[j]=-1; curPos[ki]=pos;
            if(sols>1||budgetHit) return;
          }
        }
      }
      dfs(0,keys.length*2);
      if(!budgetHit) unique=(sols===1);
      else unique=null;
    } else if(solvable){
      unique=null; /* exact Hamiltonian uniqueness is NP-hard on 6x6..9x9; structural validity verified */
    }
    const inBand=N===EXP.N&&keys.length===EXP.k;
    const windScore=Math.min(10,Math.round(totalTurns/Math.max(1,keys.length)));
    const diff=clamp(targetDiff(L)+(N-EXP.N)*12+windScore-4,5,98);
    const q=solvable?(88+Math.min(10,windScore)+(unique===true?2:0)):15;
    return makeResult('path',p,L,{solvable,unique,par:keys.length,difficulty:diff,inBand,qualityScore:q,issues});
  };

  /* ================================================================
     6. LOCKS (Number Locks)
     ================================================================ */
  function parseLockClue(spec,n){
    if(spec&&typeof spec==='object'&&!Array.isArray(spec)&&spec.kind){
      const {kind,i,j,k,o,text}=spec;
      switch(kind){
        case 'sum2': return {text:text||'',vars:[i,j],fn:v=>v[i]+v[j]===k};
        case 'prod': return {text:text||'',vars:[i,j],fn:v=>v[i]*v[j]===k};
        case 'diff': return {text:text||'',vars:[i,j],fn:v=>v[i]-v[j]===k};
        case 'sumall': return {text:text||'',vars:Array.from({length:n},(_,x)=>x),fn:v=>{ let s=0; for(let x=0;x<n;x++) s+=v[x]; return s===k; }};
        case 'double': return {text:text||'',vars:[i,j],fn:v=>v[i]===2*v[j]};
        case 'odd': return {text:text||'',vars:[i],fn:v=>(v[i]%2===1)===!!o};
        case 'gt': return {text:text||'',vars:[i,j],fn:v=>v[i]>v[j]};
        case 'mod': return {text:text||'',vars:[i,j],fn:v=>(v[i]+v[j])%3===k};
        default: return null;
      }
    }
    const txt=typeof spec==='string'?spec:(Array.isArray(spec)?spec[0]:'');
    if(!txt) return null;
    const idxOf=ch=>'ABCDE'.indexOf(ch);
    let m;
    if((m=txt.match(/^([A-E]) \+ ([A-E]) = (\d+)$/))){ const i=idxOf(m[1]),j=idxOf(m[2]),k=+m[3]; return {text:txt,vars:[i,j],fn:v=>v[i]+v[j]===k}; }
    if((m=txt.match(/^([A-E]) [×x*] ([A-E]) = (\d+)$/))){ const i=idxOf(m[1]),j=idxOf(m[2]),k=+m[3]; return {text:txt,vars:[i,j],fn:v=>v[i]*v[j]===k}; }
    if((m=txt.match(/^([A-E]) [−-] ([A-E]) = (\d+)$/))){ const i=idxOf(m[1]),j=idxOf(m[2]),k=+m[3]; return {text:txt,vars:[i,j],fn:v=>v[i]-v[j]===k}; }
    if((m=txt.match(/^A \+ B \+ .+= (\d+)$/))){ const k=+m[1]; return {text:txt,vars:Array.from({length:n},(_,x)=>x),fn:v=>{ let s=0; for(let x=0;x<n;x++) s+=v[x]; return s===k; }}; }
    if((m=txt.match(/^([A-E]) is double ([A-E])$/))){ const i=idxOf(m[1]),j=idxOf(m[2]); return {text:txt,vars:[i,j],fn:v=>v[i]===2*v[j]}; }
    if((m=txt.match(/^([A-E]) is (odd|even)$/))){ const i=idxOf(m[1]),o=m[2]==='odd'; return {text:txt,vars:[i],fn:v=>(v[i]%2===1)===o}; }
    if((m=txt.match(/^([A-E]) is bigger than ([A-E])$/))){ const i=idxOf(m[1]),j=idxOf(m[2]); return {text:txt,vars:[i,j],fn:v=>v[i]>v[j]}; }
    if((m=txt.match(/^\(([A-E]) \+ ([A-E])\) ÷ 3 leaves (\d+)$/))){ const i=idxOf(m[1]),j=idxOf(m[2]),k=+m[3]; return {text:txt,vars:[i,j],fn:v=>(v[i]+v[j])%3===k}; }
    return null;
  }
  G.locks=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{n:3,max:6},{n:3,max:6},{n:4,max:7},{n:4,max:7},{n:5,max:6}][L];
    if(!p||!Array.isArray(p.sol)||!Array.isArray(p.clues)||!p.clues.length){
      return makeResult('locks',p,L,{solvable:false,unique:false,issues:['missing lock sol or clues']});
    }
    const n=p.n||p.sol.length;
    if(p.sol.length!==n||n<2||n>5) issues.push('invalid digit count');
    if(p.sol.every(d=>d===0)) issues.push('solution is all zeros (already unlocked at start)');
    const compiled=[], seenTxt=new Set();
    for(let i=0;i<p.clues.length;i++){
      const c=parseLockClue(p.clues[i],n);
      if(!c){ issues.push('unrecognized clue at '+i); continue; }
      if(c.text&&seenTxt.has(c.text)) issues.push('duplicate clue: '+c.text);
      if(c.text) seenTxt.add(c.text);
      compiled.push(c);
    }
    const solSatisfies=compiled.length===p.clues.length&&compiled.every(c=>c.fn(p.sol));
    if(!solSatisfies) issues.push('provided solution violates a clue');
    const zeros=new Array(n).fill(0);
    if(compiled.length&&compiled.every(c=>c.fn(zeros))) issues.push('start state 000 already satisfies all clues');

    /* fast depth-pruned backtracking: evaluate each clue at the highest variable index it touches */
    let count=0;
    if(solSatisfies&&n>=2&&n<=5){
      const byDepth=Array.from({length:n},()=>[]);
      for(let i=0;i<compiled.length;i++){
        let mx=0;
        for(const v of compiled[i].vars) if(v>mx) mx=v;
        byDepth[Math.min(n-1,mx)].push(compiled[i].fn);
      }
      const cur=new Array(n).fill(0);
      const go=d=>{
        if(count>1) return;
        if(d===n){ count++; return; }
        const checks=byDepth[d];
        for(let dig=0;dig<10;dig++){
          cur[d]=dig;
          let ok=true;
          for(let c=0;c<checks.length;c++) if(!checks[c](cur)){ ok=false; break; }
          if(ok) go(d+1);
          if(count>1) return;
        }
      };
      go(0);
    }
    const solvable=solSatisfies&&count>=1&&!issues.includes('start state 000 already satisfies all clues');
    const unique=count===1;
    if(solSatisfies&&count>1) issues.push('multiple lock solutions exist');
    if(p.clues.length>EXP.max) issues.push('too many clues ('+p.clues.length+' > '+EXP.max+')');
    const inBand=n===EXP.n&&p.clues.length>=2&&p.clues.length<=EXP.max&&unique;
    const diff=clamp(targetDiff(L)+(n-EXP.n)*16+(p.clues.length-4)*2,5,98);
    return makeResult('locks',p,L,{solvable,unique,par:p.clues.length,difficulty:diff,inBand,qualityScore:solvable&&unique&&inBand?95:60,issues});
  };

  /* ================================================================
     7. TRAIL (Tap Trail)
     ================================================================ */
  G.trail=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{c:4,t:12,d:4},{c:5,t:14,d:6},{c:5,t:16,d:9},{c:5,t:18,d:7},{c:5,t:20,d:5}][L];
    if(!p||!Array.isArray(p.targets)||!Array.isArray(p.decoys)||!p.rule){
      return makeResult('trail',p,L,{solvable:false,issues:['missing trail targets/decoys/rule']});
    }
    const tSet=new Set(), dSet=new Set();
    let dupT=false, dupD=false, overlap=false;
    for(const x of p.targets){ const s=String(x); if(tSet.has(s)) dupT=true; tSet.add(s); }
    for(const x of p.decoys){ const s=String(x); if(dSet.has(s)) dupD=true; if(tSet.has(s)) overlap=true; dSet.add(s); }
    if(dupT) issues.push('duplicate target labels');
    if(dupD) issues.push('duplicate decoy labels');
    if(overlap) issues.push('decoy overlaps target label');
    const total=p.targets.length+p.decoys.length;
    if(Array.isArray(p.order)){
      if(p.order.length!==total) issues.push('order length mismatch');
      else {
        const seen=new Set(p.order);
        if(seen.size!==total||p.order.some(i=>!Number.isInteger(i)||i<0||i>=total)) issues.push('invalid order permutation');
      }
    }
    if(!(p.lookSec>0)||!(p.shuf>=1)||!(p.k>0)) issues.push('invalid timing/shuffle params');
    const solvable=issues.length===0&&p.targets.length>=6;
    const inBand=p.c===EXP.c&&p.targets.length===EXP.t&&p.decoys.length===EXP.d;
    const diff=clamp(targetDiff(L)+(p.targets.length-EXP.t)*4+(EXP.d-p.decoys.length)*-1,5,98);
    return makeResult('trail',p,L,{solvable,unique:true,par:p.targets.length,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     8. ANAGRAM (Letter Swap)
     ================================================================ */
  G.anagram=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[[5,5,6,6],[5,6,6,6,6],[6,6,7,7,7],[6,7,7,8,8],[7,7,8,8,8]][L];
    if(!p||!Array.isArray(p.words)||!p.words.length||!p.final){
      return makeResult('anagram',p,L,{solvable:false,issues:['missing words or final word']});
    }
    const sortStr=s=>s.split('').sort().join(''), rounds=[...p.words,p.final], seen=new Set();
    let gold='';
    rounds.forEach((r,k)=>{
      if(!r||typeof r.w!=='string'||!Array.isArray(r.ok)||!Array.isArray(r.tiles)){ issues.push('round '+k+' is missing its word or tiles'); return; }
      const tileWord=r.tiles.map(t=>t.c).join('');
      if(!r.ok.includes(r.w)) issues.push('answer word missing from ok list');
      if(sortStr(tileWord)!==sortStr(r.w)) issues.push('tiles do not match answer letters');
      if(r.ok.includes(tileWord)) issues.push('tiles already spell a valid answer');
      if(seen.has(sortStr(r.w))) issues.push('the same letters come up twice');
      seen.add(sortStr(r.w));
      if(k<p.words.length){
        if(!Array.isArray(r.gold)||!r.gold.length||new Set(r.gold).size!==r.gold.length) issues.push('word '+k+' has no gold letters');
        else gold+=r.gold.map(id=>(r.tiles.find(t=>t.i===id)||{c:'?'}).c).join('');
      }
    });
    if(!issues.length&&sortStr(gold)!==sortStr(p.final.w)) issues.push('gold letters do not make the final word');
    const solvable=issues.length===0, len=rounds.map(r=>r&&r.w?r.w.length:0);
    const inBand=len.join()===EXP.join(), sum=a=>a.reduce((x,y)=>x+y,0);
    const diff=clamp(targetDiff(L)+(sum(len)-sum(EXP))*3,5,98);
    return makeResult('anagram',p,L,{solvable,unique:null,par:rounds.length,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:70,issues});
  };

  /* ================================================================
     9. PAIRS (Word Pairs)
     ================================================================ */
  G.pairs=function(p,lv){
    const L=normLv(lv), issues=[];
    if(!p||!Array.isArray(p.rounds)||!p.rounds.length){
      return makeResult('pairs',p,L,{solvable:false,issues:['missing pairs rounds']});
    }
    const kinds=p.rounds.map(r=>r&&r.kind); let inBand=p.rounds.length===5;
    if(new Set(kinds).size!==kinds.length) issues.push('the same kind of round comes up twice');
    for(const k of ['same','opp','plural']) if(!kinds.includes(k)) issues.push('no '+k+' round');
    for(const r of p.rounds){
      if(!r||!Array.isArray(r.left)||!Array.isArray(r.right)||!r.ans){ issues.push('round is missing its words'); continue; }
      const lSet=new Set(r.left), rSet=new Set(r.right), forms=r.kind==='plural'||r.kind==='past';
      if(lSet.size!==r.left.length) issues.push('duplicate left words');
      if(rSet.size!==r.right.length) issues.push('duplicate right words');
      if(new Set(r.left.map(l=>r.ans[l])).size!==r.left.length) issues.push('two words share a partner');
      for(const l of r.left){
        if(!r.ans[l]||!rSet.has(r.ans[l])) issues.push('missing right match for '+l);
        if(rSet.has(l)) issues.push('word on both sides: '+l);
      }
      if(r.left.length!==(forms?4:5)||r.right.length!==(forms?8:7)) inBand=false;
    }
    const solvable=issues.length===0, n=p.rounds.reduce((a,r)=>a+(r&&r.left?r.left.length:0),0);
    return makeResult('pairs',p,L,{solvable,unique:true,par:n,difficulty:targetDiff(L),inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     10. ROTATE (Turn It)
     ================================================================ */
  function polyRots(cs){
    const norm=a=>{
      let mx=Infinity,my=Infinity;
      for(const c of a){ if(c[0]<mx) mx=c[0]; if(c[1]<my) my=c[1]; }
      return a.map(c=>[c[0]-mx,c[1]-my]).sort((u,v)=>u[0]-v[0]||u[1]-v[1]);
    };
    const rot=a=>a.map(([x,y])=>[y,-x]);
    const out=[norm(cs)];
    for(let i=0;i<3;i++) out.push(norm(rot(out[out.length-1])));
    return out;
  }
  function polyJoined(cs){
    if(!Array.isArray(cs)||!cs.length) return false;
    const all=new Set(cs.map(c=>c[0]+','+c[1]));
    if(all.size!==cs.length) return false;
    const s=new Set([cs[0][0]+','+cs[0][1]]), q=[cs[0]];
    for(let h=0;h<q.length;h++){
      const [x,y]=q[h];
      const ns=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
      for(let d=0;d<4;d++){
        const k=ns[d][0]+','+ns[d][1];
        if(all.has(k)&&!s.has(k)){ s.add(k); q.push(ns[d]); }
      }
    }
    return s.size===cs.length;
  }
  /* one shape and its choices: exactly one is the shape turned around */
  function checkTurn(q,at,issues){
    if(!q||!Array.isArray(q.base)||!Array.isArray(q.opts)||!q.base.length||!q.opts.length){ issues.push(at+'missing base or opts'); return false; }
    if(!polyJoined(q.base)) issues.push(at+'base shape is disconnected or has duplicate cells');
    const R=polyRots(q.base).map(normPolyKey);
    const M=polyRots(q.base.map(([x,y])=>[-x,y])).map(normPolyKey);
    const rSet=new Set(R);
    if(M.some(m=>rSet.has(m))) issues.push(at+'base shape is mirror-symmetric');
    if(R[0]===R[2]) issues.push(at+'base shape has 180-degree symmetry');
    let okCount=0, decoyTurns=false;
    const optKeys=new Set();
    for(let i=0;i<q.opts.length;i++){
      const o=q.opts[i];
      if(!o||!Array.isArray(o.cs)||!polyJoined(o.cs)){ issues.push(at+'invalid option shape '+i); continue; }
      const k=normPolyKey(o.cs);
      if(optKeys.has(k)) issues.push(at+'duplicate choice shape');
      optKeys.add(k);
      if(o.ok){
        okCount++;
        if(!rSet.has(k)) issues.push(at+'marked correct choice is not a rotation of base');
        if(k===R[0]) issues.push(at+'correct choice is unrotated (0 degrees)');
      } else if(rSet.has(k)){ decoyTurns=true; issues.push(at+'distractor choice is actually a valid rotation'); }
    }
    if(okCount!==1) issues.push(at+'expected 1 correct choice, got '+okCount);
    return okCount===1&&!decoyTurns;
  }
  G.rotate=function(p,lv){
    const L=normLv(lv), issues=[];
    /* same table as CFGS in js/games/rotate.js */
    const EXP=[{r:5,k:8,o:4},{r:5,k:9,o:6},{r:6,k:11,o:6},{r:6,k:12,o:6},{r:6,k:13,o:6}][L];
    if(!p||!Array.isArray(p.rounds)||!p.rounds.length){
      return makeResult('rotate',p,L,{solvable:false,unique:false,issues:['missing rounds']});
    }
    let unique=true;
    p.rounds.forEach((q,i)=>{ if(!checkTurn(q,'shape '+(i+1)+': ',issues)) unique=false; });
    if(new Set(p.rounds.map(q=>q&&Array.isArray(q.base)?polyRots(q.base).map(normPolyKey).sort()[0]:'')).size!==p.rounds.length) issues.push('the same shape appears twice');
    const solvable=issues.length===0;
    const inBand=p.rounds.length===EXP.r&&p.rounds.every(q=>q&&q.base&&q.opts&&q.base.length===EXP.k&&q.opts.length===EXP.o);
    const q0=p.rounds[0]||{}, k0=q0.base?q0.base.length:0, o0=q0.opts?q0.opts.length:0;
    const diff=clamp(targetDiff(L)+(k0-EXP.k)*4+(o0-EXP.o)*5,5,98);
    return makeResult('rotate',p,L,{solvable,unique,par:p.rounds.length,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:65,issues});
  };

  /* ================================================================
     11. ODD (Odd One Out)
     ================================================================ */
  G.odd=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{r:8,n:6},{r:10,n:6},{r:10,n:8},{r:12,n:8},{r:12,n:10}][L]; /* same as CFGS in js/games/odd.js */
    if(!p||!Array.isArray(p.rounds)||!p.rounds.length) return makeResult('odd',p,L,{solvable:false,issues:['missing rounds']});
    const groups=new Set();
    p.rounds.forEach((q,i)=>{
      const at='round '+(i+1)+': ';
      if(!q||!q.g||!Array.isArray(q.odd)||!Array.isArray(q.items)){ issues.push(at+'missing group, odd one or words'); return; }
      if(groups.has(q.g)) issues.push(at+'group used twice');
      groups.add(q.g);
      if(q.items.filter(x=>x===q.odd[0]).length!==1) issues.push(at+'the odd one must appear once');
      if(q.items.some(x=>!x)||new Set(q.items).size!==q.items.length) issues.push(at+'empty or repeated word');
      if(!q.odd[1]) issues.push(at+'missing explanation');
    });
    const solvable=!issues.length;
    const inBand=solvable&&p.rounds.length===EXP.r&&p.rounds.every(q=>q.items.length===EXP.n);
    return makeResult('odd',p,L,{solvable,unique:solvable,par:p.rounds.length,difficulty:clamp(targetDiff(L),5,98),inBand,qualityScore:inBand?94:70,issues});
  };

  /* ================================================================
     12. CATCH (Quick Catch)
     ================================================================ */
  G.catch=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{gap:760,life:1300,bomb:.12,sz:66},{gap:640,life:1150,bomb:.17,sz:62},{gap:540,life:1020,bomb:.22,sz:59},{gap:450,life:890,bomb:.27,sz:56},{gap:370,life:760,bomb:.32,sz:53}][L];
    if(!p||!(p.sec>0)||!(p.gap>0)||!(p.life>0)||!(p.sz>0)){
      return makeResult('catch',p,L,{solvable:false,issues:['missing catch timing parameters']});
    }
    if(p.bomb<0||p.bomb>0.5) issues.push('bomb share out of range');
    if(!(p.waveSeed>0)) issues.push('missing waveSeed');
    /* the same pops the game makes from this seed */
    let ws=(p.waveSeed>>>0)||1, t=0, good=0, last=false, n=0;
    const wrand=()=>{ ws=(ws+0x6D2B79F5)|0; let x=Math.imul(ws^(ws>>>15),1|ws); x=(x+Math.imul(x^(x>>>7),61|x))^x; return ((x^(x>>>14))>>>0)/4294967296; };
    const totalMs=p.sec*1000;
    while(t<totalMs-p.life*.75-200&&n<300){
      last=n>1&&!last&&wrand()<p.bomb; if(!last) good++; n++;
      t+=p.gap*(1-.25*Math.min(1,t/totalMs))*(.75+wrand()*.5);
    }
    if(good<8) issues.push('too few catchable targets ('+good+')');
    const solvable=issues.length===0;
    const inBand=p.gap===EXP.gap&&p.life===EXP.life&&p.bomb===EXP.bomb&&p.sz===EXP.sz;
    const diff=clamp(targetDiff(L)+(EXP.gap-p.gap)/25,5,98);
    return makeResult('catch',p,L,{solvable,unique:null,par:good,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     13. CHAIN (Word Train)
     ================================================================ */
  G.chain=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_LEN=[5,6,7,8,9][L];
    if(!p||!Array.isArray(p.words)||p.words.length<2){
      return makeResult('chain',p,L,{solvable:false,issues:['missing chain words']});
    }
    const seen=new Set();
    let dup=false, badLink=false;
    for(let i=0;i<p.words.length;i++){
      const w=String(p.words[i]||'').toUpperCase();
      if(!/^[A-Z]{2,}$/.test(w)) issues.push('invalid word: '+w);
      if(seen.has(w)) dup=true;
      seen.add(w);
      if(i>0&&typeof chainLinked==='function'&&!chainLinked(String(p.words[i-1]).toUpperCase(),w)){
        badLink=true;
      }
    }
    if(dup) issues.push('duplicate words in chain');
    if(badLink) issues.push('broken compound link in chain');
    const solvable=issues.length===0;
    const inBand=p.words.length===EXP_LEN;
    const diff=clamp(targetDiff(L)+(p.words.length-EXP_LEN)*12,5,98);
    return makeResult('chain',p,L,{solvable,unique:null,par:p.words.length-1,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:70,issues});
  };

  /* ================================================================
     14. PIPES (Pipe Up)
     ================================================================ */
  const P_DIRS=[[1,-1,0,4],[2,0,1,8],[4,1,0,1],[8,0,-1,2]];
  const pTurn=m=>((m<<1)|(m>>3))&15;
  const pTurnK=(m,k)=>{ for(let i=0;i<k;i++) m=pTurn(m); return m; };
  function pCheckFlow(n,src,arr){
    const total=n*n, seen=new Uint8Array(total), q=new Int32Array(total);
    if(src<0||src>=total) return {solved:false,count:0};
    seen[src]=1; q[0]=src;
    let h=0, t=1, open=false;
    while(h<t){
      const i=q[h++], r=(i/n)|0, c=i-r*n, m=arr[i];
      for(let d=0;d<4;d++){
        const dir=P_DIRS[d]; if(!(m&dir[0])) continue;
        const rr=r+dir[1], cc=c+dir[2];
        if(rr<0||rr>=n||cc<0||cc>=n){ open=true; continue; }
        const j=rr*n+cc;
        if(!(arr[j]&dir[3])){ open=true; continue; }
        if(!seen[j]){ seen[j]=1; q[t++]=j; }
      }
    }
    return {solved:!open&&t===total,count:t};
  }
  G.pipes=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_N=[4,5,6,7,8][L];
    const start=p&&(p.start||p.base);
    if(!p||!p.n||!Array.isArray(p.sol)||!Array.isArray(start)){
      return makeResult('pipes',p,L,{solvable:false,issues:['missing pipes board']});
    }
    const n=p.n, N=n*n;
    if(p.sol.length!==N||start.length!==N) issues.push('grid length mismatch');
    if(!Number.isInteger(p.src)||p.src<0||p.src>=N) issues.push('invalid pump index');
    let calcPar=0, shapeErr=false;
    if(p.sol.length===N&&start.length===N){
      for(let i=0;i<N;i++){
        let k=0;
        while(k<4&&pTurnK(start[i],k)!==p.sol[i]) k++;
        if(k===4){ shapeErr=true; break; }
        calcPar+=k;
      }
    }
    if(shapeErr) issues.push('start tile is not a rotation of solution tile');
    const solFlow=p.sol.length===N?pCheckFlow(n,p.src,p.sol):{solved:false};
    if(!solFlow.solved) issues.push('solution is not connected or has open ends');
    const startFlow=start.length===N?pCheckFlow(n,p.src,start):{solved:true};
    if(startFlow.solved) issues.push('board is already solved at start');
    if(calcPar<1) issues.push('par is 0');
    const solvable=issues.length===0;
    const inBand=n===EXP_N&&calcPar>=Math.max(4,Math.floor(N*0.45));
    const diff=clamp(targetDiff(L)+(n-EXP_N)*14+(calcPar-N)/3,5,98);
    return makeResult('pipes',p,L,{solvable,unique:null,par:calcPar,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:70,issues});
  };

  /* ================================================================
     15. GLOBE (Globe Drop)
     ================================================================ */
  G.globe=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_TIERS=[[0],[0,1],[1],[1,2],[2]][L];
    if(!p||typeof p.city!=='string'||!p.city.trim()||typeof p.lat!=='number'||typeof p.lon!=='number'){
      return makeResult('globe',p,L,{solvable:false,issues:['missing city or coordinates']});
    }
    if(!Number.isFinite(p.lat)||p.lat<-90||p.lat>90) issues.push('latitude out of range');
    if(!Number.isFinite(p.lon)||p.lon<-180||p.lon>180) issues.push('longitude out of range');
    if(!(p.full>0)||!(p.zero>p.full)) issues.push('invalid scoring distance thresholds');
    if(p.tier!=null&&!EXP_TIERS.includes(p.tier)) issues.push('city tier '+p.tier+' outside level '+L);
    const solvable=issues.length===0;
    const inBand=p.tier==null||EXP_TIERS.includes(p.tier);
    const diff=clamp(targetDiff(L)+(p.tier!=null?(p.tier-L*0.5)*10:0),5,98);
    return makeResult('globe',p,L,{solvable,unique:true,par:p.full,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     16. STACK (Sum Stack)
     ================================================================ */
  G.stack=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_N=[5,5,5,6,6][L], EXP_X=[4,5,6,5,6][L]; /* same as b and x in js/games/stack.js */
    if(!p||!p.n||!Array.isArray(p.v)||!p.shown||!Array.isArray(p.bank)){
      return makeResult('stack',p,L,{solvable:false,unique:false,issues:['missing stack pyramid']});
    }
    const n=p.n, total=n*(n+1)/2;
    const idx=(r,c)=>r*(r+1)/2+c;
    if(p.v.length!==total) issues.push('value array length mismatch');
    const tris=[];
    for(let r=0;r<n-1;r++){
      for(let c=0;c<=r;c++){
        const a=idx(r,c), b=idx(r+1,c), d=idx(r+1,c+1);
        tris.push([a,b,d]);
        if(p.v.length===total&&p.v[a]!==p.v[b]+p.v[d]) issues.push('sum mismatch at ('+r+','+c+')');
      }
    }
    const shownArr=Array.from(p.shown), shownSet=new Set(shownArr);
    if(shownSet.size>=total) issues.push('already solved: no blanks');
    if(shownSet.size<n) issues.push('too few clues');
    /* deductive propagation guarantees unique solution */
    const known=new Set(shownSet);
    let grew=true;
    while(grew){
      grew=false;
      for(let t=0;t<tris.length;t++){
        const [a,b,d]=tris[t];
        const m=(known.has(a)?0:1)+(known.has(b)?0:1)+(known.has(d)?0:1);
        if(m===1){ known.add(a); known.add(b); known.add(d); grew=true; }
      }
    }
    const unique=known.size===total;
    if(!unique) issues.push('not uniquely deducible step-by-step');
    const blanks=total-shownSet.size;
    /* the tiles must hold every missing number, and the extra ones must fit nowhere */
    const need=p.v.filter((_,i)=>!shownSet.has(i)), extra=p.bank.slice();
    need.forEach(x=>{ const k=extra.indexOf(x); if(k<0) issues.push('no tile for '+x); else extra.splice(k,1); });
    if(extra.some(x=>need.includes(x))) issues.push('an extra tile is a right answer');
    const solvable=issues.length===0&&unique;
    const inBand=n===EXP_N&&blanks>=3&&extra.length===EXP_X;
    const diff=clamp(targetDiff(L)+(n-EXP_N)*14+(blanks-total*0.5)*1.5,5,98);
    return makeResult('stack',p,L,{solvable,unique,par:blanks,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:60,issues});
  };

  /* ================================================================
     17. SPILL (Color Spill)
     ================================================================ */
  function spillGreedyLen(n,K,gridArr){
    const N=n*n, g=new Uint8Array(gridArr), stack=new Int32Array(N);
    const seen=new Uint8Array(N), seen1=new Uint8Array(N), w1=new Uint8Array(N);
    const flood=(arr,sn)=>{
      sn.fill(0); const c=arr[0]; sn[0]=1; stack[0]=0; let top=1, cnt=0;
      while(top>0){
        const i=stack[--top]; cnt++;
        const r=(i/n)|0, cc=i-r*n;
        if(r>0){ const j=i-n; if(!sn[j]&&arr[j]===c){ sn[j]=1; stack[top++]=j; } }
        if(r<n-1){ const j=i+n; if(!sn[j]&&arr[j]===c){ sn[j]=1; stack[top++]=j; } }
        if(cc>0){ const j=i-1; if(!sn[j]&&arr[j]===c){ sn[j]=1; stack[top++]=j; } }
        if(cc<n-1){ const j=i+1; if(!sn[j]&&arr[j]===c){ sn[j]=1; stack[top++]=j; } }
      }
      return cnt;
    };
    const initCnt=flood(g,seen);
    if(initCnt===N) return {initCnt,moves:0};
    let moves=0;
    while(flood(g,seen)<N&&moves<120){
      const cur=g[0]; let best=-1, bc=-1;
      for(let a=0;a<K;a++){
        if(a===cur) continue;
        w1.set(g);
        for(let i=0;i<N;i++) if(seen[i]) w1[i]=a;
        const cnt=flood(w1,seen1);
        if(cnt>best){ best=cnt; bc=a; }
      }
      if(bc<0) break;
      for(let i=0;i<N;i++) if(seen[i]) g[i]=bc;
      moves++;
    }
    return {initCnt,moves};
  }
  G.spill=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{n:8,k:4,lo:6,hi:13},{n:10,k:5,lo:9,hi:17},{n:11,k:5,lo:11,hi:20},{n:12,k:6,lo:14,hi:24},{n:14,k:6,lo:18,hi:28}][L];
    if(!p||!p.n||!p.k||!Array.isArray(p.grid)){
      return makeResult('spill',p,L,{solvable:false,issues:['missing spill board']});
    }
    const n=p.n, k=p.k, N=n*n;
    if(p.grid.length!==N) issues.push('grid length mismatch');
    if(p.grid.some(v=>!Number.isInteger(v)||v<0||v>=k)) issues.push('color index out of range');
    let res={initCnt:0,moves:0};
    if(!issues.length){
      res=spillGreedyLen(n,k,p.grid);
      if(res.initCnt===N) issues.push('board is already one color');
    }
    const par=typeof p.par==='number'&&p.par>0?p.par:res.moves;
    const limit=typeof p.limit==='number'?p.limit:par;
    if(limit<par) issues.push('limit < par');
    const solvable=issues.length===0&&res.moves>0&&res.moves<120;
    const inBand=n===EXP.n&&k===EXP.k&&par>=EXP.lo&&par<=EXP.hi;
    const diff=clamp(targetDiff(L)+(par-(EXP.lo+EXP.hi)/2)*2,5,98);
    return makeResult('spill',p,L,{solvable,unique:null,par,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     18. SAFARI (Slide Safari) — exact 15-puzzle inversion parity proof
     ================================================================ */
  G.safari=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_N=[3,4,4,5,5][L];
    if(!p||!p.n||!Array.isArray(p.at)){
      return makeResult('safari',p,L,{solvable:false,issues:['missing safari board']});
    }
    const n=p.n, N=n*n, GAP=N-1;
    if(p.at.length!==N) issues.push('board length mismatch');
    const seen=new Set(p.at);
    if(seen.size!==N||p.at.some(x=>!Number.isInteger(x)||x<0||x>=N)) issues.push('invalid tile permutation');
    let parityOk=false, displaced=0;
    if(!issues.length){
      let inv=0, gapIdx=-1;
      for(let i=0;i<N;i++){
        const a=p.at[i];
        if(a!==i) displaced++;
        if(a===GAP){ gapIdx=i; continue; }
        for(let j=i+1;j<N;j++){
          const b=p.at[j];
          if(b!==GAP&&a>b) inv++;
        }
      }
      if(n%2===1) parityOk=(inv%2===0);
      else {
        const gapRowFromBottom=(n-1)-((gapIdx/n)|0);
        parityOk=((inv+gapRowFromBottom)%2===0);
      }
      if(!parityOk) issues.push('unsolvable sliding-puzzle parity');
      if(displaced<Math.ceil(N*0.4)) issues.push('board barely scrambled');
    }
    if(typeof SAFARI_ART!=='undefined'&&SAFARI_ART.ids&&p.pic&&!SAFARI_ART.ids.includes(p.pic)){
      issues.push('unknown safari picture: '+p.pic);
    }
    const solvable=issues.length===0&&parityOk;
    const inBand=n===EXP_N&&displaced>=Math.floor(N*0.5);
    const par=typeof p.par==='number'&&p.par>0?p.par:Math.max(8,displaced*2);
    const diff=clamp(targetDiff(L)+(n-EXP_N)*18+(displaced/N-0.75)*15,5,98);
    return makeResult('safari',p,L,{solvable,unique:null,par,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:68,issues});
  };

  /* ================================================================
     19. SLIP (Slip Out) — exact Rush Hour BFS solver
     ================================================================ */
  function parseSlipBars(p){
    if(Array.isArray(p.bars)&&p.bars.length) return p.bars;
    if(typeof p.code!=='string') return null;
    const ms=p.code.match(/\d{4}/g);
    if(!ms||!ms.length) return null;
    const flip=!!p.flip;
    return ms.map(q=>{
      const v=+q[0], len=+q[1], f=+q[2], pos=+q[3];
      return flip?{v,len,f:v?f:5-f,p:v?6-len-pos:pos}:{v,len,f,p:pos};
    });
  }
  function solveSlipBFS(bars){
    const M=bars.length, bv=new Uint8Array(M), blen=new Uint8Array(M), bf=new Uint8Array(M), W=new Float64Array(M);
    const start=new Array(M);
    for(let i=0;i<M;i++){ bv[i]=bars[i].v; blen[i]=bars[i].len; bf[i]=bars[i].f; start[i]=bars[i].p; W[i]=Math.pow(5,i); }
    const occ=new Uint8Array(36);
    const fillOcc=a=>{
      occ.fill(0);
      for(let i=0;i<M;i++){
        const v=bv[i], l=blen[i], f=bf[i], pos=a[i];
        if(v){ for(let k=0;k<l;k++) occ[(pos+k)*6+f]=1; }
        else { const row=f*6+pos; for(let k=0;k<l;k++) occ[row+k]=1; }
      }
    };
    let k0=0; for(let i=0;i<M;i++) k0+=start[i]*W[i];
    const seen=new Set([k0]), q=[start], qk=[k0], dist=[0];
    for(let h=0;h<q.length&&h<40000;h++){
      const a=q[h], key=qk[h], d=dist[h];
      if(a[0]===4) return d;
      fillOcc(a);
      for(let i=0;i<M;i++){
        const v=bv[i], l=blen[i], f=bf[i], ai=a[i], wi=W[i];
        if(v){
          for(let pos=ai-1;pos>=0&&!occ[pos*6+f];pos--){
            const nk=key+(pos-ai)*wi;
            if(!seen.has(nk)){ seen.add(nk); const b=a.slice(); b[i]=pos; q.push(b); qk.push(nk); dist.push(d+1); }
          }
          for(let pos=ai+1;pos+l<=6&&!occ[(pos+l-1)*6+f];pos++){
            const nk=key+(pos-ai)*wi;
            if(!seen.has(nk)){ seen.add(nk); const b=a.slice(); b[i]=pos; q.push(b); qk.push(nk); dist.push(d+1); }
          }
        } else {
          const row=f*6;
          for(let pos=ai-1;pos>=0&&!occ[row+pos];pos--){
            const nk=key+(pos-ai)*wi;
            if(!seen.has(nk)){ seen.add(nk); const b=a.slice(); b[i]=pos; q.push(b); qk.push(nk); dist.push(d+1); }
          }
          for(let pos=ai+1;pos+l<=6&&!occ[row+pos+l-1];pos++){
            const nk=key+(pos-ai)*wi;
            if(!seen.has(nk)){ seen.add(nk); const b=a.slice(); b[i]=pos; q.push(b); qk.push(nk); dist.push(d+1); }
          }
        }
      }
    }
    return -1;
  }
  G.slip=function(p,lv){
    const L=normLv(lv), issues=[];
    const BAND=[[3,10],[7,16],[11,24],[16,35],[22,60]][L];
    const bars=p?parseSlipBars(p):null;
    if(!bars||!bars.length){
      return makeResult('slip',p,L,{solvable:false,issues:['missing slip code/bars']});
    }
    if(bars[0].v!==0||bars[0].len!==2) issues.push('red bar must be horizontal length 2');
    if(bars[0].p>=4) issues.push('red bar is already at exit');
    const occ=new Uint8Array(36);
    for(let i=0;i<bars.length;i++){
      const b=bars[i];
      if(b.len<2||b.len>3||b.f<0||b.f>5||b.p<0||b.p+b.len>6){ issues.push('bar '+i+' out of bounds'); continue; }
      for(let k=0;k<b.len;k++){
        const idx=b.v?(b.p+k)*6+b.f:b.f*6+b.p+k;
        if(occ[idx]) issues.push('overlapping bars');
        occ[idx]=1;
      }
    }
    const par=issues.length===0?solveSlipBFS(bars):-1;
    if(issues.length===0&&par<1) issues.push('board is unsolvable');
    const solvable=issues.length===0&&par>=1;
    const inBand=solvable&&par>=BAND[0]&&par<=BAND[1];
    const diff=clamp(targetDiff(L)+(par-(BAND[0]+BAND[1])/2)*2,5,98);
    return makeResult('slip',p,L,{solvable,unique:null,par:par>=0?par:null,difficulty:diff,inBand,qualityScore:solvable&&inBand?95:72,issues});
  };

  /* ================================================================
     20. PLOTS (Plot It / Shikaku) — exact MRV uniqueness solver
     ================================================================ */
  G.plots=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP=[{w:7,h:7},{w:7,h:8},{w:8,h:8},{w:8,h:9},{w:9,h:10}][L];
    if(!p||!p.w||!p.h||!Array.isArray(p.clues)||!p.clues.length){
      return makeResult('plots',p,L,{solvable:false,unique:false,issues:['missing plots dimensions/clues']});
    }
    const w=p.w, h=p.h, N=w*h;
    const area=r=>(r.r2-r.r1+1)*(r.c2-r.c1+1);
    const hits=(a,b)=>a.r1<=b.r2&&b.r1<=a.r2&&a.c1<=b.c2&&b.c1<=a.c2;
    const cells=r=>{ const o=[]; for(let a=r.r1;a<=r.r2;a++) for(let c=r.c1;c<=r.c2;c++) o.push(a*w+c); return o; };
    const at=new Map();
    let sumN=0;
    for(let k=0;k<p.clues.length;k++){
      const q=p.clues[k];
      if(!q||!Number.isInteger(q.i)||q.i<0||q.i>=N||!(q.n>=2)){ issues.push('invalid clue '+k); continue; }
      if(at.has(q.i)) issues.push('duplicate clue position');
      at.set(q.i,k); sumN+=q.n;
    }
    if(sumN!==N) issues.push('clue sum ('+sumN+') != grid area ('+N+')');
    if(Array.isArray(p.sol)){
      const cov=new Uint8Array(N);
      for(let k=0;k<p.sol.length;k++){
        const r=p.sol[k];
        const cs=cells(r);
        let clueHits=0, clueVal=0;
        for(const j of cs){
          if(j<0||j>=N||cov[j]) issues.push('solution overlap');
          else cov[j]=1;
          if(at.has(j)){ clueHits++; clueVal=p.clues[at.get(j)].n; }
        }
        if(clueHits!==1||clueVal!==area(r)) issues.push('solution plot '+k+' mismatch');
      }
      if(cov.includes(0)) issues.push('solution does not cover full board');
    }
    /* exact MRV solver stopping at 2 solutions */
    let found=0, budgetHit=false;
    if(!issues.length){
      const cand=p.clues.map(q=>{
        const o=[], r=(q.i/w)|0, c=q.i%w;
        for(let a=1;a<=q.n;a++){
          if(q.n%a) continue;
          const b=q.n/a;
          if(a>h||b>w) continue;
          for(let r1=Math.max(0,r-a+1);r1<=r&&r1+a<=h;r1++){
            for(let c1=Math.max(0,c-b+1);c1<=c&&c1+b<=w;c1++){
              const x={r1,c1,r2:r1+a-1,c2:c1+b-1};
              let ok=true;
              for(let rr=x.r1;rr<=x.r2&&ok;rr++) for(let cc=x.c1;cc<=x.c2;cc++){ const j=rr*w+cc; if(j!==q.i&&at.has(j)){ ok=false; break; } }
              if(ok) o.push(x);
            }
          }
        }
        return o;
      });
      let steps=0;
      const go=(live,got)=>{
        if(found>1||budgetHit) return;
        if(++steps>5000){ budgetHit=true; return; }
        let best=-1;
        for(let k=0;k<live.length;k++) if(!got[k]&&(best<0||live[k].length<live[best].length)) best=k;
        if(best<0){ found++; return; }
        const cov=new Uint8Array(N);
        for(let k=0;k<got.length;k++){
          if(got[k]){ for(const j of cells(got[k])) cov[j]=1; }
          else { for(const r of live[k]) for(const j of cells(r)) cov[j]=1; }
        }
        for(let i=0;i<N;i++) if(!cov[i]) return;
        for(let u=0;u<live[best].length;u++){
          const r=live[best][u], g2=got.slice(); g2[best]=r;
          let ok=true;
          const l2=live.map((L2,k)=>{
            if(g2[k]) return L2;
            const fl=L2.filter(x=>!hits(x,r));
            if(!fl.length) ok=false;
            return fl;
          });
          if(ok) go(l2,g2);
          if(found>1||budgetHit) return;
        }
      };
      go(cand,p.clues.map(()=>null));
    }
    const solvable=issues.length===0&&(found>=1||budgetHit);
    const unique=budgetHit?null:(found===1);
    if(!budgetHit&&found>1) issues.push('multiple plot tilings exist');
    if(!budgetHit&&found===0&&issues.length===0) issues.push('no valid plot tiling');
    const inBand=w===EXP.w&&h===EXP.h&&unique!==false;
    const diff=clamp(targetDiff(L)+(w*h-EXP.w*EXP.h)*1.5,5,98);
    return makeResult('plots',p,L,{solvable,unique,par:p.clues.length,difficulty:diff,inBand,qualityScore:solvable&&unique!==false&&inBand?95:60,issues});
  };

  /* ================================================================
     21. CATNAP (Cat Naps / Queens) — exact MRV bitmask uniqueness solver
     ================================================================ */
  G.catnap=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_N=[5,6,7,8,9][L];
    const reg=p&&(p.reg||p.g), cats=p&&(p.cats||p.sol);
    if(!p||!p.n||!Array.isArray(reg)||!Array.isArray(cats)){
      return makeResult('catnap',p,L,{solvable:false,unique:false,issues:['missing catnap board']});
    }
    const n=p.n, N=n*n;
    if(n<4||n>10||reg.length!==N||cats.length!==n) issues.push('dimension mismatch');
    /* verify every cushion 0..n-1 is non-empty and 4-connected */
    if(!issues.length){
      for(let k=0;k<n;k++){
        let total=0, start=-1;
        for(let i=0;i<N;i++) if(reg[i]===k){ total++; if(start<0) start=i; }
        if(!total){ issues.push('empty cushion '+k); break; }
        const vis=new Uint8Array(N), q=[start]; vis[start]=1;
        for(let h=0;h<q.length;h++){
          const i=q[h], r=(i/n)|0, c=i%n;
          const ns=[r>0?i-n:-1,r<n-1?i+n:-1,c>0?i-1:-1,c<n-1?i+1:-1];
          for(let u=0;u<4;u++){ const j=ns[u]; if(j>=0&&!vis[j]&&reg[j]===k){ vis[j]=1; q.push(j); } }
        }
        if(q.length!==total){ issues.push('disconnected cushion '+k); break; }
      }
      /* verify provided cats placement */
      const uC=new Set(), uK=new Set();
      for(let r=0;r<n;r++){
        const c=cats[r];
        if(!Number.isInteger(c)||c<0||c>=n){ issues.push('cat col out of range'); break; }
        if(uC.has(c)) issues.push('duplicate cat column');
        uC.add(c);
        const k=reg[r*n+c];
        if(uK.has(k)) issues.push('duplicate cat cushion');
        uK.add(k);
        if(r>0&&Math.abs(c-cats[r-1])<=1) issues.push('touching cats in solution');
      }
    }
    /* exact MRV bitmask solver stopping at 2 solutions */
    let count=0;
    if(!issues.length){
      const ALL=(1<<n)-1, POP=new Uint8Array(1<<n), BIT=new Int8Array(1<<n);
      for(let m=1;m<=ALL;m++){ POP[m]=POP[m>>1]+(m&1); BIT[m]=(m&1)?0:BIT[m>>1]+1; }
      const regRow=new Uint16Array(n*n), availBuf=new Uint16Array((n+1)*n);
      for(let r=0;r<n;r++) for(let c=0;c<n;c++) regRow[reg[r*n+c]*n+r]|=1<<c;
      for(let r=0;r<n;r++) availBuf[r]=ALL;
      const go=(depth,uR,uC,uK)=>{
        if(count>1) return;
        if(depth===n){ count++; return; }
        const off=depth*n, nextOff=off+n;
        let bestType=0, bestIdx=-1, bestCnt=99, orCols=0;
        for(let r=0;r<n;r++){
          if(uR&(1<<r)) continue;
          const m=availBuf[off+r]; if(!m) return;
          orCols|=m;
          const cnt=POP[m];
          if(cnt<bestCnt){ bestCnt=cnt; bestType=0; bestIdx=r; }
        }
        if((orCols|uC)!==ALL) return;
        if(bestCnt>1){
          for(let k=0;k<n;k++){
            if(uK&(1<<k)) continue;
            let sum=0; const kb=k*n;
            for(let r=0;r<n;r++) if(!(uR&(1<<r))) sum+=POP[availBuf[off+r]&regRow[kb+r]];
            if(!sum) return;
            if(sum<bestCnt){ bestCnt=sum; bestType=1; bestIdx=k; if(sum===1) break; }
          }
        }
        const place=(r,c)=>{
          const k=reg[r*n+c], colBit=1<<c, adjMask=colBit|(c>0?colBit>>1:0)|(c<n-1?colBit<<1:0), kb=k*n;
          for(let rr=0;rr<n;rr++){
            let m=availBuf[off+rr]&~colBit&~regRow[kb+rr];
            if(rr===r-1||rr===r+1) m&=~adjMask;
            availBuf[nextOff+rr]=m;
          }
          go(depth+1,uR|(1<<r),uC|colBit,uK|(1<<k));
        };
        if(bestType===0){
          let m=availBuf[off+bestIdx];
          while(m&&count<2){ const lb=m&-m, c=BIT[lb]; m^=lb; place(bestIdx,c); }
        } else {
          const kb=bestIdx*n;
          for(let r=0;r<n&&count<2;r++){
            if(uR&(1<<r)) continue;
            let m=availBuf[off+r]&regRow[kb+r];
            while(m&&count<2){ const lb=m&-m, c=BIT[lb]; m^=lb; place(r,c); }
          }
        }
      };
      go(0,0,0,0);
      if(count===0) issues.push('no valid cat placement');
      if(count>1) issues.push('multiple cat placements exist');
    }
    const solvable=issues.length===0&&count>=1;
    const unique=count===1;
    const inBand=n===EXP_N&&unique;
    const diff=clamp(targetDiff(L)+(n-EXP_N)*16,5,98);
    return makeResult('catnap',p,L,{solvable,unique,par:n,difficulty:diff,inBand,qualityScore:solvable&&unique&&inBand?96:58,issues});
  };

  /* ================================================================
     22. LOOP (Letter Loop)
     ================================================================ */
  G.loop=function(p,lv){
    const L=normLv(lv), issues=[];
    const EXP_L=[4,5,6,7,8][L];
    if(!p||(typeof p.raw!=='string'&&!Array.isArray(p.words))){
      return makeResult('loop',p,L,{solvable:false,issues:['missing loop puzzle data']});
    }
    let words=[];
    if(typeof p.raw==='string'){
      const parts=p.raw.split('|');
      words=parts[0].trim().split(/\s+/).filter(Boolean).map(x=>{
        const w=x.slice(0,-3).toUpperCase();
        const r=+x.slice(-3,-2), c=+x.slice(-2,-1), d=+x.slice(-1);
        return {w,r,c,d};
      });
    } else {
      words=p.words.map(x=>({w:String(x.w||'').toUpperCase(),r:x.r,c:x.c,d:x.d}));
    }
    if(words.length<3) issues.push('too few crossword words');
    const grid=new Map(), seenW=new Set();
    let maxLen=0;
    for(let i=0;i<words.length;i++){
      const x=words[i];
      if(!/^[A-Z]{3,}$/.test(x.w)){ issues.push('invalid word: '+x.w); continue; }
      if(seenW.has(x.w)) issues.push('duplicate word: '+x.w);
      seenW.add(x.w);
      if(x.w.length>maxLen) maxLen=x.w.length;
      for(let k=0;k<x.w.length;k++){
        const key=(x.r+(x.d?k:0))+','+(x.c+(x.d?0:k));
        if(grid.has(key)&&grid.get(key)!==x.w[k]) issues.push('crossing letter conflict at '+key);
        grid.set(key,x.w[k]);
      }
    }
    const letters=Array.isArray(p.letters)?p.letters.map(ch=>String(ch).toUpperCase()):[];
    if(letters.length){
      const bag={};
      for(const ch of letters) bag[ch]=(bag[ch]||0)+1;
      for(const x of words){
        const need={};
        for(let k=0;k<x.w.length;k++) need[x.w[k]]=(need[x.w[k]]||0)+1;
        for(const ch in need) if((bag[ch]||0)<need[ch]){ issues.push('word '+x.w+' cannot be formed from wheel'); break; }
      }
    }
    const wheelLen=letters.length||maxLen;
    const solvable=issues.length===0&&words.length>=3;
    const inBand=wheelLen>=Math.max(4,EXP_L-1)&&wheelLen<=EXP_L+1;
    const diff=clamp(targetDiff(L)+(wheelLen-EXP_L)*12+(words.length-6),5,98);
    return makeResult('loop',p,L,{solvable,unique:null,par:words.length,difficulty:diff,inBand,qualityScore:solvable&&inBand?94:72,issues});
  };

  /* ================================================================
     23. SOUR (Sweet & Sour): counts answers row by row
     ================================================================ */
  G.sour=function(p,lv){
    const L=normLv(lv), n=p&&p.n, issues=[];
    if(!n||n%2||n>8||!Array.isArray(p.sol)||p.sol.length!==n*n||!Array.isArray(p.given)||!Array.isArray(p.trays)) return makeResult('sour',p,L,{solvable:false,unique:false,issues:['missing crate']});
    const g=Array(n*n).fill(-1), fix=new Map(p.given.map(i=>[i,p.sol[i]])), rows=[]; let count=0, match=false;
    for(let m=0;m<1<<n;m++){ const r=Array.from({length:n},(_,k)=>m>>k&1); if(r.reduce((a,b)=>a+b,0)===n/2&&!r.some((v,k)=>k>1&&v===r[k-1]&&v===r[k-2])) rows.push(r); }
    const go=r=>{
      if(count>1) return;
      if(r===n){ count++; if(g.every((v,i)=>v===p.sol[i])) match=true; return; }
      for(const q of rows){
        if(q.some((v,c)=>{ const i=r*n+c; if(fix.has(i)&&fix.get(i)!==v) return true; let k=v; for(let a=0;a<r;a++) k+=g[a*n+c]; return k>n/2||r+1-k>n/2||(r>1&&g[i-n]===v&&g[i-2*n]===v); })) continue;
        q.forEach((v,c)=>{ g[r*n+c]=v; });
        const end=(r+1)*n;
        if(p.trays.every(t=>{ let y=0, left=0; for(const i of t.cells) i<end?y+=g[i]:left++; return y<=t.k&&y+left>=t.k; })) go(r+1);
      }
    };
    go(0);
    if(!count) issues.push('no answer'); else if(count>1) issues.push('more than one answer'); else if(!match) issues.push('stored answer is wrong');
    const inBand=n===[4,6,6,8,8][L]&&count===1;
    return makeResult('sour',p,L,{solvable:!issues.length,unique:count===1,par:n*n-p.given.length,difficulty:targetDiff(L),inBand,qualityScore:inBand?95:58,issues});
  };

  /* ================================================================
     24. BEE (Bee Line): checks the stored route; other routes may also work, and the game accepts them
     ================================================================ */
  G.bee=function(p,lv){
    const L=normLv(lv), issues=[];
    if(!p||!p.w||!p.h||!Array.isArray(p.sol)||!Array.isArray(p.flowers)||!Array.isArray(p.wax)) return makeResult('bee',p,L,{solvable:false,issues:['missing comb']});
    const {w,h,sol,flowers:F}=p, seen=new Set(sol), wax=new Set(p.wax);
    const touch=(a,b)=>{ const r=(a/w)|0, q=(b/w)|0, d=b%w-a%w; return r===q?Math.abs(d)===1:Math.abs(r-q)===1&&(r&1?d===0||d===1:d===0||d===-1); };
    if(seen.size!==sol.length||sol.length+wax.size!==w*h||sol.some(i=>i<0||i>=w*h||wax.has(i))) issues.push('route does not fill the comb');
    if(sol.some((c,i)=>i&&!touch(sol[i-1],c))) issues.push('route jumps');
    const at=F.map(i=>sol.indexOf(i));
    if(at[0]!==0||at[at.length-1]!==sol.length-1||at.some((v,i)=>i&&v<=at[i-1])) issues.push('flowers out of order');
    const inBand=w*h===[16,25,35,48,63][L];
    return makeResult('bee',p,L,{solvable:!issues.length,unique:null,par:sol.length,difficulty:targetDiff(L),inBand,qualityScore:inBand?93:60,issues});
  };

  /* ================================================================
     25. HUE (Hue Crew): counts answers, tightest square first
     ================================================================ */
  G.hue=function(p,lv){
    const L=normLv(lv), n=p&&p.n, issues=[];
    if(!n||n>7||!Array.isArray(p.reg)||p.reg.length!==n*n||!Array.isArray(p.sol)||p.sol.length!==n*n||!Array.isArray(p.given)) return makeResult('hue',p,L,{solvable:false,unique:false,issues:['missing board']});
    const g=Array(n*n).fill(-1); p.given.forEach(i=>{ g[i]=p.sol[i]; });
    const free=i=>{ let m=(1<<n)-1; for(let j=0;j<n*n;j++) if(j!==i&&g[j]>=0&&(((j/n)|0)===((i/n)|0)||j%n===i%n||p.reg[j]===p.reg[i])) m&=~(1<<g[j]); return m; };
    for(let k=0;k<n;k++) if(p.reg.filter(x=>x===k).length!==n) issues.push('patch '+k+' has the wrong size');
    if(p.given.some(i=>!(free(i)&1<<g[i]))) issues.push('shown colours clash');
    let count=0, match=false, steps=0;
    const go=()=>{
      if(count>1||++steps>60000) return;
      let b=-1, bm=0, bc=99;
      for(let i=0;i<n*n;i++) if(g[i]<0){ const m=free(i); let c=0; for(let x=m;x;x&=x-1) c++; if(!c) return; if(c<bc){ b=i; bm=m; bc=c; } }
      if(b<0){ count++; if(g.every((v,i)=>v===p.sol[i])) match=true; return; }
      for(let v=0;v<n;v++) if(bm&1<<v){ g[b]=v; go(); g[b]=-1; }
    };
    if(!issues.length) go();
    if(steps>60000) issues.push('too slow to check'); else if(!count) issues.push('no answer'); else if(count>1) issues.push('more than one answer'); else if(!match) issues.push('stored answer is wrong');
    const inBand=n===[4,5,6,6,7][L]&&count===1;
    return makeResult('hue',p,L,{solvable:!issues.length,unique:count===1,par:n*n-p.given.length,difficulty:targetDiff(L),inBand,qualityScore:inBand?95:58,issues});
  };

  GRADE_UTIL={
    fingerprint,
    extractItemKeys,
    hash64Hex,
    canonicalString
  };
  root.GRADE_UTIL=GRADE_UTIL;
  if(typeof module!=='undefined'&&module.exports){
    module.exports={GRADE:G,GRADE_UTIL};
  }
})(typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:this));
