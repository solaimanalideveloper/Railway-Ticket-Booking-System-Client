# ADR-0003: Authentication and session boundary

- **Status:** Accepted with integration details unresolved
- **Date:** 2026-12-11

## Context

The source requirements specify BetterAuth, server-side cookie sessions, CSRF protection, and three fixed roles.

## Decision

Use BetterAuth with `httpOnly`, `Secure`, `SameSite=Lax` cookies and CSRF protection on all state-changing requests. Enforce authentication and authorization server-side before business logic. Keep roles to passenger, staff, and admin. Password reset/change revoke all sessions. The seven-day session lifetime remains an assumption.

## Consequences

- Web and API must share a parent domain or be proxied.
- BetterAuth MongoDB adapter, cookie/CSRF behavior, and the server boundary where the auth handler is mounted must be verified against official documentation before implementation.
- Staff ownership checks are centralized and enforced by the API.
