# Brainbow Backend API Reference (`v1.2.0`)

All JSON endpoints accept and return `application/json`.
Optional telemetry headers accepted on all `/v1/*` routes:
- `X-Brainbow-Platform`: `ios | android | web`
- `X-Brainbow-Version`: e.g. `1.2.0`
- `X-Request-Id`: optional correlation ID echoed back on responses

---

## Health & Public Config

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Verifies live Neon PostgreSQL connectivity (`SELECT 1`), pool stats & uptime |
| `GET` | `/v1/config` | Public | App version gates, feature flags, canonical SKU list, legal links & `contentPacks` versions |
| `GET` | `/v1/content/:packKey` | Public | Fetch remote puzzle/content pack JSON (supports `If-None-Match` / `ETag` `304`) |
| `GET` | `/v1/dictionary/check?word=KIT&game=ripple` or `?a=SNOW&b=DAY` | Public | Is this word (3-15 letters) or pair (2-12 letters each) real? `status` is `valid`, `invalid`, `accident` (a real word that is not made of this pair, like CAR + PET) or `unknown` (nobody could answer in 3 s; never costs a player). Order: slurs, shipped lists, `learned_words` / `learned_compounds`, then Wiktionary with the Free Dictionary API as stand-in. Only Wiktionary can say `invalid`, and only what it confirms is learned for everyone |
| `GET` | `/v1/dictionary/learned?since=REV` | Public | Words and pairs learned or blocked since `REV` (`{ rev, words, compounds, removedWords, removedCompounds }`). The last 50 changes are always sent again, so ignore what you already have. Without `since` it answers in the old 4-letter shape for older apps. Supports `ETag` |
| `GET` | `/legal/privacy` | Public | Hosted Privacy Policy HTML page |
| `GET` | `/legal/terms` | Public | Hosted Terms of Service HTML page |
| `GET` | `/legal/account-deletion` | Public | Hosted Account & Data Deletion instructions page (Google Play compliant) |

---

## Authentication & Account Lifecycle

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/auth/anonymous` | Public | Creates guest account with 20 starter gold, `bg:0`, 1 Streak Freeze, logs `register_anon`; returns `{ token, userId }` |
| `POST` | `/v1/auth/link` | Bearer JWT | Links current guest account to Apple or Google (verifies JWKS `identityToken`); merges inventory cleanly if already linked |
| `POST` | `/v1/auth/signin` | Public | Returning sign-in on a new device via Apple or Google JWKS `identityToken`; logs `login` and returns `{ token, userId, provider, isNewUser }` |
| `POST` | `/v1/auth/refresh` | Bearer JWT | Issues fresh 90-day JWT and updates `last_seen_at` |
| `DELETE` | `/v1/me` | Bearer JWT | Permanently deletes user and cascades all rows (Apple Guideline 5.1.1(v) & GDPR compliant) |

---

## Gameplay Sync, Archive & Entitlements

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/v1/me/bootstrap` | Bearer JWT | Full authoritative state hydration (profile incl. the player's own `gender`, coins, owned, xp, intelPerf, selfEval, days, time, hist, best, streaks, freezes) |
| `GET` | `/v1/me/archive?month=YYYY-MM` | Bearer JWT | Loads solved days for a calendar month + `plusLocked` flag for >7-day free window |
| `GET` | `/v1/me/entitlements` | Bearer JWT | Fast authoritative refresh of `{ coins, isPlus, plusPlan, plusExpiresAt, streakFreezes, owned }` after IAP checkout |
| `POST` | `/v1/sync/events` | Bearer JWT | Processes up to 50 offline-queued idempotent events (`run_completed`, `hint_spent`, `self_eval`, `profile_updated`, `cosmetic_buy`, `time_logged`) inside per-event `SAVEPOINT`s and returns `{ processed, rejected, state }` |

---

## Leaderboards

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/v1/leaderboard?scope=global\|country\|weekly&country=🇵🇭&limit=100` | Optional Bearer | Returns Top `limit` rows plus caller's exact `me.rank` even outside Top 100 |

---

## Billing Webhooks

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/webhooks/revenuecat` | `Bearer <REVENUECAT_WEBHOOK_SECRET>` | Handles `TEST`, `INITIAL_PURCHASE`, `RENEWAL`, `NON_RENEWING_PURCHASE`, `UNCANCELLATION`, `PRODUCT_CHANGE`, `CANCELLATION`, `EXPIRATION`, `BILLING_ISSUE`, `REFUND` / `REVOKE` idempotently |

---

## Founder Admin (Protected by `X-Admin-Key`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/v1/admin/overview` | `X-Admin-Key` | Live totals (`users`, `linkedUsers`, `plusActive`, `totalRuns`, `totalPoints`), DAU/WAU/MAU, top 10 games, recent 25 `auth_events` |
| `GET` | `/v1/admin/users?search=&limit=50` | `X-Admin-Key` | Search players by display name, email, or UUID |
| `GET` | `/v1/admin/revenue` | `X-Admin-Key` | IAP breakdown by store/product/status + 30 most recent transactions |
| `POST` | `/v1/admin/users/:userId/grant` | `X-Admin-Key` | Support tool to grant compensation `gold`, `plusDays`, or `streakFreezes` atomically |
| `POST` | `/v1/admin/dictionary` | `X-Admin-Key` | Allow or block a word or pair for everyone: `{ word }` or `{ a, b }`, with `status` `active` or `blocked`. Slurs stay refused |
| `GET` | `/v1/admin/dictionary/review` | `X-Admin-Key` | What players tried that could not be confirmed, and what was learned |
| `POST` | `/v1/admin/daily/generate` | `X-Admin-Key` or `Bearer CRON_SECRET` | Fill the coming days: `{ daysAhead, startDate, remakeDrafts: ["ripple"] }`. `remakeDrafts` makes those games' drafts again, only on dates players cannot open yet; live and locked puzzles stay |
| `PUT` | `/v1/admin/content/:packKey` | `X-Admin-Key` | Publish or update a remote content pack (auto-increments version) |
