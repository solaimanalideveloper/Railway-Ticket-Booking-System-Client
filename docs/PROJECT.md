# RailwayX — Product Requirements Document

| Field | Value |
|---|---|
| Status | Demo v0 target; Demo v1 and production launch blocked |
| Version | 0.5 |
| Last updated | 2026-12-13 |
| Owner | Product |
| Related | `AGENTS.md`, `docs/` |
| Repository state | Documentation only; no application code present |

> RailwayX is an independent railway booking platform. It is **not** an official Bangladesh Railway system and does not assume official API access, official ticket issuance, or gate acceptance. The demo MVP uses internal demo inventory; production supply and ticket acceptance remain launch blockers.
>
> **Current delivery mode:** Demo only. No real payments. All demo tickets and confirmations must display **DEMO – NOT VALID FOR TRAVEL**. Production launch is blocked until a written ticket acceptance agreement exists with a supply partner.
>
> **Delivery sequence:** **Demo v0** is the 30-requirement first working slice in §5.1. **Demo v1** is the full demo MVP in §5.2 and §10. Demo v0 does not satisfy the Demo v1 release gate.
>
> **Assumption convention:** `[ASSUMPTION]` marks a new claim that is not yet verified. Approved decisions, existing repository facts, and already-approved scope are not tagged.

---

## 1. Problem, Vision, and Target Users

### 1.1 Problem

Intercity rail passengers in Bangladesh face fragmented and inconvenient booking experiences: physical queues, limited real-time visibility, manual agent processes, and uncertain confirmation. Existing digital options are often difficult to use on mobile, unclear about availability, and inconsistent about what happens after payment.

RailwayX aims to provide a simple, transparent, mobile-first booking experience for a defined set of trips, while giving operational staff and administrators the tools to publish inventory, manage bookings, and handle exceptions.

Because RailwayX has **no official railway API integration**, the MVP must be explicit about what it controls. The demo product validates demand and operations using internal demo inventory managed inside RailwayX. No real money is collected, and no demo ticket is valid for travel. The upstream supply, legal authority to sell, and production ticket acceptance model are not established.

Bangladesh context: the MVP includes a Bangla and English UI, bKash/Nagad/card payments through one PSP in sandbox, phone OTP, and basic rate limiting plus CAPTCHA. NID verification, admin fraud review, velocity analytics, and bulk-booking flagging are future work. [ASSUMPTION: passenger demand, payment-method mix, and OTP delivery reliability are not yet validated.]

### 1.2 Vision

Make intercity rail booking simple, transparent, and reliable for passengers and staff through an independent digital platform.

### 1.3 Product principles

- **Simple first.** One clear search-to-ticket flow; no unnecessary options.
- **Mobile-first.** Designed for low-bandwidth, mobile users.
- **Transparent.** Clear fares, seat availability, payment status, and platform limitations.
- **Reliable.** No double bookings, no lost payments, no silent failures.
- **Honest positioning.** Never imply official railway affiliation or official ticket issuance.
- **Operationally realistic.** Admin can handle exceptions even when there is no passenger-initiated refund flow, including operator-cancellation refunds.

### 1.4 Target users

| User | Description | Primary needs |
|---|---|---|
| **Passenger** | Individual, family, or group traveler booking intercity rail tickets | Find trips, see availability, book seats, pay, receive confirmation |
| **Staff** | Operational user who publishes and manages trip inventory | Create trips, manage seat inventory, view manifests and bookings |
| **Admin** | Platform administrator responsible for oversight and exceptions | Manage users/staff, all trips, bookings, payments, reports, and operational issues |

Secondary stakeholders: payment provider, email provider, SMS OTP provider, legal/compliance reviewer, customer support (admin-handled in MVP).

### 1.5 Goals and success metrics

**Business goals**
- Demonstrate a working end-to-end demo booking flow.
- Validate demand for independent railway booking without implying production readiness.
- Establish reliable sandbox payment and email confirmation.
- Give staff and admin enough control to operate the demo without engineering intervention.

**Proposed MVP metrics**
| Metric | Target |
|---|---|
| Search-to-booking conversion | Establish baseline; improve after launch |
| Payment success rate | ≥ 95% of initiated payments (proposed) |
| Double-booking incidents | 0 |
| Booking confirmation time | < 30 seconds after successful payment (proposed) |
| Email delivery | ≥ 98% within 5 minutes (proposed) |
| Search API p95 latency | < 2 seconds (proposed) |
| Platform availability | 99.5% monthly (proposed) |

Targets are proposals and require approval.

---

## 2. Roles and Permissions

### 2.1 Role definitions

- **Passenger** — end customer. Can search, book, pay, and view their own bookings and tickets. Cannot manage inventory or other users.
- **Staff** — operational role. Can create, edit, publish, and unpublish trips they own; view bookings and manifests for those trips. Each trip has exactly one owning Staff member. Cannot manage users, issue refunds, or access other staff members' trips. Admin can reassign a trip to another Staff member.
- **Admin** — platform administrator. Can manage users and staff, view and manage all trips, view all bookings and payments, access reports, and handle operational exceptions.

> **Role naming:** The project uses **Passenger**, **Admin**, and **Staff** consistently. `AGENTS.md` is aligned with these names.
>
> **Staff identity (unresolved):** The PRD does not define whether Staff are RailwayX employees or partner operator staff (UD-31).

### 2.2 Permission matrix

| Capability | Passenger | Staff | Admin |
|---|---|---|---|
| Register (self-service passenger only) | ✅ | — | — |
| Log in / log out / reset password | ✅ | ✅ | ✅ |
| Set preferred language | ✅ | ✅ | ✅ |
| Verify phone by OTP | ✅ | ✅ | ✅ |
| Search published trips | ✅ | ✅ | ✅ |
| View trip details and availability | ✅ | ✅ | ✅ |
| Book and pay | ✅ | — | — |
| Create or amend bookings manually | — | ❌ | `[UNRESOLVED]` (UD-22) |
| View own bookings and tickets | ✅ | — | — |
| View all bookings | — | Own trips only | ✅ |
| Create/edit trips | — | Own trips | ✅ |
| Publish/unpublish trips | — | Own trips | ✅ |
| View trip manifests | — | Own trips | ✅ |
| Manage users and staff accounts | — | — | ✅ |
| Reassign a trip to another Staff member | — | — | ✅ |
| View all payments and reconciliation | — | Own trips | ✅ |
| Operational trip cancellation | — | Request only | ✅ |
| Record operator-cancellation refunds | — | — | ✅ (manual, audited) |
| View audit log | — | Own actions | ✅ |

