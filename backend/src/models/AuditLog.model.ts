import mongoose, { Schema, type Document } from 'mongoose';

export interface IAuditLog extends Document {
  publicId: string;
  actorType: 'USER' | 'ADMIN' | 'SYSTEM';
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  appType: string | null;
  metadata: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    actorType: { type: String, enum: ['USER', 'ADMIN', 'SYSTEM'], required: true },
    actorId: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true, index: true },
    appType: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: null },
    requestId: { type: String, default: null },
  },
  { collection: 'audit_logs', timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel: mongoose.Model<IAuditLog> =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
