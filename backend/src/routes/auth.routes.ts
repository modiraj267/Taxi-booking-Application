import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody } from '../middlewares/validation.middleware';
import {
  logoutSchema,
  refreshTokenSchema,
  resendOtpSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from '../validations/auth.validation';

export const authRoutes = Router();
authRoutes.post('/send-otp', authRateLimiter, validateBody(sendOtpSchema), authController.sendOtp);
authRoutes.post('/verify-otp', authRateLimiter, validateBody(verifyOtpSchema), authController.verifyOtp);
authRoutes.post('/resend-otp', authRateLimiter, validateBody(resendOtpSchema), authController.resendOtp);
authRoutes.post('/refresh', authRateLimiter, validateBody(refreshTokenSchema), authController.refresh);
authRoutes.post('/logout', validateBody(logoutSchema), authController.logout);
authRoutes.get('/me', authenticateMobile, authController.me);
