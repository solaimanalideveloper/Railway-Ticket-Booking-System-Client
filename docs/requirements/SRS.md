# RailwayX — Software Requirements Specification (SRS)

| Field | Value |
|---|---|
| Status | Draft for review |
| Version | 1.2 |
| Date | 2026-12-13 |
| Source of truth | `docs/PROJECT.md` v0.5 (2026-12-13) |
| Scope | Demo v0 slice; full MVP criteria |
| Related | `AGENTS.md`, `docs/PROJECT.md` |

> This SRS is subordinate to `docs/PROJECT.md`. It does **not** restate PRD requirement statements. It references PRD IDs (`FR-*`, `NFR-*`, `US-*`) and adds verification detail only.
>
> `docs/PROJECT.md` §5.1 defines **Demo v0**, the 30-requirement first working slice. The criteria below cover the full MVP; Demo v0 is the subset of those IDs.
>
> `[UNRESOLVED]` means the source documents do not define the value, rule, copy, or provider. Do not implement an invented rule; resolve it first.
>
> Every acceptance criterion below is a hard release gate when its requirement is in the active release scope: the Demo v0 IDs in `docs/PROJECT.md` §5.1, otherwise the Demo v1 **M** requirements. Where PROJECT.md marks a requirement **S** (Should), the criterion is MVP scope but not a hard release gate.

---

## 1. Scope and conventions

### 1.1 In scope

The demo MVP defined by `docs/PROJECT.md` Sections 3, 4, 5.1–5.2, 6, and 10. Requirement IDs are authoritative; this document adds testable acceptance criteria, exceptional behavior, permissions, constraints, and traceability.

### 1.2 Out of scope

See `docs/PROJECT.md` §5.3 for the complete future list. Each item below is excluded from this SRS and is not specified further:

- Passenger-initiated cancellation and refunds — future.
- Rescheduling after operational cancellation — future.
- Organization/team accounts and shared trips — future.
- NID verification — future.
- Admin fraud review — future.
- Velocity analytics — future.
- Bulk-booking flagging — future.
- Waitlist — future.
- Seat classes and fare buckets — future.
- Intermediate stops and segment pricing — future.
- Official partner/railway API integration — future.
- Native mobile apps — future.
- Automated refund and chargeback workflows — future.
- SMS notifications beyond OTP and push notifications — future.

### 1.3 Verification conventions

- **Status codes** below are verification targets, not an approved API contract. Routes, response envelopes, and error codes are `[UNRESOLVED]`.
- **Payment states** and **trip state names** use the PRD labels; canonical enum names are `[UNRESOLVED]`.
- **Time**: persisted timestamps are UTC and serialized as ISO-8601. Trip times and search dates use Asia/Dhaka (UTC+6); a search date is a Bangladesh calendar date.
- **Money**: BDT only, stored as integer minor units (paisa). No floating point, no multi-currency.
- **Proposed targets** from the PRD remain proposed until approved.
- **Test type key**: U = unit, I = integration, E = end-to-end, C = concurrency, S = security/authorization, P = performance/load, A = accessibility, D = database/index, M = manual/UAT.

### 1.4 Error semantics

| Condition class | Required outcome | Message requirement | Exact copy |
|---|---|---|---|
| Validation failure | 422 | Field-level indication; no internal details | `[UNRESOLVED]` |
| Invalid credentials | 401 | Generic; must not confirm whether an account exists | `[UNRESOLVED]` |
| Authenticated but denied | 403 | Safe denial; no target data | `[UNRESOLVED]` |
| Missing or intentionally hidden resource | 404 | Generic; no ownership/data leak | `[UNRESOLVED]` |
| State conflict (seat taken, sold out, invalid transition) | 409 | State-specific, non-technical | `[UNRESOLVED]` |
| Rate limited | 429 + `Retry-After` | Retry guidance | `[UNRESOLVED]` |
| Upstream PSP/SMS/email failure | 502/503 or safe retry state | Safe retry message; no false success | `[UNRESOLVED]` |
| Unexpected server failure | 500 | Correlation ID only; no stack trace or secrets | `[UNRESOLVED]` |

**Resource access decision:** Access to another user's resource — booking, trip, or manifest — returns **404**. Role-based denial returns **403**.

---

## 2. Actors and role-permission matrix

### 2.1 Actors

- **Passenger** — books and pays; views only their own bookings and tickets.
- **Staff** — manages only trips they own; no user management and no refund recording. Staff identity (RailwayX employee vs partner operator staff) is `[UNRESOLVED]` (UD-31).
- **Admin** — platform oversight, all trips/bookings/payments, staff management, trip reassignment, operational cancellation, manual refunds, audit review.
- **External systems** — PSP sandbox, email provider, SMS OTP provider. All are untrusted at the boundary.

### 2.2 Permission matrix by action

