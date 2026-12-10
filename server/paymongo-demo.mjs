import { createDemo } from './demo.mjs';
import { createPayMongoTestClient } from './paymongo-test.mjs';

const paymongoClient = createPayMongoTestClient({ secretKey: process.env.PAYMONGO_TEST_SECRET_KEY, publicKey: process.env.PAYMONGO_TEST_PUBLIC_KEY });
const server = await createDemo({ path: new URL('../data/paymongo-sandbox.sqlite', import.meta.url), paymongoClient });
server.listen(3010, '127.0.0.1', () => console.log('KusinaFlow PayMongo SANDBOX: http://127.0.0.1:3010/r/mesa-demo/demo-table-12 (isolated test data)'));
