import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { AppType } from '../constants';
import { CustomerModel, DriverModel, UserModel } from '../models';
import { badRequest, conflict, notFound } from '../utils/errors';
import { buildAuthUserDto } from './auth.service';

function resolveNameFields(input: {
  fullName?: string;
  firstName?: string;
  lastName?: string;
}): { fullName: string; firstName: string | null; lastName: string | null } {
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

export const userService = {
  async completeProfile(
    userId: string,
    appType: AppType,
    input: {
      fullName?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      city?: string;
      promoCode?: string;
    },
  ) {
    const user = await UserModel.findOne({ publicId: userId });
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    const names = resolveNameFields(input);
    user.fullName = names.fullName;
    user.firstName = names.firstName;
    user.lastName = names.lastName;
    if (input.promoCode !== undefined) {
      user.promoCode = input.promoCode.trim().toUpperCase();
    }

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

    const commonProfile = {
      fullName: names.fullName,
      firstName: names.firstName,
      lastName: names.lastName,
      ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
      ...(input.promoCode !== undefined ? { promoCode: input.promoCode.trim().toUpperCase() } : {}),
      isProfileComplete: true,
    };

    if (appType === 'DRIVER') {
      await DriverModel.updateOne(
        { userId },
        {
          $set: {
            ...commonProfile,
            ...(input.city !== undefined ? { city: input.city } : {}),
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
        { $set: commonProfile },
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

    const profileUpdate: Record<string, unknown> = {};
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
      if (input.city !== undefined) profileUpdate.city = input.city;
      await DriverModel.updateOne({ userId }, { $set: profileUpdate });
    } else {
      await CustomerModel.updateOne({ userId }, { $set: profileUpdate });
    }

    return buildAuthUserDto(userId, appType);
  },
};
