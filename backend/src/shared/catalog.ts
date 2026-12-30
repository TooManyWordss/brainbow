/* Canonical Brainbow catalog, scoring, anti-farming & avatar rules.
 * Mirrors js/data.js, js/state.js and js/game.js for 100% server-authoritative parity. */

export const IORDER = [
  'linguistic',
  'logical',
  'interpersonal',
  'intrapersonal',
  'musical',
  'spatial',
  'naturalistic',
  'kinaesthetic',
] as const;

export type IntelKey = (typeof IORDER)[number];

/* the same eight in rainbow order: the daily board is dealt in this order (js/data.js SPECTRUM) */
export const SPECTRUM: readonly IntelKey[] = [
  'linguistic', 'interpersonal', 'naturalistic', 'spatial',
  'kinaesthetic', 'logical', 'intrapersonal', 'musical',
];

export interface DiffDef {
  readonly n: string;
  readonly c: string;
  readonly gold: number;
}

export const DIFFS: readonly DiffDef[] = [
  { n: 'Easy', c: '#268634', gold: 1 },
  { n: 'Medium', c: '#0A79A8', gold: 1.5 },
  { n: 'Hard', c: '#BD5A00', gold: 2 },
  { n: 'Super Hard', c: '#D93B30', gold: 3 },
  { n: 'Omega', c: '#6F45DC', gold: 4 },
] as const;

export const HINT_COST = 5;
export const XP_K = 220;
export const BG_PRICE = 30;
export const STARTER_GOLD = 20;

export interface GameDef {
  readonly id: string;
  readonly name: string;
  readonly intel: IntelKey;
  readonly w?: Readonly<Partial<Record<IntelKey, number>>>;
}

export const GAMES: readonly GameDef[] = [
  { id: 'ripple', name: 'Word Ripple', intel: 'linguistic' },
  { id: 'link', name: 'Link Logic', intel: 'naturalistic', w: { linguistic: 0.4 } },
  { id: 'tumble', name: 'Target Tumble', intel: 'logical' },
  { id: 'forge', name: 'Shape Forge', intel: 'spatial' },
  { id: 'path', name: 'Path & Paradox', intel: 'spatial', w: { logical: 0.3 } },
  { id: 'locks', name: 'Number Locks', intel: 'logical', w: { intrapersonal: 0.2 } },
  { id: 'trail', name: 'Tap Trail', intel: 'kinaesthetic', w: { spatial: 0.2 } },
  { id: 'anagram', name: 'Letter Swap', intel: 'linguistic' },
  { id: 'pairs', name: 'Word Pairs', intel: 'linguistic', w: { logical: 0.2 } },
  { id: 'rotate', name: 'Turn It', intel: 'spatial' },
  { id: 'odd', name: 'Odd One Out', intel: 'naturalistic', w: { logical: 0.2 } },
  { id: 'catch', name: 'Quick Catch', intel: 'kinaesthetic', w: { spatial: 0.2 } },
  { id: 'chain', name: 'Word Train', intel: 'linguistic', w: { logical: 0.2 } },
  { id: 'pipes', name: 'Pipe Up', intel: 'spatial', w: { logical: 0.2 } },
  { id: 'globe', name: 'Globe Drop', intel: 'naturalistic', w: { spatial: 0.3 } },
  { id: 'stack', name: 'Sum Stack', intel: 'logical' },
  { id: 'spill', name: 'Color Spill', intel: 'spatial', w: { logical: 0.3 } },
  { id: 'slip', name: 'Slip Out', intel: 'logical', w: { spatial: 0.4 } },
  { id: 'plots', name: 'Plot It', intel: 'logical', w: { spatial: 0.3 } },
  { id: 'catnap', name: 'Cat Naps', intel: 'logical', w: { spatial: 0.2 } },
  { id: 'loop', name: 'Letter Loop', intel: 'linguistic', w: { spatial: 0.1 } },
  { id: 'bee', name: 'Bee Line', intel: 'spatial', w: { logical: 0.3 } },
] as const;

