import { Router } from 'express';
import { mapsController } from '../controllers/maps.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { createMapsUserRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateBody, validateQuery } from '../middlewares/validation.middleware';
import {
  autocompleteQuerySchema,
  placeDetailsQuerySchema,
  reverseGeocodeQuerySchema,
  routeBodySchema,
} from '../validations/maps.validation';

export const mapsRoutes = Router();

mapsRoutes.get(
  '/autocomplete',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:autocomplete'),
  validateQuery(autocompleteQuerySchema),
  mapsController.autocomplete,
);

mapsRoutes.get(
  '/place-details',
  authenticateMobile,
  createMapsUserRateLimiter(60, 'maps:place-details'),
  validateQuery(placeDetailsQuerySchema),
  mapsController.placeDetails,
);

mapsRoutes.get(
  '/reverse-geocode',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:reverse-geocode'),
  validateQuery(reverseGeocodeQuerySchema),
  mapsController.reverseGeocode,
);

mapsRoutes.post(
  '/route',
  authenticateMobile,
  createMapsUserRateLimiter(30, 'maps:route'),
  validateBody(routeBodySchema),
  mapsController.route,
);
