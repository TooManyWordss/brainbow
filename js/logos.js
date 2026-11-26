'use strict';
/* ---------- wordmark logos for the Today tiles (sized in em, so one font-size scales the whole mark) ---------- */
function logoHTML(id){
  const tiles=(w,cls)=>w.split('').map((c,i)=>'<span class="lt '+(typeof cls==='function'?cls(i):cls)+'">'+c+'</span>').join('');
  switch(id){
    case 'ripple': return '<div class="lg"><span class="over">WORD</span><div class="row">'+tiles('RIPPLE',i=>'o'+((i%4)+1))+'</div></div>';
    case 'link': return '<div class="lg"><div class="row">LINK<span class="chainlink"><i></i><i></i></span></div><div class="undl">LOGIC</div></div>';
    case 'tumble': return '<div class="lg"><span class="over">TARGET</span><div class="row">'+
      '<span class="rot1">T</span><span class="rot2">U</span><span class="rot3">M</span><span class="ring">B</span><span class="rot4">L</span><span class="rot1">E</span></div></div>';
    case 'forge': return '<div class="lg"><div class="row">'+tiles('SHAPE','sq')+'</div><div class="row">'+tiles('FORGE','sq ghost')+'</div></div>';
    case 'path': return '<div class="lg"><div class="row" style="font-size:.82em">PATH<span style="opacity:.55">&amp;</span>PARADOX</div>'+
      '<svg class="pathline" viewBox="0 0 110 16" aria-hidden="true"><path d="M4 12 C 22 12 22 4 40 4 S 58 12 76 12 S 100 4 103 4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 6"/><circle cx="4" cy="12" r="3.4" fill="currentColor"/><circle cx="104" cy="4" r="3.4" fill="currentColor"/></svg></div>';
    case 'locks': return '<div class="lg"><span class="over">NUMBER</span><div class="row">L<span class="lockbody"></span>CKS</div></div>';
    case 'echo': return '<div class="lg"><div class="row">ECH<span class="eqbars"><i style="height:.35em"></i><i style="height:.7em"></i><i style="height:.48em"></i><i style="height:.85em"></i></span></div><div class="undl" style="font-size:.62em;letter-spacing:.28em;margin-right:-.28em">BEAT</div></div>';
    case 'mood': return '<div class="lg"><div class="row">M<span class="face"></span><span class="face"></span>D</div><span class="over">MATCH</span></div>';
    case 'trail': return '<div class="lg"><span class="over">TAP</span><div class="row"><span class="tdots"><b>1</b><i></i><b>2</b><i></i><b>3</b></span>TRAIL</div></div>';
  }
  return '';
}
