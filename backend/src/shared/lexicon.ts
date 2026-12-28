import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { BLOCKED_WORDS, LIKELY_WORDS } from './lexicon-rules.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/* The folder that holds js/: the server reads the very files the app ships, so the two can never disagree. */
export function resolveRepoRoot(): string {
  const candidates = [
    path.resolve(here, '../../..'), // backend/src/shared or backend/dist/shared -> repo root
    path.resolve(here, '../..'),
    process.cwd(),
    path.resolve(process.cwd(), '..'),
  ];
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'js', 'dictionary.js')) && existsSync(path.join(dir, 'js', 'lexicon', 'core.js'))) {
      return dir;
    }
  }
  throw new Error(`Unable to locate Brainbow js/ directory from ${here} (cwd=${process.cwd()})`);
}

export const LEXICON_FILES = [
  'js/lexicon/core.js',
  'js/lexicon/long.js',
  'js/lexicon/compounds.js',
  'js/lexicon/ladders.js',
] as const;

interface WordDict {
  has(word: string): boolean;
  hasCompound(a: string, b: string): boolean;
  isAccident(a: string, b: string): boolean;
}

let dict: WordDict | null = null;

/* the app's own dictionary.js, run on the server with every list loaded and nothing learned */
export function lexicon(): WordDict {
  if (dict) return dict;
  const root = resolveRepoRoot();
  const ctx = vm.createContext({ setTimeout, clearTimeout });
  for (const f of [...LEXICON_FILES, 'js/dictionary.js']) {
    vm.runInContext(readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  }
  dict = vm.runInContext('WORD_DICT', ctx) as WordDict;
  return dict;
}

const blocked = new Set(BLOCKED_WORDS.split(' '));
const likely = new Set(LIKELY_WORDS.split(' '));

/* slurs: refused everywhere, never learned */
export const isBlocked = (word: string): boolean => blocked.has(word);
/* the trained model leaned towards "real word" without being sure enough to ship it */
export const isLikely = (word: string): boolean => likely.has(word);

/* Is this a regular form (plural, past, -ing, -er, -est, -ly) of a word we already accept? */
export function isRegularForm(word: string): boolean {
  const has = (w: string) => w.length >= 3 && lexicon().has(w);
  const stem = (suffix: string) => (word.endsWith(suffix) ? word.slice(0, -suffix.length) : '');
  const undouble = (s: string) => (/([BDFGKLMNPRTVZ])\1$/.test(s) ? s.slice(0, -1) : '');

  if (word.endsWith('IES') && has(`${word.slice(0, -3)}Y`)) return true;
  const es = stem('ES');
  if (es && /(S|X|Z|CH|SH|O)$/.test(es) && has(es)) return true;
  const s = stem('S');
  if (s && !/(S|X|Z|CH|SH|[^AEIOU]Y)$/.test(s) && has(s)) return true;

  for (const suffix of ['ED', 'ING', 'ER', 'EST']) {
    const b = stem(suffix);
    if (!b) continue;
    if (has(`${b}E`) || (undouble(b) && has(undouble(b)))) return true;
    if (!/E$/.test(b) && has(b)) return true;
    if (/I$/.test(b) && suffix !== 'ING' && has(`${b.slice(0, -1)}Y`)) return true;
  }
  const ly = stem('LY');
  return !!ly && (has(ly) || (/I$/.test(ly) && has(`${ly.slice(0, -1)}Y`)));
}