Authorization is enforced server-side. Hidden UI is never an access control.

---

## 3. Functional Requirements

Priority: **M** = Must for MVP, **S** = Should for MVP, **C** = Could / future.

### 3.1 Accounts and access

| ID | Requirement | Priority |
|---|---|---|
| FR-AC-01 | Passengers can register with name, email, and password. | M |
| FR-AC-02 | Passengers can verify their email via a time-limited link. | M |
| FR-AC-03 | Users can log in and log out securely. | M |
| FR-AC-04 | Users can request a password reset via email. | M |
| FR-AC-05 | Passengers can view and update their name and phone number. | S |
| FR-AC-06 | The system supports exactly three roles: Passenger, Staff, Admin. | M |
| FR-AC-07 | Admin can create, deactivate, and reactivate Staff accounts. | M |
| FR-AC-08 | Privileged actions are recorded in an audit log. | M |
| FR-AC-09 | Passengers can verify a Bangladesh phone number via OTP. | M |
| FR-AC-10 | Users can choose Bangla or English; the preference persists. | M |
| FR-AC-11 | Registration, login, booking, and payment initiation are rate-limited. | M |
| FR-AC-12 | CAPTCHA or equivalent bot protection applies to high-risk actions. | M |

### 3.2 Trips and search

| ID | Requirement | Priority |
|---|---|---|
| FR-TR-01 | Staff can create a trip with train name/number, origin, destination, departure time, arrival time, and single fare. Times are displayed in Asia/Dhaka and stored in UTC. | M |
| FR-TR-02 | Each trip has exactly 100 seats, numbered 1–100. No seat classes. | M |
| FR-TR-03 | Staff can save a trip as draft. | M |
| FR-TR-04 | Staff can publish and unpublish their own trips. | M |
| FR-TR-05 | Passengers can search published, future trips by origin, destination, and date. The search date is a Bangladesh calendar date (Asia/Dhaka). | M |
| FR-TR-06 | Search results show train, route, times, fare, and seats remaining. `seats_remaining` excludes expired holds, evaluated from `expires_at` at read time. | M |
| FR-TR-07 | Trip detail shows seat availability and fare. Expired holds are treated as available, evaluated from `expires_at` at read time. | M |
| FR-TR-08 | Sold-out trips show a clear sold-out state. No waitlist. | M |
| FR-TR-09 | Staff see only their own trips; Admin sees all trips. | M |
| FR-TR-10 | Draft, past, and cancelled trips are excluded from passenger search. “Past” is evaluated in Asia/Dhaka. | M |

### 3.3 Booking

| ID | Requirement | Priority |
|---|---|---|
| FR-BK-01 | Passengers can select one or more available seats, up to all 100 seats on a trip. | M |
| FR-BK-02 | Passengers enter a passenger name for each selected seat and a lead contact email. | M |
| FR-BK-03 | The server calculates the total fare. Client-supplied prices are never trusted. | M |
| FR-BK-04 | Selected seats are held temporarily while payment is pending. | M |
| FR-BK-05 | A pending booking is created with a unique booking reference. | M |
| FR-BK-06 | Seats are released immediately when the PSP confirms payment failure, and at hold expiry when payment is abandoned. Hold expiry is evaluated from `expires_at`; a sweeper is cleanup only, not release logic. | M |
| FR-BK-07 | Concurrent requests for the same seat result in exactly one successful booking. | M |
| FR-BK-08 | There is no per-person ticket limit. A single booking may include up to 100 seats. | M |
| FR-BK-09 | Passengers must acknowledge that passenger-initiated sales are final before payment; operator-cancellation refunds follow FR-AD-05. | M |
| FR-BK-10 | Passengers can view their own bookings and ticket status. | M |
| FR-BK-11 | There is no passenger-initiated cancellation or refund flow in the MVP. | M |
| FR-BK-12 | Booking states are: pending payment, confirmed, expired, payment failed, cancelled by admin, and `paid_after_expiry` for late payment requiring Admin review. | M |

### 3.4 Payments

| ID | Requirement | Priority |
|---|---|---|
| FR-PY-01 | Payment is completed through SSLCommerz hosted checkout in sandbox for Demo v0. | M |
| FR-PY-02 | The SSLCommerz sandbox account must enable bKash, Nagad, and card [ASSUMPTION: A18]; which methods are actually enabled is `[UNRESOLVED]` (UD-41). No real money is collected; RailwayX does not handle raw card data. | M |
| FR-PY-03 | Payment webhooks are signature-verified and processed idempotently; the idempotency key is the PSP transaction ID. | M |
| FR-PY-04 | A successful payment confirms the booking and issues the ticket. | M |
| FR-PY-05 | A payment failure confirmed by the PSP releases held seats immediately; an abandoned payment releases held seats at hold expiry. | M |
| FR-PY-06 | Payment amount, currency, and status are verified server-side. | M |
| FR-PY-07 | A payment receipt is emailed after success. | M |
| FR-PY-08 | Admin has a payment reconciliation view across bookings. | M |
| FR-PY-09 | If payment succeeds after the hold expired, the system must not lose the payment; the booking enters `paid_after_expiry` and is flagged for Admin review. No automatic refund is issued; Admin may record a manual `system_failure` refund under `FR-AD-07`. | M |
| FR-PY-10 | Passenger-initiated refunds are not supported. Disputes and chargebacks are handled manually by Admin as documented exceptions. | M |
| FR-PY-11 | Payments are implemented behind a `PaymentProvider` interface so the PSP can be swapped without changing booking logic. | M |
| FR-PY-12 | Demo v0 uses only the SSLCommerz sandbox; no production merchant account or real money is used. | M |

### 3.5 Localization

