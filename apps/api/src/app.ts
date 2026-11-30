import Fastify from 'fastify';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { filterItems, sampleItems, summarize, runWorkflow, requestAdvice, offlineProvider, AdviceError } from '@ges/core';
import type { Team, Status, AdviceProvider } from '@ges/core';
import type { ItemStore } from './db';
import { randomUUID } from 'node:crypto';

type Role = 'reader' | 'operator';
type ItemQuery = { team?: Team | 'all'; status?: Status | 'all'; search?: string };
type WorkflowInput = { itemId: string; threshold: number };

function roleOf(request: FastifyRequest): Role | undefined {
  // Public demonstration identities only; never use these as production credentials.
  switch (request.headers.authorization) {
    case 'Bearer demo-reader': return 'reader';
    case 'Bearer demo-operator': return 'operator';
    default: return undefined;
  }
}

function failure(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.code(status).send({ error: { code, message }, requestId: reply.request.id });
}

function requireRole(required: Role) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const role = roleOf(request);
    if (!role) {
      reply.header('WWW-Authenticate', 'Bearer');
      return failure(reply, 401, 'UNAUTHENTICATED', 'A demonstration identity is required.');
    }
    if (required === 'operator' && role !== 'operator') {
      return failure(reply, 403, 'FORBIDDEN', 'This operation requires the operator role.');
    }
  };
}

export function buildApp(store?: ItemStore, adviceProvider: AdviceProvider = offlineProvider) {
  const app = Fastify({
    logger: false,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    bodyLimit: 4096,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
    reply.header('cache-control', 'no-store');
    reply.header('x-content-type-options', 'nosniff');
  });

  app.setErrorHandler((error, request, reply) => {
    const status = error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : undefined;
    if (status === 413) return failure(reply, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the demonstration limit.');
    if (status === 415) return failure(reply, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Use a supported content type.');
    if (status && status >= 400 && status < 500) {
      return failure(reply, status, 'INVALID_REQUEST', 'Request does not satisfy the API contract.');
    }
    // Do not return exception messages, stack traces or request contents to callers.
    return failure(reply, 500, 'INTERNAL_ERROR', 'The request could not be completed.');
  });
  app.setNotFoundHandler((_request, reply) => failure(reply, 404, 'NOT_FOUND', 'Route not found.'));

  app.get('/api/health', async () => ({ status: 'ok', mode: 'local-demo', persistence: 'in-memory-fixtures' }));

  app.get<{ Querystring: ItemQuery }>('/api/items', {
    onRequest: requireRole('reader'),
    schema: { querystring: { type: 'object', additionalProperties: false, properties: {
      team: { type: 'string', enum: ['all', 'Platform', 'Operations', 'Product'] },
      status: { type: 'string', enum: ['all', 'resolved', 'active', 'queued'] },
      search: { type: 'string', maxLength: 100 },
    } } },
  }, async (request) => {
    const { team = 'all', status = 'all', search = '' } = request.query;
    const items = filterItems(sampleItems, team, status, search);
    return { items, summary: summarize(items) };
  });

  app.post<{ Body: WorkflowInput }>('/api/workflow/evaluate', {
    onRequest: requireRole('operator'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['itemId', 'threshold'], properties: {
      itemId: { type: 'string', pattern: '^W-[0-9]{3}$' },
      threshold: { type: 'integer', minimum: 1, maximum: 100 },
    } } },
  }, async (request, reply) => {
    const item = sampleItems.find(record => record.id === request.body.itemId);
    if (!item) return failure(reply, 404, 'ITEM_NOT_FOUND', 'Work item not found.');
    return runWorkflow(item, request.body.threshold);
  });

  app.post<{ Body: WorkflowInput }>('/api/intelligence/suggest', {
    onRequest: requireRole('operator'),
    schema: { body: { type: 'object', additionalProperties: false, required: ['itemId', 'threshold'], properties: {
      itemId: { type: 'string', pattern: '^W-[0-9]{3}$' }, threshold: { type: 'integer', minimum: 1, maximum: 100 },
    } } },
  }, async (request, reply) => {
    const item = sampleItems.find(record => record.id === request.body.itemId);
    if (!item) return failure(reply, 404, 'ITEM_NOT_FOUND', 'Work item not found.');
    try { return await requestAdvice({ item, threshold: request.body.threshold }, adviceProvider); }
    catch (error) {
      if (error instanceof AdviceError) return failure(reply, error.code === 'INVALID_INPUT' ? 400 : 502, error.code, 'Advisory result unavailable.');
      throw error;
    }
  });

  const itemParams = { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string', pattern: '^W-[0-9]{3}$' } } };
  app.get('/api/db/items', { onRequest: requireRole('reader') }, async (_request, reply) => {
    if (!store) return failure(reply, 503, 'DATABASE_DISABLED', 'Start the local API in database mode.');
    return { persistence: 'postgresql', items: await store.list() };
  });
  app.get<{ Params: { id: string } }>('/api/db/items/:id/audit', { onRequest: requireRole('reader'), schema: { params: itemParams } }, async (request, reply) => {
    if (!store) return failure(reply, 503, 'DATABASE_DISABLED', 'Start the local API in database mode.');
    return { events: await store.history(request.params.id) };
  });
  app.patch<{ Params: { id: string }; Body: { status: Status; version: number } }>('/api/db/items/:id', {
    onRequest: requireRole('operator'),
    schema: { params: itemParams, body: { type: 'object', additionalProperties: false, required: ['status','version'], properties: {
      status: { type: 'string', enum: ['resolved','active','queued'] }, version: { type: 'integer', minimum: 1, maximum: 2147483646 },
    } } },
  }, async (request, reply) => {
    if (!store) return failure(reply, 503, 'DATABASE_DISABLED', 'Start the local API in database mode.');
    const result = await store.change(request.params.id, request.body.status, request.body.version);
    if (result.kind === 'missing') return failure(reply, 404, 'ITEM_NOT_FOUND', 'Work item not found.');
    if (result.kind === 'conflict') return reply.code(409).send({ error: { code: 'VERSION_CONFLICT', message: 'Reload the item before retrying.' }, currentVersion: result.currentVersion, requestId: request.id });
    return { item: result.item };
  });
  return app;
}
