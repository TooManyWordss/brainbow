# Brainbow Lexicon Acquisition (`scripts/lexicon/`)

Zero-dependency Node ESM acquisition pipeline that downloads pinned, commercial-safe lexical sources into git-ignored `scripts/lexicon/.cache/`, verifies SHA-256 checksums, and emits deterministic gzipped TSV snapshots under `scripts/lexicon/data/`.

## Usage

Requires Node.js >= 22 (tested on Node 26 with built-in ZSTD).

```bash
# Resumable download (skips SHA-256-verified cached files) + build snapshots
node scripts/lexicon/fetch.mjs

# Force re-download of all upstream sources + build snapshots
node scripts/lexicon/fetch.mjs --refresh

# Rebuild snapshots strictly from .cache/ without network access
node scripts/lexicon/fetch.mjs --build-only
```

All outputs are sorted deterministically by Unicode codepoint and gzipped with `mtime = 0` and normalized OS header byte (`3`) so rebuilds from the same cache are byte-identical.

## Sources (`sources.json`)

| Source | Version | License | Notes |
|---|---|---|---|
| **ENABLE1** | 1997 (`dolph/dictionary` pinned commit) | Public Domain | 172,823 raw words; 168,551 in length 2–15 (0 lost in range) |
| **SCOWL** | `2020.12.07` | Permissive (attribution required) | Sizes `<= 70`; `american`, `british`, `canadian`, `english`, `variant_1` only; Australian & UKACD (`>= 80`) excluded |
| **WordNet** | `3.1` | WordNet 3.1 License | License verified in `dict/data.noun`; supplies POS, proper flags, tag counts, noun pairs |
| **Google Books v3** | `20200217` English (`unigrams.parquet` projection) | CC BY 3.0 | Column-projected (`word`, `pos`, `total_match`, 21.42 MB) from `dhruv-anand-aintech/google-books-ngram-pos` (see note below) |

### Google Books Subset Note

- Full Google Books v3 English (`20200217/eng`) on GCS is 13.42 GB (24 shards, over the 6 GB budget).
- Google Books v3 English Fiction (`20200217/eng-fiction`) is 940 MB (1 shard), but measured throughput to GCS on the acquisition host was 0.01–0.03 MB/s (implied >9 hours, over the 90-minute budget).
- Full `unigrams.parquet` (derived from Google Books v3 `20200217` English, CC BY 3.0) is 669.59 MB (602 MB is per-year sparse `counts` arrays; implied ~194 min at 0.058 MB/s).
- We therefore project only the `word`, `pos`, and `total_match` columns across all 12 row groups (21.42 MB total, 2,390,924 rows) via HTTP Range requests, keeping strictly untagged rows (`pos == ""`) so `_NOUN`/`_VERB` duplicates are never double-counted. **Caveat:** `books_count` is the cumulative 1800–2019 match count from Google Books v3 (`20200217`) rather than strictly `year >= 2000`.

## Output Snapshots (`scripts/lexicon/data/`)

### 1. `features-snapshot.tsv.gz`

One row per candidate word (`^[A-Z]{2,15}$`, sorted ascending). Length 2 is included only for ENABLE1 and SCOWL `<= 70` lowercase words (for compounds like `UP`, `IN`, `ON`). Length 3–15 is the union of ENABLE1, SCOWL `<= 70` (words + proper/upper/abbr), WordNet 3.1 single words, and extra Google Books v3 tokens passing the frequency floor `books_count >= 300,000 || books_lower_count >= 50,000` (245,429 rows total, 2.35 MB compressed).

| Column | Meaning |
|---|---|
| `word` | Uppercase ASCII word (`A-Z`, length 2–15) |
| `enable` | `1` if present in ENABLE1, else `0` |
| `scowl` | Smallest SCOWL size (`10..70`) containing the word as a lowercase `-words` entry; `0` if absent |
| `scowl_name` | `1` if SCOWL (`<= 70`) lists the token **only** as a proper name, uppercase entry, or abbreviation (`scowl == 0`), else `0` |
| `books_count` | Summed Google Books v3 (`20200217`, 1800–2019) untagged match count across all capitalisations (`0` if absent) |
| `books_lower_share` | Fraction (`0.0000`–`1.0000`) of `books_count` written fully lowercase |
| `wn_pos` | Unique WordNet 3.1 POS letters in `nvar` order (`n` noun, `v` verb, `a` adj/satellite, `r` adv); empty if absent |
| `wn_proper` | `1` if every WordNet 3.1 occurrence is capitalised, else `0` |
| `wn_tagcount` | Summed WordNet 3.1 sense `tag_cnt` from `index.sense` (`0` if unavailable) |
| `wn_lemma` | `1` if the word is a WordNet 3.1 single-word lemma (`index.{noun,verb,adj,adv}`), else `0` |

### 2. `wordnet-pairs.tsv.gz`

WordNet 3.1 multi-word nouns of exactly two alphabetic parts (`open` for `_`, `hyphen` for `-`), deduplicated by `(a, b, form)` and sorted ascending.

| Column | Meaning |
|---|---|
| `a` | First alphabetic part (uppercase `A-Z`) |
| `b` | Second alphabetic part (uppercase `A-Z`) |
| `form` | `open` (space-separated in WordNet) or `hyphen` (hyphen-separated) |
| `proper` | `1` if every WordNet occurrence is capitalised, else `0` |
| `tagcount` | Summed noun sense `tag_cnt` from `index.sense` |

## Training and checking

```bash
npm run dict:train    # train on the labels, write js/lexicon/*.js, backend/src/shared/lexicon-rules.ts and data/report.json
npm run dict:eval     # the independent judge: exits 1 if any hard check fails (add -- --fast for a quick run)
npm run dict:review   # what players typed that we could not confirm, ready to paste into the lists below
```

Lists edited by hand, all in `data/`. Run `dict:train` and `dict:eval` after changing one.

| File | What it decides |
|---|---|
| `blocked.txt` | Slurs: refused everywhere |
| `vulgar.txt` | Rude words: count when typed, never shown |
| `modern.txt` | Newer words the old lists lack |
| `overrides.txt` | The last word on a single word's tier (`WORD endpoint`, `common`, `accepted`, `rude` or `refused`) |
| `pairs-curated.txt` | Pairs we vouch for; a third column `A` means accepted but never asked for |
| `golden.txt` | What the judge insists on |
| `labels.jsonl`, `pair-labels.txt`, `accidents.txt` | The judgements of two AI models, Opus 5.6 and Gemini 4 Neon |