| Action | Passenger | Staff | Admin | Server-side scope |
|---|---|---|---|---|
| Register (public passenger signup) | ✅ | ❌ | ❌ | Passenger only |
| Log in / log out / reset password | ✅ | ✅ | ✅ | Self only |
| Verify email | ✅ | ✅ | ✅ | Self only |
| Verify phone by OTP | ✅ | ✅ | ✅ | Self only |
| Choose and persist language | ✅ | ✅ | ✅ | Self only |
| Search published future trips | ✅ | ✅ | ✅ | Public |
| View published trip details and availability | ✅ | ✅ | ✅ | Public |
| Create a booking and pay | ✅ | ❌ | ❌ | Authenticated passenger |
| Create or amend bookings manually | ❌ | ❌ | `[UNRESOLVED]` (UD-22) | No Staff manual booking creation/amendment |
| View own bookings and tickets | ✅ | ❌ | ✅ (all) | Owner or Admin |
| View bookings on owned trips | ❌ | ✅ (own trips) | ✅ (all) | `owner_staff_id` or Admin |
| View all bookings | ❌ | ❌ | ✅ | Admin only |
| Create a trip | ❌ | ✅ (own) | ✅ | Creator becomes owner |
| Edit a trip | ❌ | ✅ (own) | ✅ | `owner_staff_id` or Admin |
| Publish / unpublish a trip | ❌ | ✅ (own) | ✅ | `owner_staff_id` or Admin |
| View a trip manifest | ❌ | ✅ (own) | ✅ | `owner_staff_id` or Admin |
| Request operational cancellation | ❌ | ✅ (own trips) | ✅ (executes) | Request creates no state change |
| Execute operational cancellation | ❌ | ❌ | ✅ | Admin only |
| Reassign a trip to another Staff member | ❌ | ❌ | ✅ | Admin only; audited |
| Create / deactivate / reactivate Staff accounts | ❌ | ❌ | ✅ | Admin only; audited |
| Manage passenger accounts | ❌ | ❌ | ✅ | Admin only; audited |
| View payment reconciliation | ❌ | ✅ (own trips) | ✅ (all) | `owner_staff_id` or Admin |
| Record an operator-cancellation refund | ❌ | ❌ | ✅ (manual) | Admin only; audited |
| View audit log | ❌ | ✅ (own actions) | ✅ (all) | Self or Admin |
| View reports | ❌ | ❌ | ✅ | Admin only |

Every cell is enforced server-side. Hidden UI and client-side checks are not controls. Deny by default.

---

## 3. Constraints from recorded decisions

| ID | Constraint | Verification |
|---|---|---|
| C-01 | Inventory is internal demo inventory only; no upstream fulfillment or partner inventory feed. | No outbound inventory call exists; all trips/seats are RailwayX-managed (UD-01). |
| C-02 | Demo only. Production launch is blocked until a written ticket acceptance agreement with a supply partner exists. | Demo release notes and UI state the limitation; production launch checklist remains blocked (UD-02). |
| C-03 | Payments use PSP sandbox only; no production merchant account and no real money. | Sandbox base URL/credentials only; no live charge (UD-03, FR-PY-12). |
| C-04 | Every Demo v0 demo ticket and confirmation page displays the exact marker **DEMO – NOT VALID FOR TRAVEL**; the confirmation-email surface applies from Demo v1 and must show the same marker when present. | Exact-string assertions on ticket and confirmation page in Demo v0; confirmation-email assertion in Demo v1 (NFR-19, FR-TK-07). |
| C-05 | Passenger-initiated refunds are not supported. Exception: Admin may record a manual `system_failure` refund, including for `paid_after_expiry`; this is not a passenger-initiated flow. | No passenger refund action or endpoint; UI shows no refund CTA; Admin manual record is audited (UD-04, FR-BK-11, FR-AD-07). |
| C-06 | Operator cancellation creates pending refund records for confirmed bookings only, emails confirmed passengers, and requires manual Admin approval with full audit. Pending-payment bookings are expired and released with no refund record. Separately, Admin may record a manual `system_failure` refund covering `paid_after_expiry`; legal basis `[UNRESOLVED]`. | Integration test on cancellation; Staff refund attempt returns 403; `paid_after_expiry` manual `system_failure` refund test (UD-05, FR-AD-07). |
| C-07 | Default remedy is a full refund to the original payment method; credit only by explicit passenger choice. | Refund record captures method; credit path requires recorded opt-in (UD-05). |
| C-08 | No automated refund API is implemented. | Code-path and outbound-call test; manual record only (FR-AD-09). |
| C-09 | Individual Staff ownership. Each trip has `owner_staff_id`; no Organization entity; one centralized authorization policy. | Cross-Staff access tests; schema has no organization collection (UD-07). |
| C-10 | Ticket/QR generation sits behind an interface; `upstream_ticket_ref` is optional for future partner PNRs. | Contract test on ticket interface; optional-field persistence test (UD-02). |
| C-11 | Payments sit behind a `PaymentProvider` interface; the PSP may be swapped. | Adapter contract test; booking logic unchanged after provider swap (UD-03, FR-PY-11). |
| C-12 | Production PSP selection and merchant eligibility remain unresolved (UD-30). Demo v0 uses SSLCommerz sandbox behind the `PaymentProvider` interface; no live credentials. | Sandbox base URL/credentials only; production integration remains blocked. |
| C-13 | Partner reimbursement for operator-cancelled trips is undefined. | Flagged UD-32; no reimbursement assumption in code or reports. |
| C-14 | Staff identity is undefined. | Flagged UD-31; permissions depend only on the Staff role, not employment source. |
| C-15 | MongoDB is accessed only through Mongoose. Seat integrity is enforced by a unique index plus atomic conditional updates, not SQL-style constraints. Multi-document transactions require a replica set in local development and deployment. | Concurrency tests; deployment check confirms a replica set. |
| C-16 | Hold expiry is evaluated against `expires_at` at read/write time. MongoDB TTL indexes are not relied on for seat release; any TTL or sweeper is cleanup only. | Expired hold is not bookable even before cleanup runs. |
| C-17 | Money is stored as integer minor units (paisa); no floating point. | Schema/validation test rejects float money fields. |
| C-18 | The payment idempotency key is the PSP transaction ID. A late successful payment enters `paid_after_expiry`, requires Admin review, and never triggers an automatic refund. This is Demo v0 scope and is not deferred. | Duplicate webhook test; late-payment integration test asserts `paid_after_expiry` and no refund call. |
| C-19 | Auth uses BetterAuth with server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions (7-day lifetime [ASSUMPTION]) and CSRF protection on all state-changing requests. Web and API must share a parent domain or be proxied so cookies work. | Cookie-flag and CSRF assertions; session TTL test; deployment check confirms shared parent domain or proxy. |
| C-20 | Password reset and password change revoke all existing sessions. Password hashing uses argon2id, scrypt or bcrypt; the auth library default is accepted only if it is one of these. Plain or fast hashes are rejected. | Session-invalidation test; password-hash inspection test. |
| C-21 | Currency is BDT only; no multi-currency. Trip times and search dates use Asia/Dhaka (UTC+6); persisted timestamps are UTC. A search date is a Bangladesh calendar date. | Currency/timezone tests; search-date boundary test at Asia/Dhaka midnight. |
| C-22 | Demo v0 has no email verification; the pre-loaded passenger is already verified. Demo v1 email verification is SRS-U-22. | Demo v0 fixture is verified; no verification email is sent. |
| C-23 | Demo v0 has no support UI or support contact surface. Demo v1 support contact is SRS-U-23. | No support route or CTA in Demo v0. |
| C-24 | Payment methods enabled on the SSLCommerz sandbox account are `[UNRESOLVED]` (UD-41); do not assume bKash, Nagad, and card are all enabled. | Pending user verification; test only enabled methods. |
| C-25 | Staff cannot create or amend bookings manually. Admin manual booking remains `[UNRESOLVED]` (UD-22). | Staff attempts return 403; no Staff booking CRUD. |

