# Architecture and trade-offs

## Shared domain logic

`packages/core/src/index.ts` and `workflow.ts` keep deterministic calculations independent of React and Fastify. Both layers can reuse the same rule ordering; runtime validation is still necessary at the HTTP boundary. First matching rule wins, while the trace records other evaluated conditions.

## HTTP boundary

`apps/api/src/app.ts` defines request schemas and server-side role checks. Public fixture tokens intentionally demonstrate authorization, not identity verification. Unknown errors are replaced with generic responses and server-generated request IDs. The API is local-only; production deployment would require genuine identity, rate limits, operational monitoring, and secrets management.

## Persistence

`apps/api/src/db.ts` uses parameterized SQL, row locks and version checks. Status changes and audit inserts share a transaction so partial updates cannot escape. Initialization uses an advisory transaction lock and idempotent inserts. The demo audit table is not tamper-proof; the schema is not a general-purpose migration framework.

## Advisory boundary

`packages/core/src/intelligence.ts` accepts an interchangeable provider and validates unknown output against a bounded contract. The supplied deterministic provider lets tests exercise failure cases without network costs. A real provider requires separate transport, credential handling, privacy controls and evaluation. Suggestions never execute changes.

## Distribution

Relative asset paths support a GitHub Pages project subpath. The public build has no backend; real HTTP and database interactions are demonstrated locally. Browser tests cover both modes and record evidence outside the source tree.
