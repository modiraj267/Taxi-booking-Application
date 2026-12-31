"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateMobile = authenticateMobile;
exports.authenticateAdmin = authenticateAdmin;
exports.requirePermission = requirePermission;
exports.requireRecentReauth = requireRecentReauth;
const env_1 = require("../config/env");
const models_1 = require("../models");
const lifecycle_service_1 = require("../services/lifecycle.service");
const rbac_service_1 = require("../services/rbac.service");
const token_service_1 = require("../services/token.service");
const crypto_1 = require("../utils/crypto");
const errors_1 = require("../utils/errors");
async function authenticateMobile(req, _res, next) {
    try {
        const header = req.headers.authorization;
        if (!header || !header.startsWith('Bearer ')) {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Missing Bearer access token.');
        }
        const token = header.slice('Bearer '.length).trim();
        const claims = token_service_1.tokenService.verifyAccessToken(token);
        const session = await models_1.SessionModel.findOne({
            publicId: claims.sid,
            userId: claims.sub,
            appType: claims.app,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        })
            .select('publicId userId appType')
            .lean();
        if (!session) {
            throw (0, errors_1.unauthorized)('SESSION_REVOKED', 'Session is expired or revoked.');
        }
        const headerApp = req.headers['x-app-type'];
        if (typeof headerApp === 'string' && headerApp.toUpperCase() !== session.appType) {
            throw (0, errors_1.forbidden)('APP_MISMATCH', 'This session cannot be used across different applications.');
        }
        const user = await models_1.UserModel.findOne({ publicId: claims.sub })
            .select('publicId roles')
            .lean();
        if (!user) {
            throw (0, errors_1.unauthorized)('ACCOUNT_NOT_FOUND', 'Account not found.');
        }
        if (!user.roles.includes(session.appType)) {
            throw (0, errors_1.forbidden)('FORBIDDEN', `Account is not enrolled for the ${session.appType} application.`);
        }
        const access = await (0, lifecycle_service_1.evaluateEffectiveAccess)(session.userId, session.appType);
        if (!access.allowed) {
            throw (0, errors_1.forbidden)(access.code ?? 'ACCOUNT_RESTRICTED', access.message ?? 'This account is restricted.');
        }
        req.auth = {
            userId: session.userId,
            sessionId: session.publicId,
            appType: session.appType,
        };
        next();
    }
    catch (err) {
        next(err);
    }
}
async function authenticateAdmin(req, _res, next) {
    try {
        const env = (0, env_1.getEnv)();
        const bearer = req.headers.authorization;
        const cookies = (0, crypto_1.parseCookieHeader)(req.headers.cookie);
        const token = typeof bearer === 'string' && bearer.startsWith('Bearer ')
            ? bearer.slice('Bearer '.length).trim()
            : cookies[env.ADMIN_COOKIE_NAME];
        if (!token) {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin authentication required.');
        }
        const claims = token_service_1.tokenService.verifyAdminAccessToken(token);
        const admin = await models_1.AdminModel.findOne({ publicId: claims.sub, isActive: true })
            .select('publicId email fullName role permissions sessionVersion lastReauthAt')
            .lean();
        if (!admin) {
            throw (0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin account is inactive or missing.');
        }
        const permissions = await (0, rbac_service_1.resolveAdminPermissions)(admin.role, admin.permissions);
        req.adminAuth = {
            adminId: admin.publicId,
            email: admin.email,
            fullName: admin.fullName,
            role: admin.role,
            permissions,
            lastReauthAt: admin.lastReauthAt ?? null,
        };
        next();
    }
    catch (err) {
        next(err);
    }
}
function requirePermission(...required) {
    return (req, _res, next) => {
        if (!req.adminAuth) {
            next((0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin authentication required.'));
            return;
        }
        if (!(0, rbac_service_1.hasAllPermissions)(req.adminAuth.permissions, required)) {
            next((0, errors_1.forbidden)('FORBIDDEN', 'You do not have permission to perform this action.'));
            return;
        }
        next();
    };
}
const REAUTH_WINDOW_MS = 15 * 60 * 1000;
function requireRecentReauth(req, _res, next) {
    if (!req.adminAuth) {
        next((0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin authentication required.'));
        return;
    }
    const last = req.adminAuth.lastReauthAt;
    if (!last || Date.now() - last.getTime() > REAUTH_WINDOW_MS) {
        next((0, errors_1.forbidden)('REAUTH_REQUIRED', 'Please confirm your admin password to perform this sensitive action.'));
        return;
    }
    next();
}
//# sourceMappingURL=auth.middleware.js.map