---

## 4. Functional acceptance criteria

The PRD requirement text is normative and is not reproduced here. Each row adds verification detail for the referenced PRD ID.

### 4.1 Accounts and access

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-AC-01 | Valid unique email plus required fields → 201 and an unverified account. Duplicate email → 409 and no second account. Missing/invalid field or weak password → 422 with field-level errors. Password is stored only as a hash using argon2id, scrypt or bcrypt; the auth library default is accepted only if it is one of these, and plain or fast hashes are rejected. Password policy, auto-login, and exact copy `[UNRESOLVED]`. |
| FR-AC-02 | Valid unexpired unused token → email marked verified (200). Expired, reused, or invalid token → 400 with a safe error and resend option. Verification email is sent once per request; delivery target is 5 minutes. Token TTL `[UNRESOLVED]`. Demo v0 has no email verification; the pre-loaded passenger is verified (C-22). |
| FR-AC-03 | Valid credentials → 200 and a server-side session in an `httpOnly`, `Secure`, `SameSite=Lax` cookie. Invalid credentials → 401 with a generic message that does not reveal whether the email exists. Logout invalidates the session; the next protected action → 401. Session lifetime is 7 days [ASSUMPTION]. State-changing requests require CSRF protection. Concurrent-session policy `[UNRESOLVED]`. |
| FR-AC-04 | Reset request always returns 202, whether or not the email exists. Valid token plus new password → 200; old password no longer works and all existing sessions are revoked. Expired/reused token → 400. Remaining token TTL `[UNRESOLVED]`. |
| FR-AC-05 | Authenticated update of name/phone → 200 and persisted. Invalid Bangladesh phone → 422. Phone change sets phone verification to false and requires OTP. Name/phone normalization `[UNRESOLVED]`. |
| FR-AC-06 | Only `passenger`, `staff`, `admin` are accepted. Any other role value → 400/422 with no account or role change. A Mongoose schema enum plus application validation rejects an invalid role in a direct-write test. |
| FR-AC-07 | Admin creates Staff → 201 with role `staff`. Deactivation → target login denied (403) and next protected request denied. Reactivation → login succeeds. Non-Admin attempt → 403. Every mutation is audited. Exact session-revocation timing `[UNRESOLVED]`. |
| FR-AC-08 | Each privileged mutation writes actor ID, action, target type/ID, UTC timestamp, correlation ID, and outcome. Audit records cannot be updated or deleted through the application. No secrets, tokens, OTPs, passwords, or unnecessary PII in the payload. Privileged-action list and retention `[UNRESOLVED]`. |
| FR-AC-09 | Valid Bangladesh number → OTP challenge. Correct unexpired unused OTP → verified. Wrong, expired, or reused OTP → 400 and remains unverified. Resend beyond the limit → 429 with `Retry-After`. OTP length, TTL, attempt cap, and resend window `[UNRESOLVED]`. Phone is masked in logs. |
| FR-AC-10 | Language toggle is visible on public and authenticated pages. Selecting Bangla changes the UI language. Preference persists across reload and subsequent login. Locale keys/storage format `[UNRESOLVED]`. |
| FR-AC-11 | After the threshold, rate-limited actions → 429 with `Retry-After`; requests below the threshold are unaffected. Limits are enforced server-side and cannot be bypassed by the client. Endpoint thresholds and windows `[UNRESOLVED]`. |
| FR-AC-12 | High-risk actions require a valid CAPTCHA token. Missing/invalid token → 400/403. Replayed token is rejected. Accessibility alternative and protected-action list `[UNRESOLVED]`. |

### 4.2 Trips and search

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-TR-01 | Staff creates a trip with train name/number, origin, destination, departure time, arrival time, and single fare → 201 and a persisted trip owned by the creator; initial state (draft vs published) `[UNRESOLVED]`. Times are stored in UTC and displayed in Asia/Dhaka. Departure at/after arrival → 422. Fare ≤ 0 or invalid money format → 422. Unknown fields → 422. Fare representation `[UNRESOLVED]`. |
| FR-TR-02 | By the time a trip is published, it has exactly 100 seats numbered 1–100, with no duplicates and no seat class. Direct insert of seat 101 or a duplicate fails a unique index or schema validation. Seat-creation timing is `[UNRESOLVED]`. |
| FR-TR-03 | A draft trip never appears in passenger search. Its owner can retrieve and edit it; another Staff member cannot (404). Draft survives reload. |
| FR-TR-04 | Owner publishes a valid future trip → status published and appears in search. Unpublish → removed from search. Non-owner → 403. Past/invalid publish → 422. Effect on existing bookings and UD-08 policy `[UNRESOLVED]`. |
| FR-TR-05 | Search by origin, destination, and date returns only published future trips. Empty result → 200 with an empty collection. Draft/past/cancelled never appear. The search date is a Bangladesh calendar date (Asia/Dhaka). Stable ordering `[UNRESOLVED]`. |
| FR-TR-06 | Each result contains train, route, departure, arrival, fare, and seats remaining. `seats_remaining = 100 − active_holds − booked`, where active holds have `expires_at > now` at read time; expired holds are excluded. No passenger PII appears. Counts update after hold, expiry, and confirmation. |
| FR-TR-07 | Published future trip detail returns availability and fare. Active held and booked seats are unavailable; expired holds are available, evaluated from `expires_at` at read time. Draft/past/cancelled detail → 404 for a passenger. Availability consistency window `[UNRESOLVED]`. |
| FR-TR-08 | `seats_remaining = 0` → explicit sold-out state and no waitlist action. A booking attempt for a sold-out trip → 409 with state-specific message semantics. |
| FR-TR-09 | Staff trip list returns only trips with `owner_staff_id = actor`; Admin returns all. Direct access to another Staff member's trip → 404. Two-Staff isolation test is mandatory. |
| FR-TR-10 | Draft, past, and cancelled trips are excluded from passenger search and detail. “Past” is evaluated in Asia/Dhaka; the exact cut-off is `[UNRESOLVED]`. |

