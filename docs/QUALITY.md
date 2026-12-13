# RailwayX Security and Testing Strategy

| Field | Value |
|---|---|
| Status | **Draft for approval** |
| Version | 0.1 |
| Date | 2026-12-13 |
| Scope | Demo v0 and Demo v1 security controls, threat analysis, and test strategy |
| Subordinate to | [`PROJECT.md`](./PROJECT.md), [`requirements/SRS.md`](./requirements/SRS.md), [`API.md`](./API.md), [`ARCHITECTURE.md`](./ARCHITECTURE.md), [`DATABASE.md`](./DATABASE.md) |
| Related | [`DOMAIN.md`](./DOMAIN.md), [`UX.md`](./UX.md), `AGENTS.md` |

> This document defines how RailwayX is security-tested and how risk is controlled. It adds no business rules and no endpoints. Every control and test traces to a requirement, a constraint, an exceptional scenario, or the approved API contract. Where the sources leave a value open, this document marks it `[UNRESOLVED]` or `[ASSUMPTION]` and lists it in §12.
>
> **No test has been executed for this document.** It is a strategy and acceptance plan, not a test report.
>
> **Demo only.** No real money is collected. The only permitted payment mode is the SSLCommerz sandbox behind the `PaymentProvider` interface. Every ticket and confirmation surface must show the exact marker **DEMO – NOT VALID FOR TRAVEL**. Production launch remains blocked by `UD-01`/`UD-02` and `UD-30`.

---

## 1. Purpose, scope, and conventions

### 1.1 Purpose

RailwayX handles authentication, personal data, seat inventory, payment callbacks, tickets, and privileged staff/admin operations. The purpose of this strategy is to:

- Identify authentication, authorization, payment, inventory, and data-protection risks.
- Map the implementation to the OWASP Top 10 (2021) and record the review.
- Define the input-validation, CORS, CSRF, rate-limiting, and webhook controls.
- Define concurrency tests that prove no seat is double-booked.
- Define unit, integration, end-to-end, load, backup, and recovery testing.
- Assign severity and mitigation to each risk, with an explicit Demo v0 acceptance where a control is deferred.

### 1.2 In scope

- Demo v0: login, search, trip details, 100-seat availability, hold, booking, sandbox payment, signed webhook, ticket, and `paid_after_expiry`.
- Demo v1: registration, email verification, password reset, OTP, language, passenger history, Staff trip/manifest operations, Admin user/trip/booking/payment/cancellation/refund/audit operations, rate limiting, CAPTCHA, monitoring, and backups.
- Cross-cutting controls: validation, output encoding, CORS, security headers, sessions, CSRF, secrets, dependency review, audit logging, and error handling.
- Test levels: unit, integration, end-to-end, concurrency, security, performance/load, accessibility, database/index, and manual/UAT.

### 1.3 Out of scope

- Production payment processing, live PSP credentials, real money, and production merchant onboarding.
- Production supply integration, official railway APIs, and ticket acceptance at stations.
- Passenger-initiated cancellation, refunds, rescheduling, waitlists, seat classes, and intermediate stops (`PROJECT.md` §5.3).
- Native mobile clients, agent hierarchies, corporate accounts, and multi-currency.
- Legal advice. Legal approval of terms, refunds, and privacy notices is separate (`NFR-16`, `SRS-U-11`, `SRS-U-15`).

### 1.4 Source of truth and conventions

Source order on conflict: `PROJECT.md` > `SRS.md` > `DOMAIN.md` > `DATABASE.md` / `ARCHITECTURE.md` / `API.md` / `QUALITY.md` > `AGENTS.md`. Stop and ask when sources conflict.

- **Money** is integer paisa, BDT only. No floating point (`C-17`, `C-21`).
- **Time** is stored in UTC and serialized as RFC 3339 ending in `Z`. Trip and search dates use `Asia/Dhaka` (`C-21`).
- **Authorization** is server-side. UI hiding is never a control (`SRS` §2.2).
- **Status/error codes** follow `API.md` §14. The API contract is still **Draft for approval**; paths and envelopes are proposals until approved.
- **Test type key** follows `SRS` §1.3: **U** unit, **I** integration, **E** end-to-end, **C** concurrency, **S** security/authorization, **P** performance/load, **A** accessibility, **D** database/index, **M** manual/UAT.

### 1.5 Security principles

1. **Server-authoritative.** The API decides identity, role, ownership, price, seat state, payment state, and ticket issuance. The browser supplies only intent and validated input.
2. **Deny by default.** Every endpoint is protected unless the contract explicitly marks it public. Every role capability is denied unless the permission matrix allows it.
3. **Least privilege.** The API uses a database user that can read/write application collections and create the reviewed indexes; it does not use a cluster-admin account. Admin actions are separated from Staff actions.
4. **Fail closed.** Missing configuration, an invalid PSP signature, an unavailable dependency, or an unrecognized state must not produce a false success, a free ticket, or an unverified “paid” state.
5. **Defense in depth.** `httpOnly` cookies, `SameSite=Lax`, CSRF tokens, CORS, validation, authorization, audit, and monitoring are independent layers. None is sufficient alone.
6. **Do not trust the client.** Never accept user IDs, roles, prices, totals, currency, ownership, booking status, seat status, payment status, or redirect success from the client (`API.md` §1.4, §1.6).
7. **Minimize sensitive data.** No card, wallet, PAN, CVV, PIN, or OTP is stored or logged. Logs never contain credentials, session values, tokens, OTPs, full phone numbers, or payment payloads (`NFR-07`, `NFR-09`).
8. **Demo safety.** Sandbox-only. A sandbox guard must reject live credentials and live mode. Every ticket surface carries the exact demo marker (`C-02`, `C-03`, `C-04`).

### 1.6 Risk rating method

Each risk is rated by likelihood (L) and impact (I), each from 1 to 5. Severity is the product.

| Score | Severity | Meaning |
|---|---|---|
| 20–25 | **Critical** | Can cause double allocation, unauthorized money movement, mass data exposure, or invalid tickets. Blocks release. |
| 12–19 | **High** | Can cause unauthorized access, lost payment, data exposure, or a broken security gate. Blocks the affected release gate. |
| 6–11 | **Medium** | Limited exposure or requires a precondition; must have an owner and a scheduled fix. |
| 1–5 | **Low** | Minor or theoretical; fix when practical. |

Residual risk is the risk after the listed mitigation is implemented **and verified**. A control that is designed but not tested is not a mitigation.

### 1.7 Test evidence standard

Every security or concurrency test must record:

- Test ID, requirement/constraint, and commit or build under test.
- Environment (local replica set, CI ephemeral replica set, sandbox).
- Preconditions and test data.
- Exact request sequence, including concurrency count and repetitions.
- Expected and actual HTTP status, error code, and database state.
- Correlation ID and relevant logs, with secrets and PII redacted.
- Pass/fail, owner, and date.

A test that only checks the UI is not evidence for a server-side control.

---

## 2. System boundaries, assets, and trust zones

### 2.1 Trust-boundary diagram

```mermaid
flowchart LR
    B[Passenger / Staff / Admin browser]
    W[Next.js web app]
    A[Express API]
    DB[(MongoDB replica set)]
    PSP[SSLCommerz sandbox]
    MAIL[Email provider]
    SMS[SMS OTP provider]
    OPS[Monitoring / logs / backups]

    B -->|HTTPS, session cookie| W
    W -->|REST JSON, HTTPS, cookie + CSRF| A
    PSP -->|signed IPN, server-to-server| A
    A -->|hosted-checkout request| PSP
    A -->|transactional email| MAIL
    A -->|OTP SMS| SMS
    A -->|Mongoose, replica set| DB
    A -->|structured logs, metrics| OPS
    DB -->|encrypted backups| OPS
```

Trust boundaries:

- **Browser → web/API:** untrusted input, cookies, CSRF tokens, and headers. Every request is authenticated and authorized server-side.
- **Web → API:** the web app is not trusted with roles, ownership, prices, or state. It sends validated intent only.
- **PSP → API:** the IPN is unauthenticated at the transport identity layer and is trusted only after signature verification. The browser return URL never confirms payment.
- **API → MongoDB:** the API is the only writer. Mongoose is the only access layer (`C-15`). The database user is least-privilege.
- **API → email/SMS:** providers are untrusted dependencies; a failure must not roll back a confirmed booking or produce a false verification.
- **API → monitoring/backups:** telemetry and backups contain sensitive data and require access control, encryption, and retention rules.

### 2.2 Assets and data classification

| Asset | Examples | Classification | Primary controls |
|---|---|---|---|
| Credentials | Password hash, reset token, OTP | Restricted | Argon2id/scrypt/bcrypt, single-use tokens, no logging, rate limits |
| Sessions | Session cookie, session token, `userId` | Restricted | `httpOnly`, `Secure`, `SameSite=Lax`, CSRF, revocation |
| Personal data | Name, email, phone, booking history | Confidential | Least privilege, masking, retention policy, no analytics leakage |
| Payment data | PSP transaction ID, amount, method, status | Confidential | Signature verification, idempotency, no PAN/CVV, access scoping |
| Inventory | Trips, 100 seats, holds, allocations | Integrity-critical | Unique index, atomic conditional updates, transactions |
| Tickets | Ticket code, QR data, demo marker | Integrity-critical | Unique code, owner/Admin access, exact marker |
| Refunds and audit | Refund records, approver, audit entries | Restricted | Admin only, append-only, audited, immutable |
| Secrets | DB URI, PSP keys, SMTP/SMS credentials, session secret | Restricted | Environment only, secret manager, rotation, CI scanning |
| Backups | Database snapshots, oplog/PITR | Restricted | Encryption, access control, isolated restore |

### 2.3 Trust assumptions

- The web app and API share a parent domain or are proxied so `Secure` cookies work (`C-19`). The exact topology is `[UNRESOLVED]` (`ADR-0005`).
- BetterAuth owns authentication writes. Its MongoDB adapter stores `_id` as `ObjectId` by default and returns hex strings (`DATABASE.md` §2.1).
- The API runs on a replica set so multi-document transactions are available (`C-15`).
- The PSP sandbox is the only payment provider in scope; its callback field names and signature algorithm remain `[UNRESOLVED]` pending sandbox verification (`SRS-U-24`).
- No production data is used in development, test, or demo environments (`AGENTS.md` §6).

---

## 3. Authentication and authorization risks

### 3.1 Authentication controls

