import mongoose, { Schema, type Document } from 'mongoose';
import { ACCOUNT_ROLES, ACCOUNT_STATUSES, type AccountRole, type AccountStatus } from '../constants';

export interface IUser extends Document {
  publicId: string;
  firebaseUid?: string;
  phoneE164: string;
  phoneVerifiedAt: Date | null;
  fullName: string | null;
  email: string | null;
  roles: AccountRole[];
  accountStatus: AccountStatus;
  isProfileComplete: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    // Reserved for optional Firebase Phone Auth migration after user approves billing/provider choice.
    // Do NOT set default: null — only non-null strings are indexed by the partial unique index below.
    firebaseUid: { type: String },
    phoneE164: { type: String, required: true, unique: true, index: true },
    phoneVerifiedAt: { type: Date, default: null },
    fullName: { type: String, default: null, maxlength: 80 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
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
  },
  { collection: 'users', timestamps: true, versionKey: false },
);

userSchema.index({ createdAt: -1 });
userSchema.index({ roles: 1, createdAt: -1 });
userSchema.index(
  { firebaseUid: 1 },
  { unique: true, partialFilterExpression: { firebaseUid: { $type: 'string' } } },
);

export const UserModel: mongoose.Model<IUser> =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
