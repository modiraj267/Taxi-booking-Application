import mongoose, { Schema, type Document } from 'mongoose';

export interface ISystemSetting extends Document {
  key: string;
  appDisplayName: string;
  supportEmail: string;
  supportPhone: string;
  timezone: string;
  dateFormat: string;
  retentionDays: number;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const systemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    appDisplayName: { type: String, default: 'Taxi Booking Platform', maxlength: 80 },
    supportEmail: { type: String, default: 'support@example.com', maxlength: 120 },
    supportPhone: { type: String, default: '', maxlength: 30 },
    timezone: { type: String, default: 'Asia/Kolkata', maxlength: 60 },
    dateFormat: { type: String, default: 'DD MMM YYYY', maxlength: 30 },
    retentionDays: { type: Number, default: 30, min: 7, max: 3650 },
    updatedBy: { type: String, default: null },
  },
  { collection: 'system_settings', timestamps: true, versionKey: false },
);

export const SystemSettingModel: mongoose.Model<ISystemSetting> =
  (mongoose.models.SystemSetting as mongoose.Model<ISystemSetting>) ||
  mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
