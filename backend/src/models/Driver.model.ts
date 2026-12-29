import mongoose, { Schema, type Document } from 'mongoose';
import { DRIVER_VERIFICATION_STATUSES, type DriverVerificationStatus } from '../constants';

export interface IDriverProfile extends Document {
  userId: string;
  fullName: string | null;
  email: string | null;
  city: string | null;
  isProfileComplete: boolean;
  verificationStatus: DriverVerificationStatus;
  isVerified: boolean;
  isOperational: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const driverSchema = new Schema<IDriverProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, default: null, maxlength: 80 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
    city: { type: String, default: null, maxlength: 60 },
    isProfileComplete: { type: Boolean, default: false },
    // Driver KYC/verification is a future phase; applicants never receive operational rights here.
    verificationStatus: {
      type: String,
      enum: DRIVER_VERIFICATION_STATUSES,
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    isVerified: { type: Boolean, default: false },
    isOperational: { type: Boolean, default: false },
  },
  { collection: 'driver_profiles', timestamps: true, versionKey: false },
);

driverSchema.index({ createdAt: -1 });

export const DriverModel: mongoose.Model<IDriverProfile> =
  (mongoose.models.DriverProfile as mongoose.Model<IDriverProfile>) ||
  mongoose.model<IDriverProfile>('DriverProfile', driverSchema);
