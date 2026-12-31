"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UUID_PATTERN = void 0;
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
exports.sha256Hex = sha256Hex;
exports.hmacSha256Hex = hmacSha256Hex;
exports.timingSafeHexEqual = timingSafeHexEqual;
exports.generateOpaqueToken = generateOpaqueToken;
exports.parseCookieHeader = parseCookieHeader;
exports.isValidUuid = isValidUuid;
const node_crypto_1 = __importDefault(require("node:crypto"));
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
function hashPassword(password) {
    if (password.length < 10) {
        throw new Error('Staff password must be at least 10 characters');
    }
    const salt = node_crypto_1.default.randomBytes(16).toString('hex');
    const derived = node_crypto_1.default.scryptSync(password, salt, KEY_LEN, {
        N: SCRYPT_N,
        r: SCRYPT_R,
        p: SCRYPT_P,
    });
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}
function verifyPassword(password, storedHash) {
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt')
        return false;
    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];
    if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
        return false;
    }
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = node_crypto_1.default.scryptSync(password, salt, expected.length, { N: n, r, p });
    return actual.length === expected.length && node_crypto_1.default.timingSafeEqual(actual, expected);
}
function sha256Hex(value) {
    return node_crypto_1.default.createHash('sha256').update(value, 'utf8').digest('hex');
}
function hmacSha256Hex(secret, value) {
    return node_crypto_1.default.createHmac('sha256', secret).update(value, 'utf8').digest('hex');
}
function timingSafeHexEqual(a, b) {
    if (a.length !== b.length)
        return false;
    return node_crypto_1.default.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
function generateOpaqueToken(bytes = 32) {
    return node_crypto_1.default.randomBytes(bytes).toString('base64url');
}
function parseCookieHeader(cookieHeader) {
    const out = {};
    if (!cookieHeader)
        return out;
    for (const part of cookieHeader.split(';')) {
        const idx = part.indexOf('=');
        if (idx <= 0)
            continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) {
            try {
                out[key] = decodeURIComponent(val);
            }
            catch {
                out[key] = val;
            }
        }
    }
    return out;
}
exports.UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUuid(value) {
    return typeof value === 'string' && exports.UUID_PATTERN.test(value);
}
//# sourceMappingURL=crypto.js.map