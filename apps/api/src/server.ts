import { buildApp } from './app';

import { Pool } from 'pg';
import { localDatabase, PostgresStore } from './db';
const pool = process.env.GES_DATABASE === '1' ? new Pool(localDatabase) : undefined;
const app = buildApp(pool ? new PostgresStore(pool) : undefined);
if (pool) app.addHook('onClose', async () => { await pool.end(); });
async function main() {
  await app.listen({ host: '127.0.0.1', port: 4181 });
  console.log('GES local demonstration API listening on http://127.0.0.1:4181');
  console.log('Public fixture identities only. Do not expose this server to the internet.');
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { void app.close().catch(() => { process.exitCode = 1; }); });
}
void main().catch(() => { console.error('API startup failed. Check whether port 4181 is available.'); void app.close().catch(() => {}); process.exitCode = 1; });
