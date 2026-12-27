# Brainbow design guide

How Brainbow looks and behaves, and what has been decided. The code is the implementation; this is the reasoning.
If a change goes against this file, change the file first.

## 1. The idea

A daily set of 14 puzzles, stacked as a rainbow. The rainbow is the only loud thing in the app. Everything around it is
quiet so that the puzzles stand out and the player can concentrate.

- **Calm shell, colourful puzzles.** Strong colour belongs to a puzzle. The shell uses paper, ink and one accent.
- **Every element has a reason.** If removing something loses no information and no feeling, remove it.
- **Minimal is not empty.** Space, type and one clear focal point make a screen feel finished. Decoration does not.
- **Competitive and focused.** During a puzzle nothing moves unless the player caused it, or it tells them something.
- **Refine before inventing.** When two solutions work, take the simpler one.

## 2. Decided. Do not bring back

| Decision | Detail |
|---|---|
| Band colours on Today never change | They run red to violet as one rainbow. The source is each game's `c` in `js/data.js` |
| A played band turns slate grey | `SOLVED_GREY` in `js/views/daily.js`. The score stays on it |
| No star ratings | Not on tiles, results, Today or sharing |
| No rainbow lines or dots | Not under the logo, in the header, on progress or on sheets |
| No intelligence labels on a game's start screen | Wordmark, difficulty, goal, Play |
| No Share or Next on results | Continue and Play again |
| No gradients, glow, glass, heavy shadows or ornaments | Includes looping shine effects. One exception: the tab bar on phones is glass (see below), nothing else is |
| Game screens are light or dark grey by default | `#F1F1F4` and `#383843`. On dark grey the wordmark is white. Players can pick another game theme (section 3) |

## 3. Tokens (`css/theme.css`)

**Colour**

| Token | Use |
|---|---|
| `--bg` `--card` `--inset` | page, raised surface, wells and chips |
| `--ink` `--mut` | text, secondary text (at least 4.5:1 on all three surfaces) |
| `--line` `--line-2` | hairlines, control borders |
| `--accent` | the main action, the selected tab, focus. White text on it is at least 4.5:1 in both themes |
| `--good` `--bad` `--danger` | states only |
| `--gold` `--coin` | gold as text, the coin itself |
| `--c` | the current game's colour, on its own screens only |

Inside a game, use `--g-bg --g-ink --g-mut --g-chip` for what is on the table and `--card --ink --line --lipn` for the pieces, so
that every game theme works.

**Game themes (`css/looks.css`).** Picked in Profile, saved on the device, each with a light and a dark version. A theme only
swaps the variables above, never the layout. The app around the games stays the same.

| Theme | Table | Pieces |
|---|---|---|
| Grey (default) | neutral grey | white, or dark in dark mode |
| Colour | a pale or deep shade of the game's own colour | white, or ivory in dark mode |
| Midnight | lilac or indigo, the same for every game | white, or lifted indigo in dark mode |
| Ivory | warm paper or near-black | ivory |

**Type.** Bricolage Grotesque (`--f-display`) for the wordmark, headings, big numbers and buttons in games. Figtree
(`--f-body`) for everything else. Large display text is tightened (about -.04em at 34px and up, -.02em around 20px).
Nothing below 11px. Sentence case. Numbers that change use tabular figures (`.num`).

**Space and shape.** 4-point scale, `--s1` to `--s10`. Radius: `--r-sm` 8 for chips, `--r-md` 12 for buttons and inputs,
`--r-lg` 20 for cards, `--r-xl` 28 for sheets. Full circles only for avatars and switches, pills only for small status and
the tab marker.

**Depth.** A hairline and `--shadow` for cards, `--shadow-lift` for sheets and messages. The solid lower edge ("lip") means
"press me": buttons and playing pieces have it, nothing else does.

## 4. Components

- **Button.** `.btn.primary` is the one main action on a screen; every other button is quieter. 44px minimum touch height.
  Pressing moves it down onto its lip. A disabled button is flat grey with no lip.