### 4.3 Booking

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-BK-01 | Selecting 1–100 available seats is accepted. Zero, more than 100, or duplicate seat IDs → 422. A held/booked seat → 409. All 100 seats are selectable when available. |
| FR-BK-02 | Exactly one passenger name per selected seat plus a lead email is required. Missing/blank name, count mismatch, or invalid email → 422. Name length/charset `[UNRESOLVED]`. |
| FR-BK-03 | Server total equals trip fare × seat count. Any client-supplied amount is ignored; a tampered amount has no effect on the recorded total. Fees/taxes are `[UNRESOLVED]`. |
| FR-BK-04 | Pending payment creates one hold per selected seat with an `expires_at`. Seats display as held. Hold is **10 minutes** (A10/UD-10, approved 2026-12-13). Hold creation is atomic. Expiry is evaluated from `expires_at` at read/write; TTL cleanup is not correctness. |
| FR-BK-05 | A pending booking receives a unique reference. Two concurrent creations receive distinct references. Reference format `[UNRESOLVED]`; collision retry is required. |
| FR-BK-06 | On PSP-confirmed payment failure, seats become bookable again immediately; on abandonment, seats become bookable at hold expiry. The booking becomes expired/payment-failed and no ticket is issued. Release is driven by `expires_at` checks, never by TTL deletion. |
| FR-BK-07 | Two concurrent requests for the same seat → exactly one 201/confirmed and one 409; a unique index plus atomic conditional updates prevent duplicate active allocation; no overbooking after repeated attempts. The loser can choose another seat. |
| FR-BK-08 | No per-person cap. One booking of 100 seats succeeds when all are available; 101 is rejected. Whether duplicate passenger identities are allowed `[UNRESOLVED]`. |
| FR-BK-09 | Payment initiation requires an explicit acknowledgment flag. Missing acknowledgment → 422. The control is not pre-checked. Acknowledgment covers passenger-initiated final sale and the operator-cancellation exception. Exact copy `[UNRESOLVED]`. |
| FR-BK-10 | Passenger sees only their own bookings. Another user's booking → 404. The view shows status, trip, seats, passengers, amount, and ticket. No Staff/Admin data leaks. |
| FR-BK-11 | No passenger cancel/refund action or endpoint exists. An attempted call → 404/405 (choice `[UNRESOLVED]`). The UI exposes no such action. |
| FR-BK-12 | Only the PRD states are accepted: pending payment, confirmed, expired, payment failed, cancelled by admin, and `paid_after_expiry`. Invalid transitions → 409. Terminal states are immutable. `paid_after_expiry` requires Admin review and never auto-refunds. Each transition records source, target, timestamp, and actor/process. Remaining canonical enum names `[UNRESOLVED]`. |

### 4.4 Payments

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-PY-01 | Payment initiation returns an SSLCommerz hosted sandbox checkout URL. RailwayX renders no card or wallet credential fields. Success, cancel, and timeout returns are handled without false confirmation. |
| FR-PY-02 | Which payment methods the SSLCommerz sandbox account enables is `[UNRESOLVED]` (UD-41); do not assume bKash, Nagad, and card are all enabled. A sandbox success returns the actual payment method. No real money is collected. No PAN, CVV, wallet PIN, or equivalent is stored or logged. |
| FR-PY-03 | Invalid signature → 401/400, no state change, and a logged alert. Duplicate event → one state transition, one ticket/receipt, and a 2xx response without reprocessing. Unknown booking reference → logged and alerted. The idempotency key is the PSP transaction ID. |
| FR-PY-04 | Valid success webhook → booking confirmed, seats booked, exactly one ticket. Confirmation target is under 30 seconds after successful payment. Repeated success does not issue another ticket. |
| FR-PY-05 | PSP-confirmed failure → booking not confirmed and seats released immediately. Abandoned payment → booking not confirmed; seats released at hold expiry. No ticket or receipt is sent. |
| FR-PY-06 | Server compares webhook amount, currency (BDT), and status with the booking. A mismatch → no confirmation, flag/alert, and no client-trusted amount. |
| FR-PY-07 | After success, exactly one receipt email is sent with amount, method, and reference. Delivery target is 5 minutes; retries occur on failure. |
| FR-PY-08 | Admin reconciliation lists bookings/payments with filterable status, provider reference, amount, and method. Staff sees only owned trips. No Staff all-access. |
| FR-PY-09 | A valid success webhook after hold expiry records the payment, sets the booking to `paid_after_expiry`, and flags it for Admin review. The payment is never silently lost and no automatic refund is issued; Admin may record a manual `system_failure` refund under `FR-AD-07`. If the seat was reallocated, no double allocation occurs. |
| FR-PY-10 | No passenger refund action or endpoint. Disputes/chargebacks are recorded as manual Admin exceptions with an audit entry. The passenger UI shows no refund CTA. |
| FR-PY-11 | Contract tests pass for the `PaymentProvider` interface. Switching sandbox provider configuration does not change booking/payment domain logic. Interface method list `[UNRESOLVED]`. |
| FR-PY-12 | Demo runtime accepts SSLCommerz sandbox configuration only and performs no live charge. A production credential/URL guard is verified. Enforcement mechanism `[UNRESOLVED]`. |

