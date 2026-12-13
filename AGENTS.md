# AGENTS.md - RailwayX

Root engineering guidance for AI agents and contributors. Product scope and
business rules live in `docs/PROJECT.md`.

## 1. Source of Truth

Read only the documentation relevant to the current task, never whole documents.

- Demo v0 scope: `docs/PROJECT.md` section 5.1
- Roles and permissions: `docs/requirements/SRS.md` section 2.2
- Constraints: `docs/requirements/SRS.md` section 3
- Exceptional scenarios: `docs/requirements/SRS.md` section 6
- Domain entities and state machines: `docs/DOMAIN.md`
- Collections and indexes: `docs/DATABASE.md`
- Components and boundaries: `docs/ARCHITECTURE.md`
- API summary: `docs/API.md`
- OpenAPI: `docs/openapi.yaml`; search only the required path
- Security and test strategy: `docs/QUALITY.md`
- Architecture decisions: matching file in `docs/adr/`

Source precedence:

`docs/PROJECT.md > docs/requirements/SRS.md > docs/DOMAIN.md >
docs/DATABASE.md / docs/ARCHITECTURE.md / docs/API.md / docs/QUALITY.md >
AGENTS.md`

- Stop and ask when documents conflict or a requirement is unresolved.
- Never invent business rules, architecture, endpoints, schemas, roles,
  policies, or unresolved requirements.
- Never expose, log, or commit secrets or sensitive data.

## 2. Project Stack

- npm workspace monorepo
- Next.js App Router + TypeScript web app
- Express 5 + TypeScript REST API
- MongoDB + Mongoose
- BetterAuth
- `packages/shared` for types, schemas, constants, and pure utilities

Repository layout:

```text
apps/
  web/
    src/app/
    public/
  api/
    src/
      routes/
      services/
      middleware/
      lib/
    db/
      models/
    test/
packages/
  shared/
    src/
docs/
```

Do not add frameworks, databases, ORMs, queues, caches, auth providers,
payment providers, or deployment platforms without an approved ADR or
documented decision.

## 3. Frontend and Backend Boundaries

- The Express API owns domain rules, authentication, authorization,
  validation, provider callbacks, persistence, and database access.
- The Next.js app owns rendering and presentation state.
- The web app calls the REST API. It must not connect to MongoDB or import
  API internals.
- The web app must not calculate authoritative fares, decide seat
  availability, supply trusted user IDs or roles, or enforce authorization.
- Route handlers stay thin. Domain workflows belong in API services.
- UI components stay presentational.
- Cross-app imports are allowed only through `packages/shared`.

## 4. TypeScript and Naming

- Use strict TypeScript and explicit types at module and API boundaries.
- Avoid `any`; if unavoidable, narrow it and document why.
- Follow existing ESLint and Prettier configuration.
- Do not disable lint, type, or build checks without a documented reason.
- Prefer small functions, early returns, and no dead or commented-out code.
- Files and folders: `kebab-case`
- React components: `PascalCase`
- Functions, variables, and fields: `camelCase`
- Types, interfaces, and enums: `PascalCase`
- Mongoose models: `PascalCase`
- Environment variables: `SCREAMING_SNAKE_CASE`
- Tests: `*.test.ts`
- REST routes use plural resource names and standard HTTP methods.
- Branch names: `feat/<description>`, `fix/<description>`,
  `chore/<description>`, `docs/<description>`.

## 5. Demo v0 Constraints

- Sandbox payments only. Reject live credentials and live mode.
- Every demo ticket and confirmation must show exactly:
  **DEMO – NOT VALID FOR TRAVEL**
- BDT only. Store money as integer paisa. Never use floating-point money.
- Store timestamps in UTC and serialize them as ISO-8601.
- Display trip times and search dates in Asia/Dhaka (UTC+6).
- The PSP transaction ID is the payment idempotency key.
- A success received after hold expiry becomes `paid_after_expiry`,
  requires Admin review, and never triggers an automatic refund.
- Staff cannot create or amend bookings.
- There is no passenger-initiated refund or cancellation flow in Demo v0.

## 6. API Rules