| Control | Required behavior | Source |
|---|---|---|
| Cookie session | `httpOnly`, `Secure`, `SameSite=Lax`; 7-day lifetime `[ASSUMPTION]`; no token in response bodies | `C-19`, `FR-AC-03` |
| Password storage | Argon2id, scrypt, or bcrypt; plain or fast hashes rejected; hash never logged | `C-20` |
| Login response | Generic `401 INVALID_CREDENTIALS`; must not reveal whether an email exists | `FR-AC-03`, `API.md` §14 |
| Logout | Server-side session invalidation; the next protected request returns `401` | `FR-AC-03` |
| Password reset | Request always returns `202`; valid token changes the password and revokes all sessions; expired/reused token returns `400` | `FR-AC-04` |
| Password change | Requires the current password; success revokes all sessions, including the caller’s | `C-20` |
| Deactivation | Target login denied; next protected request returns `403 ACCOUNT_DISABLED` | `FR-AC-07` |
| Email verification | Time-limited, single-use token; Demo v0 passenger is preloaded and verified | `FR-AC-02`, `C-22` |
| Phone OTP | Time-limited, single-use, rate-limited; wrong/expired/reused → `400 INVALID_OTP`; phone masked in logs | `FR-AC-09`, `NFR-18` |
| Session revocation | Password reset/change revokes every session document for the user; user deletion removes sessions/accounts | `C-20`, `DATABASE.md` §2.1 |
| CSRF | Every state-changing request requires `X-CSRF-Token`, except the documented exemptions and the PSP IPN | `C-19`, `API.md` §1.5 |
| Secrets | Environment only; no secret in the client bundle, repository, logs, or error body | `AGENTS.md` §9 |

**Verification still required:** BetterAuth cookie name, CSRF token issuance route, session rotation on login/privilege change, and the auth-handler mount point (Express vs. another boundary) are `[UNRESOLVED]`. Verify them against official documentation before implementation (`ARCHITECTURE.md` §5). Do not hard-code a cookie name or invent a CSRF route.

**Admin MFA:** not in Demo scope and not required by the current sources. Production should decide whether Admin accounts require a second factor; do not add it as an ad-hoc feature.

### 3.2 Authentication risk catalogue

| ID | Risk | Required control | Verification |
|---|---|---|---|
| AUTH-01 | Credential stuffing or brute force against login | Server-side rate limit per IP and account/email, generic errors, CAPTCHA where configured | `RL-01`, `AUTH-S-01`; Demo v1 gate |
| AUTH-02 | Account enumeration through login | Generic `401`; no “email not found” branch | Integration test compares unknown email vs. wrong password |
| AUTH-03 | Account enumeration through registration | Contract returns `409 EMAIL_ALREADY_REGISTERED`; rate-limit and monitor; product may revisit generic responses | `AUTH-S-02`; residual risk recorded |
| AUTH-04 | Session fixation | Session token must rotate on successful login; verify BetterAuth behavior | `AUTH-S-10`; capture pre/post-login cookies |
| AUTH-05 | Session theft via XSS or network | `httpOnly`, `Secure`, `SameSite=Lax`, HTTPS, CSP, no token in client storage | `AUTH-S-09`; cookie-flag and header tests |
| AUTH-06 | CSRF on booking, profile, admin, or payment-session calls | CSRF token on all state-changing requests; `SameSite=Lax` is defense in depth, not the only control | `CSRF-01`; missing/invalid/replayed token tests |
| AUTH-07 | Weak or fast password hash | Argon2id/scrypt/bcrypt only; reject plain/fast hashes; inspect stored hash format | `AUTH-S-03`; schema/hash inspection |
| AUTH-08 | Password-reset token guessing or reuse | High-entropy token, single use, TTL, rate limit, generic `202` request response | `AUTH-S-04`; expired/reused/invalid tests |
| AUTH-09 | OTP brute force, replay, or resend abuse | Single-use OTP, TTL, attempt cap, resend window, `429` with `Retry-After` | `AUTH-S-05`; mocked SMS provider; Demo v1 |
| AUTH-10 | Deactivated user keeps an active session | Revoke or reject sessions on deactivation; authorization checks status each request | `AUTH-S-06` |
| AUTH-11 | Password change leaves old sessions alive | Revoke all sessions in the same operation; caller is signed out | `AUTH-S-07` |
| AUTH-12 | Registration accepts a client-supplied role | Role is server-owned, `input: false`, default `passenger`; reject role in registration input | `AUTHZ-S-02` |
| AUTH-13 | Open redirect after login or payment return | Redirect only to an allowlisted internal path or the booking page; never to a user-supplied absolute URL | `AUTH-S-08` |
| AUTH-14 | Discovery of whether a booking exists from an auth error | Authenticated but not visible → `404`; unauthenticated → `401`; no target data | `AUTHZ-S-05` |

### 3.3 Session and cookie checks

- Assert `Set-Cookie` contains `HttpOnly`, `Secure`, and `SameSite=Lax`; no session token appears in JSON.
- Assert the cookie is scoped to the shared parent domain or proxy path approved for the deployment; do not broaden it to unrelated domains.
- Assert logout clears the cookie and invalidates the server-side session.
- Assert password reset and password change revoke all sessions, including the caller’s.
- Assert a deactivated account cannot use an existing session.
- Assert an expired session returns `401`, not a cached page.
- Assert auth, payment, and ticket responses use `Cache-Control: no-store` `[ASSUMPTION: proposed header policy]`.
- Assert CSRF tokens are bound to the session and rejected when missing, malformed, or replayed.
- Assert the PSP IPN is exempt from CSRF and cookies and is authenticated only by signature.

### 3.4 Authorization model

Enforcement order is fixed (`API.md` §1.6):

1. Authenticate (session valid, user active).
2. Authorize by role (`passenger`, `staff`, `admin`).
3. Authorize by ownership through one centralized policy.
4. Validate input.
5. Execute the domain operation.

Outcome rules:

| Situation | Response |
|---|---|
| No, expired, or invalid session | `401 UNAUTHENTICATED` |
| Authenticated, role not permitted | `403 FORBIDDEN` |
| Authenticated, role permitted, resource not owned/visible | `404 NOT_FOUND` |
| Deactivated account | `403 ACCOUNT_DISABLED` |
| Invalid state or seat conflict | `409` with a specific code |
| Invalid input | `422 VALIDATION_FAILED` |

### 3.5 Authorization risks

| ID | Risk | Required control | Verification |
|---|---|---|---|
| AUTHZ-01 | Passenger reads or changes another passenger’s booking, payment, or ticket | Scope every query by the session user; never authorize by an ID from the URL alone | `AUTHZ-S-03`, `AUTHZ-S-05`; two-passenger IDOR tests |
| AUTHZ-02 | Mass assignment of `role`, `status`, `price`, `totalPaisa`, `ownerStaffId`, or `passengerId` | Whitelist input per endpoint; reject unknown fields with `422`; server computes/derives protected values | `INP-01`, `AUTHZ-S-02` |
| AUTHZ-03 | Staff A reads Staff B’s trip, manifest, bookings, or payments | Enforce `ownerStaffId` in the service layer; return `404` for non-owned resources | `AUTHZ-S-06`; two-Staff direct-object tests |
| AUTHZ-04 | Passenger calls `/staff/*` or `/admin/*` | Role authorization before domain logic; deny by default | Permission-matrix suite `AUTHZ-S-01`; `AUTHZ-S-04` |
| AUTHZ-05 | Staff records a refund, creates/amends a booking, or executes a cancellation | Staff endpoint set excludes these actions; service rejects them; return `403` | `AUTHZ-S-07` |
| AUTHZ-06 | Admin capability leaks to a non-admin through a shared route or service | Admin-only guard on every admin route and service method; audit the attempt | `AUTHZ-S-01`, `AUTHZ-S-08` |
| AUTHZ-07 | Role change does not take effect or a stale role is cached | Read role from the server on each authorization decision or use a bounded, invalidated cache; audit role changes | `AUTHZ-S-09`; deactivate/reassign tests |
| AUTHZ-08 | Trip reassignment leaves old owner access | Reassignment updates `ownerStaffId` and is audited; old owner loses access | `AUTHZ-S-10` |
| AUTHZ-09 | UI-only control provides a false sense of security | Treat every UI check as UX only; test the API directly | `AUTHZ-S-01`; every security test bypasses the UI |
| AUTHZ-10 | Background job or webhook bypasses the state machine | Webhook/service path uses the same domain transitions; no generic “set status” operation | `AUTHZ-S-12`, `PAY-01`..`PAY-12` |
| AUTHZ-11 | Audit log can be edited or deleted through the app | Append-only application path; no update/delete endpoint; immutability test | `AUTHZ-S-11` |

### 3.6 Authorization test matrix

The SRS §2.2 matrix is the source. The suite must cover **every capability × role cell**, including denied cells.

| Capability group | Passenger | Staff | Admin | Required test |
|---|---|---|---|---|
| Register / login / logout / reset | Self | Self | Self | Allowed self; denied cross-user |
| Search and view published trips | Allowed | Allowed | Allowed | Public read; draft/past/cancelled hidden |
| Create booking and pay | Own | Denied `403` | Denied `403` | Role test; staff/admin attempt |
| View own bookings/tickets | Own | Denied `403` | All | Owner vs. non-owner vs. Admin |
| Create/edit/publish owned trips | Denied | Owner only | All | Cross-Staff `404`; passenger `403` |
| View manifest/payments for owned trips | Denied | Owner only | All | Cross-Staff `404`; passenger `403` |
| Request cancellation | Denied | Owner only | Allowed | Staff cannot execute; Admin executes |
| Execute cancellation | Denied | Denied `403` | Allowed | Staff attempt `403`; audit |
| Reassign trip owner | Denied | Denied `403` | Allowed | Old owner loses access |
| Manage users/staff | Denied | Denied `403` | Allowed | Deactivate/reactivate |
| Record/approve refunds | Denied | Denied `403` | Allowed | Staff attempt `403`; audit |
| View reports | Denied | Denied `403` | Allowed | Role test |
| View audit log | Denied | Own actions | All | Scope test |

### 3.7 Privileged action rules

- Every privileged mutation writes actor ID, action, target type/ID, UTC timestamp, correlation ID, and outcome (`FR-AC-08`).
- The audit payload never contains secrets, tokens, OTPs, passwords, or unnecessary PII.
- Refund records contain reason code, approver, amount, and UTC timestamp; the audit is append-only (`NFR-20`).
- Admin cancellation is idempotent; a repeat creates no duplicate refund records (`FR-AD-05`, `API.md` §1.10).
- Staff cancellation requests create no state change until Admin execution (`FR-ST-05`).
- Staff cannot create or amend bookings (`C-25`); Admin manual booking remains `[UNRESOLVED]` (`UD-22`).
- A denial for a non-owned Staff resource returns `404`, not `403`, to avoid confirming that the resource exists (`SRS` §1.4, `EX-09`).

---

## 4. OWASP-based threat analysis

