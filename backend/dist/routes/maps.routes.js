"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapsRoutes = void 0;
const express_1 = require("express");
const maps_controller_1 = require("../controllers/maps.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rateLimit_middleware_1 = require("../middlewares/rateLimit.middleware");
const validation_middleware_1 = require("../middlewares/validation.middleware");
const maps_validation_1 = require("../validations/maps.validation");
exports.mapsRoutes = (0, express_1.Router)();
exports.mapsRoutes.get('/autocomplete', auth_middleware_1.authenticateMobile, (0, rateLimit_middleware_1.createMapsUserRateLimiter)(30, 'maps:autocomplete'), (0, validation_middleware_1.validateQuery)(maps_validation_1.autocompleteQuerySchema), maps_controller_1.mapsController.autocomplete);
exports.mapsRoutes.get('/place-details', auth_middleware_1.authenticateMobile, (0, rateLimit_middleware_1.createMapsUserRateLimiter)(60, 'maps:place-details'), (0, validation_middleware_1.validateQuery)(maps_validation_1.placeDetailsQuerySchema), maps_controller_1.mapsController.placeDetails);
exports.mapsRoutes.get('/reverse-geocode', auth_middleware_1.authenticateMobile, (0, rateLimit_middleware_1.createMapsUserRateLimiter)(30, 'maps:reverse-geocode'), (0, validation_middleware_1.validateQuery)(maps_validation_1.reverseGeocodeQuerySchema), maps_controller_1.mapsController.reverseGeocode);
exports.mapsRoutes.post('/route', auth_middleware_1.authenticateMobile, (0, rateLimit_middleware_1.createMapsUserRateLimiter)(30, 'maps:route'), (0, validation_middleware_1.validateBody)(maps_validation_1.routeBodySchema), maps_controller_1.mapsController.route);
//# sourceMappingURL=maps.routes.js.map