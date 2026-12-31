export function maskPhoneNumber(e164?: string | null): string {
  if (!e164 || typeof e164 !== 'string') return '—';
  const digits = e164.replace(/\D/g, '');
  if (digits.length < 6) return '••••';
  const last4 = digits.slice(-4);
  const ccLen = e164.startsWith('+1') ? 1 : e164.startsWith('+91') ? 2 : Math.min(3, digits.length - 4);
  const cc = digits.slice(0, ccLen);
  return `+${cc} ••• ••• ${last4}`;
}

export function maskEmailAddress(email?: string | null): string {
  if (!email) return '—';
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '••••';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function isoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : value;
}

export function redactMessage(raw: unknown): string {
  const message = raw instanceof Error ? raw.message : String(raw ?? 'Unknown error');
  return message
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]')
    .replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]')
    .replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://[REDACTED]')
    .replace(/(password|secret|token|authorization)=([^\s&]+)/gi, '$1=[REDACTED]')
    .slice(0, 240);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
