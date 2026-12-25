/* Player names appear on the public Ranks, so every way of setting one goes through here. */
const BLOCKED_RE =
  /(fuck|shit|bitch|cunt|asshole|nigger|nigga|faggot|dickhead|whore|\bslut|\bretard|\brape|\bporn|hitler|putangina|\bputa\b|tangina|\bgago\b)/i;

/* undo the common swaps (sh1t, f.u.c.k) before checking */
function looseForm(name: string): string {
  const map: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[013457@$!]/g, (ch) => map[ch] ?? ch)
    .replace(/[._\-*]/g, '');
}

/** Returns a safe display name of 1-16 characters, or null when it can't be used. */
export function sanitizeDisplayName(raw: string): string | null {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 1 || cleaned.length > 16) return null;
  if (BLOCKED_RE.test(cleaned) || BLOCKED_RE.test(looseForm(cleaned))) return null;
  return cleaned;
}
