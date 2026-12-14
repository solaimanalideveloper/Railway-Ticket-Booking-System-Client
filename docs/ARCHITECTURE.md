# RailwayX System Architecture

Version: 0.1  
Date: 2026-12-11  
Status: Draft

Subordinate to [PROJECT.md](./PROJECT.md) and [SRS.md](./requirements/SRS.md). If this document conflicts with them, those documents win. Security controls, threat analysis, and the test strategy are in [QUALITY.md](./QUALITY.md).

## 1. Architecture overview

RailwayX is a TypeScript modular monolith: one Next.js web application and one Express REST API, organized into cohesive backend modules. The API owns business rules and all persistence. There are no separately deployed domain services.

The database and ODM follow the current source documents: **MongoDB with Mongoose**. PostgreSQL/Prisma was considered in the request but was not adopted, to remain consistent with the approved project architecture. MongoDB hosting and exact deployment topology remain unresolved.

```mermaid
flowchart LR
    P[Passenger / Staff / Admin] -->|HTTPS| W[Next.js web app<br/>UI and presentation]
    W -->|REST JSON<br/>HTTPS, shared parent domain or proxy| A[Express TypeScript API]

    subgraph API[Modular monolith boundary]
        A --> AUTH[Auth and authorization]
        A --> TRIP[Trips and inventory]
        A --> BOOK[Bookings and seat holds]
        A --> PAY[Payments]
        A --> TICKET[Ticket and confirmation]
        A --> OPS[Admin and staff operations]
        A --> NOTIFY[Notifications]
        A --> AUDIT[Audit and observability]
        TRIP --> BOOK
        BOOK --> PAY
        PAY --> TICKET
        PAY --> NOTIFY
        OPS --> AUDIT
    end

    AUTH -->|Mongoose| DB[(MongoDB replica set)]
    TRIP -->|Mongoose| DB
    BOOK -->|Mongoose, atomic seat updates| DB
    PAY -->|Mongoose| DB
    TICKET -->|Mongoose| DB
    OPS -->|Mongoose| DB
    AUDIT -->|Mongoose| DB

    PAY <-->|Hosted checkout and signed webhook| PSP[SSLCommerz sandbox]
    NOTIFY --> EMAIL[Email provider<br/>selection unresolved]
    NOTIFY -.->|OTP only from Demo v1| SMS[SMS provider<br/>selection unresolved]
    TICKET -->|TicketProvider interface| TICKETOUT[Demo ticket / QR]
```

The diagram is a logical boundary, not a deployment decision. Demo v0 uses a pre-loaded verified passenger and published trip. Staff/Admin workflows, email delivery, OTP, and abuse controls are primarily Demo v1 scope; `paid_after_expiry` handling remains Demo v0 scope.

## 2. Frontend and backend boundaries

### Next.js web app

- Renders passenger, staff, and admin user interfaces; owns page composition and presentation state.
- Calls the Express REST API for authoritative data and commands.
- Does not connect to MongoDB, import API internals, calculate authoritative fares, decide seat availability, or enforce authorization.
- May use client-side validation for usability; the API validates all inputs again.
- Shares a parent domain with the API or is served through a proxy so secure session cookies work. Exact hosting topology is unresolved.

### Express REST API

- Sole owner of domain rules, authentication/authorization decisions, provider callbacks, and database access through Mongoose.
- Validates request boundaries, computes totals from server-side fares, checks seat holds against `expires_at`, and applies booking/payment transitions.
- Keeps route handlers thin; application/domain services own workflows.
- Uses `packages/shared` only for cross-app types, schemas, constants, and pure utilities. No cross-app imports outside that package.
- The proposed route names, response envelope, error codes, and provider-facing request shapes are defined in [`API.md`](./API.md) (rules and rationale) and [`openapi.yaml`](./openapi.yaml) (OpenAPI 3.1). That contract is a draft until approved; requirements it does not settle remain unresolved.

## 3. Backend modules

Modules are code boundaries within one API process; they are not microservices. A module owns its domain behavior and exposes application-level operations to other modules rather than allowing arbitrary cross-module persistence access.

| Module | Responsibility |
|---|---|
| Auth and access | BetterAuth integration, session checks, role authorization, centralized Staff trip ownership policy. |
| Trips and inventory | Trip lifecycle, search/detail availability, 100-seat inventory, Staff ownership. |
| Booking and holds | Passenger booking, seat selection, atomic hold allocation, expiry checks, booking state transitions. |
| Payments | `PaymentProvider` boundary, hosted checkout initiation, signed webhook verification, idempotency, amount/currency/status validation, reconciliation data. |
| Tickets | Ticket code/QR interface, confirmation data, exact Demo marker, optional future `upstream_ticket_ref`. |
| Operations | Admin/Staff use cases that are in release scope; no Staff manual booking or refund recording. |
| Notifications | Email and OTP provider boundaries and delivery outcomes. Email/OTP delivery is not Demo v0 scope. |
| Audit and observability | Append-only application audit actions, correlation IDs, structured logs, and domain metrics. |

MongoDB access is through Mongoose only. Seat allocation uses a unique index plus atomic conditional updates. Multi-document transactions require a replica set. No schema or collection layout is prescribed here.

