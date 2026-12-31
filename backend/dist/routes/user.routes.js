"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRoutes = void 0;
const express_1 = require("express");
const user_controller_1 = require("../controllers/user.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validation_middleware_1 = require("../middlewares/validation.middleware");
const user_validation_1 = require("../validations/user.validation");
exports.userRoutes = (0, express_1.Router)();
exports.userRoutes.post('/complete-profile', auth_middleware_1.authenticateMobile, (0, validation_middleware_1.validateBody)(user_validation_1.completeProfileSchema), user_controller_1.userController.completeProfile);
exports.userRoutes.patch('/me', auth_middleware_1.authenticateMobile, (0, validation_middleware_1.validateBody)(user_validation_1.updateProfileSchema), user_controller_1.userController.updateMe);
//# sourceMappingURL=user.routes.js.map