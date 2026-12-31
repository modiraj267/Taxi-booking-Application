import { rideRoutes } from './rides.routes';
import { Router } from 'express';
import { adminRoutes } from './admin.routes';
import { authRoutes } from './auth.routes';
import { healthRoutes } from './health.routes';
import { mapsRoutes } from './maps.routes';
import { userRoutes } from './user.routes';

export function buildApiRouter(): Router {
  const router = Router();
  router.use('/health', healthRoutes);
  router.use('/auth', authRoutes);
  router.use('/users', userRoutes);
  router.use('/maps', mapsRoutes);
  router.use('/rides', rideRoutes);
  router.use('/admin', adminRoutes);
  return router;
}
