# RailwayX Domain Model — Demo v0

Version: 0.2
Date: 2026-12-13
Status: Draft

Subordinate to docs/PROJECT.md. On conflict, PROJECT.md and SRS.md win.

## 1. Entities and value objects

- **User** — name, email, password account data, role. Demo v0 uses a pre-loaded verified Passenger — **PROJECT §5.1**.
- **Role** — exactly Passenger, Staff, or Admin — **PROJECT §2.1; SRS §2.1**.
- **Trip** — train name/number, origin, destination, UTC departure/arrival, Asia/Dhaka display, single fare, `owner_staff_id`, state — **FR-TR-01/02/09**.
- **Train** — train name/number on a Trip; no separate train, coach, or fleet entity is defined — **FR-TR-01/02**.
- **Route** — origin and destination fields on a Trip; stations and intermediate stops are not defined — **FR-TR-01/05; PROJECT §5.3**.
- **Schedule** — departure/arrival times and the Bangladesh search date — **FR-TR-01/05; C-21**.
- **Seat** — seat number 1–100 for a Trip; no classes — **FR-TR-02**.
- **SeatHold** — selected seats, Booking, `expires_at` — **FR-BK-04/06**.
- **Booking** — Passenger, Trip, selected seats, passenger names, lead email, server-calculated total — **FR-BK-02/03**.
- **Payment** — Booking, PSP transaction ID, amount, BDT currency, provider reference, status — **FR-PY-03/06**.
- **Ticket** — unique code/QR, Booking/Trip/seats, optional `upstream_ticket_ref` — **FR-TK-01/08/09**.
- **Refund record** — Booking/payment reference, reason code, approver, amount, timestamp — **FR-AD-07**.
- **Audit entry** — actor, action, target, UTC timestamp, correlation ID, outcome — **FR-AC-08**.
- **Money** — integer paisa; BDT only — **C-17**.
- **Time** — UTC persistence, Asia/Dhaka display (UTC+6) — **C-21**.
- **PassengerSeatAssignment** — passenger name associated with one selected seat — **FR-BK-02**.

## 2. Relationships and aggregate ownership

- Seats are a **Trip** concept; their storage form is `[UNRESOLVED]`.
- `Trip` conceptually has exactly 100 numbered seats and exactly one `owner_staff_id` — **FR-TR-02/09**.
- `User(Passenger)` owns its `Booking`.
- `Booking` owns its holds, passenger-seat assignments, lead email, and calculated total.
- `Payment` belongs to one `Booking`.
- `Ticket` belongs to one confirmed `Booking`.
- `Refund record` belongs to a `Booking`/payment exception and is Admin-created.
- `Audit entry` records actions across aggregates.
- `Trip` is the availability aggregate concept. `Booking` owns booking lifecycle and seat references.
- A coach is not modeled: inventory is exactly 100 unclassified seats — **FR-TR-02**.
- Journey segments and segment-based fares are not modeled: a Trip is a single origin-to-destination journey — **A4/A6; PROJECT §5.3**.
- Canonical enum names and storage forms are `[UNRESOLVED]`.

## 3. State machines

### Booking

Source states: pending payment, confirmed, expired, payment failed, cancelled by admin, `paid_after_expiry` — **FR-BK-12**.

```mermaid
stateDiagram-v2
    [*] --> PendingPayment
    PendingPayment --> Confirmed: valid success webhook
    PendingPayment --> PaymentFailed: PSP-confirmed failure
    PendingPayment --> Expired: hold expires or payment abandoned
    PendingPayment --> CancelledByAdmin: Admin cancellation
    PendingPayment --> PaidAfterExpiry: valid success after expiry
    Confirmed --> [*]
    PaymentFailed --> [*]
    Expired --> [*]
    CancelledByAdmin --> [*]
    PaidAfterExpiry --> [*]: Admin manual resolution
```

### SeatHold

Source states: held seats, released on PSP-confirmed failure, expired, and released on confirmed payment — **FR-BK-04/06**.

