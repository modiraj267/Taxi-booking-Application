import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      SWAGGER_ENABLED: 'true',
      OTP_DELIVERY_MODE: 'console',
      ENABLE_OTP_CONSOLE_LOG: 'false',
      JWT_ACCESS_SECRET: 'test-only-access-secret-must-be-at-least-32-chars',
      JWT_REFRESH_SECRET: 'test-only-refresh-secret-must-be-at-least-32-chars',
      OTP_HMAC_SECRET: 'test-only-otp-hmac-secret-must-be-at-least-32-chars',
    },
  },
});
