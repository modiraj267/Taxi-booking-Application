"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.maskPhoneNumber = maskPhoneNumber;
exports.maskEmailAddress = maskEmailAddress;
exports.isoOrNull = isoOrNull;
exports.redactMessage = redactMessage;
exports.escapeRegex = escapeRegex;
function maskPhoneNumber(e164) {
    if (!e164 || typeof e164 !== 'string')
        return '—';
    const digits = e164.replace(/\D/g, '');
    if (digits.length < 6)
        return '••••';
    const last4 = digits.slice(-4);
    const ccLen = e164.startsWith('+1') ? 1 : e164.startsWith('+91') ? 2 : Math.min(3, digits.length - 4);
    const cc = digits.slice(0, ccLen);
    return `+${cc} ••• ••• ${last4}`;
}
function maskEmailAddress(email) {
    if (!email)
        return '—';
    const trimmed = email.trim().toLowerCase();
    const atIdx = trimmed.indexOf('@');
    if (atIdx <= 0)
        return '••••';
    const local = trimmed.slice(0, atIdx);
    const domain = trimmed.slice(atIdx + 1);
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}***@${domain}`;
}
function isoOrNull(value) {
    if (!value)
        return null;
    if (value instanceof Date)
        return value.toISOString();
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : value;
}
function redactMessage(raw) {
    const message = raw instanceof Error ? raw.message : String(raw ?? 'Unknown error');
    return message
        .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[REDACTED]')
        .replace(/rediss?:\/\/\S+/gi, 'redis://[REDACTED]')
        .replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://[REDACTED]')
        .replace(/(password|secret|token|authorization)=([^\s&]+)/gi, '$1=[REDACTED]')
        .slice(0, 240);
}
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
//# sourceMappingURL=formatters.js.map