## 4. Data flow and integrations

### Search and booking

1. The browser requests search/trip details from Next.js, which calls the API.
2. The API returns published future trips and computes availability using active holds where `expires_at > now`; expired holds are treated as available even before cleanup.
3. The passenger submits seat selections and passenger details. The API revalidates availability, atomically claims the complete selected set, and calculates fare in integer paisa.
4. The API creates a pending-payment booking and temporary holds. A request conflicting on any selected seat fails as a whole; no partial multi-seat booking is accepted.
5. A sweeper may clean up expired data, but it is never the authority for releasing seats.

### Payment and ticket

1. The API creates an SSLCommerz hosted-checkout session through `PaymentProvider`, in sandbox only for Demo v0.
2. The PSP sends a callback to the API. The API verifies the signature before trusting payload data, then verifies booking, amount, currency, and status server-side.
3. Webhook processing is idempotent on PSP transaction ID. Success confirms a booking and issues one ticket; PSP-confirmed failure releases holds immediately.
4. A success after hold expiry is retained as `paid_after_expiry`, flagged for Admin review, and never automatically refunded. The API does not double-allocate a seat that has been rebooked.
5. The ticket interface produces a RailwayX demo confirmation, not a valid travel ticket. Every Demo v0 ticket and confirmation page displays exactly **DEMO – NOT VALID FOR TRAVEL**.

### Notifications

- Notifications are initiated from domain outcomes; email failure must not roll back a confirmed booking. Failures are logged and retried.
- Demo v0 does not include email delivery. Demo v1 uses email for confirmation and receipts; provider and retry schedule are unresolved.
- SMS is for OTP only from Demo v1; provider, fallback, limits, and OTP policy remain unresolved.
- No queue or new notification infrastructure is selected by this architecture. The delivery mechanism and retry scheduling require an approved implementation decision.

## 5. Authentication and authorization

- Use Better Auth with server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions and a seven-day lifetime; see [ADR-0003](./adr/0003-authentication-sessions.md).
- Require CSRF protection on every state-changing request. Web and API share a parent domain or use a proxy.
- Authenticate and authorize in the API before domain logic. The browser never supplies trusted user IDs, roles, prices, ownership, or seat status.
- Roles remain `passenger`, `staff`, and `admin`; deny by default. Staff access is restricted to owned trips and related resources.
- Password reset/change revoke all sessions. Password hashing must be argon2id, scrypt, or bcrypt.
- BetterAuth MongoDB adapter persistence was verified on 2026-12-13: core collections, `ObjectId` ID mapping, adapter-created indexes, and transaction requirements are recorded in [`DATABASE.md`](./DATABASE.md) §2.1. Cookie behavior, CSRF behavior, and whether the auth handler is mounted in Express or another server boundary remain **[UNRESOLVED]** and must be verified against official docs before implementation.

## 6. Errors, logging, and scalability

- Validate bodies, params, and query values at the API boundary; reject unknown or invalid fields.
- Use one documented response envelope and centralized async error mapping. Return safe messages and a correlation ID; do not expose stack traces or provider secrets.
- Follow SRS access semantics: another user's resource returns 404; role-based denial returns 403. State conflicts use 409; validation errors use 422. Exact copy and API envelope remain unresolved.
- Emit structured logs and metrics with correlation IDs. Never log credentials, tokens, OTPs, session values, full phone numbers, or payment payloads. Privileged actions have auditable records.
- Keep API instances stateless apart from shared services; horizontal API/web scaling is possible if session and database access remain shared. This is a logical scalability property, not a deployment decision.
- Protect seat integrity with unique indexes, atomic conditional updates, and concurrency tests. Use replica-set transactions where multi-document atomicity is needed.
- Check `expires_at` at read/write time; MongoDB TTL deletion is cleanup only. Backups, restore tests, and payment/booking/email alerts are required before release.
- No cache, queue, or additional database is introduced without an approved decision.

## 7. Deployment structure

Logical runtime units:

1. Next.js web runtime.
2. Express API runtime.
3. MongoDB replica set, required for multi-document transactions.
4. Outbound SSLCommerz sandbox integration; email and SMS integrations are added only in their applicable release scope.

The web/API relationship must support secure cookies through a shared parent domain or proxy. Secrets are environment configuration only. Enforce HTTPS, explicit CORS allowlists, and security headers.

This is not a provider-specific deployment plan. Web/API hosting topology, MongoDB host (Atlas vs local replica set), environments, scaling limits, and operational tooling are unresolved in PROJECT.md.

## 8. Architecture decision records

- [ADR-0001: Modular monolith and application boundaries](./adr/0001-modular-monolith.md)
- [ADR-0002: MongoDB and Mongoose persistence](./adr/0002-mongodb-mongoose.md)
- [ADR-0003: Authentication and session boundary](./adr/0003-authentication-sessions.md)
- [ADR-0004: Payment and ticket provider boundaries](./adr/0004-provider-boundaries.md)
- [ADR-0005: Deployment topology remains unresolved](./adr/0005-deployment-topology.md)
