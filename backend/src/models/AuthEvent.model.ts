import mongoose, { Schema, type Document } from 'mongoose';
import { AUTH_EVENT_TYPES, type AuthEventType } from '../constants';

export interface IAuthEvent extends Document {
  publicId: string;
  eventType: AuthEventType;
  appType: 'CUSTOMER' | 'DRIVER' | 'ADMIN';
  userId: string | null;
  maskedPhone: string | null;
  outcome: 'SUCCESS' | 'FAILURE';
  reason: string | null;
  ipAddress: string | null;
  requestId: string | null;
  createdAt: Date;
}

const authEventSchema = new Schema<IAuthEvent>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, enum: AUTH_EVENT_TYPES, required: true, index: true },
    appType: { type: String, enum: ['CUSTOMER', 'DRIVER', 'ADMIN'], required: true, index: true },
    userId: { type: String, default: null, index: true },
    maskedPhone: { type: String, default: null },
    outcome: { type: String, enum: ['SUCCESS', 'FAILURE'], required: true, index: true },
    reason: { type: String, default: null, maxlength: 240 },
    ipAddress: { type: String, default: null, maxlength: 80 },
    requestId: { type: String, default: null },
  },
  { collection: 'authentication_events', timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

authEventSchema.index({ createdAt: -1 });
authEventSchema.index({ appType: 1, eventType: 1, createdAt: -1 });

export const AuthEventModel: mongoose.Model<IAuthEvent> =
  (mongoose.models.AuthEvent as mongoose.Model<IAuthEvent>) ||
  mongoose.model<IAuthEvent>('AuthEvent', authEventSchema);
