# Brainbow design spec

The single source of truth for the Brainbow redesign (v1.2). Every contributor, human or agent, works from this file.
If a change conflicts with it, propose the change here first; do not ship a competing visual language.

---

## 0. Audit of v1.1 (what we are fixing)

Screens inspected at 390 px (light and dark) and 1280 px: Today, Ranks, Mind, Profile, Avatar Studio, game title,
game play, results, pause, hint dialog, gold sheet, Plus sheet, intro.

| # | Problem | Where | Why it matters |
|---|---|---|---|
| A1 | No hero. A GitHub-style heat-map calendar fills the first screen; today's puzzles start below the fold | Today | The screen's job is "play the next puzzle". The first frame says "spreadsheet" |
| A2 | Off-brand greens with inverted shading (dark green = *little* play) | Calendar | Reads as wrong on first glance; green is not a Brainbow colour |
| A3 | 23 equally loud saturated tiles, all with hard 6 px lips and outlined wordmarks | Lobby | No hierarchy and no rest; it reads as a generic kit, not a curated collection |
| A4 | Solving a puzzle turns its tile grey | Lobby | Completion makes the screen uglier. The reward is inverted |
| A5 | Radii everywhere: 2 px heat cells, 3 px metro tiles and date box, 10/12/14/16/18/20/22 px elsewhere | Global | Inconsistency is the loudest "AI-generated" tell |
| A6 | Conic rainbow "Surprise" tile, rainbow `--spectrum` stripes as decoration | Today, Plus | Gradient-as-decoration, the other loud tell |
| A7 | Teal accent (#127A73) does not belong to the brand: the brand *is* the spectrum | Buttons, tabs, chips | A borrowed healthcare teal competes with 23 game colours |
| A8 | Outfit + Inter, the default pairing of a thousand generated apps | Global | No typographic voice |
| A9 | Mind: radar is small inside a big card; the intelligence list is a wall of dashed chips | Mind | The best data in the app is the hardest to read |
| A10 | Ranks offline/empty: one bare card on an empty screen | Ranks | Empty states are where personality should show up |
| A11 | Profile is a stack of same-weight cards; gold packs duplicated from the sheet; country chips overflow off screen without a cue | Profile | Long, flat, no anchor |
| A12 | Eyebrow label above every heading, uppercase section heads everywhere | Global | Template rhythm |
| A13 | Bottom bar is a flat white strip with a teal underline | Shell | Weak sense of place; the indicator reads as a web tab |
| A14 | The game title screen (full-bleed game colour, logo badge) is the strongest screen | Game | Keep it; make the lobby earn the same confidence |

What already works and must be kept: per-game colours and glyphs, the logo badge, tactile press states, the action
registry, sheets with focus trap, safe-area handling, reduced-motion paths, GSAP `matchMedia` scenes, the 3D avatar.

---

## 1. Concept: Rainbow Arcade (v1.3 — Colourful Craft + Gold Stars)

```
Idea:        Brainbow is a wonderfully colourful daily puzzle toybox. Every puzzle bursts with its own rich
             rainbow colour from the first moment you open the app; solving puzzles crowns them with gleaming
             gold stars (1–3 ★) and lights up your daily rainbow.
Metaphor:    A sunlit puzzle studio filled with glossy, colour-coded wooden/enamel game blocks and gold stars.
Signature:   Full-colour asymmetric rainbow mosaic on Today + gleaming gold stars that stamp onto victory
             screens and solved tiles with a golden light sweep.
Emotion:     Joyful, playful, luminous, crafted — Apple-grade polish with unmistakable indie-game warmth.
```

Rules:
1. **Wonderfully colourful by default.** Unsolved puzzle tiles are rich, vibrant solid rainbow hues (every game calibrated ≥4.5:1 under white type) arranged in an interlocking bento/mosaic layout (wide banners, tall tiles, chunky squares — 2 columns on phone, 4 on desktop).
2. **Gold stars celebrate mastery.** Solving a puzzle NEVER turns its tile grey and never hides colour behind pale placeholders. Solved tiles keep their full colour and earn **1, 2, or 3 gleaming gold stars (`#FFD43B`)** + score badge + subtle golden trim. Results screens stamp in big gleaming gold stars with rainbow + gold-star confetti.
3. **Always-vibrant rainbow brand.** The header wordmark carries an always-colourful 8-colour rainbow bar that blooms brighter as intelligences are trained; tabs carry playful per-tab colours; difficulty levels use their own rainbow ramp; the activity calendar uses warm multi-hue intensity.
4. **No muddy AI clutter.** Warm paper canvas (`#F8F5EE`) / deep indigo night (`#12101E`), disciplined radii, Bricolage Grotesque + Figtree type, crisp tactile 3D button/tile lips, clean contrast, and accessible keyboard focus everywhere.

Creative directions considered (Gemini 4 Neon, see thread): A *Prism Lab* (chosen, portability 1/5), B *Tile & Press*
(ceramic/letterpress, 2/5, too close to NYT-style print puzzles), C *Pocket Cart* (handheld cartridges, 3/5, too close
to Puzzlit's arcade lane). Lead overrides to Gemini's A: no teal secondary (chrome is ink), Bricolage + Figtree instead
of Cabinet Grotesk + Plus Jakarta Sans (Jakarta is the SaaS default), a lip on action buttons is kept (tactile identity).

Puzzlit (benchmark) lessons, reinterpreted: one brand colour against calm neutrals → for us the "one colour" is the
day's earned spectrum; game cards that show the game's own mark → our glyph badge + wordmark; tactile lipped CTAs →
our ink buttons; short concrete copy. Not taken: purple, pastel isometric tile wall, Rubik, screenshot-led layout.

## 2. Tokens (css/theme.css is the implementation)

### Colour
| Role | Light | Dark | Use |
|---|---|---|---|
| `--bg` ground | `#F5F3EE` | `#100F17` | page |
| `--card` surface | `#FFFFFF` | `#1A1824` | cards, tiles (calm), sheets, tab bar |
| `--inset` | `#ECE9E1` | `#24222F` | tracks, wells, segmented control, selected pad |
| `--ink` | `#18162B` | `#F1EFF7` | text, primary buttons, selection, focus ring |
| `--mut` | `#5D5A6E` | `#A4A1B5` | secondary text (≥4.5:1 on bg/card/inset) |
| `--line` / `--line-2` | `#E3DFD6` / `#D2CDC1` | `#2C2A39` / `#3A3849` | hairlines / control borders |
| `--gold` / `--coin` | `#875607` / `#E7A21C` | `#E3AE45` / `#E8A31C` | gold text / the coin object |
| `--sun` | `#D98A00` | `#F2A93B` | the streak sun (not an intelligence hue) |
| `--good` `--bad` `--danger` | `#196C44` `#B0332A` `#B0332A` | `#5CC48E` `#EE7D74` `#F08A80` | states (≥5:1 on `--inset`) |
| `--lip-ink` / `--ink-hover` | `#000` / `#2E2B45` | `#8E8C9C` / `#FFF` | primary button lip / hover |
| `--accent` | = `--ink` | = `--ink` | legacy name, kept for games |

Spectrum. Prefer the named aliases `--hue-ling --hue-inter --hue-nat --hue-spat --hue-kin --hue-logic --hue-intra --hue-music`
(`--w1..8` follow the legacy IORDER numbering, not the spectrum). Light values pass ≥4.7:1 under white. Dark values are
chart tones with stepped lightness (never white type on them). A hue as *text* goes only on `--card`, or darkened
`color-mix(in srgb,var(--c) 80%,#000)`. Difficulty uses an ink ramp (`DIFFS[i].c`), never a hue:
linguistic `#D04000` · interpersonal `#AC5F00` · naturalistic `#4D8103` · spatial `#008360` · kinaesthetic `#007DA0` ·
logical `#2A71D6` · intrapersonal `#7C5ED1` · musical `#C44085`.
Each game's `c` in `js/data.js` is a calibrated shade of its intelligence hue (all ≥4.7:1 under white).
Calm tile: `color-mix(in srgb, var(--c) var(--tint), var(--card))`, border `color-mix(in srgb, var(--c) var(--tint-line), var(--card))`.

### Type
- **Bricolage Grotesque** (`--f-display`, 500–800, opsz 12–96): wordmark, headings, numbers that matter, game wordmarks, buttons on game colour. Always negative tracking: 34px+ → −.04em, 20–30px → −.025em, ≤19px → −.015em.
- **Figtree** (`--f-body`, 400–800): everything else. Body 16/1.5. Small 13.5. Micro labels 12–12.5 (never below 11).
- Scale: 34 hero · 28 view title · 22 sheet title · 19 section · 17 card title · 16 body · 13.5 small · 12 micro.
- No uppercase eyebrows above every heading. Uppercase is allowed only for 2–3 word meta on game colour (difficulty).
- Numbers: `.num` (tabular) and the display face.

### Space, radius, depth
- 4-pt spacing (`--s1`…`--s10`). Screen side padding 16. Card padding 16 (20 for hero). Gap between cards 12; between sections 32.
- Radius: `--r-sm 8` chips/badges/small buttons · `--r-md 12` buttons, inputs, segmented, glyph badges · `--r-lg 20` cards, tiles · `--r-xl 28` sheet tops. Circles only for avatars and icon buttons. Pills only for status chips.
- Depth: surfaces = hairline + `--shadow`. Lifted (sheets, hero, toast) = `--shadow-lift`. Lips **only on action buttons
  (3px, `.sm` 2px, header gold capsule 2px) and lit tiles (4px)**.
- Pills (999px) only for status chips and the tab pad.
- Weight: 800 only for the wordmark, view heroes and game wordmarks; 700 for headings and sheet titles; 650 for header numbers.
- Optical size follows font size (`font-optical-sizing:auto`); never force `opsz`.

## 3. Components
- **Button** `.btn` (secondary: card + line-2 border + neutral lip), `.btn.primary` (ink, darker ink lip), `.btn.ghost`, `.btn.sm`. Min height 44 (34 for `.sm` with a 44 hit area). Press: translateY(lip) in `--d-1`.
- **Card** `.card`: r-lg, hairline, `--shadow`. No card inside a card unless it is a list row.
- **Chip** `.chip`: pill, `--inset`, 12.5/700.
- **Game tile (calm)**: tinted surface, hairline in hue, glyph badge filled with hue (white glyph), name in ink, meta in `--mut`.
- **Game tile (lit/solved)**: full hue, white type, glyph badge white with hue glyph, 4px lip in `color-mix(var(--c) 70%, #000)`, score chip.
- **Glyph badge** `.lgic`: r-md square, 0° (no tilt in the lobby; the −8° tilt stays only on the game title screen).
- **Game wordmark**: display face 800, solid both lines (the outlined second word is retired: legibility).
- **Tab bar**: translucent card, active icon on a sliding `--inset` pad, ink label.
- **Status chip** (Live/Offline): `.chip` + `.idot`.
- **Prism bar**: 23 segments in `SPECTRUM` order (games grouped by intelligence), `--inset` until solved, then the game hue.
- Icons: 24px grid, 2.2 stroke, round caps/joins, `currentColor`. No emoji as UI icons.

## 4. Motion & interaction
- One easing family: `--ease` (out), `--ease-in` (exits), `--press` (press). GSAP: `power3.out` ≈ `--ease`, `power2.in` for exits.
- Durations: press 90ms · small state 180ms · element move 320ms · colour bloom 520ms. Big things move slower.
- Only transform, opacity, clip-path, colour. Every entrance ends with `clearProps`.
- Stagger 20–60ms. Reduced motion: no entrances, no bloom, final state immediately.
- Hover (pointer devices only): secondary surfaces darken a step; tiles lift 2px; primary buttons brighten. Press: down onto the lip.
- Signature events: solve → results board lights the new segment; back on Today the solved tile blooms from tint to hue
  (radial clip-path, 520ms), its prism segment pops, the header prism dot lights. Gold +n counts up; streak +1 pops the sun.
- Empty / offline states always carry the player's avatar or the prism, a sentence of what is happening, and one next action.
- Idle shine is a wave, never a loop. `SHINE` (js/motion.js) adds `html.shine` for ~2s every 6.5s; CSS hangs every
  ambient effect on it (`.shine .lt.inview::after`, hero, ribbon, sun, Ranks #1, Mind CTA) with `iteration-count:1`.
  Only on-screen tiles (`.inview`, IntersectionObserver) take part. No wave while hidden, in a game, sheet, intro or
  auth, or under reduced motion. Do not add `infinite` animations to always-visible UI: 30 of them kept a mid phone's
  main thread ~90% busy at rest (measured, 4x CPU throttle); the wave brings it to ~20% average, ~1% between waves.
- Animate only transform and opacity in ambient effects. No animated `filter`, `background-position` or
  `backdrop-filter` under moving content: each repaints every frame.
- ScrollTrigger's endless `_rafBugFix` rAF loop is dropped outside Firefox (top of js/motion.js).
- Performance budget: CSS + fonts preload in the head; three.js loads lazily (js/avatar-loader.js).

## 4b. States (every screen)
| State | Treatment |
|---|---|
| Loading | Skeleton rows in `--inset` with a slow 1.4s opacity shimmer (none under reduced motion). Never a bare "Loading…" sentence |
| Empty | Avatar or prism + one sentence of what is happening + one action |
| Offline / error | Same card as empty; state chip (dot + word) in the view header; the sentence says what is safe ("Your scores are saved on this device") |
| Disabled | 42% opacity, no lip, not pressable-looking |
| Selected | Ink fill + `--accent-ink` text (segmented, tabs, chips) or a 2px ink ring (option cards) |
| Toast | Ink capsule, one line, 2.3s |
| Focus | 2.5px ink ring, 2px offset; white ring on game colour |

## 4c. Layout by width
- 320–389: compact header (no + on gold, smaller prism). 390–1023: phone layout, 520px column.
- ≥1024: the tab bar becomes a 112px left rail; the content column stays 520px (the app reads as a window, not a stretched phone).

## 5. Copy
Sentence case. Specific nouns. No em dashes in new copy; use a full stop or a middle dot. No "elevate", "seamless", "unleash".
Say what happens: "Solve one to light it", "3 of 23 lit today".

## 6. Ownership (v1.2 redesign)
| Owner | Files |
|---|---|
| Lead / orchestrator (Opus) | `DESIGN.md`, `css/theme.css`, `css/fonts.css`, `css/base.css`, `brainbow.html`, `js/data.js` colours, `js/router.js`, `js/motion.js`, `js/game.js` (hooks only) |
| Principal design architect (Opus) | `css/play.css`, `js/play.js`, `css/intro.css`, `js/views/intro.js` |
| Gemini 4 Neon (Today) | `js/views/daily.js`, `css/home.css` |
| Sonnet 5.5 (Mind, Ranks, Profile, sheets) | `css/views.css`, `js/views/mind.js`, `js/views/live.js`, `js/views/profile.js`, `js/sheets.js`, `js/settings.js` (markup only), `js/economy.js` (markup only) |
| QA critic | read-only |
Games (`js/games/*`, `css/games.css`, `js/howto.js`, `js/game.js` logic) are not redesigned; they inherit tokens.