/* no longer offered, but plays from older app versions (or queued offline) still sync */
export const RETIRED_GAMES: readonly GameDef[] = [
  { id: 'safari', name: 'Slide Safari', intel: 'spatial', w: { naturalistic: 0.2 } },
  { id: 'sour', name: 'Sweet & Sour', intel: 'logical' },
  { id: 'hue', name: 'Hue Crew', intel: 'logical', w: { spatial: 0.2 } },
  { id: 'sure', name: 'Sure Thing', intel: 'intrapersonal', w: { logical: 0.3 } },
  { id: 'beat', name: 'Beat Keeper', intel: 'musical', w: { kinaesthetic: 0.3 } },
  { id: 'echo', name: 'Echo Beat', intel: 'musical', w: { kinaesthetic: 0.2 } },
  { id: 'sequence', name: 'Number Run', intel: 'logical' },
  {
    id: 'kind',
    name: 'Kind Words',
    intel: 'interpersonal',
    w: { intrapersonal: 0.3, linguistic: 0.2 },
  },
  { id: 'breath', name: 'Steady Breath', intel: 'intrapersonal', w: { kinaesthetic: 0.2 } },
  { id: 'holdback', name: 'Hold Back', intel: 'intrapersonal', w: { kinaesthetic: 0.3 } },
  { id: 'pitch', name: 'Pitch Climb', intel: 'musical' },
  { id: 'sort', name: 'Sort It', intel: 'naturalistic' },
  { id: 'mood', name: 'Mood Match', intel: 'interpersonal', w: { intrapersonal: 0.3 } },
] as const;

export const GAMES_BY_ID: ReadonlyMap<string, GameDef> = new Map(
  [...GAMES, ...RETIRED_GAMES].map((g) => [g.id, g]),
);

export function gameIntels(g: GameDef): Partial<Record<IntelKey, number>> {
  const out: Partial<Record<IntelKey, number>> = { [g.intel]: 1 };
  if (g.w) {
    for (const [k, v] of Object.entries(g.w)) {
      if (typeof v === 'number') {
        out[k as IntelKey] = v;
      }
    }
  }
  return out;
}

/* ---------- 3D Avatar Catalog (v3) ---------- */

export const ABGS = [
  '#D2CBEF',
  '#F4D2B6',
  '#C1E0CE',
  '#B9D5EE',
  '#F1C9D2',
  '#EAE0B5',
  '#C1E6E2',
  '#DDDAD2',
] as const;

export type AvatarOptionEntry = readonly [id: string, label: string, price?: number];

