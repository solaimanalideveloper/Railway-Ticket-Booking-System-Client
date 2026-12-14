# RailwayX Database Design — Demo v0

Version: 0.2  
Date: 2026-12-13  
Status: Draft

Subordinate to [PROJECT.md](./PROJECT.md), [SRS.md](./requirements/SRS.md), and [ARCHITECTURE.md](./ARCHITECTURE.md). On conflict, those documents win.

## 1. Database decision and scope

Use MongoDB through Mongoose, as specified by the approved project architecture. The initial request mentioned PostgreSQL/Prisma; that stack was not selected. Prisma mappings, SQL foreign keys, PostgreSQL row locks, and SQL migrations therefore do not apply to this design.

This logical model covers the Demo v0 slice and records relationships, identifiers, validation and index requirements. It is not a final Mongoose schema or collection mandate. MongoDB has no automatic relational foreign-key enforcement: references below use MongoDB `_id` values, with integrity enforced by API validation, indexes, atomic updates, and replica-set transactions where needed.

## 2. Logical entities and fields

All records have MongoDB `_id` primary keys. BetterAuth owns the `user`, `session`, `account`, and `verification` collections; its MongoDB adapter stores `_id` as a BSON `ObjectId` by default and returns the same value to clients as a 24-character hex string. RailwayX domain documents reference `user._id` as an `ObjectId` (see §2.1). Persist timestamps in UTC. Money is integer paisa (BDT).

| Entity / collection concept | Fields required by documented behavior |
|---|---|
| **User** | BetterAuth `user` collection: `_id`, `name`, `email`, `emailVerified`, `image` (optional), `createdAt`, `updatedAt`, plus the RailwayX `role` additional field (`passenger`, `staff`, `admin`). Credentials and sessions live in the BetterAuth collections in §2.1. Demo v0 passenger is preloaded and verified. |
| **Trip** | `_id`, `trainName`, `trainNumber`, `origin`, `destination`, `departureAt`, `arrivalAt`, `farePaisa`, `ownerStaffId`, `status` (`draft`, `published`, `cancelled`). Origin/destination representation is **[UNRESOLVED]**. |
| **Seat allocation** | Logical seat number 1–100 per Trip; availability is available, held, or booked. Persistence is one of the two alternatives in §5 and remains **[UNRESOLVED]**. |
| **Booking** | `_id`, unique `bookingReference`, `passengerId`, `tripId`, selected seat numbers, one passenger name per seat, `leadEmail`, server-calculated `totalPaisa`, `status`, timestamps. Booking statuses follow FR-BK-12. |
| **SeatHold** | Booking/Trip reference, selected seat numbers, `expiresAt`, lifecycle/outcome. Canonical hold state names are **[UNRESOLVED]**; `expiresAt` determines validity at read/write time. |
| **Payment** | `_id`, `bookingId`, PSP transaction ID, amount in paisa, BDT currency, provider reference/method, outcome/status, timestamps. Exact payment status vocabulary and number of payment attempts per booking are **[UNRESOLVED]**. |
| **Ticket** | `_id`, unique `ticketCode`, `bookingId`, ticket/QR data, optional `upstreamTicketRef`. Must show the exact Demo v0 marker. |
| **RefundRecord** | `_id`, `bookingId`, related payment reference, `reasonCode` (`operator_cancellation` or `system_failure`), amount in paisa, method, approver, timestamp, audit reference. Refund state vocabulary and legal basis for `system_failure` are **[UNRESOLVED]**. |
| **AuditEntry** | `_id`, actor ID, action, target type/ID, UTC timestamp, correlation ID, outcome. Audit payload/retention details are **[UNRESOLVED]**. |

`Trip` has exactly one `ownerStaffId`; Staff can access only owned trips and related resources. Passenger-owned Booking references do not grant trust to client-supplied IDs.

### 2.1 BetterAuth-managed collections

Verified on 2026-12-13 against the Better Auth v1.7 documentation and the `@better-auth/mongo-adapter` source. Collection names are the adapter defaults; `usePlural` is not enabled. BetterAuth owns these collections and their writes.

