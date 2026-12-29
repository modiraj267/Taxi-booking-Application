import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { authenticateAdmin } from '../middlewares/auth.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody, validateQuery } from '../middlewares/validation.middleware';
import { adminLoginSchema, adminRefreshSchema, listQuerySchema } from '../validations/admin.validation';

export const adminRoutes = Router();
adminRoutes.post('/auth/login', authRateLimiter, validateBody(adminLoginSchema), adminController.login);
adminRoutes.post('/auth/refresh', authRateLimiter, validateBody(adminRefreshSchema), adminController.refresh);
adminRoutes.post('/auth/logout', adminController.logout);
adminRoutes.get('/auth/me', authenticateAdmin, adminController.me);
adminRoutes.get('/dashboard', authenticateAdmin, adminController.dashboard);
adminRoutes.get('/customers', authenticateAdmin, validateQuery(listQuerySchema), adminController.listCustomers);
adminRoutes.get('/customers/:id', authenticateAdmin, adminController.getCustomer);
adminRoutes.get('/drivers', authenticateAdmin, validateQuery(listQuerySchema), adminController.listDrivers);
adminRoutes.get('/drivers/:id', authenticateAdmin, adminController.getDriver);