### 4.5 Localization

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-LC-01 | A visible toggle exists on public and authenticated pages with Bangla and English options. Switching updates the rendered UI without losing the current flow. Default locale `[UNRESOLVED]`. |
| FR-LC-02 | Selected locale persists across reload and login. Authenticated preference is stored per user; anonymous persistence `[UNRESOLVED]`. |
| FR-LC-03 | Search, trip, booking, payment, ticket, and validation messages have both `bn` and `en` values. No raw translation key appears in UI. Automated missing-key check fails the build. Bangla renders without truncation. |

### 4.6 Ticketing and email

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-TK-01 | A confirmed booking generates exactly one unique ticket code. Uniqueness is enforced by a unique index. Pending, expired, and failed bookings have no ticket code. |
| FR-TK-02 | Confirmation shows trip, seats, passengers, amount, and ticket code/QR. Only the booking owner can view it. QR payload and encoding `[UNRESOLVED]`. |
| FR-TK-03 | Verification, password reset, booking confirmation, and payment receipt emails are each sent on their trigger. No confirmation/receipt email is sent for failed or abandoned payment. |
| FR-TK-04 | Simulated email failure is logged and retried; the booking remains confirmed and no rollback occurs. Retry schedule and alert threshold `[UNRESOLVED]`. |
| FR-TK-05 | With email delivery disabled, the ticket remains available in the passenger account and is retrievable. Email is not required to access it. |
| FR-TK-06 | Ticket and confirmation contain the independent-platform, not-official, and not-valid-for-travel statements. Exact legal copy `[UNRESOLVED]`. |
| FR-TK-07 | In Demo v0 the exact string **DEMO – NOT VALID FOR TRAVEL** is visible on the ticket and confirmation page; the confirmation-email surface is required from Demo v1. Exact case, spacing, and dash are asserted; the marker is not hidden by CSS, image, or tooltip. |
| FR-TK-08 | `upstream_ticket_ref` is an optional field (absent or null). When a partner reference is supplied it persists; when absent the demo flow still works. It does not replace the RailwayX ticket code. Max length/charset `[UNRESOLVED]`. |
| FR-TK-09 | Ticket/QR generation is behind an interface. A contract test proves the booking flow is unchanged when the implementation is swapped. Interface specification `[UNRESOLVED]`. |

### 4.7 Staff operations

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-ST-01 | Dashboard lists only the actor's trips with booking counts. Counts match database records by status. Zero-trip state renders safely. No other Staff member's trip appears. |
| FR-ST-02 | Manifest for an owned trip shows seat, passenger name, booking reference, and payment status. Another Staff member's manifest → 404. Pagination/export `[UNRESOLVED]`. |
| FR-ST-03 | Staff A cannot read or modify Staff B's trips, bookings, or manifests. The server returns 404. UI hiding alone fails the test. Automated isolation test is mandatory. |
| FR-ST-04 | Staff calls to user-management or refund actions → 403. No corresponding UI control exists. Denial logging `[UNRESOLVED]`. |
| FR-ST-05 | Staff cancellation request creates a request record without changing trip state. Admin approval executes FR-AD-05. Duplicate requests are idempotent. The request is audited. |
| FR-ST-06 | Every trip has a non-null `owner_staff_id`. All ownership checks flow through one authorization policy. Access is denied by default. Direct-object-reference tests cover read and write. No Organization collection exists. |
| FR-ST-07 | Admin reassignment changes ownership and is audited. The old Staff member loses access on the next request; the new owner gains it. Existing bookings are unchanged. In-flight session behavior `[UNRESOLVED]`. |

### 4.8 Admin operations

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-AD-01 | Admin lists/searches users and Staff, creates Staff, and deactivates/reactivates accounts. Invalid role → 400. Non-Admin → 403. Each mutation is audited. |
| FR-AD-02 | Admin lists all trips, filters them, and can view/manage any trip without ownership restriction. Mutations are audited. |
| FR-AD-03 | Admin lists all bookings, passengers, and payment statuses and can search them. Staff cannot obtain all-booking access. PII access logging/retention `[UNRESOLVED]`. |
| FR-AD-04 | Reports show bookings, revenue, payment status, and trip utilization. Totals reconcile to source records. Date range, definitions, and export `[UNRESOLVED]`. |
| FR-AD-05 | Cancelling a trip marks it cancelled and removes it from search. Each confirmed affected booking gets a pending refund record with reason `operator_cancellation`, and each passenger is emailed. Cancellation is audited and idempotent. Pending-payment bookings are expired and their seats released with no refund record. |
| FR-AD-06 | Admin views/filters the immutable audit log. Only Admin has full access; Staff sees own actions. Pagination/retention `[UNRESOLVED]`. |
| FR-AD-07 | Admin approves/records a manual refund with approver, amount, method, timestamp, and reason code `operator_cancellation` or `system_failure` (including `paid_after_expiry`). A full audit entry is written. Passenger-initiated refunds remain unsupported. Staff attempt → 403. No PSP refund API is called. Legal basis for `system_failure` refunds is `[UNRESOLVED]`. |
| FR-AD-08 | Default refund method is the original payment method. Credit is recorded only after an explicit passenger choice. Without a recorded choice, the default refund path applies. Choice-capture mechanism `[UNRESOLVED]`. |
| FR-AD-09 | No automated refund outbound call exists. Tests assert the manual-only path and reject any automatic PSP refund invocation. |

### 4.9 Notifications

| PRD ID | Testable acceptance criteria |
|---|---|
| FR-NT-01 | Email is used for verification, reset, confirmation, and receipt. SMS is used only for OTP. No SMS booking notification is sent. Delivery target is 5 minutes for email. |

