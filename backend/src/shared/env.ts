export const DEV_FALLBACK_JWT_SECRET =
  'brainbow-dev-secret-fallback-change-in-production-32b';

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (isProduction()) {
    if (!secret || secret.length < 32 || secret === DEV_FALLBACK_JWT_SECRET) {
      throw new Error(
        'FATAL: JWT_SECRET must be set to a strong secret (>= 32 chars) in production',
      );
    }
    return secret;
  }
  return secret || DEV_FALLBACK_JWT_SECRET;
}

/** Where players can write to. Empty until SUPPORT_EMAIL is set; the old placeholder address never worked. */
export function getSupportEmail(): string | null {
  const v = process.env.SUPPORT_EMAIL?.trim() ?? '';
  return v && v !== 'support@brainbow.app' ? v : null;
}

export function validateStartupEnv(): { warnings: string[] } {
  const warnings: string[] = [];

  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('FATAL: DATABASE_URL environment variable is required');
  }

  // Enforces strong JWT_SECRET in production
  getJwtSecret();

  if (isProduction()) {
    if (!process.env.REVENUECAT_WEBHOOK_SECRET?.trim()) {
      warnings.push('REVENUECAT_WEBHOOK_SECRET is unset (billing webhooks will reject all requests)');
    }
    if (!process.env.ADMIN_API_KEY?.trim()) {
      warnings.push('ADMIN_API_KEY is unset (/v1/admin/* endpoints will return 503)');
    }
    if (!process.env.APPLE_CLIENT_IDS?.trim() && !process.env.APPLE_CLIENT_ID?.trim()) {
      warnings.push('APPLE_CLIENT_IDS is unset (defaulting Sign in with Apple audience to com.brainbow.app)');
    }
    if (!process.env.GOOGLE_CLIENT_IDS?.trim() && !process.env.GOOGLE_CLIENT_ID?.trim()) {
      warnings.push('GOOGLE_CLIENT_IDS is unset (Google Sign-In verification requires GOOGLE_CLIENT_IDS in production)');
    }
    if (!process.env.SMTP_USER?.trim() || !process.env.SMTP_PASS?.trim()) {
      warnings.push('SMTP_USER / SMTP_PASS are unset (password reset by email is switched off)');
    }
    if (!getSupportEmail()) {
      warnings.push('SUPPORT_EMAIL is unset (the legal pages and the app show no contact address)');
    }
    if (process.env.ALLOW_DEV_AUTH_LINK === 'true') {
      throw new Error('FATAL: ALLOW_DEV_AUTH_LINK=true is forbidden when NODE_ENV=production');
    }
  }

  return { warnings };
}