| ID | Requirement | Priority |
|---|---|---|
| FR-LC-01 | The passenger UI supports Bangla and English with a visible language toggle. | M |
| FR-LC-02 | Users can set and persist their preferred language. | M |
| FR-LC-03 | Core passenger flows and validation messages are available in both languages. | M |

### 3.6 Ticketing and email

| ID | Requirement | Priority |
|---|---|---|
| FR-TK-01 | A confirmed booking generates a unique ticket code. | M |
| FR-TK-02 | The confirmation page shows trip details, seats, passengers, amount, and ticket code/QR. | M |
| FR-TK-03 | Transactional emails are sent for verification, password reset, booking confirmation, and payment receipt. | M |
| FR-TK-04 | Email failures are logged and retried; they never roll back a confirmed booking. | M |
| FR-TK-05 | The ticket is always available in the passenger's account, independent of email delivery. | M |
| FR-TK-06 | Every demo ticket and confirmation clearly states that RailwayX is independent, not an official railway ticket, and is not valid for travel. | M |
| FR-TK-07 | All demo tickets and confirmation pages visibly display **DEMO – NOT VALID FOR TRAVEL**. The confirmation-email surface is required from Demo v1. | M |
| FR-TK-08 | The data model includes an optional `upstream_ticket_ref` field for a future partner-issued PNR. | M |
| FR-TK-09 | Ticket/QR generation sits behind an interface so the ticket acceptance model can change later without reworking booking logic. | M |

### 3.7 Staff operations

| ID | Requirement | Priority |
|---|---|---|
| FR-ST-01 | Staff have a dashboard listing their own trips and booking counts. | M |
| FR-ST-02 | Staff can view the manifest for their own trips: seats, passenger names, booking references, payment status. | M |
| FR-ST-03 | Staff cannot access another staff member's trips, bookings, or manifests. | M |
| FR-ST-04 | Staff cannot manage users or issue refunds. | M |
| FR-ST-05 | Staff can request operational cancellation of a trip; Admin approves and executes. | S |
| FR-ST-06 | Each trip has an `owner_staff_id`. Ownership checks live in one centralized authorization policy; Staff access is denied by default and enforced server-side. | M |
| FR-ST-07 | Admin can reassign a trip to another Staff member; the reassignment is audited. | S |

### 3.8 Admin operations

| ID | Requirement | Priority |
|---|---|---|
| FR-AD-01 | Admin can list, search, create, deactivate, and reactivate users and Staff accounts. | M |
| FR-AD-02 | Admin can view and manage all trips. | M |
| FR-AD-03 | Admin can view all bookings, passengers, and payment statuses. | M |
| FR-AD-04 | Admin can view basic reports: bookings, revenue, payment status, and trip utilization. | S |
| FR-AD-05 | When Admin cancels a trip, every confirmed affected booking gets a pending refund record with reason code `operator_cancellation`; affected passengers are emailed. Pending-payment bookings are expired and their seats released, with no refund record. | M |
| FR-AD-06 | Admin can review audit logs for privileged actions. | S |
| FR-AD-07 | Admin approves and records manual refunds with reason code `operator_cancellation` or `system_failure` (including `paid_after_expiry`), with a full audit log. Passenger-initiated refunds remain unsupported and no automatic refund is issued. Staff cannot record refunds. Legal basis for `system_failure` refunds is `[UNRESOLVED]`. | M |
| FR-AD-08 | The default remedy is a full refund to the original payment method. Credit is used only when the passenger explicitly chooses it. | M |
| FR-AD-09 | No automated refund API is implemented in the MVP. | M |

### 3.9 Notifications

| ID | Requirement | Priority |
|---|---|---|
| FR-NT-01 | Email is the primary notification channel; SMS is used for OTP verification. | M |
| FR-NT-02 | SMS notifications beyond OTP and push notifications are future features. | C |

---

## 4. Non-Functional Requirements

Targets marked “proposed” require approval.

| ID | Area | Requirement |
|---|---|---|
| NFR-01 | Performance | Search API p95 < 2 seconds; core API p95 < 500 ms under expected MVP load (proposed). |
| NFR-02 | Availability | 99.5% monthly availability for passenger booking and payment flows (proposed). |
| NFR-03 | Data integrity | No double-booked seats; seat holds and confirmations use a unique index plus atomic conditional updates (with multi-document transactions on a replica set where needed). |
| NFR-04 | Concurrency | The system remains correct under parallel booking attempts for the same seat. |
| NFR-05 | Security | Server-side authentication and authorization; input validation; secrets only in environment configuration; OWASP-aware implementation. |
| NFR-06 | Payment security | Webhook signature verification, idempotency, server-side amount validation, and no raw card data storage. |
| NFR-07 | Privacy | Collect only necessary personal data; protect PII; define retention and deletion policy before launch. |
| NFR-08 | Reliability | Automated backups, error monitoring, and alerting for payment, booking, and email failures. |
| NFR-09 | Observability | Structured logs with correlation IDs; metrics for search, booking, payment, and email outcomes. |
| NFR-10 | Scalability | Support at least 100 seats per trip and concurrent users; exact traffic targets are unresolved. |
| NFR-11 | Accessibility | Target WCAG 2.1 AA for core passenger flows (proposed). |
| NFR-12 | Compatibility | Mobile-first responsive web; support current major browsers. |
| NFR-13 | Localization | Bangla and English UI are required for the MVP. Email, ticket, and support-content localization is a later decision. |
| NFR-14 | Email deliverability | Authenticated sending domain (SPF, DKIM, DMARC); retry failed transactional emails. |
| NFR-15 | Maintainability | TypeScript strict mode, automated tests, documented API/schema changes, no committed secrets. |
| NFR-16 | Compliance | Clear terms, no-refund disclosure, independent-platform disclaimer, and legal review before launch. |
| NFR-17 | Bangla rendering | Bangla text renders correctly across supported browsers and devices, including low-bandwidth conditions. |
| NFR-18 | OTP security | Phone OTPs are time-limited, single-use, and rate-limited; phone numbers are masked in logs. |
| NFR-19 | Demo labeling | Every demo ticket and confirmation page displays **DEMO – NOT VALID FOR TRAVEL** in Demo v0; the confirmation-email surface applies from Demo v1. |
| NFR-20 | Refund auditability | Operator-cancellation refunds are recorded manually with reason code, approver, amount, and timestamp in an immutable audit log. |

