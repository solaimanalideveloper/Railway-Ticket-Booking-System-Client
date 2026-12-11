# AGENTS.md — RailwayX

Root guidance for AI agents and contributors. This file defines engineering standards only. Product scope, business rules, and unresolved decisions live in `docs/PROJECT.md`.

## 0. Source of Truth

- `docs/PROJECT.md` is the approved product requirements document.
- Approved documentation in `docs/` overrides this file. If they conflict, stop and ask.
- Never invent business rules, architecture, endpoints, schema, roles, or policies. Propose a documented decision instead.
- Verify current official documentation before using or upgrading external libraries, payment integrations, SMS/email providers, or platform APIs.
- Never expose or commit secrets.

## 1. Project Overview and Technology Stack

RailwayX is an independent railway booking platform. It is not an official railway system and assumes no official railway API integration.

Approved stack:

- **Monorepo:** pnpm workspaces
- **Web:** Next.js + TypeScript
- **API:** Express + TypeScript, REST
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Shared package:** `packages/shared` for types, schemas, constants, and pure utilities

Do not add a framework, database, ORM, queue, cache, auth provider, payment provider, or deployment platform without an approved decision.

## 2. Architecture and Folder Structure Rules

Default layout:

```text
apps/
  web/                      Next.js application
  api/
    src/
      routes/
      services/
      middleware/
      lib/
    prisma/
      schema.prisma
      migrations/
      seed.ts
packages/
  shared/
    src/
docs/
```

Rules:

- The Express API owns database access through Prisma.
- The web app must not connect to PostgreSQL directly; it calls the REST API.
- No cross-app imports except through `packages/shared`.
- Keep route handlers thin. Put domain logic in API services.
- Keep UI presentational; do not embed business rules in components.
- Follow existing patterns before introducing new ones.
- Deployment topology is unresolved. Do not assume a host or runtime; follow the approved infrastructure decision.

## 3. TypeScript Coding Standards

- Use TypeScript strict mode.
- Avoid `any`. If unavoidable, narrow it and document why.
- Use explicit types at module and API boundaries.
- Follow the configured ESLint and Prettier rules. Do not disable rules without a documented reason.
- Prefer small, focused functions and early returns.
- Reuse existing types and utilities; do not duplicate logic.
- Keep client-side code minimal and follow the existing Next.js rendering model.
- Do not leave dead code, commented-out code, or unrelated refactors.

## 4. Naming Conventions

- Files and folders: `kebab-case`.
- React components: `PascalCase`; file names may be `kebab-case`.
- Functions and variables: `camelCase`.
- Types, interfaces, and enums: `PascalCase`.
- Environment variables: `SCREAMING_SNAKE_CASE`.
- Prisma models: `PascalCase`; fields: `camelCase`; map tables and columns to `snake_case`.
- REST routes: plural nouns, resource-oriented, no verbs in URLs.
- Tests: `*.test.ts`; end-to-end tests live in `e2e/`.
- Branches: `feat/<short-desc>`, `fix/<short-desc>`, `chore/<short-desc>`, `docs/<short-desc>`.

## 5. API Development Standards

- Use REST with standard HTTP methods and status codes.
- Follow the approved contract in `docs/`. Do not add or change endpoints without approval.
- Validate request bodies, params, and query strings at the boundary. Reject unknown or invalid fields.
- Authenticate and authorize before business logic.
- Never trust client-supplied prices, roles, ownership, or seat status.
- Use one consistent response envelope and error shape across the API. Document it.
- Make booking and payment mutations idempotent. Verify payment webhook signatures.
- Paginate collections and use stable ordering.
- Keep handlers thin; put business rules in services.
- Use an explicit CORS allowlist and rate-limit sensitive endpoints.
- Document every API change in the same pull request.

## 6. Database and Migration Rules

- Prisma is the only database access layer.
- Raw SQL is allowed only when necessary, reviewed, and parameterized.
- Use Prisma Migrate. Never edit an applied migration. Never use `db push` against production.
- Every schema change requires a migration, review, and matching documentation update.
- Use a transaction for multi-step writes, especially booking, seat hold, and payment confirmation.
- Enforce integrity in the database with foreign keys, unique constraints, check constraints, and indexes.
- Seat availability and booking must be enforced by database constraints and transactional locking, never by in-memory state.
- Never use floating point for money. Use the approved integer-minor-unit or decimal representation.
- Store timestamps in UTC; serialize as ISO-8601 at boundaries.
- Select only required fields and avoid N+1 queries.
- Seed and development data belong in approved seed files. Never use production data in tests or development.

