# Brainbow Backend — Production Deployment Guide

Your Neon PostgreSQL 17 database (`brainbow`, region `aws-ap-southeast-1` Singapore) already has all 11 production tables applied and tracked in `schema_migrations`.

---

## 1. Generate Production Secrets
Run locally to generate cryptographically random secrets:

```bash
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log('ADMIN_API_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('REVENUECAT_WEBHOOK_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

---

## 2. Deploy in 2 Minutes (Pick One Host)

The server runs the app's own files in `js/` (word lists and puzzle makers), so every Docker build starts from the **repository root**, never from `backend/`.

Vercel does not run migrations. Before you merge a change that adds a file to `backend/db/migrations`, run `npm run db:migrate` in `backend/` with the live `DATABASE_URL`. The Docker hosts below do it at start-up (`AUTO_MIGRATE=true`).

Deploy in **Singapore (`sin` / `ap-southeast-1`)** to sit right next to your Neon database (<5ms DB round-trip).

### Option A — Railway (Fastest)
1. Create a new Railway project from your GitHub repo and leave **Root Directory** empty (the repository root).
2. In **Settings → Config-as-code**, set the config file to `/backend/railway.json`. It points at `backend/Dockerfile`.
3. Add the environment variables from `.env.example` (set `NODE_ENV=production` and `AUTO_MIGRATE=true`).
4. Attach a custom domain (e.g., `api.brainbow.app`) and verify `https://api.brainbow.app/health`.

### Option B — Render
1. Connect your repo as a **Blueprint** using `backend/render.yaml`.
2. Paste `DATABASE_URL` (and `GOOGLE_CLIENT_IDS` once ready); Render auto-generates `JWT_SECRET`, `ADMIN_API_KEY`, and `REVENUECAT_WEBHOOK_SECRET`.

### Option C — Fly.io
From the repository root:
```bash
fly launch --no-deploy --copy-config --config backend/fly.toml
fly secrets set --config backend/fly.toml DATABASE_URL="..." JWT_SECRET="..." ADMIN_API_KEY="..." REVENUECAT_WEBHOOK_SECRET="..."
fly deploy . --config backend/fly.toml
```

---

## 3. Connect RevenueCat Webhook
In **RevenueCat → Project → Integrations → Webhooks**:
- **URL:** `https://api.brainbow.app/v1/webhooks/revenuecat`
- **Authorization Header:** `Bearer <your REVENUECAT_WEBHOOK_SECRET>`
- Click **Send Test Event** → confirms `200 { "ok": true, "test": true }`.

Product SKUs expected by the backend (`src/shared/catalog.ts`):
- Gold packs: `brainbow_gold_150`, `brainbow_gold_700`, `brainbow_gold_1600`
- Brainbow Plus: `brainbow_plus_monthly`, `brainbow_plus_annual`

---

## 4. Connect Apple & Google Sign-In
Step-by-step for the web app (Google, Apple, password reset emails, tester accounts): see [SETUP.md](../SETUP.md).

- **Sign in with Apple:** Set `APPLE_CLIENT_IDS=com.brainbow.app` (add your Web Service ID comma-separated if using Sign in with Apple on web). Tokens are verified cryptographically against `https://appleid.apple.com/auth/keys`.
- **Google Sign-In:** Set `GOOGLE_CLIENT_IDS=<ios-client-id>,<android-client-id>,<web-client-id>`. Tokens are verified against `https://www.googleapis.com/oauth2/v3/certs`.

---

## 5. Store Review URLs (Built Right Into Your API!)
Once deployed, paste these directly into App Store Connect & Google Play Console:
- **Privacy Policy:** `https://api.brainbow.app/legal/privacy`
- **Terms of Service:** `https://api.brainbow.app/legal/terms`
- **Account Deletion (Google Play required):** `https://api.brainbow.app/legal/account-deletion`

---

## 6. Safe Monitoring for Your 2-Person Team
1. Turn on **2FA / MFA** on your Neon organization (`MicxCreatives`), hosting account, and RevenueCat.
2. View live spreadsheet tables anytime in **Neon Console → `brainbow` → Tables** (`users`, `auth_events`, `profiles`, `puzzle_runs`, `iap_transactions`, `wallet_ledger`).
3. Create a **read-only Neon role** if you connect Metabase / external BI dashboards:
   ```sql
   CREATE ROLE brainbow_readonly WITH LOGIN PASSWORD 'replace-with-strong-password';
   GRANT CONNECT ON DATABASE neondb TO brainbow_readonly;
   GRANT USAGE ON SCHEMA public TO brainbow_readonly;
   GRANT SELECT ON ALL TABLES IN SCHEMA public TO brainbow_readonly;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO brainbow_readonly;
   ```
4. Check founder KPIs anytime via curl or Postman:
   ```bash
   curl -H "X-Admin-Key: $ADMIN_API_KEY" https://api.brainbow.app/v1/admin/overview
   ```
5. Optional: Set `SIGNUP_WEBHOOK_URL` to a private Discord or Slack incoming webhook URL for real-time signup & purchase pings.

---

## 7. Build the Mobile App Against Your Live API
From the project root:
```bash
BRAINBOW_API_URL=https://api.brainbow.app npm run mobile:sync
```
