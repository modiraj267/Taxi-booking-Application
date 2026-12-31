"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userController = void 0;
const user_service_1 = require("../services/user.service");
exports.userController = {
    async completeProfile(req, res) {
        const user = await user_service_1.userService.completeProfile(req.auth.userId, req.auth.appType, req.body);
        console.log('[backend][user] Step 3-4 completeProfile ->', {
            appType: req.auth.appType,
            userId: user.id,
            fullName: user.fullName,
            email: user.email,
            maskedPhone: user.maskedPhone,
            isProfileComplete: user.isProfileComplete,
        });
        res.status(200).json(user);
    },
    async updateMe(req, res) {
        const user = await user_service_1.userService.updateProfile(req.auth.userId, req.auth.appType, req.body);
        console.log('[backend][user] updateMe ->', {
            appType: req.auth.appType,
            userId: user.id,
        });
        res.status(200).json(user);
    },
};
//# sourceMappingURL=user.controller.js.map