### 4.1 OWASP Top 10 (2021) mapping

| OWASP category | RailwayX exposure | Required controls | Verification | Residual risk |
|---|---|---|---|---|
| **A01 Broken Access Control** | IDOR on bookings/tickets/trips/manifests/payments; role escalation; staff cross-trip access; forced browsing to `/admin/*` | Central authorization, ownership scoping, deny by default, `404` for hidden resources, `403` for role denial, audit denials | Permission matrix, two-user/two-Staff IDOR tests, direct API calls | Medium after tests; Low only when every matrix cell passes |
| **A02 Cryptographic Failures** | Password hashes, session cookies, reset/OTP tokens, PSP secrets, PII, backups | Argon2id/scrypt/bcrypt, HTTPS/HSTS, `Secure`/`httpOnly` cookies, TLS to PSP, encrypted backups, secret manager, no sensitive logs | Hash inspection, cookie/header tests, TLS check, secret scan, backup encryption check | Medium until hosting/TLS/at-rest controls are finalized |
| **A03 Injection** | NoSQL operator injection in filters; regex/ReDoS in free-text search; XSS in names/notes; log injection; command injection (none expected) | Mongoose allowlists, reject `$`/dotted/`__proto__` keys, never pass raw objects to queries, escape or avoid user regex, React output encoding, structured logs, no `eval` | `INP-02`..`INP-04`, `XSS-01`, payload fuzzing | Low after validation and query review |
| **A04 Insecure Design** | All-100-seat hold, no per-person cap, hold expiry races, late payment, duplicate webhook, refund exceptions | Explicit state machines, hold expiry at read/write, idempotency, concurrency tests, manual refund review, accepted-demo-risk record | `SEAT-*`, `PAY-*`, `EX-01`..`EX-07` | High for Demo v0 abuse risk; accepted only for demo |
| **A05 Security Misconfiguration** | Permissive CORS, missing headers, debug errors, default credentials, sandbox/live mix-up, directory listing | Explicit origin allowlist, security headers, generic errors, no default credentials, sandbox guard, disabled debug in demo | `CORS-01`..`CORS-04`, header scan, config review, startup guard test | Medium until configuration is automated |
| **A06 Vulnerable and Outdated Components** | Outdated npm packages, unmaintained auth/payment libraries, transitive vulnerabilities | Pinned versions, lockfile, dependency audit, advisory review, minimal dependencies, approval before adding packages | CI audit, `npm audit`/equivalent, license and advisory review | Medium; continuous monitoring required |
| **A07 Identification and Authentication Failures** | Credential stuffing, weak password policy, session fixation, CSRF, OTP brute force, reset token abuse | Rate limits, CAPTCHA, generic errors, session rotation, CSRF, single-use tokens, OTP attempt caps, session revocation | `AUTH-S-01`..`AUTH-S-08` | Medium until BetterAuth cookie/CSRF behavior is verified |
| **A08 Software and Data Integrity Failures** | Forged webhook, replayed callback, unsigned deploy artifact, compromised dependency, unvalidated JSON | PSP signature verification, idempotency, amount/currency checks, lockfile, CI provenance, no unsafe deserialization | `PAY-01`..`PAY-12`, CI integrity review | Medium until PSP signature algorithm is verified |
| **A09 Security Logging and Monitoring Failures** | No alert on signature failures, payment mismatches, booking spikes, email failures, backup failures; sensitive data in logs | Correlation IDs, structured logs, redaction, audit trail, alert thresholds, dashboards, retention | `MON-01`..`MON-05`, log inspection, alert drill | Medium until monitoring is implemented |
| **A10 Server-Side Request Forgery** | Attacker-controlled URL in PSP return/callback, email image URL, or future integration | Fixed provider base URLs from configuration; no user-supplied URL fetch; validate/allowlist redirect targets; block metadata/link-local addresses for any outbound fetch | `SSRF-01`, `AUTH-S-08`, provider config review | Low while no user-controlled outbound fetch exists |

### 4.2 Abuse-case catalogue

| ID | Abuse case | Expected result |
|---|---|---|
| `TH-01` | Passenger requests `/admin/users` with a valid passenger session | `403 FORBIDDEN`; no data |
| `TH-02` | Passenger requests another passenger’s booking by ID | `404 NOT_FOUND`; no data |
| `TH-03` | Staff A requests Staff B’s manifest | `404 NOT_FOUND`; denial logged |
| `TH-04` | Registration body includes `role: "admin"` | `422 VALIDATION_FAILED`; no account with admin role |
| `TH-05` | Booking body includes `totalPaisa`, `currency`, or `status` | `422`; server computes total |
| `TH-06` | Query filter uses `{ "$ne": null }` or `$where` | Rejected or treated as a literal; no operator execution |
| `TH-07` | Passenger name contains `<script>` | Stored safely and rendered as text; no execution |
| `TH-08` | State-changing request has no CSRF token | `403 CSRF_TOKEN_INVALID`; no state change |
| `TH-09` | Login response for unknown email vs. wrong password | Both generic `401`; no account-existence signal |
| `TH-10` | Password reset token reused or expired | `400 INVALID_TOKEN`; no password change |
| `TH-11` | OTP reused or wrong | `400 INVALID_OTP`; number remains unverified |
| `TH-12` | Webhook with invalid signature | `401 INVALID_SIGNATURE`; no state change |
| `TH-13` | Webhook replayed three times | One transition, one ticket, one email |
| `TH-14` | Webhook amount or currency mismatch | No confirmation; `mismatch_flagged`; alert |
| `TH-15` | Browser return says `success=1` but no IPN | Booking stays `pending_payment`; no ticket |
| `TH-16` | Late success after hold expiry | `paid_after_expiry`; no reallocation; no auto-refund |
| `TH-17` | Staff calls refund or booking-amendment endpoint | `403`; no state change |
| `TH-18` | Evil origin sends a credentialed CORS request | No `Access-Control-Allow-Origin` for that origin |
| `TH-19` | Oversized or deeply nested JSON body | Rejected by the configured body limit; no crash |
| `TH-20` | Error response reveals a stack trace or secret | Generic `500 INTERNAL_ERROR` + correlation ID only |
| `TH-21` | Login return URL is an external site | Redirect rejected or replaced with the allowlisted booking page |
| `TH-22` | Dependency has a known critical advisory | CI fails or the release is blocked until reviewed |

### 4.3 OWASP review record

`NFR-05` requires an OWASP checklist review to be recorded. Complete this table before the release gate. Do not mark “Pass” until the evidence is attached.

| Review item | Owner | Evidence | Result |
|---|---|---|---|
| A01 access-control matrix | Engineering/QA | Test run + IDs | `[ ]` |
| A02 cryptography and secrets | Engineering | Hash/cookie/TLS/secret-scan evidence | `[ ]` |
| A03 injection | Engineering/QA | Payload test report | `[ ]` |
| A04 business-logic abuse | Product/Engineering | Concurrency + state-machine tests | `[ ]` |
| A05 configuration and headers | Engineering | Header/CORS scan | `[ ]` |
| A06 dependencies | Engineering | Audit report + advisory review | `[ ]` |
| A07 authentication | Engineering/QA | Auth test report | `[ ]` |
| A08 integrity and webhook | Engineering/QA | Signature/idempotency tests | `[ ]` |
| A09 logging and monitoring | Engineering/Ops | Alert configuration + log sample | `[ ]` |
| A10 SSRF | Engineering | Outbound-call inventory + tests | `[ ]` |

---

## 5. Input validation, CORS, and rate limiting

### 5.1 Input validation

Validation happens at the API boundary, before authorization-sensitive domain logic where the contract requires it. Use one schema/allowlist layer for body, path parameters, and query strings. The validation library is `[UNRESOLVED]` and requires approval before adding a dependency.

| Input | Rule | Failure |
|---|---|---|
| `Content-Type` | JSON requests must send `application/json; charset=utf-8`; webhook uses the provider’s documented type | `400 BAD_REQUEST` |
| Unknown body field | Reject; never silently ignore | `422 VALIDATION_FAILED` |
| Unknown query parameter | Reject | `422` |
| ObjectId | `^[a-f0-9]{24}$` | `422` |
| Enum | Must be in the documented set | `422` |
| Money | Integer paisa `> 0`; `currency` must be `BDT`; reject floats and strings | `422` |
| Timestamps | RFC 3339 UTC ending in `Z`; dates `YYYY-MM-DD` | `422` |
| Seat numbers | Integers `1–100`, unique within the request | `422` |
| Passenger mapping | Exactly one passenger name per selected seat | `422` |
| Pagination | `page >= 1`; `pageSize` `1–100` | `422` |
| Empty PATCH | Reject | `422` |
| Correlation ID | 1–64 chars of `[A-Za-z0-9_-]` | `422` |
| Phone | Valid Bangladesh number per the approved format | `422` |
| Captcha | Required where configured; missing/invalid/replayed | `400 INVALID_CAPTCHA` |
| Body size / nesting | Configured limit; reject oversized or deeply nested JSON | `413` or `400` |

Additional rules:

- **Reject dangerous keys:** any key equal to `__proto__`, `constructor`, or `prototype`; any key beginning with `$`; any key containing a dot in a query/filter object. Return `422`.
- **No raw object passthrough:** build Mongoose queries from validated scalar values and explicit field allowlists. Never spread a request body into a filter or model.
- **Escaping:** search inputs are exact-match strings per the current contract. If regex matching is introduced, escape metacharacters and bound the pattern; do not compile arbitrary user regex.
- **Unicode and whitespace:** trim and normalize where the source defines it; name/phone normalization remains `[UNRESOLVED]`.
- **Reject duplicate scalar query parameters** rather than picking the first or last.
- **Server-side derivation:** compute `totalPaisa`, `currency`, ownership, role, and status. Never accept them from the client.
- **Client validation is UX only.** The API repeats every check.

### 5.2 Injection and mass-assignment defenses

| Threat | Defense | Test |
|---|---|---|
| NoSQL operator injection | Reject `$` keys, validate scalars, never pass raw objects to Mongoose, explicit field maps | `INP-02` |
| NoSQL `$where`/JavaScript execution | Never enable `$where`; reject it at the boundary | `INP-02` |
| Regex injection / ReDoS | Exact-match search or escaped, bounded regex; request timeout | `INP-03` |
| Prototype pollution | Reject `__proto__`, `constructor`, `prototype` keys; harden object creation | `INP-04` |
| Mass assignment | Per-endpoint allowlists; protected fields rejected with `422` | `AUTHZ-S-02` |
| Stored XSS | Escape on render; no `dangerouslySetInnerHTML` for user data; CSP | `XSS-01` |
| Log injection | Structured JSON logs; encode newlines; never concatenate raw input into log messages | `LOG-01` |
| Command injection | No shell execution with request data; if unavoidable, use argument arrays and allowlists | Code review |

