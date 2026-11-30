# Development plan

Target: a small, polished, inspectable portfolio release. Time-box scope; do not represent unfinished work as complete.

| Package | Scope | Status |
| --- | --- | --- |
| GES-001 | Local bootstrap, React/TypeScript dashboard shell, build and test commands | Pending |
| GES-002 | Workflow engine and interactive data analysis | Pending |
| GES-003 | Fastify API, validation, authorization and diagnostics | Pending |
| GES-004 | PostgreSQL schema, persistence and integration tests | Pending |
| GES-005 | Provider-neutral AI interface and offline structured-output demonstration | Pending |
| GES-006 | Accessibility, error states, regression tests and visual polish | Pending |
| GES-007 | Public static preview, documentation, screenshots and release verification | Pending |

## Architecture

A pnpm workspace: apps/web (React + TypeScript + Vite), apps/api (Fastify + TypeScript), packages/core (pure typed domain functions). PostgreSQL via Docker Compose when the persistence package begins. Use Vitest for focused unit and integration coverage. The public static preview uses local adapters; the full-stack mode uses HTTP adapters. Keep both modes visibly distinct. No cloud CI is required for development.

## Acceptance

Each package must have a runnable local verification command, reviewed output, and a meaningful commit after acceptance. Do not claim a pass before evidence exists. The release must include at least three substantive working demonstrations, reproducible instructions, a limitations section and honest test evidence. Prefer completing fewer modules over superficial placeholders.

## Publication

Only fictional data, original demo source and approved non-confidential case studies. No credentials, private source or customer records. Do not publish a license until the owner chooses one. Do not claim real AI inference without a tested provider. Document AI-assisted implementation and actual human review accurately. Do not imply production security certification.

## Local conventions

Windows PowerShell, C:\Dev\GrimByte-Engineering-Showcase, diagnostics outside the repository at C:\Dev\GES-Diagnostics. Local tests before Git writes; keep main inspectable. No destructive resets, automatic deployment, or secret logging. Upload the newest diagnostic file after each package.
