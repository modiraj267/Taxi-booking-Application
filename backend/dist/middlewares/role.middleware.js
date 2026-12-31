"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAppType = requireAppType;
exports.requireAdminRoles = requireAdminRoles;
const errors_1 = require("../utils/errors");
function requireAppType(appType) {
    return (req, _res, next) => {
        if (!req.auth) {
            next((0, errors_1.unauthorized)('UNAUTHORIZED', 'Authentication required.'));
            return;
        }
        if (req.auth.appType !== appType) {
            next((0, errors_1.forbidden)('APP_MISMATCH', `This endpoint requires a ${appType} app session.`));
            return;
        }
        next();
    };
}
function requireAdminRoles(...roles) {
    return (req, _res, next) => {
        if (!req.adminAuth) {
            next((0, errors_1.unauthorized)('UNAUTHORIZED', 'Admin authentication required.'));
            return;
        }
        if (!roles.includes(req.adminAuth.role)) {
            next((0, errors_1.forbidden)('FORBIDDEN', 'Insufficient admin permissions.'));
            return;
        }
        next();
    };
}
//# sourceMappingURL=role.middleware.js.map