### 5.3 CORS

- Use an **explicit allowlist** of web origins per environment. No `*` when credentials are allowed. No reflected `Origin`.
- Allow only the methods the API uses: `GET`, `POST`, `PATCH`, `DELETE`, `OPTIONS`.
- Allow only required headers: `Content-Type`, `X-CSRF-Token`, `X-Correlation-ID`.
- Set `Access-Control-Allow-Credentials: true` only for allowlisted origins.
- Set `Vary: Origin` so caches do not serve one origin’s response to another.
- Reject unknown origins by omitting the CORS headers. Do not rely on CORS as authorization; the API still authenticates and authorizes.
- The PSP IPN is server-to-server; browser CORS does not apply. Do not add a wildcard for it.
- Local development origins are separate from the deployed allowlist.
- Exact production/preview origins are `[UNRESOLVED]`.

| Test | Expected |
|---|---|
| Allowed origin with credentials | `Access-Control-Allow-Origin` = exact origin; `Allow-Credentials: true` |
| Unknown origin | No `Access-Control-Allow-Origin`; browser blocks |
| `Origin: null` | Rejected unless explicitly required; not allowed by default |
| Wildcard attempt | Never returns `*` with credentials |
| Preflight | Correct methods/headers; no sensitive data in the preflight response |
| CORS does not bypass auth | An allowed origin without a session still gets `401` |

### 5.4 Security headers

Proposed baseline; exact values must be tested with the chosen hosting/proxy:

| Header | Value / intent |
|---|---|
| `Strict-Transport-Security` | Enforce HTTPS after the first secure response; include subdomains only when safe |
| `Content-Security-Policy` | Restrict scripts/styles/frames/connections; use nonces/hashes where the framework permits; `frame-ancestors 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` or stricter |
| `Permissions-Policy` | Disable camera/microphone/geolocation except where a feature explicitly needs it |
| `Cache-Control` | `no-store` on auth, payment, and ticket responses `[ASSUMPTION]` |
| `X-Powered-By` | Remove |
| Error pages | No stack traces, framework versions, SQL/Mongo errors, or secrets |

### 5.5 Rate limiting and CAPTCHA

Rate limiting is server-side and cannot be bypassed from the client (`FR-AC-11`). Limits use a shared store when the API is horizontally scaled; the store technology is `[UNRESOLVED]` and must not be added without approval.

| Endpoint | Limit dimension | Required behavior | Release |
|---|---|---|---|
| `POST /auth/login` | IP + account/email | `429 RATE_LIMITED` + `Retry-After`; generic auth errors | Demo v1 |
| `POST /auth/register` | IP + email | `429`; duplicate email `409` | Demo v1 |
| `POST /auth/password/reset-requests` | IP + email | `429`; always `202` for a valid request | Demo v1 |
| `POST /auth/password/resets` | IP + token | `429`; invalid/expired token `400` | Demo v1 |
| `POST /auth/phone/otp-challenges` | IP + phone | `429`; resend window | Demo v1 |
| `POST /auth/phone/otp-verifications` | IP + phone | `429`; wrong/expired/reused `400` | Demo v1 |
| `POST /bookings` | IP + session/user | `429`; no partial hold | Demo v1 |
| `POST /bookings/{bookingId}/payment-sessions` | IP + user | `429`; no false success | Demo v1 |
| `POST /payments/sslcommerz/ipn` | Not a blunt IP limit; signature + idempotency + body limit | Invalid signature `401`; duplicate `200`; transient failure `503` so the PSP retries | Demo v0 |

Rules:

- Over-limit responses include `Retry-After` in seconds and do not reveal whether an account exists.
- CAPTCHA tokens are single-use and rejected when missing, invalid, or replayed (`FR-AC-12`). Provider and thresholds are `[UNRESOLVED]`.
- Do not rate-limit the PSP callback in a way that discards legitimate retries or loses a payment. Protect it with signature verification, idempotency, size limits, and monitoring; use a network allowlist only if the PSP publishes stable ranges `[UNRESOLVED]`.
- Rate-limit state must not be stored only in process memory if more than one API instance runs.
- Demo v0 applies no rate limits (`PROJECT.md` §9). This is an **accepted demo risk**, not a production control. Demo v1 and production require them.

| ID | Test | Expected |
|---|---|---|
| `RL-01` | Burst each protected endpoint below and above the threshold | Below: normal response; above: `429 RATE_LIMITED` + `Retry-After`; no state change |
| `RL-02` | Attempt to bypass limits by changing client headers or reconnecting | Server-side limit still applies; no client-only enforcement |
| `RL-03` | PSP IPN retry burst | Signature/idempotency handle it; legitimate retries are not discarded |
| `RL-04` | Multi-instance limit consistency | Limit holds across API instances through the approved shared store; Demo v1 |

### 5.6 Denial-of-service and resource limits

- Bound JSON body size, nesting depth, array length, and query-string length.
- Bound `pageSize` to 100.
- Apply server and database timeouts; fail with `503`/`500` without leaking internals.
- Avoid unbounded `find()` queries; paginate and index (`DATABASE.md` §4).
- Bound PSP and email/SMS outbound calls with timeouts; never let a hung provider hold a request indefinitely.
- Add a per-request correlation ID and structured timing; alert on latency and error spikes.
- Do not expose a generic proxy, URL fetcher, or file upload. If one is added later, apply an allowlist and SSRF protections.

---

## 6. Payment webhook security

### 6.1 Trust model

`POST /payments/sslcommerz/ipn` is the **only** authority that moves a payment or booking to a paid state (`API.md` §9.3). It is unauthenticated by cookie and exempt from CSRF; it is authenticated by the PSP signature. The browser return URL (`/payments/sslcommerz/return`) is read-only and **never confirms a payment**.

The webhook is hostile until proven otherwise:

- Anyone can send an HTTP request to the endpoint.
- The payload may be malformed, duplicated, out of order, replayed, or forged.
- The IPN may arrive after the hold expired or after the browser already returned.
- A provider retry may occur after a timeout.

### 6.2 Verification order

1. Enforce the provider’s documented content type and a bounded body size.
2. Preserve the **raw body** exactly as received if the signature covers the raw bytes. Do not re-serialize JSON before verification.
3. Verify the signature with the provider-prescribed algorithm and secret before trusting any field. Do not hand-roll cryptography; compare in constant time where applicable.
4. On missing, malformed, or invalid signature: return `401 INVALID_SIGNATURE`, make no state change, log the attempt with a correlation ID, and alert on repeated failures (`EX-06`).
5. Parse and normalize the verified fields: transaction ID, booking reference, status, amount, currency, method.
6. Look up the booking server-side. Never trust a client-supplied booking status or amount.
7. Verify the booking reference, amount, and `BDT` currency against the stored booking (`FR-PY-06`).
8. On mismatch: do not confirm; flag the payment `mismatch_flagged`; retain the record; alert; return the documented outcome (`EX-07`).
9. Claim idempotency on the PSP transaction ID before applying the transition.
10. Apply only documented state transitions; issue at most one ticket, one receipt, and one confirmation email.
11. Return `200` for processed, duplicate, unknown-booking, and mismatch outcomes as documented. Return `503` for a transient storage failure so the PSP retries.
12. Record an audit/operational event and emit metrics.

### 6.3 Idempotency and replay

- The idempotency key is the PSP transaction ID (`C-18`).
- A unique index on the transaction ID is the database backstop; application logic must also handle a concurrent insert conflict without creating a second ticket or email.
- A duplicate delivery returns `200 duplicate` and performs no second transition, ticket, receipt, or email (`EX-02`).
- A duplicate is checked **after** signature verification and **before** business-state mutation.
- Forged requests must not consume idempotency keys or create payment records.
- Out-of-order deliveries are resolved by the documented state machine; an illegal transition is flagged and does not issue a ticket.
- Replay-window or timestamp validation is `[UNRESOLVED]`; do not invent a window without PSP documentation.

### 6.4 Amount, currency, and booking state

| Check | Required result |
|---|---|
| Booking exists and is visible to the payment record | Process or flag; never discard silently |
| Amount equals `totalPaisa` | Otherwise `mismatch_flagged`, no confirmation |
| Currency is `BDT` | Otherwise `mismatch_flagged`, no confirmation |
| Payment status is recognized | Otherwise reject/flag; no false success |
| Booking is `pending_payment` and hold active | Confirm, book seats, issue one ticket |
| Booking hold expired | `paid_after_expiry`; no reallocation; no automatic refund; Admin review |
| Payment failed | `payment_failed`; release seats immediately; no ticket |
| Booking already confirmed | Duplicate/no-op; no second ticket |
| Unknown booking reference | `200 ignored_unknown_booking`; log and alert; retain the event for investigation |

No card, wallet, PAN, CVV, PIN, or raw provider payload is stored. The PSP hosts the payment page (`FR-PY-02`).

### 6.5 Sandbox and live-mode guard

- The demo must start only with sandbox mode and sandbox credentials.
- A startup configuration check must reject live credentials, a live base URL, or an ambiguous mode. Failure is fail-closed (`FR-PY-12`).
- PSP secrets come from environment variables or a secret manager; never from the repository, client bundle, or database.
- Test fixtures must not contain real merchant data.
- The exact enforcement mechanism for the live-mode guard is `[UNRESOLVED]`; do not claim it exists until a test proves it.

### 6.6 Reconciliation and alerting

- Persist every verified payment event, including duplicates and mismatches, for reconciliation.
- Surface `paid_after_expiry`, `mismatch_flagged`, and unknown-booking events to the Admin reconciliation view (`FR-PY-08`). In Demo v0, which has no Admin UI, retain the record and raise an alert; the view ships with Demo v1.
- Alert on signature failures, mismatch spikes, unknown bookings, duplicate bursts, and storage failures.
- Never auto-refund. Refunds are manual Admin records (`C-05`, `C-08`, `FR-AD-09`).
- Do not log the full provider payload, card data, or secrets. Log the transaction ID and outcome only.

### 6.7 Webhook test matrix

Email assertions apply from Demo v1. In Demo v0 the confirmation is the in-app ticket and confirmation page; “one email” below means “one email when email delivery is enabled”.

