#!/usr/bin/env node
/* Writes js/pics.js (flags) and js/pics-data.js (pictures): what the app draws instead of emoji.
   Puzzles still store an emoji as the name of a picture; this script finds every one the games use and stops
   if one has no icon. Run it again after adding a new emoji to a game:

     mkdir /tmp/pics && cd /tmp/pics && npm i svgo @iconify-json/fluent-emoji-high-contrast @iconify-json/circle-flags
     node scripts/gen-pics.mjs /tmp/pics

   Pictures: Fluent Emoji High Contrast, Microsoft, MIT. Flags: circle-flags, HatScripts, MIT. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = process.argv[2];
if (!from) { console.error('usage: node scripts/gen-pics.mjs <folder with the npm packages>'); process.exit(1); }
const req = createRequire(path.join(path.resolve(from), 'x.js'));
const { optimize } = req('svgo');
const pics = req('@iconify-json/fluent-emoji-high-contrast/icons.json');
const names = req('@iconify-json/fluent-emoji-high-contrast/chars.json');
const flags = req('@iconify-json/circle-flags/icons.json');

/* files whose emoji are pictures on screen */
const USED_IN = ['js/games/odd.js', 'js/games/link.js', 'js/games/catch.js', 'js/games/locks.js', 'js/howto.js'];
const F = 'fill="currentColor"';
/* our own drawings, where the set has none or its icon doesn't read at 30px */
const OWN = {
  '🍎': `<path ${F} d="M16.6 9.2c.2-3 2-5.3 5-6.2.3 3.2-1.700 5.800-5 6.200zM15.900 10.900c1.500-.9 3-1.500 4.700-1.500 4.200 0 7.400 3.500 7.400 8.700 0 5.900-3.700 11.900-7.600 11.900-1.500 0-2.700-.8-4.400-.8s-2.900.8-4.400.8C7.700 30 4 24 4 18.100c0-5.200 3.200-8.700 7.400-8.700 1.700 0 3 .6 4.500 1.500zM10.600 13c-2 .5-3.200 2.300-3.200 4.700 0 .7.5 1.200 1.100 1.200s1.100-.5 1.100-1.200c0-1.400.6-2.300 1.600-2.600.6-.2.900-.8.7-1.400s-.7-.9-1.300-.7z"/>`,
  '🍊': `<path ${F} d="M16.500 8C16.800 4.900 19 2.700 22.600 2.500 22.500 5.900 20.200 8 16.500 8zM16 9c6 0 10.500 4.500 10.500 10.500S22 30 16 30 5.500 25.500 5.500 19.500 10 9 16 9zM11 14a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zM16 18.500a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zM11.500 22.500a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zM21 22a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zM20.500 14.300a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z"/>`,
  '🌫': `<path ${F} d="M9 17a5 5 0 0 1-.6-9.960A8 8 0 0 1 23.600 8.100 4.500 4.500 0 0 1 23.500 17z"/><path ${F} d="M4.300 19.500h19.400a1.300 1.300 0 0 1 0 2.600H4.300a1.300 1.300 0 0 1 0-2.600zM10.300 24h17.400a1.300 1.300 0 0 1 0 2.600H10.300a1.300 1.300 0 0 1 0-2.600zM6.300 28.400h13.400a1.200 1.200 0 0 1 0 2.400H6.300a1.200 1.200 0 0 1 0-2.400z"/>`,
  '🎈': `<path ${F} d="M17 2c5.500 0 9.500 4.200 9.500 9.700 0 5.400-4 10.300-8.300 11.200l1 2.100h-4.400l1-2.100C11.500 22 7.500 17.100 7.500 11.700 7.500 6.200 11.500 2 17 2zM16.200 5.200c-3 .3-5.200 2.600-5.300 5.500 0 .7.5 1.200 1.100 1.200s1.200-.5 1.200-1.100c.1-1.800 1.400-3.100 3.200-3.300.6-.1 1.100-.6 1-1.200s-.6-1.200-1.200-1.100z"/><path d="M17 25c0 2.500-4 2-4 5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/>`,
  '☀': `<circle ${F} cx="16" cy="16" r="7"/><path d="M16 1.5v3.5M16 27v3.5M1.5 16H5M27 16h3.5M5.75 5.75l2.5 2.5M23.75 23.75l2.5 2.5M5.75 26.25l2.5-2.5M23.75 8.25l2.5-2.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`,
  '👪': `<circle ${F} cx="8.500" cy="7" r="4"/><circle ${F} cx="23.500" cy="7" r="4"/><circle ${F} cx="16" cy="16.500" r="3.200"/><path ${F} d="M2 28v-9.500A6.500 6.500 0 0 1 8.500 12c1.900 0 3.500.7 4.700 2a5 5 0 0 0-.9 6.200A6.500 6.500 0 0 0 9.500 25.500V28zM30 28v-9.500A6.500 6.500 0 0 0 23.500 12c-1.900 0-3.500.7-4.700 2a5 5 0 0 1 .9 6.200 6.500 6.500 0 0 1 2.800 5.300V28zM11.500 28v-2.500a4.500 4.500 0 0 1 9 0V28z"/>`
};

