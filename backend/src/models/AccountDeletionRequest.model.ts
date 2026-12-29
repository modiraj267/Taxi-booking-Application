import mongoose, { Schema, type Document } from 'mongoose';
import { ACTION_SCOPES, type ActionScope } from '../constants';

export interface IAccountDeletionRequest extends Document {
  publicId: string;
  userId: string;
  scope: ActionScope;
  source: 'USER_IN_APP' | 'USER_WEB' | 'ADMIN';
  status: 'PENDING' | 'APPROVED' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';
  reason: string;
  requestedAt: Date;
  processedAt: Date | null;
  processedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const accountDeletionRequestSchema = new Schema<IAccountDeletionRequest>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    scope: { type: String, enum: ACTION_SCOPES, required: true },
    source: { type: String, enum: ['USER_IN_APP', 'USER_WEB', 'ADMIN'], required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    reason: { type: String, required: true, maxlength: 500 },
    requestedAt: { type: Date, default: Date.now },
    processedAt: { type: Date, default: null },
    processedBy: { type: String, default: null },
  },
  { collection: 'account_deletion_requests', timestamps: true, versionKey: false },
);

export const AccountDeletionRequestModel: mongoose.Model<IAccountDeletionRequest> =
  (mongoose.models.AccountDeletionRequest as mongoose.Model<IAccountDeletionRequest>) ||
  mongoose.model<IAccountDeletionRequest>('AccountDeletionRequest', accountDeletionRequestSchema);