| ID | Scenario | Expected |
|---|---|---|
| `PAY-01` | Valid signed success with active hold | `200 processed`; booking `confirmed`; seats `booked`; one ticket/email |
| `PAY-02` | Missing signature | `401 INVALID_SIGNATURE`; no state change |
| `PAY-03` | Malformed signature | `401`; no state change |
| `PAY-04` | Invalid signature with a valid-looking body | `401`; no state change; alert |
| `PAY-05` | Same event delivered three times sequentially | One transition, one ticket, one email; duplicates `200 duplicate` |
| `PAY-06` | Same event delivered concurrently | Unique constraint or atomic claim prevents a second transition |
| `PAY-07` | Amount mismatch | `200 mismatch_flagged`; no confirmation; payment flagged |
| `PAY-08` | Currency not BDT | `200 mismatch_flagged`; no confirmation |
| `PAY-09` | Unknown booking reference | `200 ignored_unknown_booking`; logged/alerts; not silently discarded |
| `PAY-10` | Success after hold expiry | `paid_after_expiry`; no reallocation; no auto-refund |
| `PAY-11` | PSP-confirmed failure | `payment_failed`; seats released immediately; no ticket |
| `PAY-12` | Transient database failure during handling | `503`; no partial transition; PSP retry succeeds |
| `PAY-13` | Browser return with `success=1` and no IPN | No confirmation; booking remains `pending_payment` |
| `PAY-14` | Out-of-order failed/success events | Only documented transitions; no false ticket |
| `PAY-15` | Live-mode credentials in demo config | Startup fails closed |

---

## 7. Seat concurrency and double-booking tests

### 7.1 Invariants

1. Each trip has exactly 100 seats numbered 1–100 (`FR-TR-02`).
2. At most one **active** allocation exists per `(tripId, seatNumber)`.
3. An allocation is active when it is booked, or held with `expiresAt > now`.
4. An expired hold is available at read/write time, even before cleanup (`C-16`).
5. A multi-seat booking holds every selected seat or none; no partial success is reported.
6. Exactly one concurrent request succeeds for the same seat; losers receive `409` and can choose again (`EX-03`).
7. A confirmed booking has one ticket, one receipt, and at most one confirmation email per delivery attempt.
8. A late payment never reallocates a seat booked by someone else (`EX-01`).
9. Releasing a seat is idempotent; a second release does not free a seat now held by another booking.
10. A crash between seat claim and booking write must not leave an unrecoverable orphan that blocks a seat forever.

### 7.2 Storage options and test obligations

`DATABASE.md` §5 leaves the seat representation undecided between per-seat allocation documents and seats embedded in the Trip document. The concurrency suite must pass for the selected option, and the spike must exercise both prototypes before the decision.

| Concern | Option A: per-seat documents | Option B: embedded seats |
|---|---|---|
| Uniqueness | Unique `(tripId, seatNumber)` index | Distinct seat numbers within one Trip document |
| Atomic claim | Conditional update per seat + transaction/compensation | Single-document conditional update |
| Multi-seat failure | Roll back the transaction or compensate every claim | Single update fails → no partial claim |
| Orphan risk | Partial claims during compensation failure | Claim succeeds but Booking/Hold write fails |
| Test focus | Index enforcement, transaction rollback, compensation recovery | Single-document atomicity, cross-document recovery, hot-document contention |

The test suite must not mock transactions. Use a real MongoDB replica set (`C-15`).

### 7.3 Concurrency test design

- **Real database:** a dedicated test database on a replica set, created per run; seed unique trips per iteration.
- **Parallel clients:** use separate workers/processes or a load tool; synchronize them with a start barrier so requests overlap.
- **Request variation:** 1 seat, 2–5 seats, 100 seats; overlapping sets; disjoint sets.
- **Repetition:** at least 100 iterations for the same-seat race (`NFR-04`); record every iteration, not only the final pass.
- **Clock control:** create holds with explicit `expiresAt` values around `now`; do not sleep for minutes. Test just-before, at, and just-after expiry.
- **Failure injection:** abort a transaction, fail the second write, kill a worker, duplicate a webhook.
- **Isolation:** never reuse a trip across iterations; clean up in a way that cannot hide a leaked allocation.
- **Assertions after every iteration:** allocation count, booking status, hold state, ticket count, email count, audit count, and no unhandled rejection.
- **No UI shortcut:** call the API directly; the UI cannot prove concurrency behavior.

### 7.4 Concurrency test catalogue

| ID | Scenario | Expected |
|---|---|---|
| `SEAT-01` | 20 clients claim seat 42 on the same trip simultaneously | Exactly one `201`; 19 × `409 SEAT_UNAVAILABLE`; one active allocation |
| `SEAT-02` | 100 clients claim the same seat; repeat 100+ times | Zero oversell across all iterations; one success per iteration |
| `SEAT-03` | Client A books seats 1–3; Client B books 2–4 concurrently | Exactly one request succeeds with its full set; the other gets `409`; no partial allocation |
| `SEAT-04` | Disjoint single-seat requests run concurrently | All valid claims succeed without false conflicts; total ≤ 100 |
| `SEAT-05` | One 100-seat request races many single-seat requests | Seats are never double-allocated; success set is consistent |
| `SEAT-06` | Hold expires between availability read and booking write | The claim is rejected or the seat is re-evaluated; no stale success |
| `SEAT-07` | Expired hold is read before and after cleanup | It is available in both cases; TTL cleanup is not correctness |
| `SEAT-08` | Hold expires while a valid payment is in flight | Late success becomes `paid_after_expiry`; no reallocation |
| `SEAT-09` | PSP failure releases seats | Seats become available immediately; a second release is idempotent |
| `SEAT-10` | Duplicate booking submission by the same passenger | One hold/booking; the duplicate gets a conflict, not a second hold |
| `SEAT-11` | Transaction aborts on the second seat | No seats remain held/claimed by the failed request |
| `SEAT-12` | Process dies after seat claim but before Booking/Hold write | Recovery leaves no permanent orphan; invariant restored |
| `SEAT-13` | Concurrent release and new claim of the same seat | Exactly one active owner; release cannot free the new claim |
| `SEAT-14` | Unique index verification | Duplicate insert for `(tripId, seatNumber)` fails at the database |
| `SEAT-15` | Read availability during a write burst | Never reports a booked seat as available; stale-window behavior is documented |
| `SEAT-16` | 100-seat hold followed by expiry | All 100 seats return to available; no ticket exists |

### 7.5 Required assertions

For every concurrency scenario, assert:

- HTTP status and error code per request.
- `Booking` count for the trip and passenger.
- `Ticket` count for the booking; exactly one on success.
- Email/outbox count; exactly one per confirmed booking, zero for losers.
- Seat allocation count per `(tripId, seatNumber)`.
- Hold `expiresAt` and active/inactive evaluation.
- Payment record count and idempotency key uniqueness.
- Audit entries for privileged actions; none for ordinary passenger losers unless denial logging is approved.
- No unhandled promise rejection, deadlock, or transaction left open.

### 7.6 Test harness requirements

- Real MongoDB replica set; no in-memory substitute for transaction tests.
- Fresh database per run; deterministic seed; no production data.
- A way to pause requests at a barrier and release them together.
- A way to inject a failure after the first seat claim.
- Time control for `expiresAt`; no long sleeps.
- Test artifacts: request IDs, statuses, database snapshots, and failing iteration number.
- A concurrency suite that is repeatable in CI and does not depend on execution order.

---

## 8. Test strategy

### 8.1 Test levels

| Level | Scope | Environment | Gate |
|---|---|---|---|
| Unit | Pure domain rules, validation, formatting, policy decisions, state machines | No DB/network | Every PR |
| Integration | API routes, services, Mongoose, indexes, transactions, auth, CSRF, providers mocked | Real MongoDB replica set | Every PR or merge queue |
| Contract | Responses and errors against `openapi.yaml` | API test environment | Every PR |
| Concurrency | Seat claims, holds, expiry, payment races | Real replica set | Every PR smoke; full suite before release |
| Security | Authorization matrix, IDOR, CSRF, injection, webhook, headers, secrets | API test environment | Every PR smoke; full before release |
| End-to-end | Critical passenger/staff/admin journeys through the web app | Sandbox/test providers | Merge queue and release |
| Performance/load | Search, seat map, booking burst, webhook burst, soak | Isolated load environment | Nightly/release |
| Accessibility/localization | Keyboard, screen reader, contrast, Bangla/English | Browser matrix | Before release |
| Backup/recovery | Restore, index rebuild, integrity smoke | Isolated restore environment | Before Demo v1 release and after backup changes |
| Manual/UAT | Legal copy, demo marker, refund/cancellation, browser matrix | Staging | Release sign-off |

**Demo slice coverage.** Demo v0 is passenger-only and preloaded; Staff/Admin, registration, email, rate limits, and CAPTCHA are Demo v1 (`PROJECT.md` §5.1). No security or concurrency suite may be skipped for Demo v0 because a control is deferred; deferred controls are tested when their slice ships.

| Area | Demo v0 | Demo v1 adds |
|---|---|---|
| Authentication | Preloaded verified passenger login/logout; generic errors | Registration, verification, password reset/challenge, OTP, deactivation |
| Authorization | Passenger self-only on booking, payment session, ticket | Staff ownership isolation; Admin routes; refunds; audit scope |
| Seat integrity | Full concurrency suite; hold expiry; late payment | Load profile; Admin cancellation release |
| Payment | Sandbox IPN, signature, duplicate, amount/currency, `paid_after_expiry` | Refund records, reconciliation view, provider failure handling |
| Abuse controls | Accepted demo risk: none | Rate limits, CAPTCHA, monitoring thresholds |
| Data protection | Redaction and secret scan | Retention/deletion, backups, restore drill |
| Delivery | In-app ticket and confirmation page | Email ticket with the same demo marker |

### 8.2 Unit tests

Unit tests are fast, deterministic, and free of I/O. Required areas:

- Money arithmetic: integer paisa, fare × seat count, rejection of floats/strings, no overflow beyond the approved range.
- Booking and payment state machines: allowed and denied transitions, including `paid_after_expiry`, `payment_failed`, `cancelled_by_admin`. The `confirmed → cancelled_by_admin` edge required by `FR-AD-05` is missing from `DOMAIN.md` §3; it is recorded as an open item in `API.md` §21 and must be approved before that test can pass.
- Hold validity: active only when `expiresAt > now`; expiry boundary at milliseconds.
- Authorization policy: pure decision function for actor role/ownership/resource visibility.
- Validation schemas: unknown fields, enums, ObjectId shape, seat numbers, passenger/seat mapping, pagination.
- Error mapping: domain error → HTTP status/code; no internal details.
- Formatting: paisa → BDT display, Asia/Dhaka dates, exact demo marker.
- Redaction: phone masking, token/session/OTP redaction, payment payload exclusion.
- Webhook normalization: transaction ID, status, amount, currency, signature field extraction (without real crypto).
- Idempotency decision: duplicate vs. first delivery, after signature verification.
- Ticket/generation interface contract with a fake provider.