const bare = s => s.replace(/️/g, '');
const hex = s => [...s].map(c => c.codePointAt(0).toString(16)).join('-');
const find = (set, n) => set.icons[n] || (set.aliases?.[n] && set.icons[set.aliases[n].parent]);
const slim = (body, size, digits) => optimize(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${body}</svg>`, {
  multipass: true, floatPrecision: digits,
  plugins: [{ name: 'preset-default', params: { overrides: { removeUnknownsAndDefaults: false } } }]
}).data.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replaceAll('"', "'").replaceAll("'", '"');

const used = new Set();
for (const f of USED_IN) {
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(fs.readFileSync(path.join(root, f), 'utf8'))) {
    if (/\p{Extended_Pictographic}/u.test(segment)) used.add(bare(segment));
  }
}
const missing = [], P = [];
for (const e of [...used].sort()) {
  const n = names[hex(e)] || names[hex(e) + '-fe0f'] || Object.entries(names).find(([k]) => k.replace(/-fe0f/g, '') === hex(e))?.[1];
  const body = OWN[e] || (n && find(pics, n)?.body);
  if (body) P.push(`'${e}':'${slim(body, 32, 1)}'`); else missing.push(`${e} ${hex(e)}`);
}
/* the countries offered in the app */
const list = fs.readFileSync(path.join(root, 'js/data.js'), 'utf8').match(/const FLAGS = \[([^\]]*)\]/)[1];
const G = [];
for (const f of list.match(/[\u{1F1E6}-\u{1F1FF}]{2}/gu)) {
  const cc = [...f].map(c => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join('');
  const body = find(flags, cc)?.body;
  /* the set cuts the circle with a mask; .flagic does it in CSS, so many copies can share a page */
  if (body) G.push(`${cc}:'${slim(body.replace(/^<mask.*?<\/mask><g[^>]*>/, '').replace(/<\/g>$/, ''), 512, 0)}'`); else missing.push(cc);
}
if (missing.length) { console.error('no icon for:', missing.join(', ')); process.exit(1); }

const out = `'use strict';
/* ---------- picture icons and flags, drawn instead of emoji so they look the same on every device ----------
   Made by scripts/gen-pics.mjs: change it there, not here.
   Puzzles and profiles still store the emoji; pic() and flagIcon() turn it into an icon. The pictures are in
   pics-data.js, which loads after the app has started because only the games need them.
   Flags: circle-flags, (c) HatScripts, MIT. */
const FLAG_ART={
${G.join(',\n')}
};
/* one colour, the colour of the text around it, and sized by its font-size */
function pic(e){
  const d=typeof PICS!=='undefined'&&PICS[String(e||'').replace(/\\uFE0F/g,'')];
  return d?'<svg class="pic" viewBox="0 0 32 32" aria-hidden="true">'+d+'</svg>':esc(e||'');
}
const flagCode=f=>{ const c=[...String(f||'')].map(x=>x.codePointAt(0)-0x1F1E6); return c.length===2&&c.every(x=>x>=0&&x<26)?String.fromCharCode(97+c[0],97+c[1]):''; };
/* no country picked, or one the app has no flag for: a plain globe */
function flagIcon(f){
  const d=FLAG_ART[flagCode(f)];
  return d?'<svg class="flagic" viewBox="0 0 512 512" aria-hidden="true">'+d+'</svg>'
    :'<svg class="flagic none" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">'+GLYPHS.globe+'</svg>';
}
let regionNames=null;
function countryName(f){
  const c=flagCode(f).toUpperCase(); if(!c) return 'No country';
  try{ regionNames=regionNames||new Intl.DisplayNames(['en'],{type:'region'}); return regionNames.of(c)||c; }catch(e){ return c; }
}
`;
const data = `'use strict';
/* Picture icons for the games. Made by scripts/gen-pics.mjs; drawn by pic() in pics.js.
   Fluent Emoji High Contrast, (c) Microsoft, MIT. */
const PICS={
${P.join(',\n')}
};
`;
fs.writeFileSync(path.join(root, 'js/pics.js'), out);
fs.writeFileSync(path.join(root, 'js/pics-data.js'), data);
const kb = t => Math.round(Buffer.byteLength(t) / 1024) + ' KB';
console.log(`js/pics.js: ${G.length} flags, ${kb(out)} · js/pics-data.js: ${P.length} pictures, ${kb(data)}`);