---

## 5. MVP and Future Features

### 5.1 Demo v0 — first working demo (30 requirements)

Demo v0 is the thin vertical slice: demo inventory, sandbox payments, the DEMO watermark, no real money, and no production launch. It is the approved 30-item set and does **not** satisfy the Demo v1 release gate.

- Accounts: `FR-AC-03`
- Trips and search: `FR-TR-02`, `FR-TR-05`, `FR-TR-06`, `FR-TR-07`
- Booking: `FR-BK-01`, `FR-BK-02`, `FR-BK-03`, `FR-BK-04`, `FR-BK-05`, `FR-BK-06`, `FR-BK-07`, `FR-BK-12`
- Payments: `FR-PY-01`, `FR-PY-03`, `FR-PY-04`, `FR-PY-05`, `FR-PY-06`, `FR-PY-09`, `FR-PY-11`, `FR-PY-12`
- Ticketing: `FR-TK-01`, `FR-TK-02`, `FR-TK-07`, `FR-TK-08`, `FR-TK-09`
- Non-functional: `NFR-03`, `NFR-04`, `NFR-05`, `NFR-06`

[ASSUMPTION] Demo v0 pre-loads a verified passenger and a published future trip. Registration, email verification, Staff/Admin operations, Bangla UI, OTP, rate limiting/CAPTCHA, email delivery, support UI, and multi-method payment coverage are Demo v1.

Email verification is not in Demo v0; the pre-loaded passenger is already verified. Late payment after hold expiry (`paid_after_expiry` via `FR-PY-09`) is Demo v0 scope and is not deferred.

### 5.2 Demo v1 (full demo MVP — must ship)

- Passenger registration, email verification, login, password reset
- Bangla and English passenger UI with language toggle
- Search published future trips by origin, destination, and date
- Trip details with 100-seat availability
- Seat selection and passenger details
- Temporary seat hold with expiry
- bKash, Nagad, and card payments through SSLCommerz sandbox only
- Booking confirmation, ticket code/QR, and email receipt, all marked **DEMO – NOT VALID FOR TRAVEL**
- `PaymentProvider` and ticket/QR interfaces for future PSP and acceptance-model changes
- Optional `upstream_ticket_ref` field in the data model
- Phone OTP verification
- Basic rate limiting and CAPTCHA
- Passenger booking history and ticket view
- Staff trip creation, publishing, manifest view, and individual trip ownership
- Admin user/staff management, all-trip oversight, all-booking/payment view, trip reassignment, basic reports, audit log
- Admin operational cancellation with pending refund records for confirmed bookings and manual approval
- Responsive mobile-first UI
- Operational monitoring and backups

### 5.3 Future features

- Passenger-initiated cancellation and refunds
- Rescheduling after an operational cancellation
- Organization/team accounts and shared trips (UD-07 follow-up)
- Waitlist
- Seat classes and fare buckets
- NID verification [ASSUMPTION: legal basis and verification method are pending]
- Admin fraud review [ASSUMPTION: workflow and permissions are not defined]
- Velocity analytics [ASSUMPTION: thresholds and tooling are not defined]
- Bulk-booking flagging [ASSUMPTION: rules and review process are not defined]
- Hard per-person purchase limits and advanced anti-scalping controls
- Intermediate stops and segment-based fares
- Official or partner railway API integration
- Staff ticket verification / check-in
- SMS notifications beyond OTP and push notifications
- Localization of emails, tickets, and support content
- Native mobile apps
- Corporate and group booking
- Agent hierarchy and settlements
- Dynamic pricing, loyalty, and promotions
- Multi-currency and multi-country
- Automated reconciliation and chargeback workflows
- Advanced analytics and forecasting
- Recurring trip schedules and templates

---

## 6. User Stories and Acceptance Criteria

### US-01 — Passenger registration and email verification

**As a** passenger, **I want** to create an account and verify my email **so that** I can book and receive my ticket.

**Acceptance criteria**
- Given valid name, email, and password, a passenger account is created in an unverified state.
- A verification email is sent with a time-limited link.
- Following a valid link marks the email as verified.
- If email verification is required before booking (UD-21), an unverified passenger is prompted to verify before completing the booking.
- An invalid or expired link shows a safe error and allows resending.

### US-02 — Passenger searches for trips

**As a** passenger, **I want** to search by origin, destination, and date **so that** I can find a suitable trip.

**Acceptance criteria**
- Results include only published trips with future departure times.
- Results match the selected origin, destination, and date.
- Each result shows train, route, times, fare, and seats remaining.
- Draft, past, and cancelled trips never appear.
- A clear empty state appears when no trips match.

### US-03 — Passenger views trip and selects seats

**As a** passenger, **I want** to see available seats and choose mine **so that** I can book the seats I need.

**Acceptance criteria**
- The trip shows 100 seats with available, held, and booked states.
- Unavailable seats cannot be selected.
- The total fare is calculated server-side and displayed before payment.
- No seat class selection is required or shown.
- Sold-out trips prevent booking and show no waitlist option.

### US-04 — Passenger holds seats and creates a booking

**As a** passenger, **I want** my selected seats held while I pay **so that** another user cannot take them.

**Acceptance criteria**
- Submitting a valid booking creates a pending-payment booking and holds the selected seats for the approved hold duration.
- Exactly one of two simultaneous requests for the same seat succeeds.
- An expired hold releases the seats for others.
- A passenger can book up to all 100 seats on a trip; no per-person limit is enforced.
- A booking reference is shown immediately.

### US-05 — Passenger pays for a booking

**As a** passenger, **I want** to pay securely **so that** my booking is confirmed.

**Acceptance criteria**
- The passenger is redirected to the approved PSP hosted checkout in sandbox mode.
- No real money is collected in the demo.
- A valid success webhook confirms the booking and marks seats as booked.
- A failed or abandoned payment leaves the booking unconfirmed; a PSP-confirmed failure releases seats immediately, and abandonment releases them at hold expiry.
- Duplicate success webhooks do not create duplicate confirmations or emails.
- The payment amount and currency are verified server-side.
- A payment that succeeds after hold expiry is flagged for admin resolution and is never silently lost.

