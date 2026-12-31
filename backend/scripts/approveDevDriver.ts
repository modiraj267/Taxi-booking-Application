import { z } from 'zod';
import { connectMongo, disconnectMongo } from '../src/config/database';
import { getEnv } from '../src/config/env';
import { DriverModel } from '../src/models';

async function approve() {
  const env = getEnv();
  if (env.NODE_ENV !== 'development') throw new Error('Only available with a development backend.');
  const id = z.string().uuid().parse(process.argv[2]);
  if (process.argv[3] !== env.MONGODB_DB_NAME) {
    throw new Error('Provide the development database name after the test user ID to confirm the target.');
  }
  await connectMongo();
  const result = await DriverModel.updateOne({
    userId: id, isProfileComplete: true, verificationStatus: 'PENDING_VERIFICATION',
    isVerified: false, accountStatus: 'ACTIVE', deletedAt: null,
  }, { $set: { verificationStatus: 'VERIFIED', isVerified: true, isOperational: true } });
  if (!result.modifiedCount) throw new Error('No matching active, completed, pending driver profile.');
  console.log('Development driver approved for dispatch.');
}

approve().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(disconnectMongo);
