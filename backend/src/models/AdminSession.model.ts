import mongoose, { Schema, type Document } from 'mongoose';

export interface IAdminSession extends Document {
  publicId: string;
  adminId: string;
  refreshTokenHash: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const adminSessionSchema = new Schema<IAdminSession>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    adminId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true, select: false },
    ipAddress: { type: String, default: null, maxlength: 80 },
    userAgent: { type: String, default: null, maxlength: 240 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: null },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { collection: 'admin_sessions', timestamps: true, versionKey: false },
);

adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
adminSessionSchema.index({ adminId: 1, revokedAt: 1 });

export const AdminSessionModel: mongoose.Model<IAdminSession> =
  (mongoose.models.AdminSession as mongoose.Model<IAdminSession>) ||
  mongoose.model<IAdminSession>('AdminSession', adminSessionSchema);
