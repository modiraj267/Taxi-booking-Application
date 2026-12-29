import mongoose, { Schema, type Document } from 'mongoose';
import { APP_TYPES, type AppType } from '../constants';

export interface ISession extends Document {
  publicId: string;
  userId: string;
  appType: AppType;
  familyId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
  rotatedAt: Date | null;
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    appType: { type: String, enum: APP_TYPES, required: true, index: true },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: null },
    rotatedAt: { type: Date, default: null },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { collection: 'auth_sessions', timestamps: true, versionKey: false },
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, appType: 1, revokedAt: 1 });

export const SessionModel: mongoose.Model<ISession> =
  (mongoose.models.AuthSession as mongoose.Model<ISession>) ||
  mongoose.model<ISession>('AuthSession', sessionSchema);
