import type { Request, Response } from 'express';
import { authService } from '../services/auth.service';

export const authController = {
  async sendOtp(req: Request, res: Response) {
    const result = await authService.sendOtp({
      phone: req.body.phone,
      appType: req.body.appType,
      intent: req.body.intent ?? 'LOGIN',
      clientIp: req.ip ?? '127.0.0.1',
    });
    console.log('[auth] sendOtp', {
      appType: result.appType,
      intent: req.body.intent ?? 'LOGIN',
      maskedPhone: result.maskedPhone,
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
    console.log('[auth] resendOtp', {
      appType: result.appType,
      maskedPhone: result.maskedPhone,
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
    console.log('[auth] verifyOtp', {
      appType: req.body.appType,
      challengeId: req.body.challengeId,
      userId: result.user.id,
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
    console.log('[auth] me', {
      appType: req.auth!.appType,
      userId: req.auth!.userId,
    });
    res.status(200).json(result);
  },
};