### US-06 — Passenger receives confirmation and ticket

**As a** passenger, **I want** a confirmation email and ticket **so that** I have proof of booking.

**Acceptance criteria**
- A confirmed booking sends one confirmation email containing booking reference, trip details, seats, passengers, amount, and ticket code/QR.
- A payment receipt email is sent after successful payment.
- Email failure does not unconfirm the booking.
- The ticket remains available in the passenger's account.
- The ticket includes the independent-platform disclaimer.
- The ticket and confirmation clearly display **DEMO – NOT VALID FOR TRAVEL**.
- The ticket interface supports an optional `upstream_ticket_ref` without changing the booking flow.

### US-07 — Passenger views bookings

**As a** passenger, **I want** to see my bookings **so that** I can retrieve my ticket later.

**Acceptance criteria**
- A passenger sees only their own bookings.
- Each booking shows status, trip, seats, passengers, amount, and ticket.
- No passenger-initiated cancellation or refund action is available in the MVP.
- The checkout flow requires acknowledgment that passenger-initiated sales are final.

### US-08 — Staff creates and publishes a trip

**As a** staff member, **I want** to create and publish a trip **so that** passengers can book it.

**Acceptance criteria**
- Staff can enter train name/number, origin, destination, departure, arrival, and fare.
- Creating a trip generates exactly 100 seats numbered 1–100.
- Staff can save a draft and publish it later.
- A published future trip appears in passenger search.
- Staff cannot publish an invalid or past trip.
- Staff can unpublish only under the approved policy.

### US-09 — Staff views a trip manifest

**As a** staff member, **I want** to view bookings for my trip **so that** I can operate the departure.

**Acceptance criteria**
- Staff see bookings and passenger names only for trips they own.
- The manifest shows seat numbers, booking references, and payment status.
- Attempting to access another staff member's trip is denied server-side.
- Ownership checks are centralized in one authorization policy.
- Staff cannot manage users or record refunds.

### US-10 — Admin manages users and staff

**As an** admin, **I want** to manage accounts and roles **so that** the right people have access.

**Acceptance criteria**
- Admin can create, deactivate, and reactivate Staff accounts.
- Deactivated users cannot log in.
- Role changes take effect on the next request.
- Privileged actions are recorded in the audit log.

### US-11 — Admin reviews bookings and payments

**As an** admin, **I want** to review all bookings and payments **so that** I can reconcile and resolve issues.

**Acceptance criteria**
- Admin can list and search all bookings and payments.
- Each record shows passenger, trip, amount, status, and provider reference.
- Admin can identify pending, confirmed, failed, and expired bookings.
- Admin handles passenger disputes and chargebacks manually as documented exceptions; there is no automated refund or chargeback workflow in the MVP.

### US-12 — Admin handles operational trip cancellation

**As an** admin, **I want** to cancel a trip operationally **so that** affected passengers are informed and refunded manually.

**Acceptance criteria**
- Admin can mark a published trip as cancelled.
- The trip is removed from passenger search.
- Every confirmed affected booking gets a pending refund record with reason code `operator_cancellation`; pending-payment bookings are expired and released with no refund record.
- Affected passengers are emailed with the cancellation, refund amount, and an expected timeline. [ASSUMPTION: the timeline is set by PSP and partner terms.]
- The default remedy is a full refund to the original payment method; credit is used only if the passenger explicitly chooses it.
- Admin approves and records each refund individually; Staff cannot.
- Every refund decision is recorded in a full audit log.
- No automated refund API is used in the MVP, and the demo uses no real money.
- Rescheduling is not offered in the MVP.

### US-13 — System prevents double booking

**As the** platform, **I need** seat allocation to be concurrency-safe **so that** no seat is sold twice.

**Acceptance criteria**
- Parallel requests for the same seat produce exactly one successful booking.
- A unique index plus atomic conditional updates prevent duplicate active seat allocations.
- Losing requests receive a clear, safe error and can choose another seat.
- No overbooking occurs under the tested concurrency scenario.

### US-14 — System processes payment webhooks safely

**As the** platform, **I need** payment callbacks to be idempotent **so that** retries do not corrupt bookings.

**Acceptance criteria**
- Repeated delivery of the same webhook causes one state transition.
- Invalid signatures are rejected and logged.
- Unknown booking references are logged and alerted.
- Payment success and failure are reflected accurately in booking and seat state.

### US-15 — Passenger uses Bangla or English

**As a** passenger, **I want** to use RailwayX in Bangla or English **so that** I can book in my preferred language.

**Acceptance criteria**
- A visible language toggle is available on public and authenticated pages.
- The selected language persists across sessions.
- Search, trip details, booking, payment, and ticket views are available in both languages.
- Validation and error messages are localized.
- Bangla text renders without truncation or broken layouts.

### US-16 — Passenger verifies phone by OTP

**As a** passenger, **I want** to verify my phone number **so that** my account is trusted and I can receive booking-related verification.

**Acceptance criteria**
- A Bangladesh phone number can receive a time-limited, single-use OTP.
- OTP requests and resends are rate-limited.
- Successful verification marks the number as verified.
- Changing the number requires re-verification.
- Phone numbers are masked in logs and UI where full display is unnecessary.
- Later decision (UD-24): whether OTP is mandatory before booking.

### US-17 — Passenger pays with bKash, Nagad, or card

**As a** passenger, **I want** to pay using a local method **so that** I can complete my booking conveniently.

**Acceptance criteria**
- The approved PSP presents bKash, Nagad, and card options in sandbox mode.
- The amount is shown in BDT and verified server-side; no real money is collected.
- Redirect, timeout, cancellation, success, and failure states are handled.
- Successful payment confirms the booking and sends a receipt showing the payment method.
- No raw card or wallet credentials are stored.
- Admin reconciliation shows the payment method.

### US-18 — Platform applies basic abuse controls

**As the** platform, **I need** basic anti-abuse controls **so that** automated bulk booking is limited without changing the approved no-per-person-limit scope.

