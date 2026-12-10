// Isolated provider test. Never writes restaurant orders or marks them paid.
import { createPayMongoTestClient } from '../server/paymongo-test.mjs';

try {
  const client = createPayMongoTestClient({ secretKey: process.env.PAYMONGO_TEST_SECRET_KEY, publicKey: process.env.PAYMONGO_TEST_PUBLIC_KEY });
  const intentId = process.argv[2];
  if (intentId) {
    console.log(JSON.stringify(await client.retrieveIntent(intentId), null, 2));
  } else {
    const result = await client.createQr({ amount: 10000, description: 'KusinaFlow isolated sandbox test' });
    console.log('QR Ph sandbox test: PHP 100.00, 15-minute expiry.');
    console.log('Use the simulator below. Do not scan/pay the QR with a bank or wallet app.');
    // Deliberately omit the image and client keys from command output.
    console.log(JSON.stringify({ intentId: result.intentId, status: result.status, expiresAt: result.expiresAt, simulator: result.testUrl }, null, 2));
    console.log('After simulating: npm run test:paymongo -- ' + result.intentId);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'PayMongo sandbox test failed.');
  process.exitCode = 1;
}