```mermaid
stateDiagram-v2
    [*] --> Held
    Held --> Released: PSP-confirmed payment failure
    Held --> Expired: expires_at reached
    Held --> Released: booking confirmed
    Released --> [*]
    Expired --> [*]
```

### Payment

Source outcomes: success, failure, abandonment, and amount/currency mismatch — **FR-PY-03/05/06/09**. Canonical payment names are `[UNRESOLVED]`.

```mermaid
stateDiagram-v2
    [*] --> Succeeded
    [*] --> Failed
    [*] --> Abandoned
    Succeeded --> MismatchFlagged: amount or currency mismatch
    Succeeded --> [*]
    Failed --> [*]
    Abandoned --> [*]
    MismatchFlagged --> [*]: manual Admin resolution
```

### Trip

Source states: draft, published, cancelled — **FR-TR-03/04/10**. `Past` is an exclusion, not a Trip state.

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Published: valid future trip published
    Published --> Draft: unpublish
    Published --> Cancelled: Admin cancels
    Draft --> [*]: lifecycle [UNRESOLVED]
    Cancelled --> [*]
```

### Refund record

Source outcomes: pending refund record, manual Admin approval and recording — **FR-AD-05/07**. Canonical refund names are `[UNRESOLVED]`.

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> ApprovedAndRecorded: manual Admin approval
    ApprovedAndRecorded --> [*]
```

Reason codes are `operator_cancellation` or `system_failure` — **FR-AD-07**.

## 4. Business invariants

1. Exactly one active allocation exists for a `(Trip, seat)` pair — **FR-BK-07, NFR-03**.
2. `expires_at > now` determines active hold validity at read/write time — **FR-TR-06/07, C-16**.
3. Hold creation is atomic for all selected seats — **FR-BK-04/07, NFR-04**.
4. Each Trip has exactly 100 seats numbered 1–100 — **FR-TR-02**.
5. A Booking selects 1–100 available seats — **FR-BK-01**.
6. Exactly one passenger name is required per seat plus one lead email — **FR-BK-02**.
7. Total fare is calculated server-side; client amounts are ignored — **FR-BK-03**.
8. Money is integer paisa with BDT only — **C-17, C-21**.
9. Webhooks are signature-verified and processed safely — **FR-PY-03, NFR-06**.
10. PSP transaction ID is the webhook idempotency key — **FR-PY-03, C-18**.
11. Late success creates `paid_after_expiry` and never auto-refunds — **FR-PY-09, C-18**.
12. PSP-confirmed failure releases immediately; abandonment releases at expiry — **FR-BK-06, FR-PY-05**.
13. Every Demo v0 ticket and confirmation page shows exactly `DEMO – NOT VALID FOR TRAVEL` — **FR-TK-07, NFR-19, C-04**.
14. Confirmation-email marking is required from Demo v1 — **FR-TK-07, C-04**.
15. Passenger cancellation/refund actions do not exist — **FR-BK-11, C-05**.
16. Staff cannot create/amend bookings or record refunds — **FR-ST-04, C-25**.
17. Cross-user resources return 404; role denial returns 403 — **SRS §1.4**.
18. Search contains only published future trips — **FR-TR-05/10**.
19. Sold-out trips have no waitlist — **FR-TR-08**.
20. Persistence uses UTC; Trip/search display uses Asia/Dhaka — **FR-TR-01, C-21**.

## 5. Concurrency and multi-seat holds

A Booking can hold 1–100 seats. Each option must make the hold set all-or-nothing.

### Option A — per-seat documents with unique index and atomic update

- With transactions: reserve all selected seats and create the Booking/Holds atomically; rollback restores availability if one seat is unavailable or any step fails.
- Without transactions: claim seats sequentially with atomic updates, then compensate by releasing already claimed seats if a later seat fails.
- Contention: simultaneous requests contend only on overlapping Seat documents; disjoint seats may proceed independently.
- Risks: compensation can expose temporary partial holds and adds cleanup complexity.
- Multi-document transactions require a replica set — **C-15, SRS §1.3**.

### Option B — seats array inside the Trip document