**Acceptance criteria**
- Registration, login, booking, and payment initiation are rate-limited.
- CAPTCHA or equivalent bot protection applies to high-risk actions.
- Suspicious bursts are throttled with clear, safe error messages.
- Basic controls do not block legitimate low-bandwidth users under normal use. [ASSUMPTION: thresholds require tuning after launch.]
- No hard per-person purchase cap is enforced in the MVP.

---

## 7. Scope, Exclusions, and Assumptions

### 7.1 In scope for MVP

- Passenger accounts and authentication
- Bangla and English passenger UI
- Search and trip discovery
- 100-seat trip inventory with no classes
- Seat selection and booking
- Temporary seat holds
- bKash, Nagad, and card payments through SSLCommerz sandbox only
- Demo tickets and confirmations marked **DEMO – NOT VALID FOR TRAVEL**
- Optional `upstream_ticket_ref` field and swap-ready ticket/QR interface
- `PaymentProvider` interface for PSP changes
- Phone OTP verification
- Basic rate limiting and CAPTCHA
- Email confirmation and receipts
- Passenger booking history
- Individual Staff trip ownership with centralized authorization
- Staff trip management and manifests
- Admin user, trip, booking, payment, and report oversight
- Admin operational cancellation with manual, audited refund records
- Mobile-first responsive web experience

### 7.2 Out of scope for MVP

- Passenger-initiated cancellation and refunds
- Rescheduling after operational cancellation
- Organization/team accounts and shared trips
- Waitlist
- Seat classes, quotas, or fare buckets
- Hard per-person ticket limits
- NID verification (future)
- Admin fraud review (future)
- Velocity analytics (future)
- Bulk-booking flagging (future)
- Intermediate stops or segment pricing
- Official railway API integration
- Valid travel ticketing, official ticket issuance, or gate acceptance (demo tickets are marked not valid)
- Native mobile apps
- SMS notifications beyond OTP and push notifications
- Localization of emails, tickets, and support content
- Multi-currency, multi-country
- Loyalty, dynamic pricing, promotions
- Corporate/group accounts
- Agent hierarchy and settlements
- Automated chargeback or refund workflows
- Advanced analytics

### 7.3 Assumptions

| # | Assumption |
|---|---|
| A1 | RailwayX is independent and has no official railway API integration. |
| A2 | The launch market is Bangladesh; currency is BDT. |
| A3 | The demo MVP uses internal demo inventory managed inside RailwayX by Staff/Admin. Production upstream supply and legal authority to sell are unresolved (UD-01/UD-02). |
| A4 | MVP scope assumes each trip is a single departure with exactly 100 seats; intermediate stops are an open decision (UD-11). |
| A5 | There are no seat classes; one fare applies per trip. |
| A6 | Intermediate stops are excluded from the MVP unless UD-11 changes the scope. |
| A7 | The MVP is designed around specific seat selection; quantity-only booking remains an open alternative (UD-12). |
| A8 | There is no per-person ticket limit; one booking may include up to 100 seats. |
| A9 | Passenger-initiated sales are final; there is no passenger cancellation or refund flow. Operator cancellations receive a manual refund per UD-05. |
| A10 | A 10-minute seat hold is approved for the MVP (UD-10, resolved 2026-12-13). |
| A11 | Demo v0 uses SSLCommerz sandbox behind the `PaymentProvider` interface. Production PSP selection and merchant eligibility remain unresolved (UD-30). One transactional email provider will also be selected. |
| A12 | Staff accounts are created by Admin; there is no public Staff signup. |
| A13 | Each trip has one owning Staff member; organization-level ownership is deferred (UD-07). |
| A14 | A ticket is a RailwayX demo confirmation, not an official railway-issued ticket, and is not valid for travel. Every demo ticket displays **DEMO – NOT VALID FOR TRAVEL**. |
| A15 | Bangla and English UI are required for the MVP. |
| A16 | The web experience is mobile-first; native apps are future work. |
| A17 | Legal, consumer-protection, and no-refund terms will be reviewed before launch. |
| A18 | [ASSUMPTION] The selected PSP can enable bKash, Nagad, and card in sandbox, and can approve RailwayX's merchant account for production. Which methods are enabled on the actual SSLCommerz sandbox account is `[UNRESOLVED]` (UD-41). |
| A19 | [ASSUMPTION] SMS OTP delivery is reliable enough for launch in Bangladesh. |
| A20 | [ASSUMPTION] Bangla content can be maintained and reviewed by the team. |
| A21 | [ASSUMPTION] Basic rate-limiting and CAPTCHA thresholds can be tuned without blocking legitimate low-bandwidth users. |
| A22 | A written ticket acceptance agreement with a supply partner is required before production launch. |
| A23 | The supply agreement must define whether the partner reimburses RailwayX for operator-cancelled trips. |
| A24 | The database is MongoDB accessed only through Mongoose. Development and demo use an Atlas free cluster; read the connection URI from `MONGODB_URI`. [ASSUMPTION: verify transactions/replica-set support in official Atlas docs before use.] Seat integrity uses a unique index plus atomic conditional updates; multi-document transactions require a replica set. Hold expiry is checked against `expires_at` at read/write time; a sweeper is cleanup only and TTL-index deletion is never relied on for seat release. Money is stored as integer minor units (paisa), never floating point. |
| A25 | Auth uses BetterAuth with server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions (7-day lifetime [ASSUMPTION]) and CSRF protection on all state-changing requests. Password reset and password change revoke all existing sessions. Password hashing must use argon2id, scrypt or bcrypt; never plain or fast hashes. Web and API must share a parent domain or be proxied so cookies work. [ASSUMPTION: verify the BetterAuth MongoDB adapter, cookie sessions, and CSRF behavior against official docs before implementing.] |
| A26 | Currency is BDT only. Trip times and search dates use Asia/Dhaka (UTC+6); persisted timestamps are UTC. A search date is a Bangladesh calendar date. |

---

## 8. Unresolved Decisions

### Production launch blockers

The demo MVP can proceed. Production launch is blocked until these items are closed.

