"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = void 0;
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rateLimit_middleware_1 = require("../middlewares/rateLimit.middleware");
const validation_middleware_1 = require("../middlewares/validation.middleware");
const auth_validation_1 = require("../validations/auth.validation");
exports.authRoutes = (0, express_1.Router)();
exports.authRoutes.post('/send-otp', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(auth_validation_1.sendOtpSchema), auth_controller_1.authController.sendOtp);
exports.authRoutes.post('/verify-otp', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(auth_validation_1.verifyOtpSchema), auth_controller_1.authController.verifyOtp);
exports.authRoutes.post('/resend-otp', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(auth_validation_1.resendOtpSchema), auth_controller_1.authController.resendOtp);
exports.authRoutes.post('/refresh', rateLimit_middleware_1.authRateLimiter, (0, validation_middleware_1.validateBody)(auth_validation_1.refreshTokenSchema), auth_controller_1.authController.refresh);
exports.authRoutes.post('/logout', (0, validation_middleware_1.validateBody)(auth_validation_1.logoutSchema), auth_controller_1.authController.logout);
exports.authRoutes.get('/me', auth_middleware_1.authenticateMobile, auth_controller_1.authController.me);
//# sourceMappingURL=auth.routes.js.map