import type { Request, Response } from 'express';
import { userService } from '../services/user.service';

export const userController = {
  async completeProfile(req: Request, res: Response) {
    const user = await userService.completeProfile(req.auth!.userId, req.auth!.appType, req.body);
    res.status(200).json(user);
  },

  async updateMe(req: Request, res: Response) {
    const user = await userService.updateProfile(req.auth!.userId, req.auth!.appType, req.body);
    res.status(200).json(user);
  },
};
