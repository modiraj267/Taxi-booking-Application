import { Router } from 'express';
import { mapsController } from '../controllers/maps.controller';
import { authenticateMobile } from '../middlewares/auth.middleware';
import { mapsPlaceDetailsRateLimiter, mapsRateLimiter } from '../middlewares/rateLimit.middleware';
import { requireAppType } from '../middlewares/role.middleware';
import { validateBody, validateQuery } from '../middlewares/validation.middleware';
import {
  autocompleteQuerySchema,
  nearbyDriversQuerySchema,
  placeDetailsQuerySchema,
  reverseGeocodeQuerySchema,
  routeBodySchema,
} from '../validations/maps.validation';

export const mapsRoutes = Router();

mapsRoutes.use(authenticateMobile);

mapsRoutes.get(
  '/autocomplete',
  mapsRateLimiter,
  validateQuery(autocompleteQuerySchema),
  mapsController.autocomplete,
);

mapsRoutes.get(
  '/place-details',
  mapsPlaceDetailsRateLimiter,
  validateQuery(placeDetailsQuerySchema),
  mapsController.placeDetails,
);

mapsRoutes.get(
  '/reverse-geocode',
  mapsRateLimiter,
  validateQuery(reverseGeocodeQuerySchema),
  mapsController.reverseGeocode,
);

mapsRoutes.post(
  '/route',
  mapsRateLimiter,
  validateBody(routeBodySchema),
  mapsController.route,
);

mapsRoutes.get(
  '/nearby-drivers',
  requireAppType('CUSTOMER'),
  mapsRateLimiter,
  validateQuery(nearbyDriversQuerySchema),
  mapsController.nearbyDrivers,
);
