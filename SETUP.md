# Brainbow setup: Google, Apple, email and tester accounts

The code for all of this is finished. Each feature switches itself on when its values are added in Vercel, and stays
hidden until then, so players never see a button that does nothing.

**Where values go:** Vercel → the Brainbow project → **Settings** → **Environment Variables** → add the name and value
for **Production** (and **Preview** if you test previews) → **Save**. Then **Deployments** → the newest one → **⋯** →
**Redeploy**. New values only work after a redeploy.

Never put these values in the code, in GitHub or in a chat. `SMTP_PASS` and `ADMIN_API_KEY` are secrets; the Google and
Apple IDs are public by design.

| Name | What it switches on | Needed for |
| --- | --- | --- |
| `GOOGLE_CLIENT_IDS` | The Google button | Google sign-in |
| `APPLE_SERVICE_ID` | The Apple button | Apple sign-in |
| `SMTP_USER` + `SMTP_PASS` | “Forgot password?” | Password reset emails |
| `SUPPORT_EMAIL` | Contact address in the app and on the legal pages | App stores require a contact |
| `SIGNUP_WEBHOOK_URL` | A Discord or Slack message when a new crash appears | Optional |

---

## 1. Google sign-in (free, about 10 minutes)

1. Open <https://console.cloud.google.com/auth/clients> and create or pick a project (for example “Brainbow”).
2. If it asks, fill in **Branding**: the app name `Brainbow`, a support email, the homepage
   `https://brainbow-pi.vercel.app`, the privacy link `https://brainbow-pi.vercel.app/legal/privacy` and the terms link
   `https://brainbow-pi.vercel.app/legal/terms`. For **Audience** choose **External**.
3. **Clients** → **Create client** → Application type **Web application**.
4. Under **Authorized JavaScript origins** add, without a `/` at the end:
   - `https://brainbow-pi.vercel.app`
   - `http://localhost` and `http://localhost:8765` (for testing on your computer)

   Leave **Authorized redirect URIs** empty.
5. Click **Create** and copy the **Client ID**. It ends in `.apps.googleusercontent.com`. The client secret is not used.
6. Open **Audience** → **Publish app**, so everybody can sign in, not only test users.
7. In Vercel add `GOOGLE_CLIENT_IDS` = the Client ID, then redeploy.

**Check it:** open the site in a private window → **Sign Up**. Google's button is there. Tap it, choose your account, and
Profile → Account shows your address with “Google”.

If Google says *origin_mismatch* or *The given origin is not allowed*, the address in step 4 is not exactly the one in
your browser. Google can take a few minutes to pick up a change.

## 2. Apple sign-in (needs the Apple Developer Program, US$99 a year)

1. Join at <https://developer.apple.com/programs/>. The same membership is needed for the App Store.
2. Open **Certificates, Identifiers & Profiles** → **Identifiers** → **+** → **App IDs** → **App**. Bundle ID
   `com.brainbow.app`. Tick **Sign in with Apple**. Register it.
3. **Identifiers** → **+** → **Services IDs**. Description `Brainbow`, identifier `com.brainbow.web` (any unused name
   works). Register it.
4. Open that Services ID → tick **Sign in with Apple** → **Configure**:
   - Primary App ID: the one from step 2
   - Domains: `brainbow-pi.vercel.app`
   - Return URLs: `https://brainbow-pi.vercel.app/` (with the `/` at the end)

   **Done** → **Continue** → **Save**.
5. In Vercel add `APPLE_SERVICE_ID` = `com.brainbow.web` (what you typed in step 3), then redeploy.

**Check it:** private window → **Sign Up** → **Continue with Apple**. Apple does not allow localhost, so this can only be
tried on the real site. *invalid_client* means the Services ID or the return address differs from step 4.

If the website moves to its own domain, add the new address in Google step 4 and Apple step 4.

## 3. Password reset emails (free, about 5 minutes)

1. Use a Gmail account for Brainbow, not a personal one: players see it as the sender.
2. Turn on **2-Step Verification** for it at <https://myaccount.google.com/security>.
3. Open <https://myaccount.google.com/apppasswords>, name it `Brainbow` and copy the 16 letters.
4. In Vercel add `SMTP_USER` = the Gmail address and `SMTP_PASS` = the 16 letters. Add `SUPPORT_EMAIL` = the address
   players should write to (it can be the same one). Redeploy.

**Check it:** **Sign In** → **Forgot password?** → your account's email → type the 6-digit code and a new password.

Gmail sends about 500 mails a day. For more, use a mail service (Resend, Brevo, …) and also set `SMTP_HOST`, `SMTP_PORT`
and `MAIL_FROM`.

## 4. Tester accounts (free demo purchases)

1. Make a normal account in the app.
2. Open `https://brainbow-pi.vercel.app/admin` and enter your `ADMIN_API_KEY`.
3. Find the account in the players list → **Make tester**.
4. Reload the app. Profile now says **Gold and Plus · tester**: **Get gold** and **Brainbow Plus** work and cost nothing.
   **End** switches Plus off again.

Testers are taken off Ranks, because free gold and Plus would be unfair there. **Remove tester** in the same place ends
it. Everyone else has no shop at all until real store purchases exist, and the server refuses them if they try.

## 5. Crash reports and usage

`/admin` → **Crash Reports** lists what broke, how often and in which puzzle. Press **Fixed** after a fix; it comes back
if the crash does. **Usage by Day** shows visits, players and puzzles started, finished and left early. No names, emails
or accounts are in there.

## 6. Trying it on your own computer

`npm run dev`, then open <http://localhost:8765>. Use `localhost`, not `127.0.0.1`, for the real Google button.

- With no Google or Apple values in `backend/.env`, both buttons open a small **test sign-in** that accepts any email.
  It only exists on your computer; the live site refuses it.
- The demo shop is always on here.
- Password reset codes are printed in the `[api]` window instead of being emailed.
