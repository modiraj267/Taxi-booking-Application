import mongoose, { Schema, type Document } from 'mongoose';

export interface IAuditLog extends Document {
  publicId: string;
  actorType: 'USER' | 'ADMIN' | 'SYSTEM';
  actorId: string;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  appType: string | null;
  scope: string | null;
  reason: string | null;
  changes: Record<string, unknown> | null;
  outcome: 'SUCCESS' | 'FAILURE';
  metadata: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    actorType: { type: String, enum: ['USER', 'ADMIN', 'SYSTEM'], required: true },
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, default: null },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true, index: true },
    appType: { type: String, default: null },
    scope: { type: String, default: null },
    reason: { type: String, default: null, maxlength: 500 },
    changes: { type: Schema.Types.Mixed, default: null },
    outcome: { type: String, enum: ['SUCCESS', 'FAILURE'], default: 'SUCCESS' },
    metadata: { type: Schema.Types.Mixed, default: null },
    requestId: { type: String, default: null },
  },
  { collection: 'audit_logs', timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLogModel: mongoose.Model<IAuditLog> =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
