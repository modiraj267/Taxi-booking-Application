"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../constants");
const userSchema = new mongoose_1.Schema({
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
        enum: constants_1.ACCOUNT_ROLES,
        default: [],
    },
    accountStatus: {
        type: String,
        enum: constants_1.ACCOUNT_STATUSES,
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
}, { collection: 'users', timestamps: true, versionKey: false });
userSchema.index({ createdAt: -1 });
userSchema.index({ roles: 1, createdAt: -1 });
userSchema.index({ accountStatus: 1, deletedAt: 1, createdAt: -1 });
userSchema.index({ firebaseUid: 1 }, { unique: true, partialFilterExpression: { firebaseUid: { $type: 'string' } } });
userSchema.index({ phoneE164: 1 }, { unique: true, partialFilterExpression: { phoneE164: { $type: 'string' } } });
userSchema.index({ email: 1 });
exports.UserModel = mongoose_1.default.models.User || mongoose_1.default.model('User', userSchema);
//# sourceMappingURL=User.model.js.map