import crypto from 'node:crypto';
import type { AuthEventType } from '../constants';
import { AuditLogModel, AuthEventModel } from '../models';
import { logger } from '../config/logger';

export interface AuditActor {
  adminId: string;
  role: string;
  email?: string;
}

export async function recordAudit(input: {
  actorType: 'USER' | 'ADMIN' | 'SYSTEM';
  actorId: string;
  actorRole?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  appType?: string | null;
  scope?: string | null;
  reason?: string | null;
  changes?: Record<string, unknown> | null;
  outcome?: 'SUCCESS' | 'FAILURE';
  metadata?: Record<string, unknown> | null;
  requestId?: string | null;
}): Promise<void> {
  try {
    await AuditLogModel.create({
      publicId: crypto.randomUUID(),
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
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : 'audit write failed' }, 'Failed to write audit log');
  }
}

export async function recordAuthEvent(input: {
  eventType: AuthEventType;
  appType: 'CUSTOMER' | 'DRIVER' | 'ADMIN';
  userId?: string | null;
  maskedPhone?: string | null;
  outcome: 'SUCCESS' | 'FAILURE';
  reason?: string | null;
  ipAddress?: string | null;
  requestId?: string | null;
}): Promise<void> {
  try {
    await AuthEventModel.create({
      publicId: crypto.randomUUID(),
      eventType: input.eventType,
      appType: input.appType,
      userId: input.userId ?? null,
      maskedPhone: input.maskedPhone ?? null,
      outcome: input.outcome,
      reason: input.reason ? input.reason.slice(0, 240) : null,
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId ?? null,
    });
  } catch {
    // Non-fatal security telemetry — never block auth or leak secrets.
  }
}
