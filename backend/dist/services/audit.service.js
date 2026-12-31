"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordAudit = recordAudit;
exports.recordAuthEvent = recordAuthEvent;
const node_crypto_1 = __importDefault(require("node:crypto"));
const models_1 = require("../models");
const logger_1 = require("../config/logger");
async function recordAudit(input) {
    try {
        await models_1.AuditLogModel.create({
            publicId: node_crypto_1.default.randomUUID(),
            actorType: input.actorType,
            actorId: input.actorId,
            actorRole: input.actorRole ?? null,
            action: input.action,
            targetType: input.targetType,
            targetId: input.targetId,
            appType: input.appType ?? null,
            scope: input.scope ?? null,
            reason: input.reason ?? null,
            changes: input.changes ?? null,
            outcome: input.outcome ?? 'SUCCESS',
            metadata: input.metadata ?? null,
            requestId: input.requestId ?? null,
        });
    }
    catch (err) {
        logger_1.logger.warn({ err: err instanceof Error ? err.message : 'audit write failed' }, 'Failed to write audit log');
    }
}
async function recordAuthEvent(input) {
    try {
        await models_1.AuthEventModel.create({
            publicId: node_crypto_1.default.randomUUID(),
            eventType: input.eventType,
            appType: input.appType,
            userId: input.userId ?? null,
            maskedPhone: input.maskedPhone ?? null,
            outcome: input.outcome,
            reason: input.reason ? input.reason.slice(0, 240) : null,
            ipAddress: input.ipAddress ?? null,
            requestId: input.requestId ?? null,
        });
    }
    catch {
        // Non-fatal security telemetry — never block auth or leak secrets.
    }
}
//# sourceMappingURL=audit.service.js.map