---

## 5. Non-functional acceptance criteria

| PRD ID | Measurable verification |
|---|---|
| NFR-01 | Load test reports search p95 < 2 s and core API p95 < 500 ms under the approved MVP load profile. Load profile `[UNRESOLVED]`; targets are proposed. |
| NFR-02 | Monthly availability measured at 99.5% for booking and payment flows, excluding approved maintenance. Monitoring source and exclusion policy `[UNRESOLVED]`; target is proposed. |
| NFR-03 | A unique index plus atomic conditional updates prevent duplicate active seat allocation; multi-document transactions run on a replica set. Zero double allocations in integration/concurrency tests. |
| NFR-04 | Parallel same-seat attempts produce exactly one success. Test repeated at least 100 iterations with no oversell. |
| NFR-05 | Authorization tests cover every role/action cell. Input validation rejects unknown/invalid fields. CSRF protection is verified on state-changing requests. Secret scan finds no committed secrets. OWASP checklist review is recorded. |
| NFR-06 | Invalid signatures rejected; replayed webhooks idempotent by PSP transaction ID; amount/currency mismatches rejected; no raw card data in database or logs. |
| NFR-07 | PII inventory exists. Logs contain no full phone numbers, passwords, tokens, OTPs, or payment payloads. Retention/deletion policy `[UNRESOLVED]`. |
| NFR-08 | Automated backups are configured and a restore test succeeds. Alerts exist for payment, booking, and email failures. RPO/RTO `[UNRESOLVED]`. |
| NFR-09 | Every request has a correlation ID in structured logs. Metrics cover search, booking, payment, and email outcomes. Logs contain no secrets. |
| NFR-10 | 100 seats per trip are supported. Concurrent-user target `[UNRESOLVED]`; load test demonstrates no seat-integrity failure. |
| NFR-11 | Core passenger flows are tested with automated accessibility checks plus manual keyboard and screen-reader checks against WCAG 2.1 AA. Target is proposed. |
| NFR-12 | Mobile-first responsive behavior is verified at mobile and desktop widths. Supported browser list `[UNRESOLVED]`. |
| NFR-13 | Bangla and English UI pass the localization acceptance checks. Email/ticket localization remains out of MVP scope. |
| NFR-14 | SPF, DKIM, and DMARC pass for the sending domain. Failed transactional emails retry; bounce handling `[UNRESOLVED]`. |
| NFR-15 | TypeScript strict mode is enabled; lint, type-check, and automated tests pass in CI. No committed secrets. API/schema changes are documented. |
| NFR-16 | Terms, no-refund disclosure, independent-platform disclaimer, and demo disclaimer are reviewed and approved before release. Legal approver `[UNRESOLVED]`. |
| NFR-17 | Bangla text renders without truncation or broken layout in supported browsers and low-bandwidth conditions. Viewport matrix `[UNRESOLVED]`. |
| NFR-18 | OTPs are time-limited, single-use, and rate-limited. Phone numbers are masked in logs. TTL and attempt limits `[UNRESOLVED]`. |
| NFR-19 | Exact demo marker appears on the Demo v0 ticket and confirmation page; the confirmation email is checked from Demo v1. Automated exact-string test. |
| NFR-20 | Refund records contain reason code, approver, amount, and UTC timestamp. Audit records are append-only. Immutability test is mandatory. |

---

## 6. Exceptional scenarios

### EX-01 — Payment succeeds after hold expiry

**Trigger:** A valid success webhook arrives after the seat hold expired, and the seats may have been released or rebooked.

**Required behavior**
- Record the payment exactly once; do not lose it.
- Do not double-allocate a seat that was already released or rebooked.
- Set the booking to `paid_after_expiry` and flag it in the Admin reconciliation view for manual resolution.
- No automatic refund is issued; Admin may record a manual `system_failure` refund under `FR-AD-07`.
- Passenger notification copy is `[UNRESOLVED]`.

**Acceptance:** Integration test with a delayed webhook after expiry; payment record exists, booking is `paid_after_expiry`, no duplicate seat allocation, and Admin can resolve. No refund call is made.

`[UNRESOLVED]` Passenger notification copy and the manual remedy options offered to Admin.

### EX-02 — Duplicate webhook

**Trigger:** The same PSP event is delivered two or more times.

**Required behavior**
- Exactly one state transition.
- Exactly one ticket, one receipt, and one confirmation email.
- Duplicate deliveries return 2xx without reprocessing.
- Invalid signature is rejected before duplicate handling.
- Duplicate detection uses the PSP transaction ID as the idempotency key.

**Acceptance:** Integration test sends the same event three times; state, ticket, and email counts remain one.

### EX-03 — Double-booking race

**Trigger:** Two or more passengers submit the same seat concurrently.

**Required behavior**
- Exactly one request succeeds and confirms the seat.
- Losing requests receive 409 and can choose another seat.
- A unique index plus atomic conditional updates prevent duplicate active allocation.
- No orphan hold, double charge, or double ticket.

**Acceptance:** Concurrency test with simultaneous requests, repeated at least 100 times, produces zero oversell.

### EX-04 — OTP failure

**Trigger:** Wrong, expired, or reused OTP; SMS provider timeout; resend abuse.

**Required behavior**
- Wrong/expired/reused OTP → 400 and the number remains unverified.
- Resend beyond the limit → 429 with `Retry-After`.
- Provider failure shows a safe retryable error; never a false “verified” state.
- Phone numbers are masked in logs.

**Acceptance:** Integration test with a mocked SMS provider covers wrong, expired, reused, and unavailable paths.

`[UNRESOLVED]` OTP TTL, attempt cap, lockout policy, and provider fallback (UD-25).

### EX-05 — Trip cancelled with active bookings

**Trigger:** Admin cancels a trip that has confirmed bookings and possibly pending-payment bookings.

