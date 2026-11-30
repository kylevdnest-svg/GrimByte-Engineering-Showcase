import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import { sampleItems } from '@ges/core';
import type { WorkItem, Status } from '@ges/core';

// Local fixture database only; these are not production credentials.
export const localDatabase = { host: '127.0.0.1', port: 15481, user: 'ges_demo', password: 'ges_local_fixture_only', database: 'ges_showcase', connectionTimeoutMillis: 3000, max: 4 };
export type StoredItem = WorkItem & { version: number };
export type ChangeResult = { kind: 'updated'; item: StoredItem } | { kind: 'missing' } | { kind: 'conflict'; currentVersion: number };
export interface ItemStore {
  list(): Promise<StoredItem[]>;
  history(id: string): Promise<unknown[]>;
  change(id: string, status: Status, version: number): Promise<ChangeResult>;
}

export async function initialize(pool: Pool) {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(418115481)');
    await client.query(schema);
    for (const item of sampleItems) {
      await client.query('INSERT INTO work_items(id,title,team,status,hours) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [item.id,item.title,item.team,item.status,item.hours]);
    }
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

export class PostgresStore implements ItemStore {
  constructor(private readonly pool: Pool) {}
  async list() {
    return (await this.pool.query<StoredItem>('SELECT id,title,team,status,hours,version FROM work_items ORDER BY id')).rows;
  }
  async history(id: string) {
    return (await this.pool.query('SELECT item_id,old_status,new_status,version,changed_at FROM work_item_audit WHERE item_id=$1 ORDER BY version DESC LIMIT 50', [id])).rows;
  }
  async change(id: string, status: Status, version: number): Promise<ChangeResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const current = (await client.query<StoredItem>('SELECT id,title,team,status,hours,version FROM work_items WHERE id=$1 FOR UPDATE', [id])).rows[0];
      if (!current) { await client.query('ROLLBACK'); return { kind: 'missing' }; }
      if (current.version !== version) { await client.query('ROLLBACK'); return { kind: 'conflict', currentVersion: current.version }; }
      const updated = (await client.query<StoredItem>('UPDATE work_items SET status=$2,version=version+1 WHERE id=$1 RETURNING id,title,team,status,hours,version', [id,status])).rows[0];
      if (!updated) throw new Error('Expected locked row');
      await client.query('INSERT INTO work_item_audit(item_id,old_status,new_status,version) VALUES($1,$2,$3,$4)', [id,current.status,status,updated.version]);
      await client.query('COMMIT');
      return { kind: 'updated', item: updated };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
