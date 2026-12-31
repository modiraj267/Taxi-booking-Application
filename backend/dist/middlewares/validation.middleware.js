"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = validateBody;
exports.validateQuery = validateQuery;
function validateBody(schema) {
    return (req, _res, next) => {
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
            next(parsed.error);
            return;
        }
        req.body = parsed.data;
        next();
    };
}
function validateQuery(schema) {
    return (req, _res, next) => {
        const parsed = schema.safeParse(req.query);
        if (!parsed.success) {
            next(parsed.error);
            return;
        }
        Object.defineProperty(req, 'query', {
            value: parsed.data,
            writable: true,
            enumerable: true,
            configurable: true,
        });
        next();
    };
}
//# sourceMappingURL=validation.middleware.js.map