| ID | Decision | Impact | Needed by |
|---|---|---|---|
| UD-01/UD-02 | Written ticket acceptance agreement with a supply partner, including the lawful supply/fulfillment model. | Without it, RailwayX tickets cannot be valid for travel. | Before production launch |
| UD-30 | Final PSP selection and production merchant eligibility (linked to UD-01/UD-02). Demo v0 uses SSLCommerz sandbox; production PSP and merchant eligibility remain unresolved. | Sandbox is sufficient for Demo v0; production payments need an approved merchant account. | Before production payments |
| UD-32 | Does the supply partner reimburse RailwayX for operator-cancelled trips? (Linked to UD-01 and UD-04.) | Defines refund liability and financial exposure. | Before production launch |

### Demo v0 open items

| ID / topic | Item | Status |
|---|---|---|
| Seat storage | Per-seat documents vs seats in the Trip document. | `[UNRESOLVED]`; the storage choice remains open and will be decided through a concurrency spike, the first task after the workspace scaffold. |
| UD-41 | Which payment methods (bKash, Nagad, card) are enabled on the SSLCommerz sandbox account. | `[UNRESOLVED]`; not blocking the Demo v0 scaffold. Owner action: verify the enabled sandbox methods before payment testing. |

### Resolved in v0.5 (2026-12-13)

| ID | Decision | Resolution | Date |
|---|---|---|---|
| UD-10 | Final seat-hold duration | **10 minutes.** Pending-payment bookings hold selected seats for 10 minutes; expiry is evaluated from `expires_at` at read/write time, not by TTL deletion. | 2026-12-13 |
| UD-36 | MongoDB hosting for development and demo | **MongoDB Atlas free cluster**, configured through `MONGODB_URI`. [ASSUMPTION: verify transactions/replica-set support in official Atlas docs before use.] | 2026-12-13 |

### Resolved in v0.4 (2026-12-11)

| ID | Decision | Resolution | Date |
|---|---|---|---|
| UD-35 | Authentication approach (SRS-U-02) | **Server-side `httpOnly`, `Secure`, `SameSite=Lax` cookie sessions via BetterAuth, 7-day lifetime [ASSUMPTION].** CSRF protection applies to all state-changing requests. Password reset and password change revoke all existing sessions. Password hashing must use argon2id, scrypt or bcrypt; never plain or fast hashes. Web and API must share a parent domain or be proxied so cookies work. [ASSUMPTION: verify the BetterAuth MongoDB adapter, cookie sessions, and CSRF behavior against official docs before implementing.] | 2026-12-11 |
| UD-37 | Currency | **BDT only.** No multi-currency in the MVP. | 2026-12-11 |
| UD-38 | Time zone | **Trip times and search dates use Asia/Dhaka (UTC+6); persisted timestamps are UTC.** A search date is a Bangladesh calendar date. | 2026-12-11 |

### Resolved in v0.3 (2026-12-11)

| ID | Decision | Resolution | Date |
|---|---|---|---|
| UD-01 | Supply/fulfillment model | **Internal demo inventory only** for the MVP. No upstream fulfillment is assumed. The production model remains unresolved and is tied to the UD-01/UD-02 launch blocker. | 2026-12-11 |
| UD-02 | Ticket acceptance | **Defer production launch; build as a demo only.** All demo tickets and confirmations visibly display **DEMO – NOT VALID FOR TRAVEL**. No real payments. The data model includes an optional `upstream_ticket_ref` for a future partner-issued PNR, and ticket/QR generation sits behind an interface. Production launch is blocked until a written ticket acceptance agreement exists with a supply partner. | 2026-12-11 |
| UD-03 | PSP and merchant path | **Demo v0 uses SSLCommerz sandbox behind the `PaymentProvider` interface; production PSP and merchant eligibility remain unresolved (UD-30).** No production merchant account and no real money. Webhooks must be signature-verified and idempotent, with server-side amount verification. Production shortlist: SSLCommerz, aamarPay, ShurjoPay. Selection criteria: bKash + Nagad + card in one integration, free sandbox, fees, settlement time, and eligibility for third-party ticket resale. | 2026-12-11 |
| UD-04 | Refunds, chargebacks, and disputes | **No passenger-initiated refunds; manual Admin exceptions.** Admin reviews disputes and chargebacks case-by-case as documented exceptions. No automated refund API is implemented in the MVP. | 2026-12-11 |
| UD-05 | Operational cancellation remedy | **Full refund to the original payment method by default; credit only when the passenger explicitly chooses it.** Rescheduling is a future feature. When Admin cancels a trip, every confirmed affected booking gets a pending refund record with reason code `operator_cancellation` and the passenger is emailed. Pending-payment bookings are expired and their seats released, with no refund record. Admin approves and records each refund; Staff cannot. Every decision is fully audited. No automated refund API is used in the MVP, and the demo uses no real money. The email states the cancellation, refund amount, and expected timeline. [ASSUMPTION: the timeline is set by PSP and partner terms.] Operator-cancellation refund liability and partner reimbursement must be defined in the supply agreement. | 2026-12-11 |
| UD-07 | Staff ownership model | **Individual Staff ownership for the MVP.** Each trip has an `owner_staff_id`. Staff can view and edit only their own trips and the bookings on them; access is denied by default and enforced server-side. Ownership checks are centralized in one authorization policy so a future Organization entity changes only that layer. Admin can view all trips and reassign a trip to another Staff member. No Organization entity exists in the MVP. Regression tests must prove Staff A cannot read or modify Staff B's trips or bookings. Organization-level ownership is deferred. | 2026-12-11 |

### Resolved in v0.2

- **UD-06:** Role name is **Staff**; `AGENTS.md` is aligned.
- **UD-15:** Bangla and English UI are required for the MVP.

### Later decisions

The following are deferred and do not block the MVP build:

