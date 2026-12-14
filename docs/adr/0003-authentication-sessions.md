# ADR-0003: Authentication and session boundary

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

RailwayX uses Better Auth, server-side cookie sessions, CSRF protection, and
three fixed roles. The API uses Express 5 and MongoDB through Mongoose.

## Decision

Use the official Better Auth MongoDB adapter with the existing Mongoose
`MongoClient`. The server exposes passenger login, logout, and session lookup;
Demo v0 has no public registration, password reset, or email-verification flow.
The one verified demo passenger is provisioned out of band.

Use an `httpOnly`, `Secure`, `SameSite=Lax` seven-day cookie named
`__Secure-railwayx.session_token`. CSRF protection uses trusted-origin and
Fetch Metadata checks; no custom token endpoint or `X-CSRF-Token` header is
required. The API adds an origin guard around direct Better Auth API calls,
which do not run the HTTP handler's origin middleware.

## Consequences

- Web and API must share a site or be proxied so cookie restrictions permit
  session use.
- Better Auth owns its authentication collections. Application-domain access
  remains in Mongoose.
- Enforce authentication and authorization server-side before business logic.
  Keep roles to passenger, staff, and admin. Password reset/change revocation
  remains outside Demo v0.
- The seven-day session duration is confirmed by Better Auth's session
  documentation and explicitly configured by the API.
