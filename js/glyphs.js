'use strict';
/* ---------- game glyphs: one simple line icon per puzzle, drawn in its intelligence color ---------- */
const GLYPHS = {
  ripple:'<circle cx="16" cy="16" r="3" fill="currentColor" stroke="none"/><path d="M9.5 16a6.5 6.5 0 0 1 13 0"/><path d="M5 16a11 11 0 0 1 22 0" opacity=".55"/><path d="M5 22h22"/>',
  link:'<circle cx="12" cy="16" r="6.5"/><circle cx="20" cy="16" r="6.5"/>',
  tumble:'<circle cx="16" cy="16" r="10.5"/><circle cx="16" cy="16" r="5.5"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/>',
  forge:'<rect x="6" y="6" width="9" height="9" rx="2"/><rect x="6" y="17" width="9" height="9" rx="2"/><rect x="17" y="17" width="9" height="9" rx="2" fill="currentColor" stroke="none" opacity=".55"/>',
  path:'<circle cx="7" cy="24" r="3" fill="currentColor" stroke="none"/><circle cx="25" cy="8" r="3" fill="currentColor" stroke="none"/><path d="M7 24c0-9 6-9 9-9s9 0 9-7" stroke-dasharray="2 3.2"/>',
  locks:'<rect x="7" y="14" width="18" height="13" rx="3"/><path d="M11 14v-3a5 5 0 0 1 10 0v3"/><path d="M16 19v3"/>',
  echo:'<path d="M7 20v-6M12.5 23V9M18 19v-8M23.5 22V12"/>',
  mood:'<circle cx="16" cy="16" r="10.5"/><path d="M11.5 18.5c2.4 3 6.6 3 9 0"/><circle cx="12.5" cy="13" r="1.2" fill="currentColor" stroke="none"/><circle cx="19.5" cy="13" r="1.2" fill="currentColor" stroke="none"/>',
  trail:'<path d="M7 23l9-14 9 11" stroke-dasharray="2 3.2"/><circle cx="7" cy="23" r="3" fill="currentColor" stroke="none"/><circle cx="16" cy="9" r="3" fill="currentColor" stroke="none"/><circle cx="25" cy="20" r="3" fill="currentColor" stroke="none"/>'
};
function glyphSVG(id){
  return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(GLYPHS[id]||'')+'</svg>';
}
function gameIcon(g,cls){
  return '<span class="gicon'+(cls?' '+cls:'')+'" style="--c:'+INTEL[g.intel].c+'">'+glyphSVG(g.id)+'</span>';
}
