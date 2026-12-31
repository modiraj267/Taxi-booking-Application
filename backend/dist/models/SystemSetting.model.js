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
exports.SystemSettingModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const systemSettingSchema = new mongoose_1.Schema({
    key: { type: String, required: true, unique: true, default: 'global' },
    appDisplayName: { type: String, default: 'Taxi Booking Platform', maxlength: 80 },
    supportEmail: { type: String, default: 'support@example.com', maxlength: 120 },
    supportPhone: { type: String, default: '', maxlength: 30 },
    timezone: { type: String, default: 'Asia/Kolkata', maxlength: 60 },
    dateFormat: { type: String, default: 'DD MMM YYYY', maxlength: 30 },
    retentionDays: { type: Number, default: 30, min: 7, max: 3650 },
    updatedBy: { type: String, default: null },
}, { collection: 'system_settings', timestamps: true, versionKey: false });
exports.SystemSettingModel = mongoose_1.default.models.SystemSetting ||
    mongoose_1.default.model('SystemSetting', systemSettingSchema);
//# sourceMappingURL=SystemSetting.model.js.map