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
exports.DriverModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../constants");
const driverSchema = new mongoose_1.Schema({
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, default: null, maxlength: 80 },
    firstName: { type: String, default: null, maxlength: 40 },
    lastName: { type: String, default: null, maxlength: 40 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 120 },
    promoCode: { type: String, default: null, uppercase: true, trim: true, maxlength: 32 },
    city: { type: String, default: null, maxlength: 60 },
    isProfileComplete: { type: Boolean, default: false },
    // Driver KYC/verification is a future phase; applicants never receive operational rights here.
    verificationStatus: {
        type: String,
        enum: constants_1.DRIVER_VERIFICATION_STATUSES,
        default: 'PENDING_VERIFICATION',
        index: true,
    },
    isVerified: { type: Boolean, default: false },
    isOperational: { type: Boolean, default: false },
    accountStatus: { type: String, enum: constants_1.ACCOUNT_STATUSES, default: 'ACTIVE', index: true },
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
}, { collection: 'driver_profiles', timestamps: true, versionKey: false });
driverSchema.index({ createdAt: -1 });
driverSchema.index({ accountStatus: 1, deletedAt: 1, createdAt: -1 });
exports.DriverModel = mongoose_1.default.models.DriverProfile ||
    mongoose_1.default.model('DriverProfile', driverSchema);
//# sourceMappingURL=Driver.model.js.map