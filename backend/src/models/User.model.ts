import mongoose, { Schema, type Document } from 'mongoose';
import { ACCOUNT_ROLES, ACCOUNT_STATUSES, type AccountRole, type AccountStatus } from '../constants';

export interface IUser extends Document {
  publicId: string;
  firebaseUid?: string;
  phoneE164?: string | null;
  phoneVerifiedAt: Date | null;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  promoCode: string | null;
  roles: AccountRole[];
  accountStatus: AccountStatus;
  isProfileComplete: boolean;
  lastLoginAt: Date | null;
  lastActivityAt: Date | null;
  blockReason: string | null;
  blockedAt: Date | null;
  blockedBy: string | null;
  suspendedFrom: Date | null;
  suspendedUntil: Date | null;
  suspensionReason: string | null;
  suspendedBy: string | null;
  deletedAt: Date | null;
  deletedBy: string | null;
  deletionReason: string | null;
  deletionScope: string | null;
  internalNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    // Reserved for optional Firebase Phone Auth migration after user approves billing/provider choice.
    // Do NOT set default: null — only non-null strings are indexed by the partial unique index below.
    firebaseUid: { type: String },
    // Optional for email-only Driver accounts; indexed via partial unique index below.
    phoneE164: { type: String },
    phoneVerifiedAt: { type: Date, default: null },
    fullName: { type: String, default: null, maxlength: 80 },
    firstName: { type: String, default: null, maxlength: 40 },
    lastName: { type: String, default: null, maxlength: 40 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
    promoCode: { type: String, default: null, uppercase: true, trim: true, maxlength: 32 },
    roles: {
      type: [String],
      enum: ACCOUNT_ROLES,
      default: [],
    },
    accountStatus: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'ACTIVE',
      index: true,
    },
    isProfileComplete: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null, index: true },
    lastActivityAt: { type: Date, default: null },
    blockReason: { type: String, default: null, maxlength: 500 },
    blockedAt: { type: Date, default: null },
    blockedBy: { type: String, default: null },
    suspendedFrom: { type: Date, default: null },
    suspendedUntil: { type: Date, default: null },
    suspensionReason: { type: String, default: null, maxlength: 500 },
    suspendedBy: { type: String, default: null },
    deletedAt: { type: Date, default: null, index: true },
    deletedBy: { type: String, default: null },
    deletionReason: { type: String, default: null, maxlength: 500 },
    deletionScope: { type: String, default: null },
    internalNote: { type: String, default: null, maxlength: 1000 },
  },
  { collection: 'users', timestamps: true, versionKey: false },
);

userSchema.index({ createdAt: -1 });
userSchema.index({ roles: 1, createdAt: -1 });
userSchema.index({ accountStatus: 1, deletedAt: 1, createdAt: -1 });
userSchema.index(
  { firebaseUid: 1 },
  { unique: true, partialFilterExpression: { firebaseUid: { $type: 'string' } } },
);
userSchema.index(
  { phoneE164: 1 },
  { unique: true, partialFilterExpression: { phoneE164: { $type: 'string' } } },
);
userSchema.index({ email: 1 });

export const UserModel: mongoose.Model<IUser> =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
