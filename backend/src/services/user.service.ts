import type { AppType } from '../constants';
import { CustomerModel, DriverModel, UserModel } from '../models';
import { notFound } from '../utils/errors';
import { buildAuthUserDto } from './auth.service';

export const userService = {
  async completeProfile(
    userId: string,
    appType: AppType,
    input: { fullName: string; email?: string; city?: string },
  ) {
    const user = await UserModel.findOne({ publicId: userId });
    if (!user) throw notFound('ACCOUNT_NOT_FOUND', 'User not found.');

    user.fullName = input.fullName;
    if (input.email !== undefined) user.email = input.email;
    user.isProfileComplete = true;
    await user.save();

    if (appType === 'DRIVER') {
      await DriverModel.updateOne(
        { userId },
        {
          $set: {
            fullName: input.fullName,
            ...(input.email !== undefined ? { email: input.email } : {}),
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
            ...(input.email !== undefined ? { email: input.email } : {}),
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
