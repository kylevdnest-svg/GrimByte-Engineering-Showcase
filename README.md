# GrimByte Engineering Showcase

A full-stack engineering portfolio from GrimByte Systems: five connected demonstrations, one typed domain model, and a reproducible local development environment. All records are fictional.

**Version 0.1.0** · React · TypeScript · Fastify · PostgreSQL · Vitest · Playwright

## Explore

| Demonstration | Engineering capability | Browser preview |
| --- | --- | --- |
| Data dashboard | Filtering, derived metrics, responsive tables | Interactive |
| Workflow engine | Deterministic precedence, validation, decision traces | Interactive |
| API and access control | HTTP contracts, role checks, correlation IDs | Contract preview; real HTTP locally |
| Database and persistence | SQL constraints, transactions, version conflicts, audit records | Architecture preview; real PostgreSQL locally |
| AI integration architecture | Provider abstraction, structured output validation, evidence references | Interactive offline fixture; no LLM inference |

The static build lives in `docs/` for GitHub Pages. Once Pages is enabled, the [browser preview](https://kylevdnest-svg.github.io/GrimByte-Engineering-Showcase/) will be available without installation. It makes no live API or database calls.

## Screenshots

![Engineering dashboard in the static browser preview](docs/screenshots/desktop-dashboard.png)

[Mobile layout](docs/screenshots/mobile-dashboard.png) · [Workflow engine](docs/screenshots/workflow.png) · [Local HTTP playground](docs/screenshots/api.png) · [Local PostgreSQL playground](docs/screenshots/database.png) · [Offline advisory](docs/screenshots/intelligence.png)

Captured during local automated browser verification on 30 November 2026. The HTTP and database screenshots show local full-stack mode, not hosted services.

## Run locally (Windows PowerShell)

Prerequisites: Git, Node.js (verified with 25.9.0), pnpm (verified with 11.19.0), Docker Desktop for real database tests, and Chromium for browser tests.

```powershell
git clone https://github.com/kylevdnest-svg/GrimByte-Engineering-Showcase.git
cd GrimByte-Engineering-Showcase
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://127.0.0.1:4180`. To enable real HTTP and database operations, run in a second terminal from the repository root:

```powershell
docker compose -p ges-showcase -f compose.showcase.yml up -d --wait
pnpm db:init
$env:GES_DATABASE = '1'
pnpm api
```

The API listens only on `127.0.0.1:4181`; Vite proxies local API requests. `pnpm api` without the database flag supports fixture endpoints. Stop the database with `docker compose -p ges-showcase -f compose.showcase.yml stop` (preserves data).

## Architecture

```mermaid
flowchart LR
    Web[React browser] --> Core[Shared TypeScript core]
    Web -->|Local dev only| API[Fastify HTTP API]
    API --> Core
    API --> Store[PostgreSQL store]
    Core --> Provider[Offline advisory provider]
```

- `apps/web`: dashboard and interactive labs; production build is static.
- `apps/api`: request validation, authorization, safe error responses, SQL store and HTTP tests.
- `packages/core`: independent domain functions, workflow rules and advisory contracts.
- `scripts`: browser verification and release preview checks.

## Verification

GES-007 release verification recorded on 30 November 2026: **62 automated tests passed** (including six real PostgreSQL tests), **11 browser checks passed**, TypeScript and production build passed. The sampled static desktop axe audit reported no violations. This is not a comprehensive accessibility assessment. The release also passed a local project-subpath smoke check. Hosted availability is not implied by local tests.

```powershell
pnpm typecheck
$env:GES_DB_TEST = '1' # requires initialized dedicated DB
pnpm test
Remove-Item Env:GES_DB_TEST
pnpm build
pnpm exec playwright install chromium
$env:GES_BROWSER_EVIDENCE = 'C:\Dev\GES-BrowserEvidence'
pnpm test:browser
```

## Engineering documentation

[Architecture and trade-offs](docs/ARCHITECTURE.md) · [HTTP API](docs/API.md) · [Database](docs/DATABASE.md) · [Advisory provider](docs/INTELLIGENCE.md) · [Verification](docs/VERIFICATION.md)

## Boundaries and authorship

This is a portfolio demonstration, not a production service. Public fixture identities are not real authentication. The local database credentials are deliberately non-secret and loopback-only. No customer information or proprietary client source is included. The advisory provider is deterministic, not a live generative AI model. The implementation was developed with AI assistance using a locally executed verification workflow; claims are limited to observed test results. No production security or accessibility certification is claimed.
