# AGENTS.md - RailwayX

## Source of Truth

- Read only the documentation relevant to the current task, not whole documents.
- Precedence: `docs/PROJECT.md` > `docs/requirements/SRS.md` > `docs/DOMAIN.md` >
  `docs/DATABASE.md` / `docs/ARCHITECTURE.md` / `docs/API.md` / `docs/openapi.yaml` >
  this file.
- Consult a matching ADR in `docs/adr/` before changing an approved architecture or
  integration decision.
- Never invent business rules, API endpoints, schemas, roles, policies, architecture,
  or unresolved requirements. If the repository does not answer a question, stop and
  ask rather than assuming.
- Never expose, log, or commit secrets or sensitive data.

## Project and Structure

- npm workspaces monorepo: Next.js + TypeScript web app, Express + TypeScript REST API,
  MongoDB with Mongoose, and `packages/shared`.
- Layout:
  - `apps/web/`: Next.js UI and presentation.
  - `apps/api/src/`: routes, domain/services, middleware, and libraries.
  - `apps/api/db/models/`: Mongoose models.
  - `packages/shared/src/`: shared types, schemas, constants, and pure utilities.
  - `docs/`: requirements and approved project documentation.
- Keep changes minimal and scoped. Reuse existing patterns and do not add application
  frameworks, databases, queues, providers, or deployment platforms without approval.

## Frontend/Backend Boundaries

- The Express API owns domain rules, authentication and authorization, validation,
  provider callbacks, business workflows, and MongoDB access.
- The web app calls the REST API. It must not connect to MongoDB, import API internals,
  calculate authoritative fares, decide availability, or replace server authorization.
- Route handlers stay thin; domain logic belongs in API services. UI components stay
  presentational. Cross-app imports are allowed only through `packages/shared`.

## TypeScript and Naming

- Use strict TypeScript and explicit types at module and API boundaries.
- Avoid `any`; if unavoidable, narrow it and document why.
- Follow ESLint and Prettier; do not disable checks without a documented reason.
- Use kebab-case for files and folders, PascalCase for components and types,
  camelCase for functions and fields, and SCREAMING_SNAKE_CASE for environment variables.
- Use REST resource routes with standard methods and status codes.
- Prefer small functions, early returns, and no dead or commented-out code.

## API and Database Rules

- Follow the approved contract in `docs/API.md` and `docs/openapi.yaml`.
- Validate all request bodies, parameters, and query strings at the API boundary;
  reject unknown or invalid fields.
- Authenticate and authorize before business logic. Never trust client IDs, roles,
  prices, ownership, or seat status.
- Use Mongoose for database access; do not use raw MongoDB queries, unsanitized operators,
  or `$where`.
- For seat inventory, use the documented unique index and atomic conditional updates.
  Check hold expiry at read/write time; TTL or cleanup alone cannot release seats.
- Use integer paisa for BDT money, UTC for timestamps, and ISO-8601 at boundaries.
- Review and document every schema or index change. Keep test/development seed data
  separate from production data.

## Security and Validation

- Deny by default. Roles are passenger, staff, and admin; only documented resources
  and public endpoints may be unauthenticated.
- Never accept client-supplied roles or authorities. Preserve server-side ownership and
  authorization checks.
- Secrets come only from environment variables. Keep `.env.example` placeholders,
  never credential or secret values, and keep `.env` files uncommitted.
- Use secure HTTP-only session cookies and CSRF protection for state-changing requests
  where applicable. Never log credentials, tokens, OTPs, session values, or payment payloads.
- Validate webhook signatures, provider status, amount, and currency server-side.
  Sandbox payments must never accept live credentials or live mode.
- Apply explicit CORS rules, rate limiting to sensitive endpoints, safe client errors,
  correlation IDs, and centralized async error handling.

## Testing and Git

- Run the smallest relevant lint, typecheck, and test command after a change.
- Root commands: `npm run lint`, `npm run typecheck`, and `npm run test`.
- Add focused regression coverage for bug fixes and preserve coverage for seat
  concurrency, webhook idempotency, authorization isolation, and booking/payment flows.
- Verify before completion and report exactly what ran and what passed or could not run.
  Do not claim success without evidence.
- Use Conventional Commit prefixes and normal scoped branches/PRs. Do not force-push
  protected branches.

## Documentation Maintenance

- Update directly related documentation in the same change for behavior, API, schema,
  configuration, or architecture changes.
- Update `.env.example` for configuration changes and record ADRs for architectural
  decisions. Update OpenAPI and API documentation when the REST contract changes.
