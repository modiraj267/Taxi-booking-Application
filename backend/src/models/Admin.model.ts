import mongoose, { Schema, type Document } from 'mongoose';
import { ADMIN_ROLES, PERMISSIONS, type AdminRole, type Permission } from '../constants';

export interface IAdmin extends Document {
  publicId: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: AdminRole;
  permissions?: Permission[] | null;
  isActive: boolean;
  sessionVersion: number;
  lastLoginAt: Date | null;
  lastReauthAt: Date | null;
  passwordChangedAt: Date | null;
  disabledAt: Date | null;
  disabledBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<IAdmin>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    fullName: { type: String, required: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ADMIN_ROLES, default: 'ADMIN', index: true },
    permissions: { type: [String], enum: PERMISSIONS, default: null },
    isActive: { type: Boolean, default: true, index: true },
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date, default: null },
    lastReauthAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    disabledAt: { type: Date, default: null },
    disabledBy: { type: String, default: null },
  },
  { collection: 'admin_users', timestamps: true, versionKey: false },
);

export const AdminModel: mongoose.Model<IAdmin> =
  (mongoose.models.AdminUser as mongoose.Model<IAdmin>) ||
  mongoose.model<IAdmin>('AdminUser', adminSchema);