| Collection | Purpose | Logical fields | Indexes the adapter creates |
|---|---|---|---|
| `user` | Passenger, Staff, and Admin identity | `_id`, `name`, `email`, `emailVerified`, `image` (optional), `createdAt`, `updatedAt`, `role` | Unique `email` |
| `session` | Server-side cookie sessions | `_id`, `userId` (→ `user._id`), `token`, `expiresAt`, `ipAddress` (optional), `userAgent` (optional), `createdAt`, `updatedAt` | Unique `token`; index `userId` |
| `account` | One authentication method per user | `_id`, `userId` (→ `user._id`), `accountId`, `providerId`, `password` (optional; credential accounts only), OAuth token fields (optional), `createdAt`, `updatedAt` | Index `userId` |
| `verification` | Email verification, password reset, and OTP challenges | `_id`, `identifier`, `value`, `expiresAt`, `createdAt`, `updatedAt` | Index `identifier` |

- **Identifier mapping.** The adapter maps BetterAuth's logical `id` to Mongo `_id` and back. Default storage is a BSON `ObjectId`; the API/response representation is the same value as a hex string. Do not enable `generateId: "uuid"` or `"serial"` unless the whole data model changes, because RailwayX references would no longer be Mongoose `ObjectId` values. `MongoDBAdapterConfig` custom ID generation likewise changes the stored type.
- **Role.** `role` is a BetterAuth `user.additionalFields` entry with the enum `passenger | staff | admin`, default `passenger`, and `input: false`. Only server-side Admin code may change it; registration and profile input must never accept a client-supplied role. This is the persistence half of the authorization rule in `AGENTS.md` §7.
- **Password.** For `providerId: "credential"`, `account.password` stores a one-way hash, never plaintext. The hash must be argon2id, scrypt, or bcrypt (`AGENTS.md` §7); the exact BetterAuth hash configuration must be verified before implementation.
- **Sessions.** A session is valid only while `session.expiresAt > now`. RailwayX explicitly configures a seven-day lifetime (`ADR-0003`). Password change and password reset must revoke every session document for the user, including the caller's (`C-20`); MongoDB has no cascade delete, so the application must delete or revoke the affected `session` documents.
- **Deletion.** Deleting a `user` document does not delete its `session` or `account` documents. Any user-deletion path must remove or revoke them explicitly.
- **Indexes.** The adapter starts building its indexes when the adapter is created and does not wait for them. If duplicates already exist, the unique build fails and uniqueness is not enforced until they are resolved; the adapter logs the failure and retries on restart. These indexes are separate from the domain indexes in §4 and must be reviewed like any other.
- **Transactions.** Passing the `MongoClient` to `mongodbAdapter(db, { client })` enables adapter transactions; this needs a replica set or sharded cluster. Without `client`, a failed multi-step write can leave earlier writes applied. This matches the replica-set requirement in §6.
- **Version floor.** The adapter requires MongoDB 4.2 or later because it uses update pipelines for atomic counters.
- **No schema migration.** MongoDB does not use BetterAuth's SQL/Prisma migration path. The core collections must exist and must not be renamed or dropped; whether BetterAuth's runtime schema validation applies to the MongoDB adapter must be confirmed during implementation. A Mongoose model may read the `user` collection for role lookups, but all authentication writes stay with BetterAuth.

## 3. Relationships and keys

- **Trip → seats:** each Trip has exactly 100 distinct seat numbers, 1–100. Whether represented as separate allocation documents or embedded values is **[UNRESOLVED]**.
- **User → Session/Account:** one User may have multiple Sessions and authentication Accounts; both reference `user._id`. They are managed by BetterAuth (§2.1).
- **User → Booking:** one Passenger may have multiple Bookings; each Booking references one Passenger.
- **Trip → Booking:** a Trip may have multiple Bookings; each Booking references one Trip.
- **Booking → SeatHold:** a pending-payment Booking holds its selected seats temporarily; hold expiry is evaluated from `expiresAt`.
- **Booking → Payment:** each Payment references one Booking. Whether a Booking may have multiple payment attempts is **[UNRESOLVED]**.
- **Booking → Ticket:** successful payment issues one Ticket for the confirmed Booking; ticket code is unique.
- **Booking/payment → RefundRecord:** only documented manual Admin refund records; passenger-initiated cancellation/refunds are unsupported.
- **AuditEntry → actor/target:** stores identifiers and target type; it is append-only through the application.

### ER diagram (logical relationships; seat storage undecided)

