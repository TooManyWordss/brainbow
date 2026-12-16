# Brainbow — Version Update Notes

**Version:** 1.1.0 (publish-ready, phases 1–4)
**Date:** 2026-12-16
**Branch:** `claude/publish-ready-phases-1-4` (based on `main` at `38e2d21`)
**Scope:** the main app UI, saving/sync, motion and the new intro. **None of the 23 games were changed.**

This file explains what changed in this update, why, and how the new pieces fit together, so you can keep working on the codebase without having to reverse-engineer it.

---

## 1. Quick start

```bash
# from the project folder
python -m http.server 8000
# open http://localhost:8000/brainbow.html
```

- No build step and no bundler: the app is still plain `<script>` files loaded in order from `brainbow.html`.
- To see the first-launch intro again, either clear the site data or tap the **?** button in the header.
- Deploy is unchanged (Vercel). `vercel.json` now also sets cache headers (see section 7).

### Commits in this update

| Commit | What it contains |
|---|---|
| `18295b0` | Foundation: full HTML document, GSAP 3.13 vendored, action registry, device prefs |
| `f5bac2a` | Phases 1–2: offline fonts, sturdier sync, iOS audio unlock, WebGL stability |
| `154c153` | Phase 3: mobile shell polish, Settings, accessible sheets |
| `cbad10f` | Phase 4: GSAP motion system and the "Introducing Brainbow" scroll intro |
| `5ec6021` | Drag and interaction bug fixes in the puzzle shell (no game redesign) |

32 files changed, about 1,290 lines added and 210 removed.

---

## 2. Ground rules we kept

1. **Games are untouched.** `js/games/*`, `css/games.css` and `js/howto.js` have no diff. The fixes were made only in the shared puzzle shell (`js/game.js`, `js/play.js`, `css/play.css`).
2. **The look stays the same.** The colours, fonts, layout and tone of the app are as before; this update adds what was missing instead of redesigning.
3. **The database stays the same for now.** We still use the existing `window.claude` backend, but every call to it now goes through one adapter object (`CLOUD` in `js/sync.js`), so switching to Firebase, Supabase or Neon later means rewriting just that one object.
4. **No in-app purchases yet.** Premium and gold purchases work as before; no store billing is wired up.

---

## 3. New shared building blocks (read these first)

These are the agreements between files. New code should use them.

### 3.1 Action registry — `js/ui.js`, `js/actions.js`

Any element with `data-act="name"` is routed to a handler. Instead of one big switch, each module now registers its own handlers:

```js
onAct({
  myaction: (dataset, el) => { /* dataset = el.dataset */ }
});
```

- `ACTIONS` and `onAct()` live in `js/ui.js`; the click listener that routes them lives in `js/actions.js`.
- Disabled buttons are ignored.
- Actions that change the screen have a 350 ms double-tap guard.
- `js/ui.js` also gained a helper `$$(selector, root)` that returns an Array, not a NodeList.

### 3.2 Device preferences — `S.prefs` (`js/state.js`)

```js
S.prefs = { theme: 'system' | 'light' | 'dark', sound: true, haptics: true, seenIntro: false }
```

- These are saved to localStorage under the `brainbow` key, like the rest of `S`, but are **never synced to the cloud** because they belong to the device.
- Older saves without `prefs` get the defaults on load (`Object.assign(DEF().prefs, p.prefs)`).
- A small inline script in `<head>` applies the saved theme before the first paint, so a dark-theme user never sees a white flash.

### 3.3 Rendering and motion — `js/router.js`, `js/motion.js`

`renderView(isNav)` now runs in this order:

```
MOTION.leave()   → revert the old view's GSAP context (kills its tweens and ScrollTriggers)
innerHTML = …    → render the new view
AV3D.hydrate()   → mount 3D avatars
MOTION.enter(view, isNav)
```

- `isNav` is `true` on a tab change and on first boot. Entrance animations play only then; re-renders after a calendar tap, a sync or an edit show the final state straight away.
- `setView()` calls `renderView(true)`.
- **If you add a new view**, add a function under `SCENES` in `js/motion.js` (optional). Everything you create there is cleaned up automatically by `MOTION.leave()`.
- Other MOTION helpers: `MOTION.nav(el, i)` slides the tab indicator; `MOTION.count(el, to, animate)` counts the header numbers up; `MOTION.refresh()` refreshes ScrollTrigger after a debounce.

### 3.4 Other new globals