export const AVD = {
  skin: [
    '#FBE0C8',
    '#F4CAA8',
    '#E9B48C',
    '#DC9B6F',
    '#C67D52',
    '#AA653E',
    '#8C4F30',
    '#6E3C22',
    '#522C18',
    '#3B2012',
  ],
  shape: [
    ['chibi', 'Soft'],
    ['round', 'Round'],
    ['square', 'Boxy'],
    ['oval', 'Oval'],
    ['heart', 'Heart'],
    ['wide', 'Wide'],
  ],
  jaw: [
    ['soft', 'Soft'],
    ['defined', 'Defined'],
    ['strong', 'Strong'],
  ],
  cheeks: [
    ['none', 'None'],
    ['blush', 'Blush'],
    ['freckles', 'Freckles'],
    ['both', 'Both'],
  ],
  detail: [
    ['none', 'None', 0],
    ['bandaid', 'Nose patch', 0],
    ['mole', 'Beauty mark', 0],
    ['star', 'Cheek star', 40],
  ],
  eyes: [
    ['chill', 'Chill'],
    ['bright', 'Bright'],
    ['sleepy', 'Sleepy'],
    ['wide', 'Wide'],
    ['cat', 'Cat'],
    ['happy', 'Happy'],
    ['wink', 'Wink'],
    ['sparkle', 'Sparkle'],
  ],
  eyeC: [
    '#1E1513',
    '#4A2B1B',
    '#855427',
    '#2F6E4E',
    '#2B5E94',
    '#5C6E7E',
    '#6E48A3',
    '#B57A24',
  ],
  brows: [
    ['thick', 'Bold'],
    ['soft', 'Soft'],
    ['straight', 'Straight'],
    ['arched', 'Arched'],
    ['angled', 'Fierce'],
    ['thin', 'Thin'],
  ],
  nose: [
    ['button', 'Button'],
    ['soft', 'Soft'],
    ['round', 'Round'],
    ['snub', 'Snub'],
    ['pointed', 'Pointed'],
    ['wide', 'Wide'],
  ],
  mouth: [
    ['smile', 'Smile'],
    ['chill', 'Chill'],
    ['smirk', 'Smirk'],
    ['cat', 'Playful'],
    ['grin', 'Grin'],
    ['open', 'Whoa'],
    ['tongue', 'Blep'],
  ],
  facial: [
    ['none', 'None'],
    ['stubble', 'Stubble'],
    ['mustache', 'Mustache'],
    ['goatee', 'Goatee'],
    ['beard', 'Beard'],
  ],
  hair: [
    ['short', 'Parted', 0],
    ['buzz', 'Buzz', 0],
    ['fluffy', 'Fluffy', 0],
    ['bob', 'Bob', 0],
    ['wavy', 'Wavy', 0],
    ['none', 'Bald', 0],
    ['quiff', 'Quiff', 30],
    ['long', 'Long', 30],
    ['curls', 'Curly', 35],
    ['ponytail', 'Ponytail', 40],
    ['bun', 'Top Bun', 40],
    ['puffs', 'Puffs', 45],
    ['afro', 'Afro', 45],
    ['spiky', 'Spiky', 50],
    ['locs', 'Locs', 55],
    ['mohawk', 'Mohawk', 65],
  ],
  hairC: [
    '#1E1918',
    '#422921',
    '#663E2A',
    '#964724',
    '#CFA054',
    '#EBD8AA',
    '#8D929A',
    '#BA3D34',
    '#E281AB',
    '#3B68C4',
    '#2B916C',
    '#724BB8',
  ],
  hat: [
    ['none', 'None', 0],
    ['beret', 'Beret', 0],
    ['beanie', 'Beanie', 0],
    ['cap', 'Cap', 40],
    ['bucket', 'Bucket', 45],
    ['flower', 'Flower', 50],
    ['party', 'Party', 50],
    ['headband', 'Cat Ears', 55],
    ['headphones', 'Headphones', 60],
    ['grad', 'Grad Cap', 65],
    ['tophat', 'Top Hat', 75],
    ['horns', 'Horns', 100],
    ['halo', 'Halo', 120],
    ['crown', 'Crown', 160],
  ],
  glasses: [
    ['none', 'None', 0],
    ['round', 'Round', 0],
    ['square', 'Square', 35],
    ['sun', 'Shades', 60],
    ['star', 'Star', 80],
    ['visor', 'Visor', 100],
  ],
  ears: [
    ['none', 'None', 0],
    ['studs', 'Studs', 0],
    ['hoops', 'Hoops', 45],
    ['drops', 'Drops', 55],
  ],
  top: [
    ['layered', 'Layered', 0],
    ['sweater', 'Mock Neck', 0],
    ['hoodie', 'Hoodie', 0],
    ['tee', 'Boxy Tee', 0],
    ['varsity', 'Varsity', 45],
    ['overalls', 'Overalls', 50],
  ],
  bottom: [
    ['cargo', 'Cargo', 0],
    ['baggy', 'Wide Pants', 0],
    ['joggers', 'Joggers', 0],
    ['pleated', 'Pleated', 35],
  ],
  shoes: [
    ['sneakers', 'Sneakers', 0],
    ['hightops', 'High-Tops', 0],
    ['loafers', 'Loafers', 35],
    ['boots', 'Boots', 40],
  ],
  style: [
    ['ink', 'Toon Ink', 0],
    ['clay', 'Soft Clay', 0],
  ],
  gearC: [
    '#3E313B',
    '#E2A530',
    '#4A8E77',
    '#D84A3B',
    '#2D68C4',
    '#7048E8',
    '#D6457A',
    '#EE6B26',
    '#22252A',
    '#F3EFE6',
  ],
  shirt: [
    '#332B33',
    '#F06B24',
    '#498E76',
    '#127A73',
    '#2D68C4',
    '#6E4AA8',
    '#C43E67',
    '#E4A731',
    '#D8C3A4',
    '#F2EFE6',
  ],
  bottomC: [
    '#B67835',
    '#25272D',
    '#3E5D7E',
    '#5C6B57',
    '#8C5A44',
    '#C8B398',
    '#54426B',
    '#EAE3D5',
  ],
  shoeC: [
    '#2B272D',
    '#EB6824',
    '#127A73',
    '#C83C3C',
    '#3366B8',
    '#DCA23B',
    '#8F684A',
    '#F2EFE9',
  ],
} as const;

export type AvatarField = keyof typeof AVD | 'bg';

export interface AvatarData {
  v: 3;
  skin: number;
  shape: string;
  jaw: string;
  cheeks: string;
  detail: string;
  eyes: string;
  eyeC: number;
  brows: string;
  nose: string;
  mouth: string;
  facial: string;
  hair: string;
  hairC: number;
  hat: string;
  glasses: string;
  ears: string;
  gearC: number;
  top: string;
  shirt: number;
  bottom: string;
  bottomC: number;
  shoes: string;
  shoeC: number;
  style: string;
  bg: number;
}

