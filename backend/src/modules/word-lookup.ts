/* Decides whether a word (or a pair of words) we do not ship is real English.
   One request to Wiktionary's category API answers it: the categories say noun, verb, misspelling, initialism, compound...
   The Free Dictionary API is only a stand-in for when Wiktionary does not answer, because it republishes Wiktionary and
   so is not a second opinion. Our own evidence (the trained list and regular word forms) is added on top.
   Only Wiktionary can say no. When it does not answer in time the verdict is 'unknown', which never costs a player
   anything: the stand-in misses plenty of real words. */
import { isLikely, isRegularForm } from '../shared/lexicon.js';

export type Status = 'valid' | 'invalid' | 'unknown';
export interface Verdict {
  status: Status;
  score: number;
  /* sure enough to teach every player; a weaker 'valid' only counts for this play */
  learn: boolean;
  partOfSpeech: string;
  sources: string[];
}
export interface PairVerdict extends Verdict {
  form: 'open' | 'closed' | 'hyphen' | '';
}

const BUDGET_MS = 3000;
const FALLBACK_AFTER_MS = 1800;
const MAX_CONCURRENT = 4;
const MAX_WAITING = 40;

const CORE: Record<string, string> = {
  nouns: 'noun', verbs: 'verb', adjectives: 'adjective', adverbs: 'adverb',
  'noun forms': 'noun', 'verb forms': 'verb', 'adjective forms': 'adjective', 'adverb forms': 'adverb',
};
const OTHER: Record<string, string> = {
  interjections: 'interjection', prepositions: 'preposition', pronouns: 'pronoun', determiners: 'determiner',
  conjunctions: 'conjunction', numerals: 'numeral', particles: 'particle', articles: 'article',
};
const WRONG = ['misspellings', 'deliberate misspellings', 'nonstandard terms'];
const SHORT_FORMS = ['initialisms', 'acronyms', 'abbreviations'];
const OLD = ['obsolete terms', 'obsolete forms'];
const COMPOUND = ['compound terms', 'closed compound terms'];
const ASKED = ['lemmas', 'non-lemma forms', 'proper nouns', 'ethnic slurs', 'multiword terms',
  ...Object.keys(CORE), ...Object.keys(OTHER), ...WRONG, ...SHORT_FORMS, ...OLD, ...COMPOUND];

/* title -> its English categories, or null when there is no such page. A null map means "no answer". */
export type Pages = Map<string, Set<string> | null>;

/* ---------- going online, politely ---------- */
let active = 0;
const pausedUntil = new Map<string, number>(); // per site, so a busy stand-in never silences Wiktionary
const waiting: Array<() => void> = [];

async function inTurn<T>(run: () => Promise<T | null>): Promise<T | null> {
  if (waiting.length >= MAX_WAITING) return null;
  const asked = Date.now();
  if (active >= MAX_CONCURRENT) await new Promise<void>((go) => waiting.push(go));
  active += 1;
  try {
    return Date.now() - asked < BUDGET_MS ? await run() : null; // the player has already been answered
  } finally {
    active -= 1;
    waiting.shift()?.();
  }
}

/* null when it did not answer, or does not know (404) */
async function getJson(url: string): Promise<any> {
  const { host } = new URL(url);
  if (Date.now() < (pausedUntil.get(host) ?? 0)) return null;
  try {
    const contact = process.env.SUPPORT_EMAIL?.trim();
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': `Brainbow-Dictionary/2.0${contact ? ` (${contact})` : ''}` },
      signal: AbortSignal.timeout(BUDGET_MS),
    });
    if (res.status === 429 || res.status === 503) {
      /* asked to slow down: leave them alone for a while instead of asking again for every word */
      const wait = Number(res.headers.get('retry-after')) || 30;
      pausedUntil.set(host, Date.now() + Math.min(300, wait) * 1000);
      return null;
    }
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function askWiktionary(titles: string[]): Promise<Pages | null> {
  const q = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'categories', cllimit: 'max',
    titles: titles.join('|'), clcategories: ASKED.map((c) => `Category:English ${c}`).join('|'),
  });
  const r = await inTurn(() => getJson(`https://en.wiktionary.org/w/api.php?${q}`));
  const pages = r?.query?.pages;
  if (!Array.isArray(pages)) return null;
  const out: Pages = new Map();
  for (const p of pages) {
    const cats = Array.isArray(p?.categories)
      ? p.categories.map((c: { title?: string }) => String(c?.title ?? '').replace('Category:English ', ''))
      : [];
    out.set(String(p?.title ?? '').toLowerCase(), p?.missing || !cats.length ? null : new Set(cats));
  }
  return out;
}

