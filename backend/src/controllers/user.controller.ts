import type { Request, Response } from 'express';
import { userService } from '../services/user.service';

export const userController = {
  async completeProfile(req: Request, res: Response) {
    const user = await userService.completeProfile(req.auth!.userId, req.auth!.appType, req.body);
    console.log('[backend][user] Step 3-4 completeProfile ->', {
      appType: req.auth!.appType,
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
      maskedPhone: user.maskedPhone,
      isProfileComplete: user.isProfileComplete,
    });
    res.status(200).json(user);
  },

  async updateMe(req: Request, res: Response) {
    const user = await userService.updateProfile(req.auth!.userId, req.auth!.appType, req.body);
    console.log('[backend][user] updateMe ->', {
      appType: req.auth!.appType,
      userId: user.id,
    });
    res.status(200).json(user);
  },
};