| Global | File | Purpose |
|---|---|---|
| `applyTheme()` | `js/settings.js` | Applies `S.prefs.theme` to `<html data-theme>` and the browser theme-color |
| `haptic(kind)` | `js/settings.js` | Vibrates for `'tap' \| 'good' \| 'bad' \| 'win'`, respecting `S.prefs.haptics` |
| `openIntro({first})` / `closeIntro(go)` | `js/views/intro.js` | Open or close the intro |
| `syncState()` | `js/sync.js` | Returns `{status, last}`, where status is `connecting \| guest \| offline \| syncing \| synced \| error` |
| `deleteMyData()` | `js/sync.js` | Removes both cloud docs and local data, then reloads |
| `lockSave()` | `js/state.js` | Stops all further saving (used while wiping data) |
| `openGold(o)` | `js/sheets.js` | Opens the gold shop sheet and forwards options such as `onClose` |

---

## 4. Phase 1–2: stability and data

### Saving and cloud sync — `js/sync.js`, `js/state.js`

- **One adapter.** Every backend call goes through `CLOUD` (`init`, `read`, `getPlayer`, `setPlayer`, `getSave`, `setSave`, `watchTop`, `remove`). Nothing outside it calls `window.claude` directly.
- **Two docs per player:**
  - `players/{uid}`: the small public leaderboard row (`playerDoc()`).
  - `data/users/{uid}/progress`: the full private progress (`saveDoc()`), which now also includes calendar history (`days`), solve times, `hist` and self-evaluation. Before this update, a second device lost those.
- **Merge, don't overwrite.** On connect, the cloud copy is merged into the device (`mergeProgress()`):
  - Bests, XP and per-day scores keep the higher value.
  - The streak keeps the newer one.
  - Name, flag, coins and premium come from whichever side changed last (`updated`).
  - Nothing is written until both docs have been read, so one device can't wipe another device's progress.
- **Offline-safe.**
  - Writes are debounced (1.2 s).
  - Failed writes retry with backoff: 4 s doubling, capped at 2 min.
  - Saving happens straight away when the app is hidden or closed.
  - Every request has a timeout.
- `save()` writes the device copy first (handling a full storage quota gracefully), then calls `syncUp()`. `S.syncedAt` records the last successful sync.

### Fonts — `fonts/`, `css/fonts.css`

- Inter and Outfit (Latin subset, woff2) are now self-hosted, and the Google Fonts link is gone. The app works offline and no longer contacts Google on load, which helps with privacy labels and GDPR.

### Audio — `js/audio.js`

- Audio is unlocked on the first tap, so sound works on iPhone (Safari starts audio suspended).
- Audio pauses while the app is in the background.
- It respects the new **Sound** setting.
- `play()` can also fire a matching `haptic(kind)`.

### 3D avatar — `js/avatar3d.js`

- Handles a lost WebGL context, so the app no longer crashes when the phone runs low on graphics memory.
- The avatar cache is capped at 80 entries.
- The viewer's render loop pauses when it is off screen or the app is hidden, which saves battery.
- `touch-action: pan-y` lets the page scroll over the avatar.

### Ranks tab — `js/views/live.js`

- The status chip is now accurate: **Live**, **Connecting** or **Offline**. Before, it always said "Live".
- The copy is neutral, and your own row is marked with `data-me`.

---

## 5. Phase 3: mobile shell polish

| Area | Change | Files |
|---|---|---|
| Notch / safe area | The header and bottom bar respect `env(safe-area-inset-*)`, so nothing sits under the iPhone notch or home bar | `css/base.css` |
| Tap targets | Small buttons get a larger invisible hit area (about 44 px) without changing their size on screen | `css/base.css`, `css/home.css` |
| Contrast | `--mut` darkened to `#606474` to meet WCAG AA; `--danger` tokens added | `css/theme.css` |
| Colour bar | The 23-colour progress bar is one row again; it had been wrapping onto three | `css/home.css` |
| Intro button | New **?** button in the header replays the intro | `brainbow.html` |
| Settings | New Settings and Data cards in Profile: Light/Dark/System theme, Sound, Vibration, Replay intro, backup status and Reset progress (with a confirmation sheet) | `js/settings.js`, `js/views/profile.js`, `css/views.css` |
| Sheets | Bottom sheets have a drag handle, swipe down to dismiss, Escape to close, a focus trap, background scroll lock, `role="dialog"` and an optional `label` | `js/sheets.js`, `css/base.css` |
| Icons | Emoji or text icons replaced with SVGs (dice, chevrons) so they look the same on every OS | `js/views/profile.js`, `js/views/daily.js` |
| HTML | Proper document: doctype, `lang="en"`, description and theme-color meta tags | `brainbow.html` |

