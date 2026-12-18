import { Hono } from 'hono';

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL?.trim() || 'support@brainbow.app';
const UPDATED_DATE = 'December 2026';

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
    <a href="/legal/privacy">Privacy Policy</a>
    <a href="/legal/terms">Terms of Service</a>
    <a href="/legal/account-deletion">Account Deletion</a>
  </nav>
</main>
</body>
</html>`;
}

export function createLegalRoutes(): Hono {
  const app = new Hono();

  app.get('/legal/privacy', (c) => {
    c.header('Cache-Control', 'public, max-age=3600');
    return c.html(
      renderLegalPage(
        'Privacy Policy',
        `
        <p>Brainbow is a daily puzzle game designed to collect only the minimum information required to save your progress, sync across your devices, and run fair leaderboards.</p>
        <h2>1. Information We Collect</h2>
        <ul>
          <li><strong>Account Identifier:</strong> A random internal player ID. If you choose to sign in with Apple or Google, we store your provider subject ID and email address solely to restore your progress across devices.</li>
          <li><strong>Profile &amp; Gameplay Data:</strong> Your chosen display name (up to 16 characters), country flag, 3D avatar configuration, daily puzzle scores, play duration, streak counts, Mind score, self-evaluation ratings, and virtual gold balance.</li>
          <li><strong>Purchase History:</strong> Transaction IDs and subscription status provided by Apple App Store, Google Play, or RevenueCat to unlock Brainbow Plus and gold packs. We never receive or store your credit card or payment details.</li>
          <li><strong>Basic Technical Metadata:</strong> Platform (iOS, Android, or web), app version, and timezone to calculate daily streaks accurately and prevent cheating.</li>
        </ul>
        <h2>2. How We Use Information</h2>
        <ul>
          <li>Save and synchronize puzzle progress, cosmetics, streaks, and purchases across devices.</li>
          <li>Display Worldwide, Country, and Weekly leaderboards (showing only your display name, flag, avatar, points, Mind score, and Plus ring).</li>
          <li>Maintain app stability, prevent abuse, and improve puzzle balance.</li>
        </ul>
        <h2>3. No Data Selling &amp; No Cross-App Ad Tracking</h2>
        <p>We do not sell your personal information, and we do not track you across third-party apps or websites for advertising.</p>
        <h2>4. Data Retention &amp; Deletion</h2>
        <p>You can permanently delete your account and all associated cloud data at any time inside the app (<strong>Profile → Your data → Reset progress</strong>) or by following the instructions on our <a href="/legal/account-deletion">Account Deletion</a> page.</p>
        <h2>5. Contact</h2>
        <p>Questions about privacy? Email us at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
        `,
      ),
    );
  });

  app.get('/legal/terms', (c) => {
    c.header('Cache-Control', 'public, max-age=3600');
    return c.html(
      renderLegalPage(
        'Terms of Service',
        `
        <p>By downloading or playing Brainbow, you agree to these Terms of Service.</p>
        <h2>1. Fair Play</h2>
        <p>Brainbow is intended for personal, non-commercial enjoyment. Automated farming, score tampering, reverse-engineering API endpoints, or offensive display names may result in leaderboard removal or account suspension.</p>
        <h2>2. Virtual Gold &amp; Cosmetics</h2>
        <p>Virtual gold and 3D avatar items have no real-world monetary value, cannot be transferred between accounts, and cannot be redeemed for cash.</p>
        <h2>3. Brainbow Plus Auto-Renewing Subscriptions</h2>
        <ul>
          <li>Brainbow Plus is offered as a Monthly or Yearly auto-renewing subscription billed through your Apple App Store or Google Play account.</li>
          <li>Subscriptions automatically renew unless canceled at least 24 hours before the end of the current billing period in your Apple ID or Google Play subscription settings.</li>
          <li>You may restore prior purchases on any compatible device using the <strong>Restore purchases</strong> button in the Brainbow Plus or Gold screen.</li>
        </ul>
        <h2>4. Health &amp; Educational Disclaimer</h2>
        <p>Brainbow puzzles and the Mind score are designed for fun daily mental exercise. They are not a clinical IQ test, medical tool, or diagnostic assessment.</p>
        <h2>5. Contact</h2>
        <p>Support inquiries: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
        `,
      ),
    );
  });

  app.get('/legal/account-deletion', (c) => {
    c.header('Cache-Control', 'public, max-age=3600');
    return c.html(
      renderLegalPage(
        'Account & Data Deletion',
        `
        <p>You have full control over your Brainbow account and cloud data.</p>
        <h2>Delete Instantly Inside the App (Recommended)</h2>
        <ol>
          <li>Open <strong>Brainbow</strong> on your device.</li>
          <li>Tap the <strong>Profile</strong> tab in the bottom navigation bar.</li>
          <li>Scroll to <strong>Your data</strong> and tap <strong>Reset progress on this device</strong>.</li>
          <li>Confirm <strong>Erase and start over</strong>.</li>
        </ol>
        <p>This immediately calls our server to permanently delete your account row and cascade-erase your profile, leaderboard entry, puzzle history, intelligence XP, wallet ledger, avatar inventory, streak freeze logs, and auth events.</p>
        <h2>Request Deletion by Email</h2>
        <p>If you no longer have the app installed, email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> from the email address linked to your Apple or Google Sign-In with the subject <strong>Brainbow Account Deletion</strong>. We will permanently erase your data within 7 business days.</p>
        <h2>Subscriptions Note</h2>
        <p>Deleting your Brainbow account does not automatically cancel an active Apple App Store or Google Play subscription. Please cancel your subscription in your Apple ID or Google Play account settings to stop future billing.</p>
        `,
      ),
    );
  });

  return app;
}
