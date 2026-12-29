import mongoose, { Schema, type Document } from 'mongoose';
import { PERMISSIONS, type Permission } from '../constants';

export interface IAdminRole extends Document {
  key: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const adminRoleSchema = new Schema<IAdminRole>(
  {
    key: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, maxlength: 60 },
    description: { type: String, default: '', maxlength: 240 },
    permissions: { type: [String], enum: PERMISSIONS, default: [] },
    isSystem: { type: Boolean, default: false },
  },
  { collection: 'admin_roles', timestamps: true, versionKey: false },
);

export const AdminRoleModel: mongoose.Model<IAdminRole> =
  (mongoose.models.AdminRole as mongoose.Model<IAdminRole>) ||
  mongoose.model<IAdminRole>('AdminRole', adminRoleSchema);