```mermaid
erDiagram
    USER ||--o{ SESSION : authenticates
    USER ||--o{ ACCOUNT : links
    USER ||--o{ TRIP : owns_as_staff
    USER ||--o{ BOOKING : places_as_passenger
    TRIP ||--o{ BOOKING : has
    TRIP ||--|{ SEAT_ALLOCATION : provides_conceptually
    BOOKING ||--|{ SEAT_HOLD : holds
    BOOKING ||--o{ PAYMENT : payment_attempts_unresolved
    BOOKING ||--o| TICKET : issues_on_confirmation
    BOOKING ||--o{ REFUND_RECORD : exception_record
    PAYMENT ||--o{ REFUND_RECORD : relates_to
    USER ||--o{ AUDIT_ENTRY : performs
```

In the embedded-seat option, `SEAT_ALLOCATION` is a Trip subdocument concept, not a separate collection. The diagram shows domain relationships, not a selected storage layout.

## 4. Constraints and index requirements

MongoDB/Mongoose validators and indexes implement these rules; they do not imply SQL foreign keys.

| Requirement | Constraint / index |
|---|---|
| Exactly three roles | User role enum validation: `passenger`, `staff`, `admin`; the field is server-owned and never accepted from client input. |
| Authentication collections | BetterAuth adapter-managed unique indexes on `user.email` and `session.token`, plus indexes on `session.userId`, `account.userId`, and `verification.identifier` (`§2.1`). Resolve existing duplicates before relying on uniqueness. |
| Trip seat inventory | Validate exactly 100 distinct seat numbers 1–100 before publication — **FR-TR-02**. Seat-creation timing is **[UNRESOLVED]**. |
| Single fare and booking total | Integer paisa; reject floating-point money. Booking total is computed server-side as trip fare × selected seat count — **FR-BK-03, C-17**. |
| Unique seat allocation (separate-document option) | Unique compound index `{ tripId: 1, seatNumber: 1 }`; one current allocation per Trip-seat pair. |
| Booking reference | Unique index on `bookingReference`. |
| Payment idempotency | Unique index on PSP transaction ID; exact uniqueness scope across providers is **[UNRESOLVED]**. |
| Ticket uniqueness | Unique index on `ticketCode`; one Ticket per confirmed Booking (unique `bookingId`) follows the one-ticket behavior in SRS. |
| Query paths | Candidate indexes: Trip `{ status: 1, departureAt: 1, origin: 1, destination: 1 }`; Booking `{ passengerId: 1, createdAt: -1 }`; hold/allocation `{ tripId: 1, seatNumber: 1, expiresAt: 1 }`. Validate against query plans before adoption. |
| References | Validate referenced User/Trip/Booking/Payment exists and is authorized at application boundary. Use transactions where multi-document writes must commit together. |

Index names, lifecycle, final query patterns, and audit immutability enforcement are implementation details **[UNRESOLVED]**. Review every schema and index change.

## 5. Seat persistence alternatives — decision unresolved

Both options must preserve one active allocation per `(tripId, seatNumber)`, evaluate a hold as active only when `expiresAt > now`, and atomically accept or reject a multi-seat hold of 1–100 seats. Do not select either before the concurrency spike.

| Concern | Option A: per-seat allocation documents | Option B: seats embedded in Trip |
|---|---|---|
| Representation | One current allocation record per Trip-seat pair, with seat number, allocation outcome, booking/hold reference, and `expiresAt`. | Trip document contains 100 seat subdocuments with seat number, allocation outcome, booking/hold reference, and `expiresAt`. |
| Uniqueness | Unique compound index `{ tripId, seatNumber }` enforces one allocation record per pair. | Validate distinct seat numbers within the Trip document; one Trip document holds each seat exactly once. |
| Atomic single-seat claim | Conditional atomic update claims a seat only if available, or its hold has expired; competing claims cannot both win. | Conditional atomic update to the Trip document changes a seat only if available, or its hold has expired. |
| Multi-seat hold with transaction | Reserve every requested seat and persist Booking/Hold changes in one replica-set transaction. If any seat cannot be claimed, abort all changes. | Update every requested seat and persist Booking/Hold changes in one replica-set transaction. If any condition fails, abort all changes. |
| Multi-seat hold without transaction | Claim seats sequentially with conditional updates. If any claim fails, compensate by releasing every seat already claimed; partial claims may be transient, so do not report success until the full set is secured. | A single-document conditional update is atomic in MongoDB: claim all requested seats in the Trip document in one update, or claim none. Separate Booking/Hold writes still need a transaction or explicit recovery strategy to avoid an orphaned allocation. |
| Contention / trade-off | Competing requests contend on overlapping seat records; disjoint seats can update independently. Multi-document transactions/compensation add coordination. | All allocation updates write the Trip document, so even disjoint-seat requests contend on that document. One-document seat claims are atomic, but the document is a hot write point. |

