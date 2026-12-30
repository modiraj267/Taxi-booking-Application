import type { Request, Response } from 'express';
import { authService } from '../services/auth.service';

export const authController = {
  async sendOtp(req: Request, res: Response) {
    const result = await authService.sendOtp({
      phone: req.body.phone,
      email: req.body.email,
      appType: req.body.appType,
      intent: req.body.intent ?? 'LOGIN',
      clientIp: req.ip ?? '127.0.0.1',
    });
    console.log('[backend][auth] Step 1 sendOtp ->', {
      appType: result.appType,
      channel: result.channel,
      deliveryMode: result.deliveryMode,
      intent: req.body.intent ?? 'LOGIN',
      target: result.maskedEmail ?? result.maskedPhone,
      challengeId: result.challengeId,
    });
    res.status(202).json(result);
  },

  async resendOtp(req: Request, res: Response) {
    const result = await authService.resendOtp({
      challengeId: req.body.challengeId,
      appType: req.body.appType,
      clientIp: req.ip ?? '127.0.0.1',
    });
    console.log('[backend][auth] Step 2 resendOtp ->', {
      appType: result.appType,
      channel: result.channel,
      deliveryMode: result.deliveryMode,
      target: result.maskedEmail ?? result.maskedPhone,
      challengeId: result.challengeId,
    });
    res.status(202).json(result);
  },

  async verifyOtp(req: Request, res: Response) {
    const result = await authService.verifyOtp({
      challengeId: req.body.challengeId,
      otp: req.body.otp,
      appType: req.body.appType,
      requestId: req.requestId,
    });
    console.log('[backend][auth] Step 2 verifyOtp ->', {
      appType: req.body.appType,
      challengeId: req.body.challengeId,
      userId: result.user.id,
      email: result.user.email,
      maskedPhone: result.user.maskedPhone,
      isProfileComplete: result.user.isProfileComplete,
      roles: result.user.roles,
    });
    res.status(200).json(result);
  },

  async refresh(req: Request, res: Response) {
    const result = await authService.refresh({
      refreshToken: req.body.refreshToken,
      appType: req.body.appType,
    });
    console.log('[auth] refresh', { appType: req.body.appType });
    res.status(200).json(result);
  },

  async logout(req: Request, res: Response) {
    await authService.logout(req.body.refreshToken, req.body.appType, req.requestId);
    console.log('[auth] logout', {
      appType: req.body.appType,
      requestId: req.requestId,
    });
    res.status(204).send();
  },

  async me(req: Request, res: Response) {
    const result = await authService.getMe(req.auth!.userId, req.auth!.appType);
    console.log('[backend][auth] me ->', {
      appType: req.auth!.appType,
      userId: req.auth!.userId,
      isProfileComplete: result.isProfileComplete,
    });
    res.status(200).json(result);
  },
};
