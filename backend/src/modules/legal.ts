import { Hono } from 'hono';
import { getSupportEmail } from '../shared/env.js';

const UPDATED_DATE = 'December 26, 2026';

/** The contact address, or nothing at all: a made-up address would leave people writing to nobody. */
function contact(before: string, after = ''): string {
  const email = getSupportEmail()?.replace(/[<>"&]/g, '');
  return email ? `<p>${before} <a href="mailto:${email}">${email}</a>${after}.</p>` : '';
}

function renderLegalPage(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Brainbow</title>
<style>
  :root { color-scheme: light dark; --bg: #F5F3EE; --card: #FFFFFF; --ink: #18162B; --mut: #5D5A6E; --line: #E3DFD6; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #100F17; --card: #1A1824; --ink: #F1EFF7; --mut: #A4A1B5; --line: #2C2A39; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; padding: 24px 16px 48px; }
  main { max-width: 680px; margin: 0 auto; background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 28px 24px; }
  h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: -0.025em; }
  h2 { margin: 24px 0 8px; font-size: 18px; }
  p, li { font-size: 15px; color: var(--ink); }
  .meta { color: var(--mut); font-size: 13px; margin-bottom: 20px; }
  ul { padding-left: 20px; }
  nav { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--line); display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; }
  a { color: #2A71D6; text-decoration: none; }
  a:hover { text-decoration: underline; }
</style>
</head>
<body>
<main>
  <h1>${title}</h1>
  <div class="meta">Brainbow · Last updated ${UPDATED_DATE}</div>
  ${bodyHtml}
  <nav>
    <a href="/">Back to Brainbow</a>
    <a href="/legal/privacy">Privacy Policy</a>
    <a href="/legal/terms">Terms of Service</a>
    <a href="/legal/account-deletion">Account Deletion</a>
  </nav>
</main>
</body>
</html>`;
}

const PRIVACY = () => `
  <p>Brainbow is a daily puzzle game. This page says what we store, why, and how to remove it. We don't show ads, we don't sell your information, and we don't follow you across other apps or websites.</p>
  <h2>1. What we store</h2>
  <ul>
    <li><strong>Playing as a guest:</strong> a random player ID, your player name, country flag and avatar, your gender if you choose to tell us, your puzzle scores and times, streak, Mind score, self-evaluation answers and gold. We also keep your time zone, app version and whether you use the web, iOS or Android.</li>
    <li><strong>If you make an account with email:</strong> your email address and a scrambled (hashed) form of your password. We can't read your password.</li>
    <li><strong>If you sign in with Google or Apple:</strong> the ID and email address they give us, and your first name if you haven't picked a player name yet. We never see your Google or Apple password.</li>
    <li><strong>If you buy something:</strong> the transaction ID and subscription status from the App Store or Google Play (through RevenueCat). We never receive your card details.</li>
    <li><strong>Crash reports and usage counts:</strong> when something breaks, the app sends the error text, the screen it happened on and the app version. We also count things like how often a puzzle is started each day. Neither is linked to your player ID, and both stay in our own database.</li>
  </ul>
  <h2>2. What we use it for</h2>
  <ul>
    <li>Saving your progress and keeping it in step across your devices.</li>
    <li>Ranks. Other players see your player name, flag, avatar, points, Mind score and Plus ring. They never see your email or gender.</li>
    <li>Suggesting a first look for your avatar. That is all we use gender for, and you can change it or choose not to say.</li>
    <li>Keeping Ranks fair, stopping abuse, fixing problems and tuning puzzle difficulty.</li>
    <li>Sending you a password reset code when you ask for one. We don't send marketing email.</li>
  </ul>
  <h2>3. Who processes it for us</h2>
  <p>Vercel hosts the app and Neon hosts the database, both in Singapore. Our email provider delivers password reset codes. Google and Apple handle their own sign-in, under their own privacy policies. These companies may process your information in other countries. As with any website, our host sees your IP address when you connect.</p>
  <h2>4. On your device</h2>
  <p>The app keeps your progress, settings and sign-in on your device so it works offline. We don't use advertising or tracking cookies.</p>
  <h2>5. How long we keep it, and deleting it</h2>
  <p>We keep your account until you delete it: open <strong>Profile</strong>, then <strong>Delete my account</strong>. This removes your account and everything linked to it right away; backups are overwritten within 30 days. Crash reports are removed 90 days after they were last seen. More on the <a href="/legal/account-deletion">Account Deletion</a> page.</p>
  <h2>6. Your rights</h2>
  <p>Depending on where you live, you may have the right to see, correct, export or delete your information, or to object to how it is used.${getSupportEmail() ? ' Write to us and we will help.' : ''}</p>
  <h2>7. Children</h2>
  <p>You can play as a guest without giving us your email. Please don't create an account if you are under 13, or under the age your country requires, unless a parent or guardian does it with you.</p>
  <h2>8. Changes</h2>
  <p>If we change this policy, we will update the date at the top of this page.</p>
  ${contact('Questions? Write to')}
`;

const TERMS = () => `
  <p>By playing Brainbow you agree to these terms.</p>
  <h2>1. Your account</h2>
  <p>You can play as a guest or make an account. Keep your password to yourself, and use an email address that is yours. You can delete your account at any time in <strong>Profile</strong>.</p>
  <h2>2. Fair play</h2>
  <p>Brainbow is for personal enjoyment. Don't tamper with scores, automate play, attack the service, or use an offensive player name. We may hide a player from Ranks or close an account that does. Plays made while offline count for your own progress but not for Ranks.</p>
  <h2>3. Gold and avatar items</h2>
  <p>Gold and avatar items are part of the game. They have no cash value, can't be moved between accounts and can't be exchanged for money.</p>
  <h2>4. Purchases and Brainbow Plus</h2>
  <ul>
    <li>Gold packs and Brainbow Plus are only sold where the app offers them, through the App Store or Google Play. The price is shown before you buy.</li>
    <li>Brainbow Plus is a monthly or yearly subscription. It renews automatically unless you cancel at least 24 hours before the period ends, in your Apple or Google Play subscription settings.</li>
    <li>Refunds are handled by the store you bought from. <strong>Restore purchases</strong> in the app brings back what you already bought.</li>
  </ul>
  <h2>5. Just for fun</h2>
  <p>The puzzles and the Mind score are for fun. They are not an IQ test, medical advice or a diagnosis, and we don't promise they will make you smarter.</p>
  <h2>6. The service</h2>
  <p>We work to keep Brainbow running, but it comes as it is. Puzzles, features and availability can change, and to the extent the law allows we are not liable for losses from using it. Nothing here limits rights you have by law.</p>
  <h2>7. Credits</h2>
  <p>Our word lists are trained from ENABLE (public domain), SCOWL (copyright 2000-2020 Kevin Atkinson), WordNet 3.1 (copyright 2011 Princeton University), the Google Books Ngram counts (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>) and our own words. A word that is not in them is checked with Wiktionary (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>) or the Free Dictionary API. Maps use Natural Earth (public domain).</p>
  <h2>8. Changes</h2>
  <p>If we change these terms, we will update the date at the top of this page.</p>
  ${contact('Questions? Write to')}
`;

const DELETION = () => `
  <p>You can delete your Brainbow account and its data yourself, at any time.</p>
  <h2>In the app</h2>
  <ol>
    <li>Open Brainbow and tap <strong>Profile</strong>.</li>
    <li>Scroll down and tap <strong>Delete my account</strong>.</li>
    <li>Tap <strong>Delete for good</strong>.</li>
  </ol>
  <p>This removes your profile, email, sign-ins, place on Ranks, puzzle history, gold and avatar items right away. It can't be undone. Backups are overwritten within 30 days.</p>
  <p>The app needs to be online. If it can't reach our server it says so, and nothing is deleted.</p>
  ${
    getSupportEmail()
      ? `<h2>Without the app</h2>${contact('Write to', ' from the address on your account, with the subject “Delete my Brainbow account”')}<p>We will delete it within 30 days.</p>`
      : `<h2>Without the app</h2><p>Open Brainbow in any web browser, sign in, and follow the steps above.</p>`
  }
  <h2>Subscriptions</h2>
  <p>Deleting your account does not cancel a subscription bought in the App Store or Google Play. Cancel it in your Apple or Google Play subscription settings.</p>
`;

export function createLegalRoutes(): Hono {
  const app = new Hono();
  const pages: Array<[string, string, () => string]> = [
    ['/legal/privacy', 'Privacy Policy', PRIVACY],
    ['/legal/terms', 'Terms of Service', TERMS],
    ['/legal/account-deletion', 'Account Deletion', DELETION],
  ];
  for (const [path, title, body] of pages) {
    app.get(path, (c) => {
      c.header('Cache-Control', 'public, max-age=3600');
      return c.html(renderLegalPage(title, body()));
    });
  }
  return app;
}