- **UD-08:** Can Staff edit or unpublish a trip after bookings exist?
- **UD-09:** Should hard per-person purchase limits be added later? Basic rate limiting and CAPTCHA are in MVP.
- **UD-11:** Are intermediate stops required later?
- **UD-12:** Specific seat selection vs quantity-only booking.
- **UD-13:** Email provider selection.
- **UD-14:** Deployment topology for the Next.js web app and Express API.
- **UD-16:** Service fee, tax, or commission model.
- **UD-17:** Expected traffic and peak-load targets.
- **UD-18:** Customer support and manual dispute ownership.
- **UD-19:** Data retention and account deletion rules.
- **UD-20:** PDF ticket vs email/in-app ticket.
- **UD-21:** Whether unverified passengers may book.
- **UD-22:** Whether Admin can create or amend bookings manually; Staff cannot.
- **UD-23:** Localization scope beyond UI: emails, tickets, and support content.
- **UD-24:** Whether phone OTP is mandatory before booking.
- **UD-25:** SMS OTP provider and fallback path.
- **UD-26:** NID verification requirements, legal basis, and verification method.
- **UD-27:** Velocity analytics and bulk-booking review requirements.
- **UD-28:** Payment fees, settlement times, and reconciliation rules.
- **UD-29:** Phone and NID data retention rules.
- **UD-31:** Are Staff RailwayX employees or partner operator staff?
- **UD-33:** Do operators need team accounts and shared trips? (Organization-level ownership follow-up.)
- **UD-34:** Rescheduling after an operational cancellation.
- **UD-39:** Email verification policy for Demo v1: whether required before booking, token lifetime, and resend limits.
- **UD-40:** Support contact and support UI for Demo v1.

---

## 9. Key Risks

| Risk | Impact | Mitigation |
|---|---|---|
| No lawful or reliable supply model | Critical | Demo uses internal inventory; production is blocked by UD-01/UD-02 and requires a written agreement |
| Tickets not accepted at stations | Critical | Demo tickets are marked **DEMO – NOT VALID FOR TRAVEL**; production is blocked until acceptance is agreed |
| Demo tickets mistaken for valid travel tickets | High | Visible demo labeling on tickets, confirmations, and emails |
| PSP production eligibility unresolved | High | Demo v0 uses SSLCommerz sandbox behind `PaymentProvider`; production still needs an approved merchant account (UD-30) |
| Double-booked seats | Critical | Unique index, atomic conditional updates, replica-set transactions, and concurrency tests |
| Lost or duplicated payment webhooks | High | Signature verification, PSP transaction ID as idempotency key, reconciliation view |
| Email delivery failure | High | Authenticated domain, retries, in-app ticket |
| No-refund disputes and chargebacks | High | Clear terms, legal review, manual admin process |
| Refund liability after operator cancellation | High | Pending refund records, audited Admin approval, supply-agreement reimbursement terms (UD-32) |
| Scalping due to no per-person limit | Medium | Basic rate limiting and CAPTCHA in MVP; hard caps and analytics later (UD-09) |
| One passenger holds all 100 seats in Demo v0 | High | Demo v0 has no per-person cap, a 10-minute hold, and no rate limiting. Acceptable for demo only; production launch is blocked until per-person limits and abuse controls are approved. |
| Staff access to another staff member's data | High | Server-side ownership checks and authorization tests |
| Payment succeeds after hold expiry | High | Enter `paid_after_expiry`, flag for Admin review, never auto-refund, never silently lose payment |

---

## 10. Release Criteria

### Demo v0

Demo v0 is ready when the 30 requirements in §5.1 pass their SRS acceptance criteria, specifically:

- A pre-loaded passenger logs in with a server-side cookie session, searches a pre-loaded future trip, selects seats, holds them, and pays through SSLCommerz sandbox.
- Login uses `httpOnly`, `Secure`, `SameSite=Lax` cookies with CSRF protection; password reset and password change revoke existing sessions.
- A signed success webhook confirms the booking exactly once and issues one DEMO-watermarked ticket.
- PSP-confirmed payment failure releases seats immediately; abandonment releases them at hold expiry.
- Concurrent same-seat attempts produce exactly one allocation, backed by the unique index and atomic conditional updates.
- A late success after expiry enters `paid_after_expiry` and is flagged for Admin review; no payment is lost.
- No real money, no production credentials, and the `PaymentProvider` and ticket interfaces exist.

[ASSUMPTION] Demo v0 excludes registration, Staff/Admin operations, Bangla UI, OTP, rate limiting/CAPTCHA, email delivery, and payment-method coverage beyond the single sandbox method used.

Email verification and support UI are out of Demo v0; the passenger is pre-loaded and verified.

### Demo v1

The full demo MVP is ready when:

- A passenger can register, verify email, search, book, pay in sandbox, and receive a ticket end-to-end.
- Bangla and English UI works for the core passenger flow.
- bKash, Nagad, and card paths are verified through the SSLCommerz sandbox; no real money is collected.
- Every demo ticket, confirmation, and confirmation email displays **DEMO – NOT VALID FOR TRAVEL**.
- Phone OTP verification works.
- Basic rate limiting and CAPTCHA are active.
- Concurrent booking tests confirm zero double bookings.
- Payment webhook retries are idempotent and safely handled.
- Staff can manage only their own trips and manifests, with ownership isolation tests.
- Admin can view all bookings, payments, and users, reassign trips, and handle operational exceptions.
- Admin trip cancellation creates pending refund records for confirmed bookings, expires and releases pending-payment bookings, emails affected passengers, and records manual approvals in the audit log.
- `PaymentProvider`, ticket/QR, and `upstream_ticket_ref` seams exist for future production changes.
- Confirmation email and in-app ticket both work.
- No secrets are committed; configuration is documented.
- Terms, no-refund disclosure, and the demo disclaimer are approved.
- Monitoring, backups, and error alerting are active.

### Production launch

Production launch additionally requires:

- A written ticket acceptance agreement with a supply partner (UD-01/UD-02).
- A selected PSP with an approved production merchant account (UD-30).
- Defined partner reimbursement for operator-cancelled trips (UD-32).
- Resolution of the production legal, consumer-protection, and refund-liability terms.
- A decision on per-person purchase caps and abuse controls for the all-seats hold scenario.

---

## 11. Open Questions for Product Approval

The original six pre-development decisions (UD-01, UD-02, UD-03, UD-04, UD-05, UD-07) were resolved on 2026-12-11 and are recorded in Section 8. Demo v0 can proceed on that basis; Demo v1 follows the full release criteria.

Production launch still requires a written ticket acceptance agreement with a supply partner (UD-01/UD-02), final PSP selection and merchant eligibility (UD-30), and a decision on partner reimbursement for operator-cancelled trips (UD-32). Later decisions can be resolved during delivery.
