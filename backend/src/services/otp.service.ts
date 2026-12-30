import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getEnv, isOtpConsoleLogEnabled } from '../config/env';
import { getConnectedRedis, getRedisPrefix } from '../config/redis';
import type { AppType } from '../constants';
import { hmacSha256Hex, timingSafeHexEqual, UUID_PATTERN } from '../utils/crypto';
import { badRequest, forbidden, gone, serviceUnavailable, tooManyRequests } from '../utils/errors';
import { maskEmailAddress, maskPhoneNumber } from '../utils/formatters';
import { emailService } from './email.service';

export type OtpChannel = 'PHONE' | 'EMAIL';

export interface OtpChallenge {
  challengeId: string;
  channel: OtpChannel;
  identifier: string;
  identifierHash: string;
  otpHash: string;
  appType: AppType;
  intent: 'LOGIN' | 'REGISTER';
  createdAtMs: number;
  expiresAtMs: number;
  resendAvailableAtMs: number;
  attempts: number;
  status: 'active' | 'consumed' | 'superseded' | 'locked';
}

const HOUR_SECONDS = 3600;

function prefix(): string {
  return `${getRedisPrefix()}otp:`;
}

function getInboxDir(): string {
  return path.resolve(process.cwd(), getEnv().OTP_INBOX_DIR);
}

function isConsoleModeEnabled(): boolean {
  const env = getEnv();
  return env.NODE_ENV !== 'production' && env.OTP_DELIVERY_MODE === 'console';
}

function safeInboxPath(challengeId: string): string {
  if (!UUID_PATTERN.test(challengeId)) throw new Error('Invalid challengeId');
  const dir = getInboxDir();
  const full = path.resolve(dir, `${challengeId}.json`);
  if (!full.startsWith(`${dir}${path.sep}`)) throw new Error('Path traversal blocked');
  return full;
}

async function getRedis() {
  try {
    return await getConnectedRedis();
  } catch {
    throw serviceUnavailable('OTP_STORE_UNAVAILABLE', 'Verification service temporarily unavailable.');
  }
}

