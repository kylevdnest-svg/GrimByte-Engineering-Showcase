# PostgreSQL demonstration

Dedicated local fixture database: Docker Compose project `ges-showcase`, loopback port 15481, database `ges_showcase`. Public fixture credentials are intentionally local-only; never deploy them. No existing commercial database is needed.

```powershell
docker compose -p ges-showcase -f compose.showcase.yml up -d --wait
pnpm db:init
$env:GES_DATABASE = '1'
pnpm api
```

In another terminal run `pnpm dev` and navigate to Database & persistence. The database is optional for the other modules. The static site does not claim to run SQL. To stop this demo: `docker compose -p ges-showcase -f compose.showcase.yml stop` (volume retained).

Reader and operator fixture identities can read `/api/db/items` and `/api/db/items/:id/audit`. Only operators can PATCH `/api/db/items/:id` with `{ "status": "active", "version": 1 }`. Updates (including same-status writes) increment the version and append an audit record atomically. Conflicting writers receive 409. This is a local teaching demonstration, not production authentication or immutable compliance logging.

`pnpm db:init` is idempotent and preserves existing rows. The initial schema is not a general migration framework. Real integration tests create a uniquely named test schema in the dedicated database and remove only that schema. Enable them in PowerShell with `$env:GES_DB_TEST = '1'` before `pnpm test`; unset afterwards. Ordinary tests run without Docker.
