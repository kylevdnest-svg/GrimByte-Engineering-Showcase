import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { initialize, localDatabase, PostgresStore } from './db';
import { buildApp } from './app';

const reader = { authorization: 'Bearer demo-reader' };
const operator = { authorization: 'Bearer demo-operator' };
it('reports disabled database explicitly in fixture mode', async () => {
  const app = buildApp();
  try { expect((await app.inject({ url: '/api/db/items', headers: reader })).statusCode).toBe(503); }
  finally { await app.close(); }
});

describe.skipIf(process.env.GES_DB_TEST !== '1')('real PostgreSQL integration (isolated schema)', () => {
  const schema = 'ges_test_' + randomUUID().replaceAll('-', '');
  const admin = new Pool(localDatabase);
  let pool: Pool | undefined;
  let app: ReturnType<typeof buildApp> | undefined;
  let created = false;
  beforeAll(async () => {
    await admin.query(`CREATE SCHEMA ${schema}`); created = true;
    pool = new Pool({ ...localDatabase, options: `-c search_path=${schema}` });
    await initialize(pool);
    app = buildApp(new PostgresStore(pool));
  });
  afterAll(async () => {
    try { await app?.close(); await pool?.end(); if (created) await admin.query(`DROP SCHEMA ${schema} CASCADE`); }
    finally { await admin.end(); }
  });
  it('seeds eight rows and rejects anonymous reads', async () => {
    expect((await app!.inject('/api/db/items')).statusCode).toBe(401);
    const result = await app!.inject({ url: '/api/db/items', headers: reader });
    expect(result.statusCode).toBe(200); expect(result.json().items).toHaveLength(8);
  });
  it('enforces role and schema before writing', async () => {
    const request = { method: 'PATCH' as const, url: '/api/db/items/W-101', payload: { status: 'active', version: 1 } };
    expect((await app!.inject({ ...request, headers: reader })).statusCode).toBe(403);
    expect((await app!.inject({ ...request, headers: operator, payload: { status: 'bad', version: 1 } })).statusCode).toBe(400);
    expect((await app!.inject({ ...request, headers: operator, url: '/api/db/items/W-999' })).statusCode).toBe(404);
  });
  it('commits one concurrent update and one audit event, rejects the stale writer', async () => {
    const request = { method: 'PATCH' as const, url: '/api/db/items/W-101', headers: operator, payload: { status: 'active', version: 1 } };
    const results = await Promise.all([app!.inject(request), app!.inject(request)]);
    expect(results.map(r => r.statusCode).sort()).toEqual([200,409]);
    const audit = await app!.inject({ url: '/api/db/items/W-101/audit', headers: reader });
    expect(audit.json().events).toHaveLength(1);
    expect(audit.json().events[0]).toMatchObject({ old_status: 'resolved', new_status: 'active', version: 2 });
  });
  it('preserves changed state across reinitialization and a fresh pool', async () => {
    const fresh = new Pool({ ...localDatabase, options: `-c search_path=${schema}` });
    try {
      await initialize(fresh);
      const rows = await new PostgresStore(fresh).list();
      expect(rows.find(row => row.id === 'W-101')).toMatchObject({ status: 'active', version: 2 });
    } finally { await fresh.end(); }
  });
  it('rejects invalid database values independently of HTTP validation', async () => {
    await expect(pool!.query("UPDATE work_items SET hours=-1 WHERE id='W-101'")).rejects.toMatchObject({ code: '23514' });
  });
});
