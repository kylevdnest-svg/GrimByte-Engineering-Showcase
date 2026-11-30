# Local HTTP demonstration

Run `pnpm api` and `pnpm dev` in separate PowerShell terminals from the repository root. Open `http://127.0.0.1:4180/#api`. The Vite development server proxies `/api` to the loopback API on port 4181. The production static build does not send requests. Do not expose the local API publicly.

| Endpoint | Access | Behavior |
| --- | --- | --- |
| GET /api/health | Anonymous | Process health and explicit fixture persistence status |
| GET /api/items | Reader or operator | Optional team, status and search filters with a derived summary |
| POST /api/workflow/evaluate | Operator | Evaluate a known work item using the shared rule engine |

Example request: `POST /api/workflow/evaluate`, JSON body `{"itemId":"W-102","threshold":5}` and `Authorization: Bearer demo-operator`.

`demo-reader` and `demo-operator` are intentionally public fixture identities, not real credentials. The API enforces role permissions on the server but does not implement genuine identity verification, login, sessions, tenancy or production authentication. These three fixture endpoints do not change persistent data. Separate PostgreSQL and advisory endpoints are described in [DATABASE.md](DATABASE.md) and [INTELLIGENCE.md](INTELLIGENCE.md). Schema validation rejects unknown properties and wrong types. Errors carry a generated request ID; unexpected exception text is never returned. The request ID is a correlation mechanism, not persistent logging or an audit trail. The API has no live external dependencies.

`pnpm test` exercises actual Fastify request injection, including success, authentication and authorization boundaries, malformed input and response behavior. Local browser and process checks are required separately.
