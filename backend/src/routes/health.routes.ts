import { Router } from 'express';
import { healthController } from '../controllers/health.controller';

export const healthRoutes = Router();
healthRoutes.get('/live', healthController.live);
healthRoutes.get('/ready', healthController.ready);