/* the part of speech, or null when it does not know the word or did not answer */
async function askFreeDictionary(word: string): Promise<string | null> {
  const r = await getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!Array.isArray(r)) return null;
  const known = new Set([...Object.values(CORE), ...Object.values(OTHER)]);
  for (const entry of r) {
    if (String(entry?.word ?? '') !== word) continue;
    for (const m of Array.isArray(entry.meanings) ? entry.meanings : []) {
      const pos = String(m?.partOfSpeech ?? '').toLowerCase();
      const text = (Array.isArray(m?.definitions) ? m.definitions : []).map((d: any) => String(d?.definition ?? ''));
      if (known.has(pos) && text.some((t: string) => t && !/\b(misspelling|initialism|acronym|abbreviation) of\b/i.test(t))) return pos;
    }
  }
  return null;
}

/* ---------- weighing the evidence (no network, so it can be tested on its own) ---------- */
export function scoreWord(e: {
  /* undefined: Wiktionary did not answer. null: it has no such English word. */
  wiki: Set<string> | null | undefined;
  freeDictionary: string | null;
  likely: boolean;
  regularForm: boolean;
}): Verdict {
  const sources: string[] = [];
  let score = 0;
  let pos = '';
  const done = (status: Status): Verdict => ({ status, score, learn: status === 'valid' && score >= 3, partOfSpeech: pos, sources });

  if (e.wiki) {
    const cats = e.wiki;
    const core = Object.keys(CORE).find((c) => cats.has(c));
    const other = Object.keys(OTHER).find((c) => cats.has(c));
    if (WRONG.some((c) => cats.has(c)) || cats.has('ethnic slurs')) return done('invalid');
    if (!core && !other) return done('invalid'); // only a name, an abbreviation or a symbol
    if (!core && SHORT_FORMS.some((c) => cats.has(c))) return done('invalid');
    score += core ? 3 : 2;
    pos = core ? CORE[core]! : OTHER[other!]!;
    sources.push('wiktionary');
    if (OLD.some((c) => cats.has(c))) score -= 1;
  } else if (e.wiki === null) {
    score -= 2; // it answered, and does not know the word
  } else if (e.freeDictionary) {
    score += 2;
    pos = e.freeDictionary;
    sources.push('dictionaryapi');
  }
  if (e.regularForm) { score += 2; sources.push('word-form'); }
  if (e.likely) { score += 1; sources.push('model'); }

  if (score >= 2) return done('valid');
  return done(e.wiki === undefined ? 'unknown' : 'invalid');
}

/* a + b as "snow day", "snow-day" or "snowday". A single word only counts when it is listed as a compound:
   CARPET and BARGAIN are real words but not pairs. */
export function scorePair(a: string, b: string, pages: Pages | null): PairVerdict {
  const none = { score: 0, learn: false, partOfSpeech: '', sources: [] as string[] };
  if (!pages) return { ...none, status: 'unknown', form: '' };
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  const tries: Array<[PairVerdict['form'], string]> = [['open', `${x} ${y}`], ['closed', `${x}${y}`], ['hyphen', `${x}-${y}`]];
  for (const [form, title] of tries) {
    const cats = pages.get(title);
    if (!cats || WRONG.some((c) => cats.has(c)) || cats.has('ethnic slurs')) continue;
    const core = Object.keys(CORE).find((c) => cats.has(c));
    if (!core) continue;
    if (form === 'closed' && !COMPOUND.some((c) => cats.has(c))) continue;
    return { status: 'valid', score: 3, learn: true, partOfSpeech: CORE[core]!, sources: ['wiktionary'], form };
  }
  return { ...none, status: 'invalid', form: '' };
}

/* ---------- the two lookups ---------- */
const after = <T>(ms: number, value: T) => new Promise<T>((r) => { setTimeout(() => r(value), ms).unref(); });

export async function lookupWord(word: string): Promise<Verdict> {
  const lower = word.toLowerCase();
  const own = { likely: isLikely(word), regularForm: isRegularForm(word) };
  const wikiAsk = askWiktionary([lower]);

  /* Wiktionary usually answers in about a second. If it fails or drags, ask the stand-in as well. */
  const early = await Promise.race([wikiAsk, after(FALLBACK_AFTER_MS, null)]);
  if (early) return scoreWord({ wiki: early.get(lower) ?? null, freeDictionary: null, ...own });
  const left = after(BUDGET_MS - FALLBACK_AFTER_MS, null);
  const free = await Promise.race([askFreeDictionary(lower), left]);
  const late = await Promise.race([wikiAsk, free ? after(0, null) : left]);
  return scoreWord({ wiki: late ? late.get(lower) ?? null : undefined, freeDictionary: free, ...own });
}

export async function lookupPair(a: string, b: string): Promise<PairVerdict> {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  const pages = await Promise.race([askWiktionary([`${x} ${y}`, `${x}${y}`, `${x}-${y}`]), after(BUDGET_MS, null)]);
  return scorePair(a, b, pages);
}

/* tests only */
export function resetLookupPause(): void {
  pausedUntil.clear();
}
