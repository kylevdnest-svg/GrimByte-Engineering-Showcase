# Verification

Run `pnpm verify` for type checking, unit/HTTP tests and the production browser build. With the dedicated PostgreSQL container running, set `GES_DB_TEST=1` before `pnpm test` to include isolated real database tests (see DATABASE.md).

The automated browser harness launches its own loopback-only API, development server and production preview on ports 4181, 4180 and 4182. It refuses occupied ports and does not stop other applications. The database must be initialized first. Install Chromium once with `pnpm exec playwright install chromium`, then set `GES_BROWSER_EVIDENCE` to an absolute directory outside the repository and run `pnpm test:browser`. Evidence includes desktop/mobile screenshots, module screenshots, server logs and a WCAG-tagged axe audit. The browser test only reads the demo database; isolated integration tests cover writes and conflicts. Automated accessibility checks are not certification or a substitute for human review.

The production preview is deliberately static. Only local development mode sends real API requests. No manual preview is required to run the harness.
