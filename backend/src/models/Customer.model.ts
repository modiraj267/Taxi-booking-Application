import mongoose, { Schema, type Document } from 'mongoose';

export interface ICustomerProfile extends Document {
  userId: string;
  fullName: string | null;
  email: string | null;
  isProfileComplete: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomerProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, default: null, maxlength: 80 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
    isProfileComplete: { type: Boolean, default: false },
  },
  { collection: 'customer_profiles', timestamps: true, versionKey: false },
);

customerSchema.index({ createdAt: -1 });

export const CustomerModel: mongoose.Model<ICustomerProfile> =
  (mongoose.models.CustomerProfile as mongoose.Model<ICustomerProfile>) ||
  mongoose.model<ICustomerProfile>('CustomerProfile', customerSchema);