Coverage thresholds are `[UNRESOLVED]`. Do not substitute a global percentage for missing critical-path tests.

### 8.3 Integration tests

Integration tests run against a real MongoDB replica set and the real Express app. Mock only external providers (PSP, email, SMS) and, where necessary, the clock.

Required suites:

- **Auth:** register/login/logout, cookie flags, CSRF, session expiry, password reset/change revocation, deactivated account.
- **Authorization:** every SRS §2.2 cell; IDOR on booking/ticket/trip/manifest/payment; cross-Staff `404`; Admin-only routes.
- **Validation:** unknown fields, bad enums, floats, invalid ObjectId, seat ranges, duplicate seats, oversized body.
- **Booking:** create hold, partial failure, expiry, release on failure, 100-seat booking, total calculation.
- **Payment:** valid IPN, invalid signature, duplicate, concurrent duplicate, amount/currency mismatch, unknown booking, late success, storage failure.
- **Ticket:** one per confirmed booking, unique code, owner/Admin access, demo marker, QR-null fallback.
- **Cancellation/refund:** Admin cancellation idempotency, confirmed refund records, pending-booking expiry, Staff denial, audit entries.
- **Indexes:** unique `bookingReference`, `ticketCode`, PSP transaction ID, `(tripId, seatNumber)`; duplicate insert fails.
- **Contract:** response envelope, status codes, error codes, pagination, `Retry-After`.
- **Failure injection:** Mongo unavailable, transaction abort, PSP timeout, email failure, SMS failure.

Integration tests must not pass by mocking the database or the authorization layer.

### 8.4 End-to-end tests

Use a browser automation tool; the specific tool is `[UNRESOLVED]` and requires approval. E2E tests cover user-visible journeys, not every edge case.

Critical journeys:

1. Preloaded passenger logs in, searches a published trip, views seats, books, pays in sandbox, sees confirmation and ticket with the exact demo marker.
2. Payment failure: booking becomes `payment_failed`, seats return to available, no ticket.
3. Abandoned payment: seats return at hold expiry; the UI reflects the state.
4. Browser return says success but no IPN: no false confirmation; polling shows pending; later IPN confirms.
5. Duplicate IPN: one ticket/email; the UI does not duplicate the booking.
6. Late IPN: `paid_after_expiry`; no ticket; Admin review message.
7. Staff creates/publishes a trip; another Staff cannot see it; owner sees the manifest.
8. Admin cancels a trip; confirmed bookings get pending refunds; pending bookings expire; emails are attempted; audit entries exist.
9. Admin refunds are manual, audited, and unavailable to Staff.
10. Passenger cannot see another passenger’s booking/ticket by direct URL.
11. Bangla/English switch preserves the flow; no raw translation keys; Bangla text is not truncated.
12. Mobile viewport: seat selection, checkout, ticket remain usable.
13. Ticket print view shows the exact demo marker and no real-travel claim.
14. Session expiry during checkout redirects to sign-in without losing the selected seats beyond the approved preservation rule.

Sandbox E2E: use the PSP sandbox only for a limited smoke test when the enabled payment methods are confirmed (`UD-41`). Do not run load tests against the PSP sandbox.

### 8.5 Contract tests

- Validate every documented response shape against `docs/openapi.yaml`.
- Validate error codes and statuses against `API.md` §14.
- Validate security schemes: cookie session, CSRF header, no bearer/API key.
- Validate that unknown fields and query parameters are rejected.
- Validate the webhook’s open provider payload semantics without inventing field names.
- Fail the build when an implemented route is missing from the contract or a contract path has no implementation, except explicitly documented future paths.

### 8.6 Security test suites

| Suite | Required cases |
|---|---|
| `AUTHZ-S-01` | Every role × capability cell from SRS §2.2; direct API calls bypassing the UI |
| `AUTHZ-S-02` | Mass assignment of role/status/price/owner/passenger fields rejected |
| `AUTHZ-S-03` | Passenger A vs. Passenger B booking/ticket/payment IDs |
| `AUTHZ-S-04` | Passenger calls `/staff/*` and `/admin/*`; every call denied `403` |
| `AUTHZ-S-05` | Hidden resource returns `404`, not `403`, with no data leak |
| `AUTHZ-S-06` | Staff A vs. Staff B trip/manifest/payment IDs |
| `AUTHZ-S-07` | Staff refund/booking-amendment/cancellation-execution attempts denied |
| `AUTHZ-S-08` | Admin-only route and shared-service guard for non-admin actors |
| `AUTHZ-S-09` | Role change and deactivation take effect on the next request |
| `AUTHZ-S-10` | Trip reassignment removes the previous owner’s access |
| `AUTHZ-S-11` | Audit update/delete attempts fail; entries are append-only |
| `AUTHZ-S-12` | Webhook and background job use documented domain transitions only |
| `AUTH-S-01` | Login brute force; generic errors; rate limit in Demo v1 |
| `AUTH-S-02` | Registration duplicate email behavior; no role escalation |
| `AUTH-S-03` | Password hash format is not plain/fast |
| `AUTH-S-04` | Reset token invalid/expired/reused; all sessions revoked |
| `AUTH-S-05` | OTP wrong/expired/reused/provider failure; masking |
| `AUTH-S-06` | Deactivated account with an existing session |
| `AUTH-S-07` | Password change revokes all sessions |
| `AUTH-S-08` | Open-redirect attempts on login/payment return |
| `AUTH-S-09` | Cookie flags, HTTPS/HSTS, no token in body or client storage |
| `AUTH-S-10` | Session rotation on login; server-side logout invalidation |
| `CSRF-01` | Missing/invalid/replayed token on every state-changing route |
| `INP-01` | Unknown body/query fields and mass assignment |
| `INP-02` | NoSQL operator injection |
| `INP-03` | Regex/ReDoS payloads in search |
| `INP-04` | Prototype-pollution keys |
| `XSS-01` | Stored/reflected XSS in names, notes, search |
| `CORS-01` | Allowlisted origin receives the exact `Access-Control-Allow-Origin` and credentials |
| `CORS-02` | Unknown or `null` origin receives no CORS headers |
| `CORS-03` | Preflight returns only the documented methods/headers and no sensitive data |
| `CORS-04` | An allowed origin without a session still receives `401` (CORS is not authorization) |
| `HDR-01` | Security headers and no framework/version leakage |
| `LOG-01` | Log redaction, structured logging, and log-injection attempts |
| `PAY-01`..`PAY-15` | Webhook matrix in §6.7 |
| `SEAT-01`..`SEAT-16` | Concurrency matrix in §7.4 |
| `SSRF-01` | No user-controlled outbound URL; redirect allowlist |
| `SEC-01` | Secret scan of repository and build artifacts |
| `DEP-01` | Dependency audit and advisory review |

### 8.7 Accessibility, localization, and responsive checks

- Automated accessibility scan on core flows; manual keyboard and screen-reader checks against WCAG 2.1 AA (`NFR-11`).
- Focus order, visible focus, labels, error announcements, and modal focus trapping.
- Bangla and English: no raw keys, no truncation, correct numerals/date/currency formatting (`NFR-13`, `NFR-17`). Money/locale formatting details remain `[UNRESOLVED]` in `UX.md` §21.
- Responsive checks at 360 px, 768 px, 1024 px, and a desktop width; the browser matrix is `[UNRESOLVED]` (`SRS-U-14`).
- Reduced-motion and no-audio requirements for success states.

### 8.8 Manual and UAT checks

- Exact demo marker on ticket, confirmation page, and (Demo v1) confirmation email.
- No claim of railway affiliation, valid travel, or real payment.
- Terms, no-refund disclosure, and demo disclaimer approved (`NFR-16`).
- Refund and cancellation copy is accurate and does not imply an automatic refund.
- Admin review of `paid_after_expiry` and mismatches works without exposing card data.
- Browser print/save-as-PDF ticket layout is readable.
- Error pages are safe and contain a correlation ID.
- Accessibility and Bangla rendering sign-off.

### 8.9 Test data and environments

- **Local:** MongoDB replica set, seeded demo passenger/trip, sandbox PSP or fake provider.
- **CI:** ephemeral MongoDB replica set; mocked PSP/email/SMS; no shared database between jobs.
- **Staging:** sandbox PSP, test email/SMS, HTTPS, production-like configuration with test secrets.
- **Production:** no test data; no load tests; no seeded demo accounts.
- Test data uses fictional names, emails, and phone numbers. Never use real passenger data.
- Each test creates its own trip/booking where possible; cleanup must not mask a leaked allocation.
- Secrets in CI come from the CI secret store, never from committed files.
- The sandbox/live guard is tested in staging with a deliberately invalid live configuration.

### 8.10 CI and release gates

| Gate | When | Required result |
|---|---|---|
| Lint and format | Every PR | Pass |
| Type-check (strict) | Every PR | Pass |
| Unit tests | Every PR | Pass |
| Integration tests | Every PR / merge queue | Pass on a replica set |
| Contract tests | Every PR | Pass |
| Secret scan | Every PR | No secrets |
| Dependency audit | Every PR / scheduled | No unreviewed critical/high advisory |
| Authorization smoke | Every PR | Pass |
| Concurrency smoke | Every PR | Pass; full 100-iteration suite before release |
| E2E smoke | Merge queue | Pass |
| Full E2E | Release | Pass |
| Load test | Nightly/release | Meets approved profile; zero oversell |
| Restore drill | Before Demo v1 release and after backup changes | Pass |
| OWASP review | Release | Checklist complete with evidence |
| Manual/UAT | Release | Signed off |

---

## 9. Load testing, backup, and recovery

### 9.1 Load profile

`UD-17` (expected traffic and peak-load targets) is `[UNRESOLVED]`. The approved profile must define at least:

| Parameter | Required definition | Status |
|---|---|---|
| Concurrent users | Normal, peak, and spike | `[UNRESOLVED]` |
| Read/write mix | Search, seat-map, booking, payment | `[UNRESOLVED]` |
| Trips and seats | Dataset size and hot-trip concentration | `[UNRESOLVED]` |
| Hold behavior | 10-minute hold; abandoned vs. paid ratio | Partially defined (`C-16`) |
| Payment callbacks | Rate and duplicate ratio | `[UNRESOLVED]` |
| Test duration | Ramp, steady state, soak | `[UNRESOLVED]` |
| Pass thresholds | p95, error rate, 5xx rate | `NFR-01` proposed; error thresholds `[UNRESOLVED]` |

Do not report a load-test pass against an unapproved profile. A smoke load test may use a clearly labelled engineering profile, but it is not a release gate.

### 9.2 Load scenarios

