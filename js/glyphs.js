'use strict';
/* ---------- game glyphs: one simple line icon per puzzle, drawn in its intelligence color ---------- */
const GLYPHS = {
  anagram:'<rect x="4" y="11" width="10" height="10" rx="2"/><rect x="18" y="11" width="10" height="10" rx="2"/><path d="M9 7c2-3 12-3 14 0M23 25c-2 3-12 3-14 0"/><path d="M21 5.5l2 1.5-1.5 2M11 26.5l-2-1.5 1.5-2"/>',
  pairs:'<rect x="4" y="8" width="10" height="16" rx="2.5"/><rect x="18" y="8" width="10" height="16" rx="2.5"/><path d="M14 13h4M14 19h4"/>',
  rotate:'<rect x="9" y="9" width="7" height="7" rx="1"/><rect x="16" y="9" width="7" height="7" rx="1" fill="currentColor" stroke="none" opacity=".55"/><rect x="9" y="16" width="7" height="7" rx="1"/><path d="M27 13a11 11 0 0 0-17-7.5M5 19a11 11 0 0 0 17 7.5"/>',
  odd:'<circle cx="9" cy="10" r="3.2"/><circle cx="23" cy="10" r="3.2"/><circle cx="9" cy="22" r="3.2"/><rect x="19.8" y="18.8" width="6.4" height="6.4" rx="1" fill="currentColor" stroke="none"/>',
  catch:'<circle cx="16" cy="16" r="10.5"/><circle cx="16" cy="16" r="5.5"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5"/>',
  chain:'<rect x="3" y="12" width="8" height="8" rx="2"/><rect x="12" y="12" width="8" height="8" rx="2"/><rect x="21" y="12" width="8" height="8" rx="2" stroke-dasharray="2 2"/><path d="M11 16h1M20 16h1"/>',
  pipes:'<path d="M3 12h7a4 4 0 0 1 4 4v13M29 20h-7a4 4 0 0 1-4-4V3"/><circle cx="16" cy="16" r="2.6" fill="currentColor" stroke="none"/>',
  globe:'<circle cx="16" cy="16" r="11.5"/><path d="M4.5 16h23M16 4.5c-3.6 3-5.2 7-5.2 11.5s1.6 8.5 5.2 11.5M16 4.5c3.6 3 5.2 7 5.2 11.5s-1.6 8.5-5.2 11.5"/>',
  stack:'<rect x="12" y="4" width="8" height="7" rx="1.5"/><rect x="8" y="12.5" width="8" height="7" rx="1.5"/><rect x="16" y="12.5" width="8" height="7" rx="1.5"/><rect x="4" y="21" width="8" height="7" rx="1.5"/><rect x="12" y="21" width="8" height="7" rx="1.5" fill="currentColor" stroke="none" opacity=".55"/><rect x="20" y="21" width="8" height="7" rx="1.5"/>',
  safari:'<rect x="5" y="5" width="22" height="22" rx="4"/><path d="M5 16h22M16 5v22"/><path d="M19.5 21.5h4M21.5 19.5l2 2-2 2"/>',
  slip:'<rect x="4" y="13" width="13" height="6" rx="2.5"/><path d="M20 16h8M25 12.5l3.5 3.5-3.5 3.5"/><rect x="20" y="3.5" width="6" height="6" rx="2"/><rect x="5" y="22.5" width="14" height="6" rx="2.5"/>',
  plots:'<rect x="4.5" y="4.5" width="23" height="23" rx="3"/><path d="M14 4.5v13M4.5 17.5h23M20 17.5v10"/>',
  catnap:'<path d="M7 15V6l6 4.5h6L25 6v9"/><path d="M7 14.5c-3 8 2.5 12.5 9 12.5s12-4.5 9-12.5"/><path d="M10.5 17.5q1.8 2 3.6 0M17.9 17.5q1.8 2 3.6 0M16 21v1.5"/>',
  loop:'<circle cx="16" cy="16" r="12"/><path d="M11 20.5L16 9l5 11.5M13 17h6"/>',
  sour:'<rect x="4.5" y="4.5" width="23" height="23" rx="4"/><path d="M16 4.5v23M4.5 16h23"/><circle cx="10.3" cy="10.3" r="2.6" fill="currentColor" stroke="none"/><circle cx="21.7" cy="21.7" r="2.6" fill="currentColor" stroke="none"/><circle cx="21.7" cy="10.3" r="2.4"/><circle cx="10.3" cy="21.7" r="2.4"/>',
  bee:'<path d="M16 3.5l10.8 6.25v12.5L16 28.5 5.2 22.25V9.75z"/><path d="M10 20l3-7 5 5 4-7"/>',
  hue:'<path d="M4.5 4.5h23v23h-23zM16 4.5v8h11.5M4.5 19.5H16v8"/><circle cx="10.2" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M22 17l3.5 6h-7z" fill="currentColor" stroke="none"/>',
  spill:'<path d="M16 4c4.2 5.2 7.5 9.3 7.5 13.3a7.5 7.5 0 0 1-15 0C8.5 13.3 11.8 9.2 16 4z"/><path d="M12.2 18.5a4 4 0 0 0 3.8 3.6"/>',
  ripple:'<circle cx="16" cy="16" r="3" fill="currentColor" stroke="none"/><path d="M9.5 16a6.5 6.5 0 0 1 13 0"/><path d="M5 16a11 11 0 0 1 22 0" opacity=".55"/><path d="M5 22h22"/>',
  link:'<circle cx="12" cy="16" r="6.5"/><circle cx="20" cy="16" r="6.5"/>',
  tumble:'<circle cx="16" cy="16" r="10.5"/><circle cx="16" cy="16" r="5.5"/><circle cx="16" cy="16" r="1.6" fill="currentColor" stroke="none"/>',
  forge:'<rect x="6" y="6" width="9" height="9" rx="2"/><rect x="6" y="17" width="9" height="9" rx="2"/><rect x="17" y="17" width="9" height="9" rx="2" fill="currentColor" stroke="none" opacity=".55"/>',
  path:'<circle cx="7" cy="24" r="3" fill="currentColor" stroke="none"/><circle cx="25" cy="8" r="3" fill="currentColor" stroke="none"/><path d="M7 24c0-9 6-9 9-9s9 0 9-7" stroke-dasharray="2 3.2"/>',
  locks:'<rect x="7" y="14" width="18" height="13" rx="3"/><path d="M11 14v-3a5 5 0 0 1 10 0v3"/><path d="M16 19v3"/>',
  trail:'<path d="M7 23l9-14 9 11" stroke-dasharray="2 3.2"/><circle cx="7" cy="23" r="3" fill="currentColor" stroke="none"/><circle cx="16" cy="9" r="3" fill="currentColor" stroke="none"/><circle cx="25" cy="20" r="3" fill="currentColor" stroke="none"/>'
};
function glyphSVG(id){
  return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(GLYPHS[id]||'')+'</svg>';
}
function gameIcon(g,cls){
  return '<span class="gicon'+(cls?' '+cls:'')+'" style="--c:'+g.c+'">'+glyphSVG(g.id)+'</span>';
}
