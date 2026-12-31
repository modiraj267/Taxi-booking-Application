"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const errors_1 = require("../utils/errors");
function getAccessSecret() {
    const s = (0, env_1.getEnv)().JWT_ACCESS_SECRET;
    if (!s || s.length < 32)
        throw (0, errors_1.serviceUnavailable)('SERVICE_UNAVAILABLE', 'JWT access secret not configured.');
    return s;
}
function getRefreshSecret() {
    const s = (0, env_1.getEnv)().JWT_REFRESH_SECRET;
    if (!s || s.length < 32)
        throw (0, errors_1.serviceUnavailable)('SERVICE_UNAVAILABLE', 'JWT refresh secret not configured.');
    return s;
}
exports.tokenService = {
    getAccessTtlSeconds: () => (0, env_1.getEnv)().AUTH_ACCESS_TTL_SECONDS,
    getAdminAccessTtlSeconds: () => (0, env_1.getEnv)().ADMIN_ACCESS_TTL_SECONDS,
    signAccessToken(userId, sessionId, appType) {
        const env = (0, env_1.getEnv)();
        return jsonwebtoken_1.default.sign({ sid: sessionId, app: appType }, getAccessSecret(), {
            algorithm: 'HS256',
            subject: userId,
            issuer: env.JWT_ISSUER,
            audience: env.JWT_AUDIENCE,
            expiresIn: env.AUTH_ACCESS_TTL_SECONDS,
        });
    },
    verifyAccessToken(token) {
        const env = (0, env_1.getEnv)();
        try {
            const decoded = jsonwebtoken_1.default.verify(token, getAccessSecret(), {
                algorithms: ['HS256'],
                issuer: env.JWT_ISSUER,
                audience: env.JWT_AUDIENCE,
            });
            if (typeof decoded.sub !== 'string' ||
                typeof decoded.sid !== 'string' ||
                (decoded.app !== 'CUSTOMER' && decoded.app !== 'DRIVER')) {
                throw new Error('Malformed mobile token claims');
            }
            return decoded;
        }
        catch {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Invalid or expired access token.');
        }
    },
    signAdminTokens(adminId, role, jti) {
        const env = (0, env_1.getEnv)();
        const accessToken = jsonwebtoken_1.default.sign({ role, scope: 'admin' }, getAccessSecret(), {
            algorithm: 'HS256',
            subject: adminId,
            issuer: env.JWT_ISSUER,
            expiresIn: env.ADMIN_ACCESS_TTL_SECONDS,
        });
        const refreshToken = jsonwebtoken_1.default.sign({ jti, scope: 'admin-refresh' }, getRefreshSecret(), {
            algorithm: 'HS256',
            subject: adminId,
            issuer: env.JWT_ISSUER,
            expiresIn: env.ADMIN_REFRESH_TTL_SECONDS,
        });
        return { accessToken, refreshToken, expiresIn: env.ADMIN_ACCESS_TTL_SECONDS };
    },
    verifyAdminAccessToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, getAccessSecret(), {
                algorithms: ['HS256'],
                issuer: (0, env_1.getEnv)().JWT_ISSUER,
            });
            if (decoded.scope !== 'admin' || typeof decoded.sub !== 'string' || typeof decoded.role !== 'string') {
                throw new Error('Invalid admin token');
            }
            return decoded;
        }
        catch {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Invalid or expired admin session.');
        }
    },
    verifyAdminRefreshToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, getRefreshSecret(), {
                algorithms: ['HS256'],
                issuer: (0, env_1.getEnv)().JWT_ISSUER,
            });
            if (decoded.scope !== 'admin-refresh' || typeof decoded.sub !== 'string' || typeof decoded.jti !== 'string') {
                throw new Error('Invalid admin refresh token');
            }
            return decoded;
        }
        catch {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Invalid or expired admin refresh token.');
        }
    },
};
//# sourceMappingURL=token.service.js.map