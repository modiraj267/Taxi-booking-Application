import mongoose, { Schema, type Document } from 'mongoose';
import { ADMIN_ROLES, type AdminRole } from '../constants';

export interface IAdmin extends Document {
  publicId: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<IAdmin>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    fullName: { type: String, required: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ADMIN_ROLES, default: 'ADMIN' },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date, default: null },
  },
  { collection: 'admin_users', timestamps: true, versionKey: false },
);

export const AdminModel: mongoose.Model<IAdmin> =
  (mongoose.models.AdminUser as mongoose.Model<IAdmin>) ||
  mongoose.model<IAdmin>('AdminUser', adminSchema);