export const otpService = {
  sweepExpiredInbox(): void {
    if (!isConsoleModeEnabled()) return;
    const dir = getInboxDir();
    if (!fs.existsSync(dir)) return;
    const now = Date.now();
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      const full = path.join(dir, f);
      try {
        const data = JSON.parse(fs.readFileSync(full, 'utf8')) as { expiresAt?: string };
        if (!data.expiresAt || Date.parse(data.expiresAt) <= now) fs.unlinkSync(full);
      } catch {
        fs.rmSync(full, { force: true });
      }
    }
  },

  async deliverOtp(msg: {
    channel: OtpChannel;
    challengeId: string;
    appType: AppType;
    maskedTarget: string;
    recipientEmail?: string;
    otp: string;
    expiresAt: string;
  }): Promise<'CONSOLE' | 'SMS' | 'EMAIL'> {
    const expiresMins = Math.max(1, Math.round(getEnv().OTP_EXPIRY_SECONDS / 60));

    if (msg.channel === 'EMAIL') {
      await emailService.sendOtpEmail({
        to: msg.recipientEmail!,
        otp: msg.otp,
        appType: msg.appType,
        expiresMinutes: expiresMins,
      });

      console.log('[backend][otp] Email OTP sent via SMTP', {
        appType: msg.appType,
        challengeId: msg.challengeId,
        to: msg.maskedTarget,
      });

      if (isOtpConsoleLogEnabled()) {
        process.stdout.write(
          [
            '',
            '==================================================',
            '              OTP VERIFICATION (EMAIL)',
            '==================================================',
            `Application  : ${msg.appType}`,
            `Email        : ${msg.maskedTarget}`,
            `OTP Code     : ${msg.otp}`,
            `Expires In   : ${expiresMins} Minutes`,
            'Delivery Mode: SMTP EMAIL',
            '==================================================',
            '',
          ].join('\n'),
        );
      }
      return 'EMAIL';
    }

    const mode = getEnv().OTP_DELIVERY_MODE;
    if (mode === 'console') {
      if (!isConsoleModeEnabled()) {
        throw serviceUnavailable('OTP_PROVIDER_UNAVAILABLE', 'Console OTP mode is forbidden in production.');
      }
      fs.mkdirSync(getInboxDir(), { recursive: true, mode: 0o700 });
      fs.writeFileSync(
        safeInboxPath(msg.challengeId),
        JSON.stringify({
          challengeId: msg.challengeId,
          appType: msg.appType,
          maskedPhone: msg.maskedTarget,
          otp: msg.otp,
          expiresAt: msg.expiresAt,
        }),
        { encoding: 'utf8', mode: 0o600 },
      );
      // Print formatted OTP box ONLY to local dev stdout when BOTH flags are enabled.
      if (isOtpConsoleLogEnabled()) {
        console.log('[auth] Mobile OTP', {
          appType: msg.appType,
          maskedPhone: msg.maskedTarget,
          otp: msg.otp,
        });
        process.stdout.write(
          [
            '',
            '==================================================',
            '              OTP VERIFICATION',
            '==================================================',
            `Application  : ${msg.appType}`,
            `Mobile Number: ${msg.maskedTarget}`,
            `OTP Code     : ${msg.otp}`,
            `Expires In   : ${expiresMins} Minutes`,
            'Delivery Mode: LOCAL CONSOLE',
            'SMS Sent     : NO',
            '==================================================',
            '',
          ].join('\n'),
        );
      }
      return 'CONSOLE';
    }
    if (mode === 'sms') {
      // Production SMS gateway adapter placeholder (requires approved gateway credentials & India DLT).
      throw serviceUnavailable(
        'OTP_PROVIDER_UNAVAILABLE',
        'SMS gateway credentials are not configured yet. Real SMS delivery is blocked until approved.',
      );
    }
    throw serviceUnavailable('OTP_PROVIDER_UNAVAILABLE', 'No OTP delivery provider is enabled.');
  },

  async removeDevOtp(challengeId: string) {
    if (!UUID_PATTERN.test(challengeId)) return;
    await fs.promises.rm(safeInboxPath(challengeId), { force: true }).catch(() => undefined);
  },

  async issueChallenge(input: {
    channel: OtpChannel;
    identifier: string;
    appType: AppType;
    intent: 'LOGIN' | 'REGISTER';
    clientIp: string;
  }) {
    const env = getEnv();
    if (input.channel === 'EMAIL') {
      emailService.assertConfigured();
    } else {
      if (env.OTP_DELIVERY_MODE === 'disabled') {
        throw serviceUnavailable('OTP_PROVIDER_UNAVAILABLE', 'No OTP delivery provider is enabled.');
      }
      if (env.OTP_DELIVERY_MODE === 'sms') {
        throw serviceUnavailable(
          'OTP_PROVIDER_UNAVAILABLE',
          'SMS gateway credentials are not configured yet. Real SMS delivery is blocked until approved.',
        );
      }
      if (env.OTP_DELIVERY_MODE === 'console' && !isConsoleModeEnabled()) {
        throw serviceUnavailable('OTP_PROVIDER_UNAVAILABLE', 'Console OTP mode is forbidden in production.');
      }
    }
    if (env.OTP_HMAC_SECRET.length < 16) {
      throw serviceUnavailable('SERVICE_UNAVAILABLE', 'OTP signing secret is not configured.');
    }

    const redis = await getRedis();
    const p = prefix();
    const nowMs = Date.now();
    const challengeId = crypto.randomUUID();
    const otp = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const identifierHash = hmacSha256Hex(
      env.OTP_HMAC_SECRET,
      `${input.channel.toLowerCase()}:${input.identifier}`,
    );
    // App-bound HMAC ensures OTP issued for CUSTOMER cannot validate on DRIVER!
    const otpHash = hmacSha256Hex(
      env.OTP_HMAC_SECRET,
      `otp:${input.appType}:${challengeId}:${input.identifier}:${otp}`,
    );
    const ipHash = hmacSha256Hex(env.OTP_HMAC_SECRET, `ip:${input.clientIp || 'loopback'}`);

    const cdKey = `${p}cd:${input.appType}:${identifierHash}`;
    const targetRateKey = `${p}rate:p:${identifierHash}`;
    const ipRateKey = `${p}rate:ip:${ipHash}`;
    const activeKey = `${p}active:${input.appType}:${identifierHash}`;
    const chKey = `${p}ch:${challengeId}`;

    const lua = `
      local cdTtl = redis.call('TTL', KEYS[1])
      if cdTtl > 0 then return {'COOLDOWN', cdTtl} end
      local pCount = tonumber(redis.call('GET', KEYS[2]) or '0')
      if pCount >= tonumber(ARGV[1]) then return {'RATE_TARGET', math.max(1, redis.call('TTL', KEYS[2]))} end
      local ipCount = tonumber(redis.call('GET', KEYS[3]) or '0')
      if ipCount >= tonumber(ARGV[2]) then return {'RATE_IP', math.max(1, redis.call('TTL', KEYS[3]))} end
      redis.call('SET', KEYS[1], '1', 'EX', tonumber(ARGV[3]))
      local np = redis.call('INCR', KEYS[2])
      if np == 1 then redis.call('EXPIRE', KEYS[2], tonumber(ARGV[4])) end
      local ni = redis.call('INCR', KEYS[3])
      if ni == 1 then redis.call('EXPIRE', KEYS[3], tonumber(ARGV[4])) end
      local oldId = redis.call('GET', KEYS[4]) or ''
      if oldId ~= '' then
        local oldKey = ARGV[7] .. oldId
        if redis.call('EXISTS', oldKey) == 1 then redis.call('HSET', oldKey, 'status', 'superseded') end
      end
      redis.call('SET', KEYS[4], ARGV[5], 'EX', tonumber(ARGV[6]))
      return {'OK', oldId}
    `;

    const res = (await redis.eval(
      lua,
      4,
      cdKey,
      targetRateKey,
      ipRateKey,
      activeKey,
      env.OTP_MAX_SENDS_PER_HOUR,
      env.OTP_IP_MAX_SENDS_PER_HOUR,
      env.OTP_RESEND_SECONDS,
      HOUR_SECONDS,
      challengeId,
      env.OTP_EXPIRY_SECONDS,
      `${p}ch:`,
    )) as [string, string | number];

    if (res[0] === 'COOLDOWN') {
      throw tooManyRequests('OTP_COOLDOWN', 'Please wait before requesting another code.', Number(res[1]));
    }
    if (res[0] === 'RATE_TARGET' || res[0] === 'RATE_IP') {
      throw tooManyRequests('OTP_RATE_LIMITED', 'Too many OTP requests. Try again later.', Number(res[1]));
    }

    const expiresAtMs = nowMs + env.OTP_EXPIRY_SECONDS * 1000;
    const resendAvailableAtMs = nowMs + env.OTP_RESEND_SECONDS * 1000;
    await redis.hset(chKey, {
      challengeId,
      channel: input.channel,
      identifier: input.identifier,
      identifierHash,
      phoneE164: input.channel === 'PHONE' ? input.identifier : '',
      email: input.channel === 'EMAIL' ? input.identifier : '',
      otpHash,
      appType: input.appType,
      intent: input.intent,
      createdAtMs: String(nowMs),
      expiresAtMs: String(expiresAtMs),
      resendAvailableAtMs: String(resendAvailableAtMs),
      attempts: '0',
      status: 'active',
    });
    await redis.expire(chKey, env.OTP_EXPIRY_SECONDS + 30);

    const oldId = typeof res[1] === 'string' && res[1].length > 0 ? res[1] : null;
    if (oldId) await this.removeDevOtp(oldId);

    const maskedPhone = input.channel === 'PHONE' ? maskPhoneNumber(input.identifier) : '';
    const maskedEmail = input.channel === 'EMAIL' ? maskEmailAddress(input.identifier) : undefined;
    const maskedTarget = input.channel === 'EMAIL' ? maskedEmail! : maskedPhone;
    const expiresAt = new Date(expiresAtMs).toISOString();
    const deliveryMode = await this.deliverOtp({
      channel: input.channel,
      challengeId,
      appType: input.appType,
      maskedTarget,
      recipientEmail: input.channel === 'EMAIL' ? input.identifier : undefined,
      otp,
      expiresAt,
    });

    return {
      challengeId,
      appType: input.appType,
      channel: input.channel,
      maskedPhone,
      ...(maskedEmail ? { maskedEmail } : {}),
      deliveryMode,
      expiresAt,
      resendAvailableAt: new Date(resendAvailableAtMs).toISOString(),
      serverTime: new Date(nowMs).toISOString(),
    };
  },

  async getChallenge(challengeId: string): Promise<OtpChallenge | null> {
    const redis = await getRedis();
    const row = await redis.hgetall(`${prefix()}ch:${challengeId}`);
    if (!row || !row.challengeId) return null;
    const channel: OtpChannel = row.channel === 'EMAIL' ? 'EMAIL' : 'PHONE';
    const identifier = row.identifier || (channel === 'EMAIL' ? row.email : row.phoneE164) || '';
    if (!identifier) return null;
    return {
      challengeId: row.challengeId,
      channel,
      identifier,
      identifierHash: row.identifierHash ?? row.phoneHash ?? '',
      otpHash: row.otpHash ?? '',
      appType: row.appType as AppType,
      intent: (row.intent as 'LOGIN' | 'REGISTER') ?? 'LOGIN',
      createdAtMs: Number(row.createdAtMs ?? 0),
      expiresAtMs: Number(row.expiresAtMs ?? 0),
      resendAvailableAtMs: Number(row.resendAvailableAtMs ?? 0),
      attempts: Number(row.attempts ?? 0),
      status: (row.status as OtpChallenge['status']) ?? 'active',
    };
  },

  async verifyAndConsume(challengeId: string, otp: string, appType: AppType) {
    const env = getEnv();
    const ch = await this.getChallenge(challengeId);
    if (!ch) throw gone('OTP_EXPIRED', 'Verification code expired. Please request a new code.');
    if (ch.appType !== appType) {
      throw forbidden('APP_MISMATCH', 'This OTP challenge belongs to a different application.');
    }
    if (ch.status === 'consumed' || ch.status === 'superseded') {
      throw gone('OTP_CONSUMED', 'This verification code has already been used or replaced.');
    }
    if (ch.status === 'locked') {
      throw tooManyRequests('OTP_LOCKED', 'Too many incorrect attempts. Request a new code.');
    }
    if (ch.expiresAtMs <= Date.now()) {
      throw gone('OTP_EXPIRED', 'Verification code expired. Please request a new code.');
    }

    const redis = await getRedis();
    const chKey = `${prefix()}ch:${challengeId}`;
    const candidateHash = hmacSha256Hex(
      env.OTP_HMAC_SECRET,
      `otp:${appType}:${challengeId}:${ch.identifier}:${otp}`,
    );

    if (!timingSafeHexEqual(ch.otpHash, candidateHash)) {
      const attempts = await redis.hincrby(chKey, 'attempts', 1);
      if (attempts >= env.OTP_MAX_ATTEMPTS) {
        await redis.hset(chKey, 'status', 'locked');
        throw tooManyRequests('OTP_LOCKED', 'Too many incorrect attempts. Request a new code.');
      }
      throw badRequest('INVALID_OTP', `Incorrect code. ${env.OTP_MAX_ATTEMPTS - attempts} attempt(s) remaining.`);
    }

    const consumed = Number(
      await redis.eval(
        `if redis.call('HGET', KEYS[1], 'status') ~= 'active' then return 0 end; redis.call('HSET', KEYS[1], 'status', 'consumed'); return 1`,
        1,
        chKey,
      ),
    );
    if (consumed !== 1) throw gone('OTP_CONSUMED', 'This verification code has already been used.');

    await redis.del(`${prefix()}active:${appType}:${ch.identifierHash}`).catch(() => undefined);
    await this.removeDevOtp(challengeId);

    console.log('[backend][otp] OTP verified and consumed', {
      appType,
      channel: ch.channel,
      challengeId,
    });

    return { channel: ch.channel, identifier: ch.identifier, intent: ch.intent };
  },

  async markRefreshTokenConsumed(tokenHash: string, familyId: string, ttlSeconds: number) {
    try {
      const redis = await getRedis();
      await redis.set(`${prefix()}rt_used:${tokenHash}`, familyId, 'EX', Math.max(60, ttlSeconds));
    } catch {
      // non-fatal
    }
  },

  async getConsumedRefreshTokenFamily(tokenHash: string): Promise<string | null> {
    try {
      const redis = await getRedis();
      return await redis.get(`${prefix()}rt_used:${tokenHash}`);
    } catch {
      return null;
    }
  },
};