export const AV_DEFAULT = (): AvatarData => ({
  v: 3,
  skin: 3,
  shape: 'chibi',
  jaw: 'soft',
  cheeks: 'blush',
  detail: 'bandaid',
  eyes: 'chill',
  eyeC: 0,
  brows: 'thick',
  nose: 'button',
  mouth: 'smile',
  facial: 'none',
  hair: 'short',
  hairC: 2,
  hat: 'beret',
  glasses: 'none',
  ears: 'none',
  gearC: 0,
  top: 'sweater',
  shirt: 0,
  bottom: 'cargo',
  bottomC: 0,
  shoes: 'sneakers',
  shoeC: 0,
  style: 'ink',
  bg: 0,
});

export const AV_IDX_FIELDS = new Set<string>([
  'skin',
  'eyeC',
  'hairC',
  'gearC',
  'shirt',
  'bottomC',
  'shoeC',
]);

export function cleanAvatar(raw: unknown): AvatarData {
  const d = AV_DEFAULT();
  const src =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const out: Record<string, unknown> = { v: 3 };

  for (const k of Object.keys(d) as (keyof AvatarData)[]) {
    if (k === 'v') continue;
    const v = src[k];
    if (k === 'bg' || AV_IDX_FIELDS.has(k)) {
      const len = k === 'bg' ? ABGS.length : AVD[k as keyof typeof AVD].length;
      const i = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
      out[k] = typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < len ? i : d[k];
    } else {
      const list = AVD[k as keyof typeof AVD] as readonly AvatarOptionEntry[];
      out[k] = typeof v === 'string' && list.some((x) => x[0] === v) ? v : d[k];
    }
  }

  return out as unknown as AvatarData;
}

export function avPrice(field: string, value: string | number): number {
  if (field === 'bg') {
    const idx = Number(value);
    if (!Number.isInteger(idx) || idx < 0 || idx >= ABGS.length) return -1;
    return idx === 0 ? 0 : BG_PRICE;
  }
  const list = (AVD as Record<string, readonly unknown[]>)[field];
  if (!list || !Array.isArray(list[0])) return -1;
  const entry = (list as readonly AvatarOptionEntry[]).find((x) => x[0] === String(value));
  if (!entry) return -1;
  return entry[2] ?? 0;
}

export interface ParsedCosmeticItem {
  readonly itemKey: string;
  readonly field: AvatarField;
  readonly value: string | number;
  readonly price: number;
}

export function parseCosmeticKey(itemKey: string): ParsedCosmeticItem | null {
  const idx = itemKey.indexOf(':');
  if (idx <= 0 || idx === itemKey.length - 1) return null;
  const field = itemKey.slice(0, idx);
  const rawVal = itemKey.slice(idx + 1);
  if (field === 'bg') {
    if (!/^\d+$/.test(rawVal)) return null;
    const n = Number(rawVal);
    if (!Number.isInteger(n) || n < 0 || n >= ABGS.length) return null;
    return { itemKey: `bg:${n}`, field: 'bg', value: n, price: n === 0 ? 0 : BG_PRICE };
  }
  const price = avPrice(field, rawVal);
  if (price < 0) return null;
  return { itemKey: `${field}:${rawVal}`, field: field as AvatarField, value: rawVal, price };
}

export function stripUnownedAvatar(
  avatar: AvatarData,
  ownedKeys: ReadonlySet<string>,
  isPlus: boolean,
): AvatarData {
  if (isPlus) return avatar;
  const d = AV_DEFAULT();
  const out = { ...avatar } as Record<string, unknown>;
  for (const k of Object.keys(d) as (keyof AvatarData)[]) {
    if (k === 'v') continue;
    const v = avatar[k];
    const price = avPrice(k, v);
    if (price > 0 && !ownedKeys.has(`${k}:${v}`)) {
      out[k] = d[k];
    }
  }
  return out as unknown as AvatarData;
}

/* ---------- Store SKUs ---------- */

export const GOLD_PACK_SKUS = {
  brainbow_gold_150: { sku: 'brainbow_gold_150', gold: 150 },
  brainbow_gold_700: { sku: 'brainbow_gold_700', gold: 700 },
  brainbow_gold_1600: { sku: 'brainbow_gold_1600', gold: 1600 },
} as const;