| ID | Scenario | Purpose |
|---|---|---|
| `LOAD-01` | Search and trip-detail read mix | Validate search p95 < 2 s (proposed) and index behavior |
| `LOAD-02` | Seat-map reads with 30-second polling | Validate availability reads and database load |
| `LOAD-03` | Booking burst on one popular trip | Validate 100-seat contention, hold creation, and no oversell |
| `LOAD-04` | Multi-trip booking mix | Validate connection pool, transactions, and fair throughput |
| `LOAD-05` | Webhook burst with duplicates | Validate idempotency and payment throughput |
| `LOAD-06` | Mixed passenger journey | Validate end-to-end latency under realistic mix |
| `LOAD-07` | Soak test | Detect leaks, connection exhaustion, and gradual degradation |
| `LOAD-08` | Spike test | Validate rate limiting, graceful `429`/`503`, and recovery |
| `LOAD-09` | Provider outage simulation | Validate timeouts, no false success, and safe retry states |

Load tests use mocked PSP/email/SMS providers. The live sandbox is not a load target.

### 9.3 Metrics and pass criteria

Collect:

- Request rate, p50/p95/p99 latency, error rate, 5xx rate, `429` rate.
- Search latency vs. `NFR-01` target; core API p95 < 500 ms when the profile is approved.
- Booking success/failure counts; seat conflicts; hold expiries.
- Database CPU, memory, connections, replication lag, slow queries, write conflicts, transaction retries.
- Ticket/email counts; duplicate webhook outcomes; payment mismatch counts.
- Worker/process memory and event-loop lag.
- Recovery time after spike/outage.

Pass criteria:

- Zero double allocations under every load scenario (`NFR-03`, `NFR-04`, `NFR-10`).
- No partial holds or orphan allocations.
- Latency targets met only against the approved profile (`NFR-01`).
- `429` responses include `Retry-After`; `5xx` responses are bounded and do not expose internals.
- The system returns to baseline after the spike without manual restart.
- Backup/monitoring remains healthy during the test.

Availability (`NFR-02`, 99.5% monthly, proposed) is measured from production/staging telemetry over a calendar month. A load test demonstrates behavior under stress; it does not prove monthly availability.

### 9.4 Load test execution

- Isolate the load environment from staging/demo user traffic.
- Seed enough data for realistic index selectivity; exact volume `[UNRESOLVED]`.
- Warm up before measuring; record the ramp and steady-state windows separately.
- Run the concurrency correctness suite after the load test on the same data to catch silent oversell.
- Preserve raw metrics and failing request samples.
- Test tooling is `[UNRESOLVED]`; adding one requires approval.

### 9.5 Backup requirements

`NFR-08` requires automated backups and a successful restore test. Backup implementation depends on the unresolved MongoDB hosting choice.

Required properties:

- Automated, scheduled backups of the application database; no manual-only backup.
- Point-in-time recovery where the hosting provider supports it; otherwise a defined snapshot cadence.
- Encryption in transit and at rest.
- Access limited to operations/security roles; no application credentials can delete backups.
- Backups stored separately from the primary database and protected from ransomware/accidental deletion where the provider allows immutability.
- Retention and deletion policy `[UNRESOLVED]` (`SRS-U-15`).
- Backup success/failure alerting.
- Backups include BetterAuth `user`, `session`, `account`, and `verification` collections, plus all domain collections.
- Secrets are not stored in the database; back them up through the secret manager, not the database dump.
- Logs and payment payloads are not added to backups beyond what the database already stores.

### 9.6 Restore and recovery tests

| ID | Test | Pass criteria |
|---|---|---|
| `BKP-01` | Restore the latest backup into an isolated environment | Database starts; all collections present |
| `BKP-02` | Verify counts and integrity | Users, trips, seats, bookings, payments, tickets, refunds, audits match the source snapshot |
| `BKP-03` | Verify indexes | Unique `user.email`, `session.token`, `bookingReference`, `ticketCode`, PSP transaction ID, `(tripId, seatNumber)` exist and enforce |
| `BKP-04` | Auth smoke after restore | Preloaded passenger can log in; session behavior is correct |
| `BKP-05` | Booking/payment smoke after restore | Search, booking, webhook, ticket, and demo marker work |
| `BKP-06` | Concurrency smoke after restore | Same-seat race still produces one allocation |
| `BKP-07` | Audit immutability after restore | Existing audit entries are readable; app cannot update/delete them |
| `BKP-08` | Point-in-time recovery (if supported) | Restore to a timestamp before a test mutation reproduces the expected state |
| `BKP-09` | Backup failure alert | Failed backup triggers an alert |
| `BKP-10` | Restore-time measurement | Record RTO; compare to the approved target |

RPO/RTO are `[UNRESOLVED]`. Until approved, `NFR-08` cannot be declared fully met even if a restore succeeds.

### 9.7 Recovery scenarios

| Scenario | Required response |
|---|---|
| Database unavailable | API returns `503` for affected operations; no false success; alert; retry after recovery |
| Replica-set election | Transient errors retried safely; no duplicate booking/payment; monitor |
| Corrupt or missing index | Detect via index check; rebuild from a reviewed script; verify uniqueness before serving |
| Bad migration or backfill | Stop rollout; restore/repair from backup; reconcile affected records; audit |
| Accidental deletion | Restore from backup/PITR; validate counts and references; communicate |
| Payment provider outage | `502 PROVIDER_ERROR`/`503`; booking remains pending; no ticket; retry safely |
| Email/SMS outage | Booking remains confirmed; retries; in-app ticket remains available; alert |
| Backup storage failure | Alert; fix before the next release; do not claim backup coverage |
| Compromised secret | Rotate; invalidate sessions if needed; review access logs; incident process |

### 9.8 Monitoring and alerting

`NFR-09` requires correlation IDs and metrics for search, booking, payment, and email. Required alerts:

| ID | Alert | Threshold |
|---|---|---|
| `MON-01` | Webhook signature failures | Any sustained increase; exact threshold `[UNRESOLVED]` |
| `MON-02` | Payment mismatches / unknown bookings | Any occurrence; investigate |
| `MON-03` | `paid_after_expiry` events | Any occurrence; Admin review |
| `MON-04` | Booking conflict spike / sold-out anomaly | Relative to baseline; threshold `[UNRESOLVED]` |
| `MON-05` | 5xx rate / latency breach | Per approved SLO; `NFR-01` proposed |
| `MON-06` | Email/SMS failure rate | Provider-specific threshold `[UNRESOLVED]` |
| `MON-07` | Backup failure / restore failure | Any failure |
| `MON-08` | Replication lag / database unavailable | Operational threshold `[UNRESOLVED]` |
| `MON-09` | Secret-scan or dependency-audit failure | Any critical finding blocks release |
| `MON-10` | Audit write failure | Any failure; privileged action should fail closed or alert |

Monitoring backend, retention, and on-call ownership are `[UNRESOLVED]`.

---

## 10. Risk register and mitigation

### 10.1 Security and reliability risks

| ID | Risk | L | I | Severity | Mitigation | Verification | Residual |
|---|---|---|---|---|---|---|---|
| `R-01` | Double-booked seat / oversell | 4 | 5 | **Critical** | Unique index, atomic conditional updates, replica-set transactions, mandatory concurrency suite | `SEAT-01`..`SEAT-16`; 100+ iterations | Medium until full suite passes |
| `R-02` | Forged PSP webhook issues a ticket | 3 | 5 | **High** | Signature verification before payload trust; reject `401`; alert | `PAY-02`..`PAY-04` | Low after verified signature |
| `R-03` | Replayed/duplicate webhook duplicates ticket/email | 4 | 4 | **High** | PSP transaction ID unique index + idempotent handler | `PAY-05`, `PAY-06`; concurrent test | Low after tests |
| `R-04` | Passenger IDOR on booking/ticket/payment | 4 | 4 | **High** | Session-scoped queries; centralized ownership policy; `404` | `AUTHZ-S-03`, `AUTHZ-S-05` | Low after matrix |
| `R-05` | Staff cross-trip access | 4 | 4 | **High** | `ownerStaffId` enforcement; `404`; audit denial | `AUTHZ-S-06`; two-Staff tests | Low after tests |
| `R-06` | Privilege escalation to Admin | 3 | 5 | **High** | Server-owned role; admin guards; no client roles; audit | `AUTHZ-S-01`, `AUTHZ-S-02`, `AUTHZ-S-09` | Low after matrix |
| `R-07` | Session hijack or CSRF books/cancels | 3 | 5 | **High** | Cookie flags, HTTPS, CSRF, `SameSite`, rotation, CSP | `AUTH-S-06`, `AUTH-S-07`, `AUTH-S-09`, `AUTH-S-10`, `CSRF-01` | Medium until BetterAuth behavior verified |
| `R-08` | Credential stuffing / brute force | 4 | 3 | **High** | Rate limits, generic errors, CAPTCHA, monitoring | `AUTH-S-01`; Demo v1 | Medium in Demo v0 (no limits) |
| `R-09` | Reset/OTP token brute force or replay | 3 | 4 | **High** | Single-use tokens, TTL, attempt caps, rate limits, masking | `AUTH-S-04`, `AUTH-S-05` | Medium until TTL/limits approved |
| `R-10` | PII exposure in logs or analytics | 3 | 4 | **High** | Redaction, structured logs, no full phone/PII, analytics allowlist | `LOG-01`, log review | Medium until retention policy |
| `R-11` | Secret committed or shipped to client | 3 | 5 | **High** | Env-only secrets, secret scan, no `NEXT_PUBLIC_*` secrets, rotation | `SEC-01`, build inspection | Low after scan |
| `R-12` | NoSQL injection / operator injection | 3 | 5 | **High** | Reject `$`/dotted/`__proto__`; scalar validation; no raw filters | `INP-01`..`INP-04` | Low after review |
| `R-13` | XSS in passenger names/notes | 2 | 4 | **Medium** | React escaping, CSP, no raw HTML injection | `XSS-01` | Low after CSP/tests |
| `R-14` | Open redirect after login/payment | 3 | 3 | **Medium** | Internal allowlist; no user-supplied absolute URL | `AUTH-S-08` | Low |
| `R-15` | SSRF via provider/return URL | 2 | 5 | **Medium** | Fixed provider URLs; no user-controlled fetch; block metadata IPs | `SSRF-01` | Low |
| `R-16` | Amount/currency mismatch confirms payment | 2 | 5 | **Medium** | Server-side match; `mismatch_flagged`; no ticket | `PAY-07`, `PAY-08` | Low after tests |
| `R-17` | Late payment reallocates a rebooked seat | 3 | 5 | **High** | `paid_after_expiry`; no reallocation; no auto-refund | `PAY-10`, `SEAT-08` | Low after tests |
| `R-18` | All 100 seats held / scalping | 4 | 3 | **High** | Demo accepted risk; rate limits/CAPTCHA in v1; production caps unresolved | `LOAD-03`, `RL-01` | High until production decision |
| `R-19` | No rate limits in Demo v0 | 4 | 3 | **High** | Accepted demo risk; no real money; v1 gate requires limits | `RL-01`; risk acceptance | Accepted for Demo v0 |
| `R-20` | Backup failure or data loss | 3 | 5 | **High** | Automated encrypted backups, offsite, alerting | `BKP-01`..`BKP-09` | Medium until restore proof |
| `R-21` | Restore fails or is never tested | 3 | 5 | **High** | Restore drill, index and integrity checks, RTO measurement | `BKP-01`..`BKP-10` | Medium until drill |
| `R-22` | Monitoring blind spot delays incident response | 3 | 4 | **High** | Correlation IDs, alerts, dashboards, audit | `MON-01`..`MON-10` | Medium until implemented |
| `R-23` | Vulnerable dependency | 3 | 4 | **High** | Pin, lockfile, audit, advisory review, minimal deps | `DEP-01` | Medium; continuous |
| `R-24` | Demo ticket mistaken for valid travel | 3 | 5 | **High** | Exact marker on every ticket/confirmation; no affiliation claim | `E2E` ticket tests, exact-string test | Low after release checks |
| `R-25` | PSP outage or uncertain timeout | 3 | 4 | **High** | Timeouts, safe retry, no false success, pending state, reconciliation | `PAY-12`, `LOAD-09` | Medium |
| `R-26` | Audit log tampering or missing entry | 2 | 4 | **Medium** | Append-only path, no update/delete, audit failure alert | `AUTHZ-S-11`, `MON-10` | Low after tests |
| `R-27` | CORS/header misconfiguration | 3 | 3 | **Medium** | Explicit allowlist, header baseline, config tests | `CORS-01`..`CORS-04`, `HDR-01` | Low after scan |
| `R-28` | Email enumeration via registration `409` | 3 | 2 | **Medium** | Rate limit, monitor, product decision on generic response | `AUTH-S-02` | Medium; accepted pending decision |
| `R-29` | Incomplete or flaky test suite gives false confidence | 3 | 3 | **Medium** | Deterministic tests, no DB mocks, evidence standard, retry only for infra | Test review, flake tracking | Medium |
| `R-30` | Unapproved dependency or tool added | 2 | 3 | **Medium** | Approval gate, dependency review, lockfile | `DEP-01`, code review | Low |

