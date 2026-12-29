import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { connectMongo, disconnectMongo } from '../src/config/database';
import { ADMIN_ROLES, type AdminRole } from '../src/constants';
import { AdminModel } from '../src/models';
import { hashPassword } from '../src/utils/crypto';

async function run() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const email = (process.env.ADMIN_EMAIL || (await rl.question('Admin email: '))).trim().toLowerCase();
    const fullName = (process.env.ADMIN_NAME || (await rl.question('Full name: '))).trim();
    const role = ((process.env.ADMIN_ROLE || (await rl.question(`Role (${ADMIN_ROLES.join('|')}) [SUPER_ADMIN]: `))).trim() || 'SUPER_ADMIN') as AdminRole;
    const password = process.env.ADMIN_PASSWORD || (await rl.question('Password (min 10 chars): '));

    if (!email.includes('@')) throw new Error('Valid email required');
    if (fullName.length < 2) throw new Error('Full name required');
    if (!ADMIN_ROLES.includes(role)) throw new Error('Invalid admin role');
    if (password.length < 10) throw new Error('Password must be at least 10 characters');

    await connectMongo();
    const existing = await AdminModel.findOne({ email }).lean();
    if (existing) {
      await AdminModel.updateOne({ email }, { $set: { fullName, role, passwordHash: hashPassword(password), isActive: true } });
      console.log(`Updated admin account for ${email} (${role}). Password not logged.`);
    } else {
      await AdminModel.create({
        publicId: crypto.randomUUID(),
        email,
        fullName,
        role,
        passwordHash: hashPassword(password),
        isActive: true,
      });
      console.log(`Created admin account for ${email} (${role}). Password not logged.`);
    }
    await disconnectMongo();
  } finally {
    rl.close();
  }
}

run().catch((err) => {
  console.error('Failed to create admin:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
