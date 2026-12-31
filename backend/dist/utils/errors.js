"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.badRequest = badRequest;
exports.unauthorized = unauthorized;
exports.forbidden = forbidden;
exports.notFound = notFound;
exports.conflict = conflict;
exports.gone = gone;
exports.tooManyRequests = tooManyRequests;
exports.unprocessableEntity = unprocessableEntity;
exports.badGateway = badGateway;
exports.serviceUnavailable = serviceUnavailable;
class ApiError extends Error {
    statusCode;
    code;
    retryAfterSeconds;
    details;
    constructor(statusCode, code, message, options) {
        super(message);
        this.name = 'ApiError';
        this.statusCode = statusCode;
        this.code = code;
        this.retryAfterSeconds = options?.retryAfterSeconds;
        this.details = options?.details;
    }
}
exports.ApiError = ApiError;
function badRequest(code, message, details) {
    return new ApiError(400, code, message, { details });
}
function unauthorized(code, message) {
    return new ApiError(401, code, message);
}
function forbidden(code, message) {
    return new ApiError(403, code, message);
}
function notFound(code, message) {
    return new ApiError(404, code, message);
}
function conflict(code, message) {
    return new ApiError(409, code, message);
}
function gone(code, message) {
    return new ApiError(410, code, message);
}
function tooManyRequests(code, message, retryAfterSeconds) {
    return new ApiError(429, code, message, { retryAfterSeconds });
}
function unprocessableEntity(code, message, details) {
    return new ApiError(422, code, message, { details });
}
function badGateway(code, message) {
    return new ApiError(502, code, message);
}
function serviceUnavailable(code, message) {
    return new ApiError(503, code, message);
}
//# sourceMappingURL=errors.js.map