import { Router } from 'express';
import { mapsController } from '../controllers/maps.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { mapsRateLimiter } from '../middlewares/rateLimit.middleware';
import { requireAppType } from '../middlewares/role.middleware';
import { validateBody } from '../middlewares/validation.middleware';
import { driverLocationBodySchema } from '../validations/maps.validation';

export const driverLocationRoutes = Router();

driverLocationRoutes.post(
  '/me/location',
  authenticateMobile,
  requireAppType('DRIVER'),
  mapsRateLimiter,
  validateBody(driverLocationBodySchema),
  mapsController.updateDriverLocation,
);
