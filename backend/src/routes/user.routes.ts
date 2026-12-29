import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validation.middleware';
import { completeProfileSchema, updateProfileSchema } from '../validations/user.validation';

export const userRoutes = Router();
userRoutes.post('/complete-profile', authenticateMobile, validateBody(completeProfileSchema), userController.completeProfile);
userRoutes.patch('/me', authenticateMobile, validateBody(updateProfileSchema), userController.updateMe);