---

## 6. Phase 4: motion and the intro

GSAP **3.13.0** (gsap, ScrollTrigger and Flip) is vendored in `js/vendor/` under GSAP's standard no-charge licence, so there is no CDN dependency.

### Main tabs — `js/motion.js`

- Switching tabs crossfades and slides slightly in the direction you moved, and the bottom-bar indicator slides to the new tab.
- The streak and gold numbers in the header count up and pop when they change.
- Today: the colour spectrum fills left to right, the calendar ripples out from today, and the lobby tiles fade up as you scroll to them (`ScrollTrigger.batch`, once only).
- Mind: the intelligence wheel grows outward from the centre and the bars fill.
- Profile: the cards fade up on scroll.

How it is built:
- Only `transform` and `opacity` are animated. Entrances end with `clearProps`, so the existing CSS `:active` press effects keep working.
- Each view gets one `gsap.matchMedia()` context, which is reverted before the HTML is replaced. Tab-switching tests showed the ScrollTrigger count stays the same (no leaks).
- Under `prefers-reduced-motion: reduce`, nothing animates and everything appears in its final state.

### "Introducing Brainbow" — `js/views/intro.js`, `css/intro.css`

**When it plays:**
- Automatically, once, on first launch (`S.prefs.seenIntro`), with a **Skip** button always visible.
- Again at any time from the header **?** button or Profile → Settings → Replay intro.

**What it shows**, as a scroll-driven story in five beats that snap to their labels:
1. The 8 dots join into a rainbow.
2. The rainbow becomes the intelligence wheel, which steps through each of the 8 intelligences with a one-line description.
3. A preview of the daily puzzles.
4. Mind growth: a sample score, tier and streak.
5. The call to action. On **Start**, the dots fly up into the header logo (Flip), and the app goes to today.

**Accessibility:**
- Escape closes the intro.
- Focus is trapped inside it and returns to where it was afterwards.
- Page scroll is locked while it is open and restored after.
- With reduced motion, it shows as plain stacked cards.

---

## 7. Bug fixes

### Drag and interaction (the "can't drag" reports) — `js/game.js`, `js/play.js`, `css/play.css`

| Bug | Fix |
|---|---|
| On short screens a drop target could sit below the screen edge with no way to scroll to it | Dragging near the top or bottom edge now auto-scrolls the puzzle |
| Path Connect: the traced line could freeze partway on iPhone | Pointer capture on the board, plus `touch-action` and `overscroll-behavior` on the overlay |
| A second finger broke an active drag | Only one pointer can drag at a time |
| A drag kept going after Pause or leaving the puzzle | The drag is cancelled on pause or leave |
| A short drag also counted as a tap | A click-swallow guard runs after a real drag |
| Drag state leaked from one puzzle into the next | State is cleaned up between puzzles |
| The toast blocked taps on buttons under it for about 2 s | `#toast { pointer-events: none }` |
| A double tap could skip a puzzle's title screen | The 350 ms double-tap guard |
| The stage-cleared card still showed while paused | It is now hidden while paused |
| Clicking Hint with too little gold left the puzzle clock running while the gold shop was open | Now: pause, open the shop, resume when it closes (`openGold({onClose: gResume})`) |
| Escape did nothing in the puzzle overlay | Escape now pauses or resumes play, and leaves the title and results screens (open sheets handle Escape first) |

### Other fixes

- **Fading lobby tiles (existing bug).** Word Ripple, Target Tumble and Hold Back faded out every 5 seconds. The how-to demo's `.w` / `.fl` animation rules were unscoped and also matched the wide lobby tiles. They are now scoped to `.dm .w` / `.dm .fl` in `css/play.css`.
- **Centered sheets.** These played a CSS pop animation on top of the new sheet animation, so the CSS one was removed.
- **Bottom nav.** Removed a duplicate `aria-label` on the nav buttons; the visible text is the label now.

### Caching — `vercel.json`

- `/fonts/*` and `/js/vendor/*` are cached for 1 year and marked immutable.
- `/` and `/brainbow.html` are set to `no-cache`, so a deploy shows up straight away.

---

## 8. Testing done