export type GoldPackSku = keyof typeof GOLD_PACK_SKUS;

export const PLUS_SKUS = {
  brainbow_plus_monthly: { sku: 'brainbow_plus_monthly', plan: 'monthly' as const },
  brainbow_plus_annual: { sku: 'brainbow_plus_annual', plan: 'annual' as const },
} as const;

export type PlusSku = keyof typeof PLUS_SKUS;

export const FLAGS = new Set([
  '🌐', '🇵🇭', '🇺🇸', '🇬🇧', '🇯🇵', '🇰🇷', '🇨🇳', '🇮🇳', '🇸🇬', '🇦🇺',
  '🇨🇦', '🇩🇪', '🇫🇷', '🇪🇸', '🇮🇹', '🇧🇷', '🇲🇽', '🇸🇦', '🇦🇪', '🇳🇬',
  '🇿🇦', '🇸🇪', '🇳🇱', '🇵🇱', '🇹🇷', '🇻🇳', '🇹🇭', '🇮🇩', '🇲🇾',
]);

/* ---------- Deterministic Daily Difficulty (exact FNV-1a from js/state.js) ---------- */

export function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 16)) >>> 0;
}

/* from this date every game shares the day's level (same rule as js/state.js) */
export const SAME_LEVEL_FROM = '2026-12-29';

export function dayDiff(dateStr: string, gameId: string): number {
  return hashStr(dateStr < SAME_LEVEL_FROM ? `${dateStr}#${gameId}` : dateStr) % 5;
}

/* ---------- Authoritative Scoring, Anti-Farming & Mind Score ---------- */

export function starsFor(score: number): 1 | 2 | 3 {
  return score >= 90 ? 3 : score >= 60 ? 2 : 1;
}

export function baseGold(score: number, dlv: number, isPlus: boolean): number {
  const diff = DIFFS[dlv] ?? DIFFS[0]!;
  return Math.round((Math.round(score / 10) + 3) * diff.gold) * (isPlus ? 2 : 1);
}

export function xpGain(score: number, dlv: number, weight: number): number {
  return Math.max(score > 0 ? 1 : 0, Math.round((score / 100) * (8 + 4 * dlv) * weight));
}

export interface ComputeRunRewardsInput {
  score: number;
  dlv: number;
  isPlus: boolean;
  prevBestScore: number | null;
  paidReplays: number;
}

export interface ComputeRunRewardsOutput {
  isFirstSolve: boolean;
  pointsDelta: number;
  goldAwarded: number;
  consumedPaidReplay: boolean;
}

export function computeRunRewards({
  score,
  dlv,
  isPlus,
  prevBestScore,
  paidReplays,
}: ComputeRunRewardsInput): ComputeRunRewardsOutput {
  const isFirstSolve = prevBestScore == null;
  const pointsDelta = isFirstSolve ? score : Math.max(0, score - prevBestScore);
  const currentBase = baseGold(score, dlv, isPlus);

  let goldAwarded: number;
  let consumedPaidReplay = false;

  if (isFirstSolve) {
    goldAwarded = currentBase;
  } else {
    const improvementDelta =
      score > prevBestScore
        ? Math.max(0, currentBase - baseGold(prevBestScore, dlv, isPlus))
        : 0;

    if (paidReplays < 2 && score > 0) {
      const practiceBonus = Math.max(1, Math.round(currentBase * 0.25));
      goldAwarded = Math.max(improvementDelta, practiceBonus);
      consumedPaidReplay = true;
    } else {
      goldAwarded = improvementDelta;
    }
  }

  return {
    isFirstSolve,
    pointsDelta,
    goldAwarded,
    consumedPaidReplay,
  };
}

export function computeIntelLevel(
  xp: number,
  weightedSum: number,
  weightedCount: number,
): number {
  const expLv = 100 * (1 - Math.exp(-(xp || 0) / XP_K));
  if (weightedCount > 0) {
    const avgAcc = Math.min(100, weightedSum / weightedCount);
    return Math.round(expLv * (0.45 + 0.55 * (avgAcc / 100)));
  }
  return Math.round(expLv);
}

export function computeMindScore(levelsByIntel: Partial<Record<IntelKey, number>>): number {
  const sum = IORDER.reduce((acc, k) => acc + (levelsByIntel[k] ?? 0), 0);
  return Math.round(70 + (sum / 8) * 0.6);
}