- **Main action inside a game.** Solid in the game's colour, same place on every board.
- **Header.** Today: wordmark and date. Ranks and Profile: the screen's title in the same place and size.
- **Tab bar.** On phones and tablets a floating capsule of glass: half-clear tint, 22px blur, a thin lit rim, a soft shadow.
  Its words use `--ink`, not `--mut`, because the bands pass behind them (4.5:1 or better at every scroll position). Icon
  cutouts are real holes. Solid when the device asks for less transparency. The desktop rail is plain, nothing is behind it.
  The open page's icon sits in a raised circle and the glass curves around it. On a tab change the circle sinks into a flat
  pill, the pill glides along the bar, and it becomes a circle again only at the picked icon (about 0.6s). One shape all the
  way; icons are white only while it is behind them.
- **Card.** One card per subject, not one per fact. No card inside a card.
- **Sheet.** Rises from the bottom on phones, centred dialog from 760px. Title left, close right.
- **Message (toast).** One short sentence. Bottom on the main screens; top when a game, sheet or sign-in is open.
- **State card** (empty, offline, error). Avatar, what happened, one next step. Say what is safe ("Your scores are safe on
  this device").
- **Icons.** 24px grid, round ends, `currentColor`. No emoji as interface icons.
- **Pictures and flags.** No emoji on screen anywhere. Puzzles still store one as the picture's name; `pic()` draws it as a
  one-colour icon and `flagIcon()` draws a round flag (js/pics.js). A new emoji in a game needs `scripts/gen-pics.mjs` run again.

## 5. Screens at a glance

| Screen | The one thing it must do |
|---|---|
| Welcome | Say what Brainbow is and start the first puzzle |
| Player set-up | Ask a new account for its name, shown as it will look on Ranks. Gender is optional, private, and only picks a first look |
| Today | Show the next puzzle to play. When all are solved, the total and the way to Ranks. A switch at the top also lists every game, the day's 14 first |
| Game start | Say the goal in one sentence |
| Playing | Give the board all the room. Close, difficulty and clock, reset, hint |
| Paused | Resume. The board is hidden so that pausing gives no extra thinking time |
| Results | The score, and what it was made of (solving 70, speed 30) |
| Ranks | Where you are and how far the next player is |
| Profile | You, your numbers, then settings |

## 6. Motion (`js/motion.js`)

- Move only `transform` and `opacity`. One family of easing: `--ease` in, `--ease-in` out, `--press` for pressing.
- Press 90ms, state change 180ms, movement 320ms. Nothing the player waits for is longer than about half a second.
- The calendar on Today is a drawer: it and the games slide as one piece, about 460ms open and 360ms closed, on a gentler
  curve (`GLIDE`) because the distance is long. Opening it or changing month must never redraw the games; that was the lag.
- Motion explains: the wordmark travels from its band to the start screen, a wrong answer shakes, a score counts up.
- **Icons act once, when their thing happens, then rest.** The flame burns when the streak grows, the coin turns when gold
  is paid, your row climbs when you gain places, the picked tab's icon does what it stands for. The resting icon is always
  the last frame. If nothing happened, nothing moves.
- Reward icons (flame, coin, crown, ice) share one style: flat shapes in three tones, dark outside to light inside. Icons
  for controls stay single-colour lines.
- Nothing loops on screens the player reads. The one exception is the slow star field behind Globe Drop in dark mode,
  which stops while paused.
- With reduced motion switched on, everything shows its final state at once.

## 7. Layout

- 320px is the smallest width. Every board fits 320x568 and 375x667 without sideways scrolling.
- Phones and tablets use one column. From 1024px the tab bar becomes a left rail and the column is 640px at most.
- Respect safe areas on all four sides.

## 8. Words

Short, concrete and calm. Say what happens and what to do next. No exclamation marks except when a puzzle is won. No em
dashes. Never blame the player.

## 9. Working on it

- `css/gray.css` is generated. Change `scripts/gen_gray.py`, `css/games.css`, `css/play.css` or `css/refine.css`, then run
  `python scripts/gen_gray.py .`. Never edit the output, and regenerate it after a merge conflict.
- A new game needs an entry in `js/data.js` with a colour that fits its place in the rainbow and gives white text at least
  4.5:1 where it carries small text, a wordmark, a goal of one sentence, and every state checked in all four game
  themes, light and dark.
- Check 320, 390 and 1280px, light and dark, reduced motion, and keyboard focus before calling a screen done.
