"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userService = void 0;
const libphonenumber_js_1 = require("libphonenumber-js");
const models_1 = require("../models");
const errors_1 = require("../utils/errors");
const auth_service_1 = require("./auth.service");
function resolveNameFields(input) {
    const first = input.firstName?.trim() ?? '';
    const last = input.lastName?.trim() ?? '';
    const full = (input.fullName?.trim() || [first, last].filter(Boolean).join(' ')).trim();
    if (first || last) {
        return { fullName: full, firstName: first || null, lastName: last || null };
    }
    const parts = full.split(/\s+/).filter(Boolean);
    return {
        fullName: full,
        firstName: parts[0] ?? null,
        lastName: parts.length > 1 ? parts.slice(1).join(' ') : null,
    };
}
exports.userService = {
    async completeProfile(userId, appType, input) {
        const user = await models_1.UserModel.findOne({ publicId: userId });
        if (!user)
            throw (0, errors_1.notFound)('ACCOUNT_NOT_FOUND', 'User not found.');
        const names = resolveNameFields(input);
        user.fullName = names.fullName;
        user.firstName = names.firstName;
        user.lastName = names.lastName;
        if (input.promoCode !== undefined) {
            user.promoCode = input.promoCode.trim().toUpperCase();
        }
        let normalizedEmail;
        if (input.email !== undefined) {
            normalizedEmail = input.email.trim().toLowerCase();
            const emailOwner = await models_1.UserModel.findOne({
                email: normalizedEmail,
                publicId: { $ne: userId },
            })
                .select('publicId')
                .lean();
            if (emailOwner) {
                throw (0, errors_1.conflict)('CONFLICT', 'This email address is already linked to another account.');
            }
            user.email = normalizedEmail;
        }
        if (input.phone !== undefined) {
            const parsed = (0, libphonenumber_js_1.parsePhoneNumberFromString)(input.phone.trim());
            if (!parsed || !parsed.isValid()) {
                throw (0, errors_1.badRequest)('INVALID_PHONE', 'Enter a valid mobile number including country code.');
            }
            const phoneE164 = parsed.format('E.164');
            const phoneOwner = await models_1.UserModel.findOne({
                phoneE164,
                publicId: { $ne: userId },
            })
                .select('publicId')
                .lean();
            if (phoneOwner) {
                throw (0, errors_1.conflict)('CONFLICT', 'This mobile number is already linked to another account.');
            }
            user.phoneE164 = phoneE164;
        }
        user.isProfileComplete = true;
        await user.save();
        const commonProfile = {
            fullName: names.fullName,
            firstName: names.firstName,
            lastName: names.lastName,
            ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
            ...(input.promoCode !== undefined ? { promoCode: input.promoCode.trim().toUpperCase() } : {}),
            isProfileComplete: true,
        };
        if (appType === 'DRIVER') {
            await models_1.DriverModel.updateOne({ userId }, {
                $set: {
                    ...commonProfile,
                    ...(input.city !== undefined ? { city: input.city } : {}),
                },
                $setOnInsert: {
                    verificationStatus: 'PENDING_VERIFICATION',
                    isVerified: false,
                    isOperational: false,
                },
            }, { upsert: true });
        }
        else {
            await models_1.CustomerModel.updateOne({ userId }, { $set: commonProfile }, { upsert: true });
        }
        return (0, auth_service_1.buildAuthUserDto)(userId, appType);
    },
    async updateProfile(userId, appType, input) {
        const user = await models_1.UserModel.findOne({ publicId: userId });
        if (!user)
            throw (0, errors_1.notFound)('ACCOUNT_NOT_FOUND', 'User not found.');
        const profileUpdate = {};
        if (input.fullName !== undefined) {
            const names = resolveNameFields({ fullName: input.fullName });
            user.fullName = names.fullName;
            user.firstName = names.firstName;
            user.lastName = names.lastName;
            profileUpdate.fullName = names.fullName;
            profileUpdate.firstName = names.firstName;
            profileUpdate.lastName = names.lastName;
        }
        if (input.email !== undefined) {
            user.email = input.email;
            profileUpdate.email = input.email;
        }
        await user.save();
        if (appType === 'DRIVER') {
            if (input.city !== undefined)
                profileUpdate.city = input.city;
            await models_1.DriverModel.updateOne({ userId }, { $set: profileUpdate });
        }
        else {
            await models_1.CustomerModel.updateOne({ userId }, { $set: profileUpdate });
        }
        return (0, auth_service_1.buildAuthUserDto)(userId, appType);
    },
};
//# sourceMappingURL=user.service.js.map