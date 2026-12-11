# ADR-0004: Payment and ticket provider boundaries

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Demo v0 requires sandbox-only SSLCommerz payments and demo tickets that do not imply official railway issuance. Future provider or ticket acceptance changes should not require rewriting booking rules.

## Decision

Keep payments behind a `PaymentProvider` interface and ticket/QR generation behind an equivalent ticket interface. Demo v0 uses SSLCommerz sandbox only, verifies signed callbacks and amount/currency/status server-side, and uses the PSP transaction ID as the idempotency key. A late success becomes `paid_after_expiry`; no automatic refund is issued.

## Consequences

- No live credentials, production merchant account, or real-money flow in Demo v0.
- Provider interface methods are unresolved until implementation.
- Email provider and delivery mechanism remain unresolved; email failure must not roll back a confirmed booking.
- No queue or automated refund API is selected.
