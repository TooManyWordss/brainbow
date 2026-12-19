export type OpsEventKind =
  | 'register_anon'
  | 'register_email'
  | 'link_email'
  | 'login'
  | 'account_linked'
  | 'purchase'
  | (string & {});

const WEBHOOK_TIMEOUT_MS = 3_000;

function formatOpsSummary(kind: OpsEventKind, data: Record<string, unknown>): string {
  const parts = Object.entries(data)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}=${String(value)}`);
  return parts.length > 0 ? `[Brainbow] ${kind}: ${parts.join(' · ')}` : `[Brainbow] ${kind}`;
}

function colorForKind(kind: OpsEventKind): number {
  if (kind === 'purchase') return 0xf59e0b;
  if (kind === 'account_linked' || kind === 'register_email' || kind === 'link_email') {
    return 0x10b981;
  }
  if (kind === 'login') return 0x3b82f6;
  return 0x6366f1;
}

/**
 * Fire-and-forget ops webhook notification (Discord & Slack compatible).
 * Returns immediately with zero overhead when SIGNUP_WEBHOOK_URL is unset,
 * and never throws or blocks user requests.
 */
export function notifyOpsEvent(kind: OpsEventKind, data: Record<string, unknown> = {}): void {
  const url = process.env.SIGNUP_WEBHOOK_URL?.trim();
  if (!url) return;

  const summary = formatOpsSummary(kind, data);
  const fields = Object.entries(data)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .slice(0, 12)
    .map(([name, value]) => ({
      name,
      value: String(value).slice(0, 256),
      inline: true,
    }));

  const payload = {
    text: summary,
    content: summary,
    embeds: [
      {
        title: `Brainbow · ${kind}`,
        description: summary,
        color: colorForKind(kind),
        fields,
        timestamp: new Date().toISOString(),
      },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  timer.unref?.();

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: controller.signal,
  })
    .catch(() => {})
    .finally(() => {
      clearTimeout(timer);
    });
}