- A single-document update in MongoDB is atomic, so claiming several seats in one conditional update on the Trip document is atomic.
- With transactions: coordinate the Trip seat-set update and Booking/Holds atomically if additional aggregate changes are in the transaction.
- Without transactions: claim all selected seats in one conditional update on the Trip document; success claims the full set and failure claims none.
- Contention: every Booking attempt can contend on the same Trip document, even for disjoint seats.
- Risks: the Trip document becomes a hot write point and its seat-state logic is more complex.
- Storage remains `[UNRESOLVED]`; to be decided by a concurrency spike before implementation.

### Runtime cases

- Two requests for the same seat: exactly one holds it; the loser receives a state conflict.
- Hold expires during payment: abandonment releases at `expires_at`; PSP-confirmed failure releases immediately.
- Webhook after expiry: record once, set `paid_after_expiry`, flag for Admin review, never double-allocate or auto-refund — **EX-01**.
- Webhook at the instant hold expires: ordering/expiry precedence is `[UNRESOLVED]`; no rule is recorded.
- Overlapping reservations share at least one `(Trip, seat)` pair. The atomic allocation must reject the entire second multi-seat hold with 409 rather than partially reserve it — **FR-BK-01/07, NFR-03/04**.
- Disjoint reservations can proceed independently under per-seat storage; Trip-document storage contends on the whole Trip document — **C-15; Option A/B above**.

## 6. Edge cases

- Invalid webhook signature — **EX-06**.
- Duplicate webhook delivery — **EX-02**.
- Success after hold expiry — **EX-01**.
- Same-seat concurrent Booking — **EX-03**.
- Payment amount/currency mismatch — **EX-07**.
- Cross-Staff access — **EX-09**.
- Trip cancellation with active bookings — **EX-05**.
- Email delivery failure — **EX-08**.
- OTP failure — **EX-04**; outside Demo v0.
- Duplicate payment initiation for the same Booking — **new**; duplicate-policy behavior `[UNRESOLVED]`.
- Passenger re-selects seats while own hold is active — **new**; merge/reset/replace behavior `[UNRESOLVED]`.
- Webhook arrives at the same instant hold expires — **new**; ordering and expiry precedence `[UNRESOLVED]`.
- Admin manual Booking — **UD-22**; `[UNRESOLVED]`.

## Ticket cancellation and refunds

- Passenger cancellation and passenger-initiated refund are future features and have no Domain lifecycle in Demo v0 — **FR-BK-11, PROJECT §5.3**.
- Admin trip cancellation affects confirmed Bookings: pending refund records use `operator_cancellation`, while pending-payment Bookings expire and release seats without refund records — **FR-AD-05, EX-05**.
- Admin may manually record `system_failure` for `paid_after_expiry`; it does not trigger an automatic PSP refund — **FR-PY-09, FR-AD-07, C-05/C-06**.
- No coaches/classes, waitlist, rescheduling, or passenger cancellation behavior is modeled — **PROJECT §5.3**.

## 7. Future, not modeled

- Coaches/classes — future.
- Intermediate stops and segment pricing — future.
- Passenger cancellation — future.
- Passenger-initiated refunds — future.
- Waitlist — future.

## 8. Contradictions and tensions

- No direct contradiction found between AGENTS.md, PROJECT.md, and SRS.md.
- **Seat storage:** FR-TR-02 requires 100 unique numbered seats, but no storage form is selected; per-seat documents and a Trip-embedded seat array remain open — **PROJECT §3.2; SRS §1.3/§4.2**.
- SRS FR-TR-02 verifies uniqueness through a unique index or schema validation, while the PROJECT permits atomic conditional updates. This supports either storage option and is `[UNRESOLVED]`.
- Demo v0 includes `paid_after_expiry` and manual `system_failure` refund handling, while Staff/Admin operational surfaces are not in the 30-ID Demo v0 trace set. This scope tension has no recorded resolution.
- Hold duration is **10 minutes** (approved 2026-12-13; `PROJECT.md` A10/UD-10). Expiry is evaluated from `expires_at` at read/write time; TTL cleanup is not correctness.
- Refund legal basis and Admin manual-Booking permission remain `[UNRESOLVED]`.
