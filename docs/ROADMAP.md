# RailwayX Delivery Roadmap

Version: 0.1
Date: 2026-12-13
Status: Draft
Subordinate to docs/PROJECT.md and docs/requirements/SRS.md. On conflict, those win.

## 1. Purpose

- Sequence RailwayX from the approved Demo v0 vertical slice through the full Demo v1 release gate.
- Keep Demo v0 separate from Demo v1; it does not satisfy the full MVP release criteria.

## 2. Delivery Principles

- Enforce identity, role, ownership, price, inventory, and payment state server-side.
- Use internal demo inventory, integer-paisa BDT money, UTC persistence, and Asia/Dhaka display.
- Use SSLCommerz sandbox only; block live credentials and live mode.
- Show exactly `DEMO – NOT VALID FOR TRAVEL` on every demo ticket and confirmation.
- Keep PSP, email, ticket/QR, and supply seams behind interfaces.
- Never trust client totals, booking status, seat status, or PSP browser-return success.
- Use MongoDB/Mongoose with a replica set, unique indexes, and atomic conditional seat updates.

## 3. Phase 0 — Approved Foundation

1. Confirm source-of-truth documents and record any new decision in an ADR.
3. Configure strict TypeScript, lint, formatting, tests, environment validation, and `.env.example`.
6. Add the 30 Demo v0 IDs to the implementation and test traceability matrix.
8. Review schemas, indexes, transactions, and provider boundaries before implementation.

## 4. Demo v0 — First Working Slice

Demo v0 covers exactly the 30 IDs in `PROJECT.md §5.1`.

### 4.1 Platform and passenger flow

- Seed one verified Passenger and one published future Trip; use no production inventory.
- Implement search, Trip detail, 100-seat availability, 10-minute holds, and booking.
- Cover `FR-BK-01`–`FR-BK-07`, `FR-BK-12`, `FR-TR-05`–`FR-TR-07`, and `FR-AC-03`.
- Calculate 1–100-seat totals server-side in integer paisa; reject client totals and non-BDT currency.
- Expire holds from `expires_at` at read/write time; do not rely on TTL cleanup for correctness.
- Release seats immediately on PSP-confirmed failure and at hold expiry for abandonment.

### 4.2 Sandbox payment and ticket

- Implement `PaymentProvider` with SSLCommerz sandbox and a live-mode credential guard.
- Verify webhook signatures and use the PSP transaction ID as the idempotency key.
- Verify server-calculated amount and BDT currency before confirmation.
- Handle success, failure, abandonment, duplicate delivery, mismatch, invalid signature, and late success.
- Enter valid success after expiry in `paid_after_expiry`; flag it for Admin review and never auto-refund.
- Issue one unique Ticket code and confirmation for a confirmed booking.
- Put demo marker text exactly `DEMO – NOT VALID FOR TRAVEL` on ticket and confirmation surfaces.

### 4.3 Demo v0 verification

- Run MongoDB integration tests for holds, indexes, state changes, mismatches, and webhooks.
- Run E2E tests for login, search, selection, hold, sandbox payment, confirmation, and Ticket view.
- Test duplicate, invalid-signature, late-success, amount-mismatch, and currency-mismatch cases.
- Verify no real PSP credentials, live mode, real money, registration, or email delivery enters v0.
- Pass all 30 SRS acceptance criteria before declaring Demo v0 ready.

## 5. Demo v1 — Full Demo MVP

### 5.1 Passenger

- Add registration, email verification, password reset, phone OTP, account security, and booking history.
- Add Bangla and English core UI, mobile-first layout, and accessible controls.
- Complete sandbox payment with bKash, Nagad, and card routes enabled on the account.
- Add Ticket QR, confirmation email, and exact demo marking on ticket, confirmation, and email.
- Add basic rate limiting and CAPTCHA after thresholds, windows, and provider approval.

### 5.2 Staff and Admin

- Add Staff trip create/edit/publish, owned-trip view, manifest view, and centralized `owner_staff_id` checks.
- Prove Staff A cannot read or modify Staff B resources; Staff cannot create/amend bookings or record refunds.
- Add Admin account management, all-trip/booking/payment oversight, trip reassignment, reports, and audit.
- Add `paid_after_expiry` reconciliation and Admin operational trip cancellation.
- On cancellation, expire pending-payment holds, release seats, and create only pending manual refund records.
- Require manual refund approval and audit entries; implement no automated refund or chargeback flow.

### 5.3 Delivery controls

- Add transactional-email retry/error handling, OTP controls, monitoring, structured logs, metrics, and backups.
- Approve terms, no-refund disclosure, support copy, and demo disclaimer.
- Resolve deployment, email provider, OTP, abuse, retention, and accessibility decisions before affected work.
- Verify Staff isolation, cross-user isolation, webhook replay, mismatch, and double-booking regressions.

## 6. Release Gates

- Unit, integration, E2E, concurrency, security, performance, accessibility, database, and manual evidence must cover active IDs.
- Demo v1 also requires every Demo v1 criterion in `PROJECT.md §10`.
- It must include `PaymentProvider`, Ticket/QR seams, `upstream_ticket_ref`, monitoring, backups, and no secrets in source.
- Production separately requires written supply acceptance, merchant eligibility, partner reimbursement, legal terms, and abuse-control decisions.

## 7. Delivery Sequence

1. Foundation and replica-set setup.
2. Concurrency/storage spike and Demo v0 schema.
3. Authentication, search, holds, and booking.
4. Sandbox payment, webhooks, Ticket, and confirmation.
5. Demo v0 regression gate.
6. Email, registration, localization, OTP, and abuse controls.
7. Staff and Admin operations.
8. Demo v1 end-to-end, security, operational, and release gates.
9. Separate production-readiness review.

## Out of Demo v0

- Passenger registration and email verification.
- Bangla and English UI and the language toggle.
- Phone OTP verification.
- Basic rate limiting and CAPTCHA.
- Confirmation email, Ticket QR payload, and passenger ticket history.
- bKash, Nagad, and card paths beyond one Demo v0 sandbox method.
- Staff trip management, manifests, ownership isolation, and audit operations.
- Admin account, trip, booking, payment, refund, reporting, and audit operations.
- Operational trip cancellation and manual refund records.
- Passenger-initiated cancellation and refunds.
- Rescheduling after cancellation.
- Waitlists, seat classes, fare buckets, intermediate stops, and segment pricing.
- NID verification and legal workflow.
- Hard per-person limits and advanced anti-scalping controls.
- Organization/team accounts, agent hierarchy, and corporate or group booking.
- Staff ticket verification or station check-in.
- Official or partner railway API integration and upstream ticket acceptance.
- SMS beyond OTP, push notifications, and localized email/ticket/support content.
- Native mobile applications.
- Dynamic pricing, loyalty, promotions, multi-currency, and multi-country support.
- Admin fraud review, bulk-booking flagging, and velocity analytics.
- Automated reconciliation, chargebacks, advanced analytics, forecasting, and recurring schedules.
- Production PSP credentials, merchant processing, and real-money collection.
