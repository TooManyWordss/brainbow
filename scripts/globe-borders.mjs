/* Writes js/games/globe-borders.js: country outlines and the countries Globe Drop asks about.
   usage: node scripts/globe-borders.mjs <ne_50m_admin_0_countries.geojson>   (Natural Earth, public domain) */
import { readFileSync, writeFileSync } from 'node:fs';
const geo = JSON.parse(readFileSync(process.argv[2], 'utf8'));

/* asked about, one list a level: 0 anyone knows them (Easy) ... 4 experts only (Omega) */
const TIERS = [
  'United States of America,Canada,Mexico,Brazil,United Kingdom,France,Spain,Italy,Germany,Russia,China,Japan,India,Australia,Egypt,South Africa',
  'Argentina,Turkey,Greece,Portugal,Ireland,Saudi Arabia,New Zealand,Sweden,Norway,Iceland,Cuba,Peru,Colombia,Chile,Madagascar,South Korea,Kenya,Thailand,Indonesia,Iran',
  'Poland,Ukraine,Netherlands,Switzerland,Austria,Finland,Denmark,Belgium,Romania,Hungary,Vietnam,Philippines,Malaysia,Pakistan,Iraq,Israel,Afghanistan,Nigeria,Ethiopia,Morocco,Algeria,Libya,Venezuela,Jamaica,Mongolia,Kazakhstan,Sri Lanka',
  'Sudan,Tanzania,Ghana,Ecuador,Bolivia,Nepal,Uruguay,Paraguay,Panama,Costa Rica,Croatia,Serbia,Belarus,Cambodia,Myanmar,Bangladesh,Jordan,Qatar,Yemen,Oman,Angola,Somalia,Lithuania,Latvia,Estonia,Uzbekistan,Senegal,Mali,Zimbabwe,Namibia',
  'Guyana,Suriname,Honduras,Nicaragua,Slovakia,Slovenia,Albania,Moldova,Georgia,Armenia,Azerbaijan,Turkmenistan,Kyrgyzstan,Tajikistan,Laos,Bhutan,Lebanon,Kuwait,Niger,Chad,Cameroon,Gabon,Zambia,Botswana,Mozambique,Malawi,Uganda,Rwanda,Eritrea,Burkina Faso,Benin,Togo',
].map(s => s.split(','));
const SHOWN = { 'United States of America': 'USA', Turkey: 'Türkiye', 'Dem. Rep. Congo': 'DR Congo', 'Central African Rep.': 'Central African Republic', 'Dominican Rep.': 'Dominican Republic', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Eq. Guinea': 'Equatorial Guinea', 'S. Sudan': 'South Sudan', 'W. Sahara': 'Western Sahara', 'Solomon Is.': 'Solomon Islands' };
/* where the map's own label point falls in the sea */
const MARK = { 'New Zealand': [-43.8, 171.2] };
const UNIT = 20, TOL = 0.08; /* twentieths of a degree */

/* Douglas-Peucker */
function simplify(p) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let far = 0, at = -1;
    const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, q = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const t = q ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / q)) : 0;
      const d = Math.hypot(p[i][0] - ax - dx * t, p[i][1] - ay - dy * t);
      if (d > far) { far = d; at = i; }
    }
    if (far > TOL) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
const area = r => Math.abs(r.reduce((s, p, i) => { const n = r[(i + 1) % r.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0) / 2);
/* x,y steps from the point before */
const pack = r => { let x = 0, y = 0; const out = []; for (const [lon, lat] of r) { const nx = Math.round(lon * UNIT), ny = Math.round(lat * UNIT); if (out.length && nx === x && ny === y) continue; out.push(nx - x, ny - y); x = nx; y = ny; } return out; };

const shapes = [], nations = [], found = new Set();
for (const f of geo.features) {
  const P = f.properties, ne = P.NAME;
  if (ne === 'Antarctica') continue;
  const name = SHOWN[ne] || ne;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const all = polys.flat().sort((a, b) => area(b) - area(a));
  const rings = all.filter((r, i) => i === 0 || area(r) > 0.08).map(r => pack(simplify(r))).filter(r => r.length >= 6);
  if (!rings.length) continue;
  shapes.push([name, rings]);
  const tier = TIERS.findIndex(t => t.includes(ne));
  if (tier >= 0) { found.add(ne); const [lat, lon] = MARK[ne] || [P.LABEL_Y, P.LABEL_X];
    nations.push({ name, lat: +lat.toFixed(2), lon: +lon.toFixed(2), tier, cont: P.CONTINENT }); }
}
const missing = TIERS.flat().filter(n => !found.has(n));
if (missing.length) throw new Error('not in the map: ' + missing.join(', '));
nations.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync('js/games/globe-borders.js', "'use strict';\n/* Built by scripts/globe-borders.mjs from Natural Earth 1:50m countries (public domain, naturalearthdata.com). Do not edit.\n   GLOBE_SHAPES: [name, rings]; a ring is x,y steps in twentieths of a degree. */\n" +
  'const GLOBE_NATIONS=' + JSON.stringify(nations) + ';\nconst GLOBE_SHAPES=' + JSON.stringify(shapes) + ';\n');
console.log(shapes.length, 'outlines,', nations.length, 'countries asked');
