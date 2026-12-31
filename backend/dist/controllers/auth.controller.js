"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = void 0;
const auth_service_1 = require("../services/auth.service");
exports.authController = {
    async sendOtp(req, res) {
        const result = await auth_service_1.authService.sendOtp({
            phone: req.body.phone,
            email: req.body.email,
            appType: req.body.appType,
            intent: req.body.intent ?? 'LOGIN',
            clientIp: req.ip ?? '127.0.0.1',
        });
        console.log('[backend][auth] Step 1 sendOtp ->', {
            appType: result.appType,
            channel: result.channel,
            deliveryMode: result.deliveryMode,
            intent: req.body.intent ?? 'LOGIN',
            target: result.maskedEmail ?? result.maskedPhone,
            challengeId: result.challengeId,
        });
        res.status(202).json(result);
    },
    async resendOtp(req, res) {
        const result = await auth_service_1.authService.resendOtp({
            challengeId: req.body.challengeId,
            appType: req.body.appType,
            clientIp: req.ip ?? '127.0.0.1',
        });
        console.log('[backend][auth] Step 2 resendOtp ->', {
            appType: result.appType,
            channel: result.channel,
            deliveryMode: result.deliveryMode,
            target: result.maskedEmail ?? result.maskedPhone,
            challengeId: result.challengeId,
        });
        res.status(202).json(result);
    },
    async verifyOtp(req, res) {
        const result = await auth_service_1.authService.verifyOtp({
            challengeId: req.body.challengeId,
            otp: req.body.otp,
            appType: req.body.appType,
            requestId: req.requestId,
        });
        console.log('[backend][auth] Step 2 verifyOtp ->', {
            appType: req.body.appType,
            challengeId: req.body.challengeId,
            userId: result.user.id,
            email: result.user.email,
            maskedPhone: result.user.maskedPhone,
            isProfileComplete: result.user.isProfileComplete,
            roles: result.user.roles,
        });
        res.status(200).json(result);
    },
    async refresh(req, res) {
        const result = await auth_service_1.authService.refresh({
            refreshToken: req.body.refreshToken,
            appType: req.body.appType,
        });
        console.log('[auth] refresh', { appType: req.body.appType });
        res.status(200).json(result);
    },
    async logout(req, res) {
        await auth_service_1.authService.logout(req.body.refreshToken, req.body.appType, req.requestId);
        console.log('[auth] logout', {
            appType: req.body.appType,
            requestId: req.requestId,
        });
        res.status(204).send();
    },
    async me(req, res) {
        const result = await auth_service_1.authService.getMe(req.auth.userId, req.auth.appType);
        console.log('[backend][auth] me ->', {
            appType: req.auth.appType,
            userId: req.auth.userId,
            isProfileComplete: result.isProfileComplete,
        });
        res.status(200).json(result);
    },
};
//# sourceMappingURL=auth.controller.js.map