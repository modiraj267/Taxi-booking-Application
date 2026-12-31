"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
const errors_1 = require("../utils/errors");
let cachedTransporter = null;
let cachedConfigKey = '';
function getTransporter() {
    const env = (0, env_1.getEnv)();
    const user = env.SMTP_USER.trim();
    const pass = env.SMTP_PASS.replace(/\s+/g, '');
    if (!user || !pass) {
        throw (0, errors_1.serviceUnavailable)('OTP_PROVIDER_UNAVAILABLE', 'SMTP email credentials (SMTP_USER / SMTP_PASS) are not configured.');
    }
    const configKey = `${env.SMTP_HOST}:${env.SMTP_PORT}:${env.SMTP_SECURE}:${user}:${pass}`;
    if (!cachedTransporter || cachedConfigKey !== configKey) {
        cachedTransporter = nodemailer_1.default.createTransport({
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_SECURE,
            auth: { user, pass },
        });
        cachedConfigKey = configKey;
    }
    const from = env.SMTP_FROM.trim() || `Ride Captain <${user}>`;
    return { transporter: cachedTransporter, from };
}
exports.emailService = {
    assertConfigured() {
        getTransporter();
    },
    async sendOtpEmail(input) {
        const { transporter, from } = getTransporter();
        const appLabel = input.appType === 'DRIVER' ? 'Ride Captain' : 'Taxi';
        try {
            await transporter.sendMail({
                from,
                to: input.to,
                subject: `${appLabel} Verification Code: ${input.otp}`,
                text: [
                    `Your ${appLabel} verification code is: ${input.otp}`,
                    '',
                    `This code expires in ${input.expiresMinutes} minute(s).`,
                    'If you did not request this code, please ignore this email.',
                ].join('\n'),
                html: [
                    '<div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">',
                    `<h2 style="margin: 0 0 12px; color: #111827;">${appLabel} Verification</h2>`,
                    '<p style="margin: 0 0 16px; color: #4b5563;">Use the following 6-digit OTP to sign in to your account:</p>',
                    `<div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 14px 18px; background: #f3f4f6; border-radius: 8px; text-align: center; color: #111827; margin-bottom: 16px;">${input.otp}</div>`,
                    `<p style="margin: 0 0 8px; color: #4b5563; font-size: 14px;">This code expires in <strong>${input.expiresMinutes} minute(s)</strong>.</p>`,
                    '<p style="margin: 0; color: #9ca3af; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>',
                    '</div>',
                ].join(''),
            });
        }
        catch (err) {
            logger_1.logger.error({ err: err instanceof Error ? err.message : 'SMTP send failed' }, 'Failed to send OTP email via SMTP');
            throw (0, errors_1.serviceUnavailable)('OTP_PROVIDER_UNAVAILABLE', 'Unable to send verification email right now. Please try again.');
        }
    },
};
//# sourceMappingURL=email.service.js.map