- Follow the approved contract in `docs/API.md` and `docs/openapi.yaml`.
- Use `/api/v1` unless the contract is changed through the documented process.
- Validate request bodies, path parameters, and query strings at the boundary.
- Reject unknown fields and invalid enum values.
- Use standard HTTP status codes and the project response/error envelopes.
- Authenticate and authorize before domain logic.
- Never trust client-supplied user IDs, roles, ownership, prices, totals,
  currencies, seat status, or payment status.
- Pagination must use stable ordering.
- Use explicit CORS rules and rate-limit sensitive endpoints.
- Map domain errors centrally and return safe client messages with a
  correlation ID.
- No empty catch blocks or silent failures.

## 7. Database Rules

- Mongoose is the only database access layer.
- Never use raw MongoDB queries, string-built query operators, unsanitized
  operators, or `$where`.
- Use MongoDB indexes and Mongoose validation for integrity.
- Use a unique compound index for `(tripId, seatNumber)` when that storage
  model is selected.
- Atomic conditional updates must accept or reject a complete selected-seat
  set.
- Check hold `expiresAt` or `expires_at` at read/write time.
- Never rely on TTL deletion or a sweeper to release seats. TTL/sweepers are
  cleanup only.
- Multi-document transactions require a replica set.
- Review and document every schema, migration, backfill, and index change.
- Use test/development/demo seed data only. Never use production data.

## 8. Authentication and Security

- Roles are exactly `passenger`, `staff`, and `admin`.
- Deny by default.
- Enforce authentication, role, ownership, and resource visibility server-side.
- Hidden UI is never an access-control mechanism.
- Staff access is limited to owned trips and related resources.
- Admin routes require the Admin role.
- Use BetterAuth cookie sessions with `httpOnly`, `Secure`, and
  `SameSite=Lax`.
- Verify BetterAuth cookie names, mount points, CSRF behavior, and session
  rotation against official documentation before implementation.
- Require CSRF protection on state-changing requests unless the documented
  contract explicitly exempts a provider callback.
- Password reset and password change revoke all sessions.
- Password hashing must use argon2id, scrypt, or bcrypt.
- Never log credentials, tokens, OTPs, session values, full phone numbers,
  PAN/card/wallet data, or payment payloads.
- Store secrets only in environment variables.
- Keep `.env` uncommitted and provide placeholders in `.env.example`.
- Use security headers and HTTPS.
- Verify payment webhook signatures, amount, BDT currency, status, and
  booking server-side before accepting payment success.
- Use provider interfaces for payments and ticket/QR generation.

## 9. Testing

- Unit tests cover domain logic and pure utilities.
- Integration tests cover API routes and Mongoose against MongoDB.
- Replication/transaction tests require a replica set.
- E2E tests cover search, booking, payment, confirmation, and Demo v0 release flows.
- Add a focused regression test for every bug fix.
- Mandatory concurrency coverage:
  - Two requests for the same seat
  - Overlapping and disjoint multi-seat holds
  - 1-seat and 100-seat holds
  - Hold expiry and reclaim races
- Mandatory payment coverage:
  - Duplicate webhook delivery
  - Invalid signature
  - Amount mismatch
  - Currency mismatch
  - Late success
  - PSP-confirmed failure
- Mandatory authorization coverage:
  - Cross-user access
  - Cross-Staff trip isolation
  - Client-supplied role/ownership rejection

## 10. Verification

Run the smallest relevant command after a change.

Root workspace commands:

```bash
npm run lint
npm run typecheck
npm test
npm run build:web
```

Report exactly what ran, what passed, what failed, and any environment blocker.
Do not claim success without evidence.
If a required tool or database is unavailable, state that clearly.

## 11. Git and Documentation

- Use Conventional Commit prefixes:
  `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- Keep pull requests small and single-purpose.
- Never force-push protected branches.
- Update directly related documentation in the same change.
- Update API/OpenAPI documentation for REST contract changes.
- Update Mongoose schemas and indexes only with matching documentation.
- Record architectural decisions as ADRs in `docs/adr/`.
- Update `.env.example` whenever required configuration changes.
- Do not create planning or tracking markdown unless it is explicitly requested.