**Required behavior**
- Trip becomes cancelled and disappears from passenger search.
- Each confirmed affected booking gets a pending refund record with reason `operator_cancellation`.
- Pending-payment bookings are expired and their seats released, with no refund record.
- Each affected passenger receives an email with cancellation, refund amount, and expected timeline.
- Admin approves and records each refund manually; Staff cannot.
- Every decision is audited; no automated refund API is used.

**Acceptance:** Integration/E2E test with confirmed and pending bookings verifies confirmed refund records, pending-payment expiry and seat release, emails, permissions, and audit entries.

`[UNRESOLVED]` Final refund timeline and partner reimbursement (UD-32).

### EX-06 — Invalid webhook signature

**Trigger:** A webhook with a missing, malformed, or invalid signature.

**Required behavior:** Reject with 401/400, make no state change, log the attempt, and alert on repeated failures. Never trust payload data before signature verification.

**Acceptance:** Security integration test; booking and payment state remain unchanged.

### EX-07 — Amount or currency mismatch

**Trigger:** PSP reports an amount or currency different from the server-calculated booking total.

**Required behavior:** Do not confirm; flag the payment; alert; retain the payment record for manual Admin resolution. Currency must be BDT.

**Acceptance:** Integration test with mismatched amount and with non-BDT currency.

### EX-08 — Email delivery failure

**Trigger:** Confirmation, receipt, verification, or reset email fails or times out.

**Required behavior:** Log and retry; booking remains confirmed; ticket remains available in the account; no rollback. Repeated failure alerts.

**Acceptance:** Integration test with a mocked failing email provider.

### EX-09 — Cross-Staff access attempt

**Trigger:** Staff A requests Staff B's trip, manifest, bookings, or payment view.

**Required behavior:** Deny server-side with 404; return no target data; record the denial if logging is approved. UI hiding is insufficient.

**Acceptance:** Security test with two Staff accounts and direct-object-reference requests.

---

## 7. Traceability

Demo v0 = **Y** for the 30 requirement IDs listed in `docs/PROJECT.md` §5.1; all other requirement IDs are **N**. The user-story table is not ID-based; Demo v0 scope is traced through 7.1–7.2.

### 7.1 Functional requirements → test type

| Requirement | Test type | Demo v0 | Requirement | Test type | Demo v0 |
|---|---|---|---|---|---|
| FR-AC-01 | I, E, S | N | FR-AC-02 | I, E | N |
| FR-AC-03 | I, E, S | Y | FR-AC-04 | I, E, S | N |
| FR-AC-05 | I, E | N | FR-AC-06 | I, D, S | N |
| FR-AC-07 | I, E, S | N | FR-AC-08 | I, S | N |
| FR-AC-09 | I, E, S | N | FR-AC-10 | E, A | N |
| FR-AC-11 | I, S, P | N | FR-AC-12 | I, E, S | N |
| FR-TR-01 | I, D | N | FR-TR-02 | I, D | Y |
| FR-TR-03 | I, E | N | FR-TR-04 | I, E, S | N |
| FR-TR-05 | I, E | Y | FR-TR-06 | I, E | Y |
| FR-TR-07 | I, E | Y | FR-TR-08 | I, E | N |
| FR-TR-09 | I, S | N | FR-TR-10 | I, E | N |
| FR-BK-01 | I, E | Y | FR-BK-02 | I, E | Y |
| FR-BK-03 | U, I | Y | FR-BK-04 | I, C | Y |
| FR-BK-05 | I, C | Y | FR-BK-06 | I, C | Y |
| FR-BK-07 | C, I | Y | FR-BK-08 | I, E | N |
| FR-BK-09 | E | N | FR-BK-10 | I, E, S | N |
| FR-BK-11 | I, E | N | FR-BK-12 | I, U | Y |
| FR-PY-01 | I, E | Y | FR-PY-02 | E | N |
| FR-PY-03 | I, S | Y | FR-PY-04 | I, E | Y |
| FR-PY-05 | I | Y | FR-PY-06 | I, S | Y |
| FR-PY-07 | I, E | N | FR-PY-08 | I, E | N |
| FR-PY-09 | I, C | Y | FR-PY-10 | I, E | N |
| FR-PY-11 | U, I | Y | FR-PY-12 | I, S | Y |
| FR-LC-01 | E, A | N | FR-LC-02 | E | N |
| FR-LC-03 | E, A | N | FR-TK-01 | I, D | Y |
| FR-TK-02 | E | Y | FR-TK-03 | I, E | N |
| FR-TK-04 | I | N | FR-TK-05 | E | N |
| FR-TK-06 | E | N | FR-TK-07 | E | Y |
| FR-TK-08 | I, D | Y | FR-TK-09 | U, I | Y |
| FR-ST-01 | I, E | N | FR-ST-02 | I, E, S | N |
| FR-ST-03 | I, S | N | FR-ST-04 | I, S | N |
| FR-ST-05 | I, E | N | FR-ST-06 | I, S | N |
| FR-ST-07 | I, S | N | FR-AD-01 | I, E, S | N |
| FR-AD-02 | I, E | N | FR-AD-03 | I, E, S | N |
| FR-AD-04 | I, E | N | FR-AD-05 | I, E | N |
| FR-AD-06 | I, S | N | FR-AD-07 | I, E, S | N |
| FR-AD-08 | I, E | N | FR-AD-09 | I, S | N |
| FR-NT-01 | I, E | N | — | — | — |

### 7.2 Non-functional requirements → test type

| Requirement | Test type | Demo v0 | Requirement | Test type | Demo v0 |
|---|---|---|---|---|---|
| NFR-01 | P | N | NFR-02 | P, M | N |
| NFR-03 | I, C, D | Y | NFR-04 | C | Y |
| NFR-05 | S, I | Y | NFR-06 | I, S | Y |
| NFR-07 | S, M | N | NFR-08 | I, M | N |
| NFR-09 | I, M | N | NFR-10 | P, C | N |
| NFR-11 | A, M | N | NFR-12 | E, A | N |
| NFR-13 | E, A | N | NFR-14 | I, M | N |
| NFR-15 | U, I, M | N | NFR-16 | M | N |
| NFR-17 | E, A | N | NFR-18 | I, S | N |
| NFR-19 | E | N | NFR-20 | I, S | N |

