import { connectMongo, disconnectMongo } from '../src/config/database';
import { Ride } from '../src/routes/rides.routes';

async function createIndexes() {
  await connectMongo();
  await Ride.createIndexes();
  console.log('Ride indexes ready.');
}

createIndexes().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(disconnectMongo);