## 7. Authentication and Authorization Requirements

- Roles are `passenger`, `staff`, and `admin`. Do not add roles without approval.
- Only endpoints explicitly defined as public may be unauthenticated.
- Authorize server-side on every request. Deny by default.
- Staff access is scoped to owned resources. Admin routes require the admin role.
- Never trust a client-provided user ID, role, or ownership claim.
- Follow the approved session/token design. For cookie-based auth, use `httpOnly`, `secure`, and appropriate `sameSite` settings, plus CSRF protection for mutations.
- Hash passwords with the approved algorithm. Never log credentials, tokens, OTPs, or session values.
- Follow approved email-verification, phone-OTP, and password-reset flows.
- Rate-limit login, registration, OTP, and password-reset endpoints.

## 8. Error Handling and Validation Standards

- Validate and sanitize all external input at the boundary.
- Rely on Prisma parameterization. Never build SQL with string concatenation.
- Handle async errors centrally. Map domain errors to appropriate HTTP status codes.
- Return safe client messages; log internal details with a correlation ID.
- Do not use empty catch blocks or silently swallow failures.
- Never log secrets, tokens, passwords, OTPs, full phone numbers, or other unnecessary PII.
- Verify payment amount, currency, and status server-side.
- Process payment webhooks idempotently and reject invalid signatures.

## 9. Testing Requirements

- Unit tests cover domain logic and pure utilities.
- Integration tests cover API routes with a real PostgreSQL test database.
- End-to-end tests cover critical flows: search, booking, payment, confirmation, and email.
- Required regression coverage includes seat concurrency, payment-webhook idempotency, and authorization isolation.
- Use an isolated test database with migrations applied. Never run tests against production.
- Mock external payment, email, and SMS providers in unit/integration tests; use sandbox environments for end-to-end runs.
- Add a regression test for every bug fix.
- After relevant changes, run the approved lint, type-check, and test commands before completing the task. If scripts are missing, document the gap and ask; do not claim verification.
- Prioritize critical-path coverage over coverage percentages.

## 10. Security Requirements

- Secrets come from environment variables only. Commit `.env.example` with placeholders, never real secrets.
- Never commit `.env` files, credentials, tokens, private keys, or local databases.
- Validate input and rely on Prisma parameterization; never concatenate SQL.
- Apply security headers, HTTPS, and an explicit CORS allowlist.
- Never log secrets, tokens, passwords, OTPs, PII, or full payment payloads.
- Verify payment webhook signatures and process webhooks idempotently.
- Verify payment amount, currency, and status server-side.
- Follow least privilege for database, provider, and admin access.
- Before adding or upgrading a dependency, check official documentation and advisories, pin versions, and get approval when required.
- If NID or other sensitive identity data is added later, follow the approved privacy, encryption, access, and retention rules.

## 11. Documentation Requirements

- `docs/PROJECT.md` is the source of truth for product scope, requirements, scope boundaries, assumptions, and unresolved decisions.
- Update documentation in the same pull request as the behavior, API, schema, or configuration change.
- Record irreversible or architectural decisions as ADRs in `docs/adr/`.
- Keep this file short. Link to detailed docs instead of duplicating them.
- Update `.env.example` whenever configuration changes.
- Verify external integration guidance against current official documentation and note the version or date checked.
- If documentation is missing or contradictory, stop and ask rather than inventing a rule.

## 12. Git Commit Conventions

- Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- Keep pull requests small, focused, and limited to one concern. Link the related issue.
- Never commit secrets, `.env` files, build output, `node_modules`, logs, or local databases.
- Do not rewrite shared history or force-push protected branches.
- A pull request is ready only when lint, type-check, and tests pass; docs are updated; migrations are reviewed; and there are no unrelated changes.

## 13. Working Agreements

- Read only the project documents and files relevant to the task.
- Use targeted search instead of re-reading the whole repository.
- Never repeat existing documentation; reference the file path instead.
- Prefer minimal, focused diffs and avoid code duplication.
- Do not generate unrelated files.
- Reuse existing patterns and utilities before adding new ones.
- Keep responses concise: summarize what changed and how it was verified.
- Ask when requirements are ambiguous; do not invent business rules or architecture.
