# ADR-0002: MongoDB and Mongoose persistence

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

AGENTS.md and PROJECT.md specify MongoDB accessed through Mongoose, including the seat-integrity and transaction constraints.

## Decision

Use MongoDB as the database and Mongoose as the only data-access layer. Enforce seat integrity with a unique index and atomic conditional updates. Use a replica set where multi-document transactions are required. Evaluate hold expiry from `expires_at` at read/write time; TTL cleanup is not seat-release logic.

## Consequences

- PostgreSQL/Prisma is not the selected architecture.
- Indexes and schema changes require review.
- Hosting choice (Atlas or local replica set) remains unresolved.
- Do not prescribe collections or document schemas in this ADR.