### 10.2 Accepted Demo v0 risks

These are accepted only for the demo. They do not carry into production.

| Risk | Why accepted | Condition |
|---|---|---|
| No rate limiting/CAPTCHA in Demo v0 | `PROJECT.md` §9 excludes them from v0 | Demo only; no real money; v1/production gate requires them |
| No per-person ticket limit; one passenger can hold all 100 seats | Approved Demo v0 scope (`A8`); 10-minute hold | Demo only; production blocked until caps/abuse controls are decided |
| No registration or email verification | Preloaded verified passenger (`C-22`) | Demo only; v1 includes registration/verification |
| No email delivery | In-app ticket remains available | Demo only; v1 includes email |
| Single sandbox payment method coverage | Sandbox methods unresolved (`UD-41`) | Test only enabled methods; no live money |
| Monitoring/backups not Demo v0 gates | `PROJECT.md` release criteria place them in v1 | Must be active before Demo v1 release |

### 10.3 Risk acceptance and sign-off

Risk acceptance requires Product, Engineering, and QA acknowledgement. A risk marked **Critical** cannot be accepted; it must be fixed or the release is blocked. A **High** risk may be accepted only for Demo v0 with a written reason, a demo-only scope statement, and a production blocker.

| Role | Name | Decision | Date |
|---|---|---|---|
| Product |  |  |  |
| Engineering |  |  |  |
| QA |  |  |  |

---

## 11. Traceability

### 11.1 Requirements to controls

| Requirement / constraint | Control or test |
|---|---|
| `C-15`, `NFR-03`, `NFR-04` | Real replica set; unique index; atomic claims; `SEAT-01`..`SEAT-16` |
| `C-16` | Expiry evaluated at read/write; `SEAT-06`, `SEAT-07` |
| `C-17` | Integer paisa; reject floats; unit + integration tests |
| `C-18`, `EX-01`, `EX-02` | Webhook idempotency; `PAY-05`, `PAY-06`, `PAY-10` |
| `C-19`, `FR-AC-03` | Cookie flags, CSRF, session tests; `AUTH-S-04`..`AUTH-S-07`, `CSRF-01` |
| `C-20` | Hash inspection; session revocation; `AUTH-S-03`, `AUTH-S-07` |
| `C-25`, `FR-ST-04` | Staff booking/refund denial; `AUTHZ-S-07` |
| `NFR-01`, `NFR-02` | Load profile, p95 targets, availability measurement; `LOAD-01`..`LOAD-09` |
| `NFR-05` | AuthZ matrix, validation, CSRF, secret scan, OWASP checklist |
| `NFR-06`, `EX-06`, `EX-07` | Webhook signature, idempotency, amount/currency; `PAY-01`..`PAY-15` |
| `NFR-11`, `NFR-12`, `NFR-13`, `NFR-17` | Accessibility, responsive, and Bangla/English checks (§8.7) |
| `NFR-07` | PII inventory, redaction, log review |
| `NFR-08` | Backup/restore; `BKP-01`..`BKP-10` |
| `NFR-09` | Correlation IDs, metrics, alerts; `MON-01`..`MON-10` |
| `NFR-10` | 100-seat load/concurrency; `LOAD-03`, `SEAT-05` |
| `NFR-15` | Strict TS, lint, tests, secret scan, CI gates |
| `NFR-18` | OTP single-use, TTL, rate limit, masking; `AUTH-S-05` |
| `NFR-19` | Exact demo marker; E2E and exact-string test |
| `NFR-20` | Refund fields and audit immutability; `AUTHZ-S-11` |
| `EX-03` | Double-booking race; `SEAT-01`..`SEAT-05` |
| `EX-04` | OTP failure paths; `AUTH-S-05` |
| `EX-05` | Cancellation/refund integration; E2E journey 8 |
| `EX-08` | Email failure does not roll back; integration failure injection |
| `EX-09` | Cross-Staff `404`; `AUTHZ-S-06` |
| `FR-AC-11`, `FR-AC-12` | Rate limits/CAPTCHA; `RL-01`; Demo v1 |
| `FR-PY-06` | Amount/currency verification; `PAY-07`, `PAY-08` |
| `FR-PY-09` | `paid_after_expiry`; `PAY-10` |
| `FR-PY-12` | Sandbox/live guard; `PAY-15` |
| `FR-TK-07`, `FR-TK-08` | Demo marker and one ticket per booking; E2E + integration |
| `FR-AD-05`, `FR-AD-07`, `FR-AD-09` | Cancellation idempotency, manual refund, no auto-refund; integration + audit |

### 11.2 Demo v0 release gate

Demo v0 is ready only when:

- The 30 Demo v0 requirements pass their SRS acceptance criteria.
- `NFR-03`, `NFR-04`, `NFR-05`, and `NFR-06` pass.
- The same-seat race passes at least 100 iterations with zero oversell.
- Webhook signature, duplicate, amount, currency, unknown-booking, and late-payment tests pass.
- The authorization matrix passes for every Demo v0 endpoint.
- The exact demo marker appears on the ticket and confirmation page.
- No live PSP credentials or live mode are present.
- Secret scan passes.
- No Critical risk is open.

Demo v0 does **not** require rate limits, CAPTCHA, email delivery, registration, backups, or Staff/Admin workflows; those are Demo v1 or explicitly accepted demo risks.

### 11.3 Demo v1 release gate

Demo v1 additionally requires:

- Registration, verification, reset, OTP, and session-revocation tests.
- Rate limiting and CAPTCHA active on the documented endpoints.
- Full role matrix for Passenger, Staff, and Admin.
- Staff ownership isolation, cancellation request, and Admin execution tests.
- Admin refund and audit tests.
- Email delivery and failure tests.
- Backup configuration and a successful restore test (`NFR-08`).
- Monitoring and alerting active (`NFR-09`).
- Load test against the approved profile; zero oversell under load.
- Accessibility and Bangla/English checks.
- Terms/demo disclaimer approved.
- No Critical risk open; High risks accepted only with a production blocker.

---

## 12. Unresolved decisions and approval

| Item | Why it matters | Owner | Needed by |
|---|---|---|---|
| `UD-17` traffic/peak profile | Load-test validity | Product/Engineering | Before load sign-off |
| `SRS-U-05` rate-limit thresholds, windows, CAPTCHA provider | `FR-AC-11`, `FR-AC-12` | Product/Engineering | Before Demo v1 |
| `SRS-U-24` SSLCommerz field names and signature algorithm | Webhook verification | Engineering/User verification | Before IPN implementation |
| `SRS-U-07` booking reference/QR payload | Ticket integrity tests | Engineering | Before ticket work |
| `SRS-U-14` browser/viewport matrix | E2E and accessibility scope | Product/QA | Before QA |
| `SRS-U-15` PII/audit retention and deletion | Data protection and backups | Product/Legal | Before production |
| `DOMAIN.md` missing `confirmed → cancelled_by_admin` edge | Cancellation/refund state tests (`FR-AD-05`) | Product/Engineering | Before Admin cancellation work |
| RPO/RTO | Backup/recovery acceptance | Product/Operations | Before Demo v1 release |
| Validation library | Input-validation implementation | Engineering | Before API work |
| E2E and load-test tooling | Test implementation | Engineering | Before test work |
| Production/preview CORS origins | CORS allowlist | Engineering/Operations | Before deployment |
| BetterAuth cookie name, CSRF route, session rotation | Auth tests | Engineering | Before auth implementation |
| BetterAuth auth-handler mount point | Architecture boundary | Engineering | Before implementation |
| Password hash configuration | `C-20` verification | Engineering | Before auth implementation |
| Rate-limit shared store | Multi-instance correctness | Engineering | Before Demo v1 |
| Backup tooling and MongoDB host | `NFR-08` | Operations | Before Demo v1 |
| Monitoring/logging backend and on-call owner | `NFR-09` | Operations | Before Demo v1 |
| Admin MFA decision | Production account protection | Product/Security | Before production |
| `UD-41` enabled sandbox payment methods | E2E payment coverage | User verification | Before payment E2E |
| Test coverage threshold | CI quality gate | Engineering/QA | Before CI gate approval |

### Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Product |  |  |  |
| Engineering |  |  |  |
| QA |  |  |  |
| Security reviewer |  |  |  |

Until approved, this document is a proposal. It does not claim that any control is implemented or any test has passed.
