import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app';

let app: ReturnType<typeof buildApp>;
const reader = { authorization: 'Bearer demo-reader' };
const operator = { authorization: 'Bearer demo-operator' };
const valid = { itemId: 'W-102', threshold: 5 };
beforeEach(() => { app = buildApp(); });
afterEach(async () => { await app.close(); });

describe('local API contract', () => {
  it('reports honest fixture health and a server-generated correlation ID', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health', headers: { 'x-request-id': 'untrusted' } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', mode: 'local-demo', persistence: 'in-memory-fixtures' });
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('requires an identity for protected reads', async () => {
    const response = await app.inject('/api/items');
    expect(response.statusCode).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(response.json().requestId).toBe(response.headers['x-request-id']);
  });
  it('rejects an unknown identity', async () => {
    expect((await app.inject({ url: '/api/items', headers: { authorization: 'Bearer unknown' } })).statusCode).toBe(401);
  });
  it('filters actual records and derives a matching summary', async () => {
    const response = await app.inject({ url: '/api/items?team=Platform&status=resolved', headers: reader });
    expect(response.statusCode).toBe(200);
    expect(response.json().items.map((item: { id: string }) => item.id)).toEqual(['W-101', 'W-107']);
    expect(response.json().summary).toMatchObject({ total: 2, hours: 6, completion: 100 });
  });
  it('permits the operator to read', async () => {
    expect((await app.inject({ url: '/api/items', headers: operator })).statusCode).toBe(200);
  });
  it('rejects unsupported query properties', async () => {
    expect((await app.inject({ url: '/api/items?extra=true', headers: reader })).statusCode).toBe(400);
  });
  it('rejects invalid team filters', async () => {
    expect((await app.inject({ url: '/api/items?team=Invalid', headers: reader })).statusCode).toBe(400);
  });
  it('denies readers access to operator operations', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: reader, payload: valid });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });
  it('runs the real domain engine for authorized operators', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: operator, payload: valid });
    expect(response.statusCode).toBe(200);
    expect(response.json().decision.priority).toBe('high');
    expect(response.json().trace.filter((row: { selected: boolean }) => row.selected)).toHaveLength(1);
  });
  it.each([0, 101, 1.5, '5'])('rejects invalid threshold %s without coercion', async threshold => {
    expect((await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: operator, payload: { ...valid, threshold } })).statusCode).toBe(400);
  });
  it('rejects unknown body properties instead of silently dropping them', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: operator, payload: { ...valid, role: 'operator' } })).statusCode).toBe(400);
  });
  it('rejects an unknown item', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: operator, payload: { ...valid, itemId: 'W-999' } })).statusCode).toBe(404);
  });
  it('returns a sanitized malformed JSON error', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: { ...operator, 'content-type': 'application/json' }, payload: '{' });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toEqual({ code: 'INVALID_REQUEST', message: 'Request does not satisfy the API contract.' });
  });
  it('rejects oversized payloads', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/workflow/evaluate', headers: operator, payload: { ...valid, extra: 'x'.repeat(5000) } });
    expect(response.statusCode).toBe(413);
  });
  it('returns structured not-found errors', async () => {
    const response = await app.inject('/api/no-such-route');
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('NOT_FOUND');
  });
});
