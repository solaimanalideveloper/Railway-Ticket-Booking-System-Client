# AGENTS.md — RailwayX

Root engineering guidance for AI agents and contributors. Product scope, business rules, and unresolved decisions live in `docs/PROJECT.md`.

## 0. Source of truth

Where to look (read only what the task needs, never whole files):
- Demo v0 scope (30 IDs): docs/PROJECT.md §5.1
- Roles and permissions: docs/requirements/SRS.md §2.2
- Constraints C-01..C-25: SRS §3
- Exceptional scenarios EX-01..EX-09: SRS §6
- Domain, invariants, state machines: docs/DOMAIN.md
- Collections, indexes, seat storage: docs/DATABASE.md
- Components, deployment, boundaries: docs/ARCHITECTURE.md
- API contract: docs/API.md (human summary). docs/openapi.yaml is
  large: use grep for the one path you need, never read it whole.
- Security, threat model, and test strategy: docs/QUALITY.md
- Past decisions: docs/adr/ (read only the ADR that matches the task)
Source of truth order on conflict: PROJECT.md > SRS.md > DOMAIN.md >
DATABASE.md/ARCHITECTURE.md/API.md > AGENTS.md. Stop and ask.

- Never invent business rules, architecture, endpoints, schema, roles, or policies.
- Never expose or commit secrets.

## 1. Stack

- **Monorepo:** npm workspaces
- **Web:** Next.js + TypeScript
- **API:** Express + TypeScript, REST
- **Database:** MongoDB
- **ODM:** Mongoose
- **Shared package:** `packages/shared` for types, schemas, constants, and pure utilities
- **Auth:** BetterAuth. The MongoDB adapter's persistence is verified in `docs/DATABASE.md` §2.1; cookie sessions and CSRF behavior remain [ASSUMPTION: verify against official docs before implementation].

Do not add a framework, database, ODM, queue, cache, auth provider, payment provider, or deployment platform without an approved decision.

## 2. Layout

```text
apps/
  web/                      Next.js application
  api/
    src/
      routes/
      services/
      middleware/
      lib/
    db/
      models/
      seed.ts
packages/
  shared/
    src/
docs/
```

- The Express API owns database access through Mongoose.
- The web app never connects to MongoDB; it calls the REST API.
- No cross-app imports except through `packages/shared`.
- Keep route handlers thin; put domain logic in API services. Keep UI presentational.
- Follow existing patterns. Deployment topology is unresolved.

## 3. Demo v0 constraints

- Sandbox payments only; no real money. A sandbox-only guard must block live credentials and live mode.
- Every ticket, QR, and confirmation shows exactly "DEMO – NOT VALID FOR TRAVEL".
- Payments, inventory, and ticket generation sit behind interfaces (`PaymentProvider` and equivalents).
- BDT only. Display Asia/Dhaka (UTC+6); store UTC.
- The payment idempotency key is the PSP transaction ID. A late success becomes `paid_after_expiry`, requires Admin review, and triggers no automatic refund.
- Staff cannot create or amend bookings.

## 4. TypeScript and naming

- Use TypeScript strict mode and explicit types at module and API boundaries. Avoid `any`; if unavoidable, narrow it and document why.
- Follow ESLint and Prettier. Do not disable rules without a documented reason. Prefer small functions, early returns, and no dead or commented-out code.
- Files and folders `kebab-case`; React components `PascalCase`; functions and variables `camelCase`; types, interfaces, and enums `PascalCase`; environment variables `SCREAMING_SNAKE_CASE`; Mongoose models `PascalCase`; document fields `camelCase`.
- REST routes: plural nouns, resource-oriented, no verbs. Tests `*.test.ts`; E2E in `e2e/`.
- Branches: `feat/<desc>`, `fix/<desc>`, `chore/<desc>`, `docs/<desc>`.

## 5. API development

- Use REST with standard HTTP methods and status codes, follow the approved contract in `docs/`, and validate request bodies, params, and query strings at the boundary. Reject unknown or invalid fields.
- Authenticate and authorize before business logic. Never trust client-supplied user IDs, prices, roles, ownership, or seat status.
- Paginate collections with stable ordering. Use an explicit CORS allowlist and rate-limit sensitive endpoints.

## 6. Database and money

- Mongoose is the only database access layer. Avoid raw MongoDB queries; never build queries by string concatenation or accept unsanitized operators or `$where`.
- Seat integrity uses a unique index plus atomic conditional updates. Do not assume SQL-style constraints.
- Multi-document transactions require a replica set; local development and deployment must provide one.
- Do not rely on MongoDB TTL indexes for seat release. Check hold `expires_at` at read/write time; a sweeper is cleanup only.
- Money is stored as integer minor units (paisa). Never use floating point. Store timestamps in UTC and serialize as ISO-8601 at boundaries.
- Review and document every index and schema change.
- Seed and development data live in `apps/api/db/seed.ts`; never use production data.

## 7. Authentication and errors

- Roles are `passenger`, `staff`, and `admin`. Do not add roles without approval.
- Only endpoints explicitly defined as public may be unauthenticated. Authorize server-side and deny by default.
- Staff access is scoped to owned resources. Admin routes require the admin role.
- Auth uses BetterAuth with server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions (7-day lifetime [ASSUMPTION]) and CSRF protection on state-changing requests.
- Password reset and password change revoke all sessions. Hashing must be argon2id, scrypt or bcrypt; web and API share a parent domain or are proxied so cookies work.
- Never log credentials, tokens, OTPs, session values, full phone numbers, or payment payloads.
- Rate-limit login, registration, OTP, and password-reset endpoints. Handle async errors centrally and map domain errors to status codes.
- Return safe client messages with a correlation ID. No empty catch blocks and no silent failures.

## 8. Testing

- Unit tests cover domain logic and pure utilities.
- Integration tests cover API routes against a real MongoDB test database on a replica set.
- End-to-end tests cover critical flows: search, booking, payment, confirmation, and email.
- Regression coverage is mandatory for seat concurrency, payment-webhook idempotency, and authorization isolation.
- Mock payment, email, and SMS providers in unit/integration tests; use sandbox environments for E2E runs.
- Add a regression test for every bug fix.
- Run the approved lint, type-check, and test commands before completing work. If scripts are missing, document the gap and ask; do not claim verification.

## 9. Security and delivery

- Secrets come from environment variables only. Commit `.env.example` placeholders; never `.env` files, credentials, keys, or local databases. Apply security headers, HTTPS, and an explicit CORS allowlist.
- Verify payment webhook signatures, process idempotently, and verify amount, currency, and status server-side.
- Follow least privilege for database, provider, and admin access.
- Before adding or upgrading a dependency, check official docs and advisories, pin versions, and get approval when required.
- Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`). Keep pull requests small and single-purpose.
- Never force-push protected branches. A PR is ready only when lint, type-check, and tests pass, docs are updated, index and schema changes are reviewed, and there are no unrelated changes.
- Update documentation in the same PR as behavior, API, schema, or config changes. Record architectural decisions as ADRs in `docs/adr/`.
- Update `.env.example` when configuration changes. Note the version or date checked for external guidance.