Automated checks used Playwright on a phone-sized viewport, in Chromium (light, dark and reduced motion) and WebKit (Safari's engine).

**Result: 65 of 68 checks passed.** The 3 failures were the test reading lobby tiles before scrolling to them. A separate scroll test confirmed every tile appears and stays visible.

What was covered:
- The intro: open, skip, replay, Escape, and focus returning afterwards.
- Tab switching with no ScrollTrigger leaks.
- Sheets: open, swipe and Escape.
- Theme persisting after a reload.
- An anagram drag puzzle played end to end.
- Page scroll restored after overlays close.
- Zero console errors.

**Not yet tested:**
- The real `window.claude` backend, which can't run locally.
- Real-device touch on an iPhone, especially the Path Connect fix.
- The intro at desktop width.

---

## 9. Known issues / next steps

| # | Issue | Notes |
|---|---|---|
| 1 | The Android/browser **back button** doesn't close an open puzzle | Planned for Phase 5 (Capacitor `App.backButton`, or a history entry for the overlay) |
| 2 | **Reset while offline**: the old cloud copy merges back in on the next connect | Needs a "wiped at" timestamp or tombstone that the merge respects |
| 3 | `deleteMyData()` also clears device prefs (theme, sound) | Minor; keep `S.prefs` when wiping |
| 4 | Turning the Sound toggle triggers a haptic buzz | Minor |
| 5 | Calendar day tap area is 45×30 px, not 44 px tall | 44 px would nearly double the calendar's height; left as a design call |
| 6 | `/js/vendor/*` files have unversioned names but are cached for a year | When updating GSAP or three.js, rename the file (e.g. `gsap-3.14.min.js`) or the old one stays cached |
| 7 | Real sign-in and a new backend | `CLOUD` is ready to be replaced; nothing else needs to change |
| 8 | In-app purchases | Not wired yet (StoreKit and Play Billing, e.g. via RevenueCat) |
| 9 | Phase 5: Capacitor iOS/Android packaging | Needs the final App ID (e.g. `com.yourname.brainbow`), icons, splash screen and store listings |

---

## 10. Tips for working in this codebase

- **Script order matters** (globals, no modules): `data → state → sync → audio → ui → settings → three/gsap → avatar3d → glyphs → router → motion → views (incl. intro) → economy → sheets → game → howto → play → games → actions → main`. Something used at load time must be defined in an earlier file.
- **New buttons:** add `data-act="x"` in the HTML and register `onAct({x: …})` in the module that owns it. Don't add a new global click listener.
- **New animations:** create them inside `MOTION`'s `SCENES`, or inside a `gsap.context()` / `gsap.matchMedia()` that you revert, and always handle reduced motion. Animate only transform and opacity, and use `clearProps` on anything that has a CSS `:active` state.
- **New saved fields:**
  - Add them to `DEF()` in `js/state.js`.
  - If they should follow the player to other devices, also add them to `saveDoc()` and to the merge rule in `mergeProgress()` in `js/sync.js`.
  - Device-only settings go in `S.prefs`.
- **Changing the backend:** rewrite only the `CLOUD` object in `js/sync.js`, keeping its method names and the `{exists, data, cached}` shape that reads return.
- **Games:** keep game files independent. Fix shared drag and input behaviour in `js/game.js`, not inside individual games.

---

## 11. Shape Forge: smart drops (follow-up, game change)

This follow-up deliberately changes one game (`js/games/forge.js`, plus two CSS rules in `css/games.css`), so the "games are untouched" rule in section 2 applies to the 1.1.0 commits above, not to this one.

**What players hit before**
- Tapping the highlighted piece in the tray rotated it. The selected piece is the first one when a round starts and the next one after every placement, so the very first tap turned a piece that was already correct.
- A drop only counted if the piece already had the right rotation *and* its top-left block landed on exactly the cell under the finger. Anything else was a miss, even when the shape clearly fit right there, so players guessed cell after cell.
- A drop on the 6px gap between cells did nothing, and a legal placement could strand cells no remaining piece could fill, which turned every later drop into a miss.

**What it does now**
- **Tap selects, Rotate rotates.** Tapping a tray piece only selects it; ↻ Rotate is the only way to turn a piece by hand.
- **Snap to fit.** `fits(p,fr,fc,grab)` lists every legal spot for the piece in all 4 turns that overlaps where it was let go (fractional board coordinates, so gaps round to the nearest cell). Spots are ranked by closeness to the drop, then overlap, then keeping the current turn. If the piece was turned, the message says so and the tray thumbnail updates.
- **Look-ahead.** `choose(p,list)` runs the exact-cover solver (`solve(keep,budget)`) over every spot the drop overlaps, best first, and takes the first that keeps the puzzle solvable, even when the piece was dropped exactly on a dead end. Only when no overlapping spot keeps it solvable is the piece placed where it was dropped, with a warning; that is never a miss.
- **Fair misses.** A miss is counted only when nothing fits near the drop. Letting go off the board lifts a placed piece or does nothing for a tray piece.
- **Drop preview.** While dragging, the cells the piece will land on light up (`.gcell.fpre`). The drag ghost now takes its cell size and gap from the live board and is visible at full size again (`.dragghost.fghost`).
- **Hint:** unchanged behaviour, about 3× faster (identical-shape pruning in the solver).

**Shared drag helper (`gDrag` in `js/game.js`)** gained optional options, unused by the other 11 games: `hover:false` (skip the single-cell `.dropover`), `onMove(data,x,y)`, `onEnd()` (runs on drop and cancel, before `onDrop`), and `onDrop(data,target,x,y)` now also receives the release point.

**Guards:** keyboard clicks are ignored mid-drag, and a drag that outlives a round change does nothing.

**Testing:** a headless suite (21 checks, 500 generated levels), an independent bitmask oracle with 38 adversarial boards (38/38; built by Gemini 4 Neon, its 6 hardest cases re-verified by hand), and a Chromium play-through (both rounds, 0 misses, no page errors).

---

## 12. Avatar Studio stress test (follow-up)

A headless Chromium suite drove every Studio path: each option of every field in head, half and full body on several base looks (1,539 builds), the hair × headwear × head-shape, top × bottom × shoes, eyes × glasses × brows and mouth × facial hair × nose cross products (1,938), 600 random avatars, 13 malformed avatars, every tab, option and swatch with 0 gold (183 taps), buying, Plus on/off, 300 random rapid taps, 30 open/close/tab-switch cycles, 1,000 live rebuilds while counting GPU buffers, 5 screen widths, light/dark, reduced motion and no WebGL.

**Fixed**
- **Leaderboard XSS** (`js/data.js`, `js/ui.js`): another player's avatar fields went into the page's HTML unescaped. `migrateAvatar` now passes every avatar through `cleanAvatar`, so ids must be on the option lists and colors must be in-range integers. The snapshot key is also escaped. The same check repairs corrupt or old saves and cloud copies.
- **Free Plus items** (`js/state.js`, `js/sync.js`, `js/actions.js`): every load added the hat being worn to `owned`, so a hat worn during Plus became a permanent unlock after a reload. Only pre-v3 saves keep their worn items now. `avStripLocked()` puts items you don't own back to the default look when Plus ends, at load, and after a cloud merge.
- **Cut-off hair and hats**: tall hair or headwear (Party, Top Hat, Crown, Afro, Mohawk…) poked out of the half-body card, head-only card, icons, preset cards and the full-body Studio. `build()` now measures the head (`fit`), and `frameFor()` fits each framing to it. Full-body views slide up into free space before zooming out, and cropped views keep their bottom cut line. The camera glides to the new framing when you change items. 224 hair × headwear pairs × 10 framings × 6 turn angles: 0 clipped.
- **Page jumped while choosing** (`js/views/profile.js`, `css/views.css`): after each tap, the tab strip's `scrollIntoView` scrolled the page up (about 620px). Only the strip itself scrolls now (`revealTab`). The tab strip is pinned while you scroll a long list. The "Trying on … Buy" bar sits pinned above the tab bar, at the end of the list, so showing or hiding it never moves an option.
- **Try-on lost after buying gold**: Buy → not enough gold → buy a pack re-rendered Profile and reset the draft. The draft now survives re-renders while the Studio is open.
- **Studio stayed open** after leaving Profile (`avLeave` in `setView`). **Escape** now closes it, and closing with unbought items shows "Try-on removed".
- **Animation speed** depended on screen refresh rate (2× on 120 Hz). The viewer now uses real frame time. Wave turns back to the front the short way instead of snapping, and it works with reduced motion (no idle sway, blinking or pop there). The stage can be focused and turned with the arrow keys (Home resets the view).
- **Smaller**: Shuffle now also covers jawline. The snapshot request registry is capped (600). The try-on bar lists at most 3 items and then "+N more". Without WebGL, the card-view toggle and setting are hidden and the Studio's fallback avatar updates live. On a 320px screen the name field (`box-sizing`) and the header gold pill no longer push the page sideways.

**Checked, no change needed**: no build errors or NaN geometry, GPU buffers stop growing after the first rebuilds (no leak), Shuffle never wears unowned items, purchases charge the exact total, presets and card modes behave as designed, and nothing fails without WebGL.

**Known**: on software WebGL, refreshing the 24 Gear thumbnails after a color change takes about 0.7 s, spread over frames. Real phone GPUs are much faster. The Today view has a 1–4px overflow at 320px from a `.ar` button (not Studio, left as is).
