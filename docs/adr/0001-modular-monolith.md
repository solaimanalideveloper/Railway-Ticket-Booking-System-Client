# ADR-0001: Modular monolith and application boundaries

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

RailwayX requires a web client and REST API while keeping business rules and database access server-side. The project is documentation-only; implementation details remain subject to the source requirements.

## Decision

Use Next.js with TypeScript for the web application and one Express TypeScript REST API organized as domain modules. Keep route handlers thin, domain logic in API services, and cross-app imports limited to `packages/shared`. Do not split modules into separately deployed services.

## Consequences

- The API is the sole authority for business rules, authorization, integrations, and persistence.
- Modules can be independently organized and tested while sharing one process boundary.
- Deployment topology and exact module APIs remain open.