### 7.3 User stories → test type

| Story | Test type | Story | Test type |
|---|---|---|---|
| US-01 | E | US-02 | E |
| US-03 | E | US-04 | E, C |
| US-05 | E, I | US-06 | E, I |
| US-07 | E | US-08 | E |
| US-09 | E, S | US-10 | E, S |
| US-11 | E | US-12 | E, I |
| US-13 | C | US-14 | I, S |
| US-15 | E, A | US-16 | E, I |
| US-17 | E, I | US-18 | I, S, P |

---

## 8. Unresolved items affecting verification

| ID | Ambiguity | Affected requirements | Needed by |
|---|---|---|---|
| SRS-U-01 | Staff identity: RailwayX employees or partner staff? | Role matrix, FR-ST-* | Before implementation |
| SRS-U-04 | OTP length, TTL, attempt cap, resend window, provider, fallback | FR-AC-09, NFR-18 | Before OTP work |
| SRS-U-05 | Rate-limit thresholds/windows and CAPTCHA provider/actions | FR-AC-11, FR-AC-12 | Before abuse-control work |
| SRS-U-11 | Credit-choice capture, refund timeline, and legal basis for `system_failure` refunds | FR-AD-07, FR-AD-08, EX-05 | Before refund work |
| SRS-U-12 | Report definitions, date range, and export | FR-AD-04 | Before reporting work |
| SRS-U-13 | Email retry schedule, bounce handling, and exact legal copy | FR-TK-03, FR-TK-06, NFR-14 | Before email work |
| SRS-U-14 | Browser support list, viewport matrix, and default locale | NFR-11, NFR-12, NFR-17, FR-LC-01 | Before QA |
| SRS-U-15 | PII retention/deletion, audit retention, and privileged-action list | NFR-07, FR-AC-08, FR-AD-06 | Before launch |
| SRS-U-16 | Partner reimbursement for operator-cancelled trips (UD-32) | FR-AD-05, FR-AD-08 | Before production launch |
| SRS-U-17 | Whether unverified phone may book (UD-24) | FR-AC-09, US-16 | Before booking work |
| SRS-U-18 | Deployment topology and email provider (UD-13, UD-14) | NFR-02, NFR-08, NFR-15 | `[UNRESOLVED]`; not blocking the Demo v0 scaffold. Resolve before deployment work; the email provider is Demo v1 scope. |
| SRS-U-19 | Production PSP selection and merchant eligibility (UD-30); Demo v0 uses SSLCommerz sandbox | FR-PY-01, FR-PY-11 | Before production payments |
| SRS-U-22 | Email verification policy for Demo v1: required before booking, token TTL, and resend limits (UD-39) | FR-AC-02 | Demo v1 only; not blocking the Demo v0 scaffold. |
| SRS-U-23 | Support contact and support UI for Demo v1 (UD-40); no support UI in Demo v0 | None yet in Demo v0 | Before Demo v1 support work |
| SRS-U-24 | Payment methods enabled on the SSLCommerz sandbox account (UD-41); pending user verification | FR-PY-01, FR-PY-02 | `[UNRESOLVED]`; not blocking the Demo v0 scaffold. Owner action: verify enabled methods before payment testing. |
| SRS-U-25 | Whether Admin can create or amend bookings manually (UD-22); Staff cannot | Role matrix, FR-BK-* | Before Admin booking work |

### Resolved on 2026-12-13

| ID | Resolution |
|---|---|
| SRS-U-06 | Final seat-hold duration is **10 minutes** (`PROJECT.md` v0.5, A10/UD-10). Expiry is evaluated from `expires_at` at read/write time; TTL cleanup is not correctness. |
| SRS-U-03 | Use `docs/API.md` and `docs/openapi.yaml` as the API contract for response envelopes, error codes, and exact error copy. |
| SRS-U-07 | Booking reference is a random 8-character uppercase code. Demo v0 shows the ticket code only; QR payload is deferred to Demo v1. |
| SRS-U-20 | Development and demo use a MongoDB Atlas free cluster; read the URI from `MONGODB_URI`. [ASSUMPTION: verify transactions/replica-set support in official Atlas docs before use.] |
| SRS-U-21 | Minimum password length is 8; concurrent sessions are allowed; registration does not auto-login. Demo v0 has no registration. |

### Resolved on 2026-12-11

| ID | Resolution |
|---|---|
| SRS-U-02 | Server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions via BetterAuth, 7-day lifetime [ASSUMPTION]. CSRF protection applies to all state-changing requests. Password reset and password change revoke all sessions. Hashing must use argon2id, scrypt or bcrypt. Web and API share a parent domain or are proxied so cookies work. [ASSUMPTION: verify BetterAuth MongoDB adapter, cookie sessions, and CSRF behavior against official docs before implementing.] |
| SRS-U-08 | Idempotency key is the PSP transaction ID. A late payment enters `paid_after_expiry`, requires Admin review, and never triggers an automatic refund. |
| SRS-U-09 | Demo v0 uses SSLCommerz sandbox behind the `PaymentProvider` interface. Production PSP and merchant eligibility remain SRS-U-19. |
| SRS-U-10 | Operator cancellation affects confirmed bookings only. Pending-payment bookings are expired and released with no refund record. |

---

## 9. Approval

| Role | Responsibility | Status |
|---|---|---|
| Product | Confirm scope and unresolved business rules | Pending |
| Engineering | Confirm technical feasibility and test approach | Pending |
| QA | Confirm criteria are measurable and automatable | Pending |
| Legal/Compliance | Confirm terms, demo disclaimer, refund language | Pending |
