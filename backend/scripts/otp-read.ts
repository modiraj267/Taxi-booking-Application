import fs from 'node:fs';
import path from 'node:path';
import { getEnv } from '../src/config/env';

const dir = path.resolve(process.cwd(), getEnv().OTP_INBOX_DIR);
if (!fs.existsSync(dir)) {
  console.log('No OTP messages in inbox.');
  process.exit(0);
}
const items = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    try {
      const full = path.join(dir, f);
      return { ...JSON.parse(fs.readFileSync(full, 'utf8')), mtimeMs: fs.statSync(full).mtimeMs };
    } catch {
      return null;
    }
  })
  .filter((x): x is { appType: string; maskedPhone: string; challengeId: string; otp: string; expiresAt: string; mtimeMs: number } => Boolean(x))
  .sort((a, b) => b.mtimeMs - a.mtimeMs);

for (const item of items.slice(0, 5)) {
  const exp = Date.parse(item.expiresAt) <= Date.now() ? ' [EXPIRED]' : '';
  console.log(`[${item.appType}] ${item.maskedPhone} | challengeId=${item.challengeId} | OTP=${item.otp}${exp}`);
}
