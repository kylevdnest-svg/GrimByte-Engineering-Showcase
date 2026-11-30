import { Pool } from 'pg';
import { initialize, localDatabase } from './db';
const pool = new Pool(localDatabase);
async function main() {
  try { await initialize(pool); console.log('GES database initialized; existing records preserved.'); }
  finally { await pool.end(); }
}
void main().catch(() => { console.error('Database initialization failed. Check the dedicated GES container and port 15481.'); process.exitCode = 1; });