**Decision:** `[UNRESOLVED]`; decide by a concurrency spike before implementation. MongoDB multi-document transactions require a replica set. The spike must test overlapping and disjoint requests, 1-seat and 100-seat requests, expiry/reclaim races, and transaction/compensation failure paths.

## 6. Transaction and overlap handling

- **Overlapping requests:** canonicalize and validate requested seat numbers, then atomically claim the full set. If any requested seat is held with `expiresAt > now` or booked, reject the complete request with a conflict; no partial booking is accepted.
- **Option A:** a transaction gives all-or-nothing multi-document allocation. Without it, sequential conditional claims plus compensation can have transient partial reservations; failures during compensation need explicit recovery **[UNRESOLVED]**.
- **Option B:** a single conditional update of the Trip document can atomically claim multiple seats together. If Booking/Hold documents are written separately, a process failure between writes may leave an orphan allocation; use a transaction or resolve the recovery policy **[UNRESOLVED]**.
- **Expiry:** reads and writes evaluate `expiresAt` against current time. Expired holds count as available even before cleanup. TTL deletion/sweeping is cleanup only, never the correctness mechanism.
- **Late payment:** a success webhook after expiry records the payment and moves the Booking to `paid_after_expiry`; do not reallocate a seat already booked by someone else, and do not automatically refund.
- **MongoDB transaction boundary:** any transaction requiring multiple documents needs a replica set in local development and deployment. Hosting choice remains open.

## 7. Booking, payment, and refund lifecycle persistence

- Store only documented Booking states: pending payment, confirmed, expired, payment failed, cancelled by admin, and `paid_after_expiry`.
- Payment success is not trusted from a browser redirect; verify webhook signature, amount, BDT currency, status, and booking reference server-side.
- Use PSP transaction ID as webhook idempotency key. A duplicate webhook must not duplicate state transitions or tickets.
- PSP-confirmed payment failure releases held seats immediately; abandoned payment releases at hold expiry.
- A confirmed booking receives one Ticket. Ticket and confirmation page show **DEMO – NOT VALID FOR TRAVEL**.
- No automatic refund API or passenger-initiated cancellation/refund is represented. Admin manual exception records use `operator_cancellation` or `system_failure`; legal basis for `system_failure` is **[UNRESOLVED]**.
- Pending-payment bookings on an Admin-cancelled Trip expire and release seats without a refund record. Confirmed affected bookings get pending `operator_cancellation` refund records.

## 8. Prisma mapping

Not applicable: Prisma is not the selected ORM, and the approved project uses MongoDB/Mongoose. Use Mongoose models, MongoDB indexes, and ObjectId references. Do not introduce PostgreSQL, Prisma, relational foreign keys, or SQL migrations through this document.

## 9. Migration and rollout considerations

- Treat Mongoose schema and index changes as reviewed data migrations even though MongoDB does not use Prisma/SQL migration files.
- Before creating unique indexes, inspect existing records for duplicate email, booking reference, ticket code, PSP transaction ID, and `(tripId, seatNumber)` values; resolve conflicts before index build. This includes BetterAuth's `user.email` and `session.token` unique indexes.
- Treat BetterAuth's adapter-created indexes as part of the reviewed index set. Do not drop or rename them to make a domain index fit; equivalent indexes are accepted, conflicting ones are not.
- Deploy additive-compatible application changes first where possible; backfill/reconcile existing data before enforcing new required fields or unique indexes.
- For a seat-storage choice, benchmark and run concurrency tests before implementation. If changing representation later, plan a verified backfill and cutover with both representations reconciled; exact strategy is **[UNRESOLVED]**.
- Confirm replica-set availability before relying on multi-document transactions. Test rollback and failure recovery.
- Never rely on TTL cleanup for seat release. Verify expired holds are available by `expiresAt` before and after cleanup.
- Seed only development/demo data; never production data. Protect secrets and payment payloads during migration and logging.

## 10. Deferred, not modeled

- Train-run entity separate from the current Trip.
- Ordered route-stop collections and intermediate stops.
- Segment-based fares or seat reservations across journey segments.
- Coaches, seat classes, and fare buckets.
- Passenger-initiated cancellation and refunds.
- Waitlist.
