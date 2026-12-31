import mongoose, { Schema, type Document } from 'mongoose';
import { ACCOUNT_STATUSES, type AccountStatus } from '../constants';

export interface ICustomerProfile extends Document {
  userId: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  promoCode: string | null;
  isProfileComplete: boolean;
  accountStatus: AccountStatus;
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
  internalNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomerProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, default: null, maxlength: 80 },
    firstName: { type: String, default: null, maxlength: 40 },
    lastName: { type: String, default: null, maxlength: 40 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
    promoCode: { type: String, default: null, uppercase: true, trim: true, maxlength: 32 },
    isProfileComplete: { type: Boolean, default: false },
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, default: 'ACTIVE', index: true },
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
    internalNote: { type: String, default: null, maxlength: 1000 },
  },
  { collection: 'customer_profiles', timestamps: true, versionKey: false },
);

customerSchema.index({ createdAt: -1 });
customerSchema.index({ accountStatus: 1, deletedAt: 1, createdAt: -1 });

export const CustomerModel: mongoose.Model<ICustomerProfile> =
  (mongoose.models.CustomerProfile as mongoose.Model<ICustomerProfile>) ||
  mongoose.model<ICustomerProfile>('CustomerProfile', customerSchema);
