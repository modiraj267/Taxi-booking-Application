import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { AppType } from '../constants';
import { CustomerModel, DriverModel, UserModel } from '../models';
import { badRequest, conflict, notFound } from '../utils/errors';
import { buildAuthUserDto } from './auth.service';

export const userService = {
  async completeProfile(
    userId: string,
    appType: AppType,
    input: { fullName: string; email?: string; phone?: string; city?: string },
  ) {
    const user = await UserModel.findOne({ publicId: userId });
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    user.fullName = input.fullName;

    let normalizedEmail: string | undefined;
    if (input.email !== undefined) {
      normalizedEmail = input.email.trim().toLowerCase();
      const emailOwner = await UserModel.findOne({
        email: normalizedEmail,
        publicId: { $ne: userId },
      })
        .select('publicId')
        .lean();
      if (emailOwner) {
        throw conflict('CONFLICT', 'This email address is already linked to another account.');
      }
      user.email = normalizedEmail;
    }

    if (input.phone !== undefined) {
      const parsed = parsePhoneNumberFromString(input.phone.trim());
      if (!parsed || !parsed.isValid()) {
        throw badRequest('INVALID_PHONE', 'Enter a valid mobile number including country code.');
      }
      const phoneE164 = parsed.format('E.164');
      const phoneOwner = await UserModel.findOne({
        phoneE164,
        publicId: { $ne: userId },
      })
        .select('publicId')
        .lean();
      if (phoneOwner) {
        throw conflict('CONFLICT', 'This mobile number is already linked to another account.');
      }
      user.phoneE164 = phoneE164;
    }

    user.isProfileComplete = true;
    await user.save();

    if (appType === 'DRIVER') {
      await DriverModel.updateOne(
        { userId },
        {
          $set: {
            fullName: input.fullName,
            ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
            ...(input.city !== undefined ? { city: input.city } : {}),
            isProfileComplete: true,
          },
          $setOnInsert: {
            verificationStatus: 'PENDING_VERIFICATION',
            isVerified: false,
            isOperational: false,
          },
        },
        { upsert: true },
      );
    } else {
      await CustomerModel.updateOne(
        { userId },
        {
          $set: {
            fullName: input.fullName,
            ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
            isProfileComplete: true,
          },
        },
        { upsert: true },
      );
    }

    return buildAuthUserDto(userId, appType);
  },

  async updateProfile(
    userId: string,
    appType: AppType,
    input: { fullName?: string; email?: string | null; city?: string | null },
  ) {
    const user = await UserModel.findOne({ publicId: userId });
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    if (input.fullName !== undefined) user.fullName = input.fullName;
    if (input.email !== undefined) user.email = input.email;
    await user.save();

    const profileUpdate: Record<string, unknown> = {};
    if (input.fullName !== undefined) profileUpdate.fullName = input.fullName;
    if (input.email !== undefined) profileUpdate.email = input.email;

    if (appType === 'DRIVER') {
      if (input.city !== undefined) profileUpdate.city = input.city;
      await DriverModel.updateOne({ userId }, { $set: profileUpdate });
    } else {
      await CustomerModel.updateOne({ userId }, { $set: profileUpdate });
    }

    return buildAuthUserDto(userId, appType);
  },
};
