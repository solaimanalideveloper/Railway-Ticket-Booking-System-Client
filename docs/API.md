# RailwayX REST API Contract

| Field | Value |
|---|---|
| Status | **Draft for approval** — resolves SRS-U-03 pending Product/Engineering/QA sign-off |
| Version | 0.2 |
| Date | 2026-12-13 |
| Machine-readable source | [`docs/openapi.yaml`](./openapi.yaml) (OpenAPI 3.1) |
| Subordinate to | [`PROJECT.md`](./PROJECT.md), [`requirements/SRS.md`](./requirements/SRS.md), [`ARCHITECTURE.md`](./ARCHITECTURE.md) |
| Related | [`DOMAIN.md`](./DOMAIN.md), [`DATABASE.md`](./DATABASE.md), `AGENTS.md` |

> This document defines the HTTP contract between the Next.js web app and the Express API. It adds no business rules. Every endpoint below traces to a requirement ID; where the source documents leave a value, name, or policy `[UNRESOLVED]`, this contract makes an explicit **proposal** marked `[ASSUMPTION]` and lists it in §20.
>
> `SRS §1.3` states: *"Status codes below are verification targets, not an approved API contract. Routes, response envelopes, and error codes are `[UNRESOLVED]`."* This document is the proposed resolution. Until it is approved, treat every path and payload shape here as a proposal.
>
> Demo only. No endpoint returns real payment credentials, and no endpoint can produce a ticket valid for travel. Every ticket payload carries the literal marker **DEMO – NOT VALID FOR TRAVEL**.

---

## 1. Scope and conventions

### 1.1 Scope

Covers authentication, accounts, railway (trip) management, search, seat availability, reservations (seat holds), bookings, payments, tickets, operational cancellation, and admin operations, for Demo v0 and Demo v1. Out-of-scope features (`PROJECT.md` §5.3) have **no endpoints** (§17).

### 1.2 Base URL and versioning

```text
{API_ORIGIN}/api/v1
```

- The path segment `v1` is the contract version. No `Accept-Version` header negotiation.
- Web and API share a parent domain or are proxied so session cookies work (`C-19`). The origin is environment configuration; topology is unresolved (`ADR-0005`).
- Breaking changes require a new path version and an `ARCHITECTURE.md` note.

### 1.3 Content, naming, and parsing

- Requests and responses are `application/json; charset=utf-8`. A request with a body and no `Content-Type: application/json` → `400 BAD_REQUEST`.
- JSON field names are `camelCase`. Path segments are plural, lowercase, kebab-case where multiword. No verbs in paths.
- Time values are RFC 3339 UTC strings ending in `Z`. Calendar dates are `YYYY-MM-DD` in `Asia/Dhaka` (`C-21`).
- Money is an integer count of **paisa** (`farePaisa`, `totalPaisa`, `amountPaisa`) with `currency: "BDT"`. Floating-point money is rejected with `422` (`C-17`, `NFR-05`).
- Object identifiers are MongoDB `ObjectId` hex strings, matching `^[a-f0-9]{24}$`. An identifier of another shape → `422 VALIDATION_FAILED`.
- **Strict validation:** unknown body fields, unknown query parameters, and unknown enum values → `422 VALIDATION_FAILED` (`NFR-05`, `FR-TR-01`). Extra fields are never silently ignored.

### 1.4 Authentication

- Server-side cookie sessions issued by BetterAuth (`C-19`, `ADR-0003`): `httpOnly`, `Secure`, `SameSite=Lax`, 7-day lifetime `[ASSUMPTION]`.
- The session cookie name is provider-defined; `better-auth.session_token` is a placeholder in `openapi.yaml`. **[UNRESOLVED]** verify before implementation.
- `POST /auth/login` establishes the session. `POST /auth/logout` destroys it.
- No `Authorization: Bearer` support, and no API keys. Nothing about the client is trusted, including user IDs, roles, prices, ownership, or seat status (`ARCHITECTURE.md` §5).
- Unauthenticated requests to protected endpoints → `401 UNAUTHENTICATED`. A deactivated account → `403 ACCOUNT_DISABLED`.

### 1.5 CSRF

Every state-changing request (`POST`, `PATCH`, `DELETE`) requires a CSRF token, sent as `X-CSRF-Token` (`C-19`, `A25`).

- Missing or invalid token → `403 CSRF_TOKEN_INVALID`; the request is not processed.
- Exempt because the caller has no session yet: `POST /auth/login`, `POST /auth/register`, `POST /auth/password/reset-requests`, `POST /auth/password/resets`, `POST /auth/email/verifications` (the emailed token is the credential).
- Exempt by design: `POST /payments/sslcommerz/ipn` (authenticated by PSP signature, not a cookie), `GET /payments/sslcommerz/return` (read-only redirect; never confirms a payment).
- Token issuance is a BetterAuth concern; the exact route and cookie are **[UNRESOLVED]** and must be verified against official documentation before implementation.

### 1.6 Authorization model

Enforcement order, identical on every endpoint (`ARCHITECTURE.md` §5, `SRS §2.2`):

1. Authenticate (session valid, user active).
2. Authorize by role (`passenger` | `staff` | `admin`).
3. Authorize by ownership through one centralized policy (`FR-ST-06`).
4. Validate input.
5. Execute the domain operation.

Outcome mapping (`SRS §1.4`):

| Situation | Response |
|---|---|
| No or expired session | `401 UNAUTHENTICATED` |
| Authenticated, role not permitted | `403 FORBIDDEN` |
| Authenticated role permitted but resource is not owned / not visible | `404 NOT_FOUND` |
| Deactivated account | `403 ACCOUNT_DISABLED` |
| Invalid transition or seat conflict | `409` (specific code) |
| Invalid input | `422 VALIDATION_FAILED` |

Hidden UI is never a control.

### 1.7 Response envelope

Every successful response wraps its payload in `data`:

```json
{ "data": { "id": "65f1c0a1b2c3d4e5f6071829", "status": "pending_payment" } }
```

Collections add `meta`:

```json
{
  "data": [ { "id": "…" } ],
  "meta": { "page": 1, "pageSize": 20, "total": 43, "totalPages": 3, "hasNextPage": true }
}
```

- Deleting/consuming operations that produce no body return `204` with no content.
- `202` returns `{ "data": { "accepted": true } }` when it returns no resource; an endpoint that returns a created request record (for example a staff cancellation request) returns that record instead.

### 1.8 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The request contains invalid fields.",
    "details": [
      { "field": "seatNumbers", "code": "unavailable", "message": "One or more selected seats are no longer available." }
    ],
    "correlationId": "0192f3f1-8c3e-7a2b-9d4f-1b2c3d4e5f60"
  }
}
```

- `code` is a stable machine-readable identifier from §14. `message` is a safe, generic, localized client message (`FR-LC-03`); the API does not send final English copy — the web app localizes by `code` and `details[].code` **[ASSUMPTION]**.
- `details` is present only for `VALIDATION_FAILED` and seat conflicts. It never contains internal identifiers, stack traces, or provider payloads.
- `correlationId` is always present and matches the `X-Correlation-ID` response header (`NFR-09`).
- Errors never confirm whether an account exists, except the documented `403 ACCOUNT_DISABLED` and `409 EMAIL_ALREADY_REGISTERED` cases required by `FR-AC-01`/`FR-AC-07`.

### 1.9 Pagination and filtering

- `page` defaults to `1`, minimum `1`. `pageSize` defaults to `20`, range `1`–`100`.
- Out-of-range or non-integer pagination → `422 VALIDATION_FAILED`.
- Ordering is stable and server-defined: passenger search by `departureAt asc, id asc`; management and history lists by `createdAt desc, id desc` (`FR-TR-05`, `[ASSUMPTION]`).
- Filters combine with AND. An unimplemented filter value → `422`.
- Page-number pagination is chosen over cursors for Demo scope; a cursor contract is `[UNRESOLVED]` for large datasets.

### 1.10 Idempotency and retries

| Operation | Behavior |
|---|---|
| `POST /payments/sslcommerz/ipn` | Idempotent on the PSP transaction ID (`C-18`, `EX-02`). Duplicates return `200` and cause no second transition, ticket, or email. |
| `POST /admin/trips/{tripId}/cancellations` | Idempotent (`FR-AD-05`). A repeat returns `200` with the existing result and creates no duplicate refund records. |
| `POST /staff/trips/{tripId}/cancellation-requests` | Idempotent (`FR-ST-05`). A repeat while a request is pending returns the same request with `202`. |
| `POST /bookings` | **Not** idempotent. A duplicate submission fails on seat conflict (`409 SEAT_UNAVAILABLE`) once the first request holds the seats. A client-supplied idempotency key is not defined **[UNRESOLVED]**. |
| Other `POST`s | Not idempotent unless stated above. |

`Retry-After` is seconds, present on every `429`, and optional on `503`.

### 1.11 Rate limiting and bot protection

Limits apply server-side and are not bypassable from the client (`FR-AC-11`, `FR-AC-12`). Enforced on: registration, login, password reset, OTP challenge, booking creation, and payment-session creation.

- Over-limit → `429 RATE_LIMITED` + `Retry-After`.
- CAPTCHA token, where required, is sent as `captchaToken`; missing/invalid/replayed → `400 INVALID_CAPTCHA`.
- Thresholds, windows, CAPTCHA provider, and the exact protected-action list are **[UNRESOLVED]** (`SRS-U-05`). Demo v0 applies no limits (`PROJECT.md` §9).

### 1.12 Correlation and logging

- The API accepts an optional `X-Correlation-ID` (1–64 chars of `[A-Za-z0-9_-]`); invalid values → `422`. Otherwise one is generated.
- The value is echoed on every response and recorded on audit entries.
- Logs never contain credentials, session values, OTPs, full phone numbers, payment payloads, or PAN/wallet data (`NFR-07`, `NFR-09`).

---

## 2. Permission matrix

Legend: **P** public · **A** any authenticated role · **Self** actor's own record · **Owner** resource owner · **Staff\*** staff restricted to trips they own · **Admin** admin only.

| Capability | P | Passenger | Staff\* | Admin | Endpoints |
|---|---|---|---|---|---|
| Register | ✅ | — | — | — | `POST /auth/register` |
| Log in / log out | ✅ login | Self | Self | Self | `POST /auth/login`, `POST /auth/logout` |
| Verify email / reset password | ✅ token | Self | Self | Self | `POST /auth/email/*`, `POST /auth/password/*` |
| Verify phone by OTP | — | Self | Self | Self | `POST /auth/phone/*` |
| View/update own profile and language | — | Self | Self | Self | `GET /me`, `PATCH /me` |
| Search published trips | ✅ | ✅ | ✅ | ✅ | `GET /trips`, `GET /trips/{id}`, `GET /trips/{id}/seats` |
| Create booking and pay | — | Self | ❌ | ❌ | `POST /bookings`, `POST /bookings/{id}/payment-sessions` |
| View own bookings, payments, tickets | — | Self | ❌ | All | `GET /bookings…`, `GET /payments` |
| Create/edit/publish own trips | — | — | Owner | All | `POST /staff/trips`, `PATCH /staff/trips/{id}`, `…/publication` |
| View manifest / bookings on owned trips | — | — | Owner | All | `GET /staff/trips/{id}/manifest`, `GET /payments` |
| Request operational cancellation | — | — | Owner | ✅ | `POST /staff/trips/{id}/cancellation-requests` |
| Execute operational cancellation | — | — | ❌ | ✅ | `POST /admin/trips/{id}/cancellations` |
| Reassign trip owner | — | — | ❌ | ✅ | `POST /admin/trips/{id}/owner-assignments` |
| Manage users and staff | — | — | ❌ | ✅ | `GET/PATCH /admin/users…`, `POST /admin/staff` |
| View all bookings/payments | — | — | ❌ | ✅ | `GET /admin/bookings`, `GET /payments` |
| Record or approve refunds | — | ❌ | ❌ | ✅ | `POST /admin/refunds`, `POST /admin/refunds/{id}/recordings` |
| View reports | — | — | ❌ | ✅ | `GET /admin/reports` |
| View audit log | — | ❌ | Own actions | All | `GET /audit-entries` |

---

## 3. Endpoint index

`Demo` = `v0` when the capability is in the 30-requirement Demo v0 slice (`PROJECT.md` §5.1), otherwise `v1`.

| # | Method | Path | Access | Demo | Requirement |
|---|---|---|---|---|---|
| 1 | GET | `/health` | P | v0 | Operational (`NFR-09`) |
| 2 | POST | `/auth/register` | P | v1 | FR-AC-01, FR-AC-11, FR-AC-12 |
| 3 | POST | `/auth/login` | P | **v0** | FR-AC-03, FR-AC-11 |
| 4 | POST | `/auth/logout` | A | **v0** | FR-AC-03 |
| 5 | POST | `/auth/email/verifications` | P | v1 | FR-AC-02 |
| 6 | POST | `/auth/email/verification-requests` | A | v1 | FR-AC-02 |
| 7 | POST | `/auth/password/reset-requests` | P | v1 | FR-AC-04, FR-AC-11 |
| 8 | POST | `/auth/password/resets` | P | v1 | FR-AC-04, C-20 |
| 9 | POST | `/auth/password/changes` | A | v1 | C-20, A25 |
| 10 | POST | `/auth/phone/otp-challenges` | A | v1 | FR-AC-09, NFR-18 |
| 11 | POST | `/auth/phone/otp-verifications` | A | v1 | FR-AC-09, NFR-18 |
| 12 | GET | `/me` | A | v1 | FR-AC-05, FR-AC-10 |
| 13 | PATCH | `/me` | A | v1 | FR-AC-05, FR-AC-10 |
| 14 | GET | `/trips` | P | **v0** | FR-TR-05, FR-TR-06, FR-TR-10 |
| 15 | GET | `/trips/{tripId}` | P | **v0** | FR-TR-07, FR-TR-10 |
| 16 | GET | `/trips/{tripId}/seats` | P | **v0** | FR-TR-07, FR-BK-04 |
| 17 | POST | `/bookings` | Passenger | **v0** | FR-BK-01…07, FR-BK-12, NFR-03/04 |
| 18 | GET | `/bookings` | Passenger | **v0** | FR-BK-10 |
| 19 | GET | `/bookings/{bookingId}` | Owner, Admin | **v0** | FR-BK-10 |
| 20 | GET | `/bookings/{bookingId}/ticket` | Owner, Admin | **v0** | FR-TK-01, FR-TK-02, FR-TK-05, FR-TK-07 |
| 21 | GET | `/bookings/{bookingId}/payments` | Owner, Admin | v1 | FR-BK-10, FR-PY-08 |
| 22 | POST | `/bookings/{bookingId}/payment-sessions` | Passenger owner | **v0** | FR-PY-01, FR-PY-12, FR-BK-09 |
| 23 | GET | `/payments` | Staff\*, Admin | v1 | FR-PY-08 |
| 24 | POST | `/payments/sslcommerz/ipn` | PSP only | **v0** | FR-PY-03…06, FR-PY-09, NFR-06 |
| 25 | GET | `/payments/sslcommerz/return` | P | **v0** | FR-PY-01 |
| 26 | GET | `/staff/trips` | Staff\* | v1 | FR-ST-01, FR-TR-09 |
| 27 | POST | `/staff/trips` | Staff | v1 | FR-TR-01, FR-TR-03, FR-ST-06 |
| 28 | GET | `/staff/trips/{tripId}` | Staff\* | v1 | FR-TR-03, FR-TR-09, FR-ST-06 |
| 29 | PATCH | `/staff/trips/{tripId}` | Staff\* | v1 | FR-TR-03, UD-08 |
| 30 | POST | `/staff/trips/{tripId}/publication` | Staff\* | v1 | FR-TR-02, FR-TR-04 |
| 31 | DELETE | `/staff/trips/{tripId}/publication` | Staff\* | v1 | FR-TR-04, UD-08 |
| 32 | GET | `/staff/trips/{tripId}/manifest` | Staff\* | v1 | FR-ST-02, FR-ST-03 |
| 33 | POST | `/staff/trips/{tripId}/cancellation-requests` | Staff\* | v1 | FR-ST-05 |
| 34 | GET | `/admin/users` | Admin | v1 | FR-AD-01 |
| 35 | POST | `/admin/staff` | Admin | v1 | FR-AC-07, FR-AD-01 |
| 36 | GET | `/admin/users/{userId}` | Admin | v1 | FR-AD-01 |
| 37 | PATCH | `/admin/users/{userId}` | Admin | v1 | FR-AC-07, FR-AD-01, FR-AC-08 |
| 38 | GET | `/admin/trips` | Admin | v1 | FR-AD-02 |
| 39 | GET | `/admin/trips/{tripId}` | Admin | v1 | FR-AD-02 |
| 40 | PATCH | `/admin/trips/{tripId}` | Admin | v1 | FR-AD-02 |
| 41 | POST | `/admin/trips/{tripId}/publication` | Admin | v1 | FR-TR-04, FR-AD-02 |
| 42 | DELETE | `/admin/trips/{tripId}/publication` | Admin | v1 | FR-TR-04, FR-AD-02 |
| 43 | POST | `/admin/trips/{tripId}/cancellations` | Admin | v1 | FR-AD-05 |
| 44 | POST | `/admin/trips/{tripId}/owner-assignments` | Admin | v1 | FR-ST-07 |
| 45 | GET | `/admin/trip-cancellation-requests` | Admin | v1 | FR-ST-05 |
| 46 | GET | `/admin/bookings` | Admin | v1 | FR-AD-03 |
| 47 | GET | `/admin/refunds` | Admin | v1 | FR-AD-05, FR-AD-07 |
| 48 | POST | `/admin/refunds` | Admin | v1 | FR-AD-07, FR-PY-09 |
| 49 | POST | `/admin/refunds/{refundId}/recordings` | Admin | v1 | FR-AD-05, FR-AD-07 |
| 50 | GET | `/admin/reports` | Admin | v1 | FR-AD-04 |
| 51 | GET | `/audit-entries` | Staff self, Admin | v1 | FR-AC-08, FR-AD-06 |

---

## 4. System

### 4.1 `GET /health`

- **Access:** public. No cookies, no data.
- **Request:** no parameters.
- **Response `200`:** `{ "data": { "status": "ok", "version": "0.1.0", "uptimeSeconds": 1234 } }`
- **Validation:** none.
- **Errors:** `500 INTERNAL_ERROR` (never `503`; unavailability is a connection failure).
- **Rules:** exposes no dependency detail, version hash, or environment name.

---

## 5. Authentication

All auth responses set or clear the session cookie. `Set-Cookie` is `httpOnly; Secure; SameSite=Lax; Path=/` (`C-19`). Response bodies never contain the session token.

### 5.1 `POST /auth/register`

- **Access:** public. Passenger self-registration only; a supplied `role` is rejected.
- **Request:** `{ name, email, password, preferredLanguage?, captchaToken? }`
- **Validation:** `name` 1–120 chars after trim; `email` valid RFC-5322 form, ≤254 chars, stored lowercased `[ASSUMPTION]`; `password` must satisfy the password policy **[UNRESOLVED — SRS-U-21]**, at minimum 8 chars; `preferredLanguage` ∈ `en`, `bn` (default `en` `[UNRESOLVED]`); CAPTCHA required (`FR-AC-12`).
- **Response `201`:** `{ data: User }` with `role: "passenger"`, `emailVerified: false`, `status: "active"`. Auto-login is **[UNRESOLVED]**; this contract sets no session on registration.
- **Errors:** `409 EMAIL_ALREADY_REGISTERED`, `422 VALIDATION_FAILED`, `400 INVALID_CAPTCHA`, `429 RATE_LIMITED`.
- **Rules:** password stored only as argon2id, scrypt, or bcrypt (`C-20`). Email verification is not required for Demo v0 (`C-22`). Duplicate email never creates a second account.

### 5.2 `POST /auth/login`

- **Access:** public, rate-limited (`FR-AC-11`).
- **Request:** `{ email, password, captchaToken? }`
- **Validation:** both fields required and non-empty. No field-level detail is returned for credential failures.
- **Response `200`:** `{ data: { user: User, sessionExpiresAt } }` + `Set-Cookie` session.
- **Errors:** `401 INVALID_CREDENTIALS` (generic; must not reveal whether the email exists), `403 ACCOUNT_DISABLED` (deactivated account, `FR-AC-07`), `400 INVALID_CAPTCHA`, `429 RATE_LIMITED`.
- **Rules:** session lifetime 7 days `[ASSUMPTION]`. Concurrent-session policy is **[UNRESOLVED]**; multiple sessions are permitted by default.

### 5.3 `POST /auth/logout`

- **Access:** any authenticated role, self only. CSRF required.
- **Request:** no body.
- **Response:** `204` and an expired session cookie.
- **Errors:** `401 UNAUTHENTICATED`, `403 CSRF_TOKEN_INVALID`.
- **Rules:** idempotent — logging out twice still returns `204`.

### 5.4 `POST /auth/email/verifications`

- **Access:** public; possession of the emailed token is the credential.
- **Request:** `{ token }`
- **Response `200`:** `{ data: { emailVerified: true } }`
- **Errors:** `400 INVALID_TOKEN` (invalid, expired, or already used), `429 RATE_LIMITED`.
- **Rules:** `FR-AC-02`; token TTL **[UNRESOLVED]**. Not in Demo v0 (`C-22`). Calling it for an already-verified address returns `200`.

### 5.5 `POST /auth/email/verification-requests`

- **Access:** any authenticated role, self only. CSRF required.
- **Request:** no body.
- **Response `202`:** `{ data: { accepted: true } }`
- **Errors:** `401`, `409 INVALID_STATE` (email already verified), `429 RATE_LIMITED`.
- **Rules:** one verification email per request; resend limits **[UNRESOLVED]** (`UD-39`).

### 5.6 `POST /auth/password/reset-requests`

- **Access:** public, rate-limited.
- **Request:** `{ email, captchaToken? }`
- **Response `202`:** `{ data: { accepted: true } }` **always**, whether or not the address exists (`FR-AC-04`).
- **Errors:** `422 VALIDATION_FAILED` (malformed email only), `400 INVALID_CAPTCHA`, `429 RATE_LIMITED`.
- **Rules:** no account-existence disclosure. A `429` response is not an enumeration signal because the limit is per client, not per address (`[ASSUMPTION]`).

### 5.7 `POST /auth/password/resets`

- **Access:** public; the emailed token is the credential.
- **Request:** `{ token, newPassword }`
- **Response `200`:** `{ data: { passwordReset: true } }` and **all existing sessions for that user are revoked** (`C-20`).
- **Errors:** `400 INVALID_TOKEN`, `422 VALIDATION_FAILED` (weak password), `429 RATE_LIMITED`.
- **Rules:** the old password stops working immediately. TTL **[UNRESOLVED]**.

### 5.8 `POST /auth/password/changes`

- **Access:** any authenticated role, self only. CSRF required.
- **Request:** `{ currentPassword, newPassword }`
- **Response `200`:** `{ data: { passwordChanged: true } }`; **all sessions are revoked**, including the caller's (`C-20`).
- **Errors:** `401 INVALID_CREDENTIALS` (current password wrong), `401 UNAUTHENTICATED`, `422 VALIDATION_FAILED`, `403 CSRF_TOKEN_INVALID`, `429 RATE_LIMITED`.
- **Rules:** the web app must handle the post-change `401` by redirecting to login.

### 5.9 `POST /auth/phone/otp-challenges`

- **Access:** any authenticated role, self only. CSRF required.
- **Request:** `{ phone }` — a Bangladesh number.
- **Validation:** `phone` must be a valid BD number. Dialing format and normalization are **[UNRESOLVED]**; accepted input is `+8801XXXXXXXXX`, `8801XXXXXXXXX`, or `01XXXXXXXXX`, normalized to E.164.
- **Response `202`:** `{ data: { accepted: true, expiresAt } }`
- **Errors:** `422 VALIDATION_FAILED`, `429 RATE_LIMITED` (+ `Retry-After`), `502 PROVIDER_ERROR` (SMS provider failure; never reports a false success).
- **Rules:** `FR-AC-09`, `NFR-18`. A new challenge invalidates previous unused OTPs `[ASSUMPTION]`. OTP length, TTL, attempt cap, and provider are **[UNRESOLVED]**.

### 5.10 `POST /auth/phone/otp-verifications`

- **Access:** any authenticated role, self only. CSRF required.
- **Request:** `{ phone, otp }`
- **Response `200`:** `{ data: { phoneVerified: true } }`
- **Errors:** `400 INVALID_OTP` (wrong, expired, reused), `401`, `422`, `429`.
- **Rules:** success marks the number verified. A failed attempt does not verify. Changing the phone number resets verification (`FR-AC-05`).

---

## 6. Account

### 6.1 `GET /me`

- **Access:** any authenticated role, self only.
- **Response `200`:** `{ data: User }` — includes `role`, `emailVerified`, `phone`, `phoneVerified`, `preferredLanguage`, `status`.
- **Errors:** `401 UNAUTHENTICATED`, `403 ACCOUNT_DISABLED`.

### 6.2 `PATCH /me`

- **Access:** any authenticated role, self only. CSRF required.
- **Request (all optional, at least one required):** `{ name?, phone?, preferredLanguage? }`
- **Validation:** `name` 1–120 chars; `phone` valid BD number or `null`; `preferredLanguage` ∈ `en`, `bn`. `role`, `email`, `status`, and identifiers are rejected as unknown fields.
- **Response `200`:** `{ data: User }`
- **Errors:** `401`, `422 VALIDATION_FAILED`, `403 CSRF_TOKEN_INVALID`, `429 RATE_LIMITED`.
- **Rules:** changing `phone` sets `phoneVerified: false` and requires a new OTP (`FR-AC-05`). Changing `preferredLanguage` persists the locale (`FR-AC-10`). Re-submitting the current value is a no-op `200`.

---

## 7. Trips, search, and seat availability (public)

### 7.1 `GET /trips`

Search published future trips (`FR-TR-05`, `FR-TR-06`, `FR-TR-10`).

- **Access:** public.
- **Query:** `origin` (required), `destination` (required), `date` (required, `YYYY-MM-DD` Asia/Dhaka), `page`, `pageSize`.
- **Validation:** `origin`/`destination` 1–100 chars, must differ; `date` must be a valid calendar date; unknown params → `422`.
- **Response `200`:** `{ data: [PublicTripSummary], meta }` where each item has `trainName`, `trainNumber`, `origin`, `destination`, `departureAt`, `arrivalAt`, `farePaisa`, `currency`, `seatsRemaining`, `soldOut`.
- **Errors:** `422 VALIDATION_FAILED`, `429 RATE_LIMITED` (optional).
- **Rules:** only `published` trips with a future departure appear. Draft, past, and cancelled trips are never returned. A date with no trips returns `200` with an empty array — never `404`. `seatsRemaining = 100 − activeHolds − booked`, where a hold is active only when `expiresAt > now` at read time (`C-16`). No passenger PII is exposed. Station search semantics (code vs name, partial match) are **[UNRESOLVED]**; this contract specifies exact, case-insensitive match on the stored origin/destination strings `[ASSUMPTION]`.

### 7.2 `GET /trips/{tripId}`

- **Access:** public.
- **Path:** `tripId` ObjectId.
- **Response `200`:** `{ data: PublicTripDetail }` — trip summary plus `seatCounts: { total, available, held, booked }` and `soldOut`.
- **Errors:** `404 NOT_FOUND` (unknown, draft, past, or cancelled trip — invisible to passengers), `422 VALIDATION_FAILED`.
- **Rules:** `FR-TR-07`. Expired holds count as available. `FR-TR-08` sold-out state is expressed by `soldOut: true` with no waitlist field.

### 7.3 `GET /trips/{tripId}/seats`

- **Access:** public.
- **Response `200`:** `{ data: SeatMap }` — `tripId`, `seatCount: 100`, `counts: { available, held, booked }`, `seats: [{ seatNumber, status, holdExpiresAt }]` ordered by `seatNumber` ascending, `generatedAt`.
- **Validation:** `tripId` ObjectId. Seat numbers are integers `1`–`100` with no classes (`FR-TR-02`).
- **Errors:** `404 NOT_FOUND`, `422 VALIDATION_FAILED`.
- **Rules:** `status` ∈ `available | held | booked`. `held` seats include `holdExpiresAt` (UTC) so the UI can show when the seat frees; **this is disclosure of timing only, never identity** `[ASSUMPTION]`. A seat whose hold has expired is returned as `available` even before cleanup (`C-16`). Availability is a point-in-time snapshot; the booking endpoint is authoritative and may return `409`.

---

## 8. Reservations and bookings

### 8.1 Reservation model

A **reservation** is a pending-payment booking that owns temporary seat holds. `FR-BK-05` requires a booking reference at hold time, so booking creation and seat reservation are one atomic command (`POST /bookings`); there is no separate hold-only resource, and no API exists to extend or release a hold early. Holds expire by time (`expiresAt`), on PSP-confirmed failure, or on confirmation.

### 8.2 `POST /bookings`

Create a pending-payment booking and atomically hold 1–100 seats (`FR-BK-01`…`FR-BK-07`, `FR-BK-12`, `NFR-03/04`).

- **Access:** authenticated `passenger` (owns the created booking). CSRF required. Rate-limited.
- **Request:**

```json
{
  "tripId": "65f1c0a1b2c3d4e5f6071829",
  "seatNumbers": [12, 13],
  "passengers": [
    { "seatNumber": 12, "name": "Rahim Uddin" },
    { "seatNumber": 13, "name": "Karim Uddin" }
  ],
  "leadEmail": "rahim@example.com",
  "captchaToken": "…"
}
```

- **Validation:**
  - `tripId` required ObjectId; the trip must be `published` and its departure in the future — otherwise `404 NOT_FOUND` (the trip is invisible, `FR-TR-10`).
  - `seatNumbers`: 1–100 items; each an integer `1`–`100`; no duplicates → `422` (`FR-BK-01`, `FR-BK-08`).
  - `passengers`: exactly one entry per selected seat, same length as `seatNumbers`, each `seatNumber` present exactly once in `seatNumbers`, each `name` 1–120 chars after trim → `422` (`FR-BK-02`).
  - `leadEmail`: valid email, ≤254 chars (`FR-BK-02`).
  - No price, total, currency, role, passenger ID, or status field is accepted; sending one → `422` (`FR-BK-03`, `NFR-05`).
- **Response `201`:** `{ data: Booking }` with `bookingReference`, `status: "pending_payment"`, `seatNumbers`, `passengers`, `totalPaisa`, `currency: "BDT"`, `holdExpiresAt`, `holdExpiresInSeconds`.
- **Errors:** `401 UNAUTHENTICATED`, `403 FORBIDDEN` (staff/admin), `404 NOT_FOUND`, `409 SOLD_OUT`, `409 SEAT_UNAVAILABLE`, `422 VALIDATION_FAILED`, `429 RATE_LIMITED`, `500 INTERNAL_ERROR`.
- **Rules:**
  - The server computes `totalPaisa = trip.farePaisa × seatCount`; client amounts are never trusted (`FR-BK-03`).
  - Hold set is **all-or-nothing**: if any selected seat is held (`expiresAt > now`) or booked, the entire request fails with `409 SEAT_UNAVAILABLE` and no seat is claimed (`NFR-03`, `NFR-04`, `EX-03`). The client must re-fetch the seat map.
  - `holdExpiresAt = now + holdDuration`. Hold duration is **10 minutes** (A10/UD-10, approved 2026-12-13); `holdExpiresInSeconds` reflects the remaining time.
  - `bookingReference` is unique and generated server-side; format **[UNRESOLVED]** (`SRS-U-07`). Collision retry is mandatory (`FR-BK-05`).
  - Accepted payment-seat count is 1–100 with no per-person cap (`FR-BK-08`).
  - No ticket or confirmation email is produced here.

### 8.3 `GET /bookings`

- **Access:** authenticated `passenger`, self only.
- **Query:** `status?` ∈ booking status enum, `page`, `pageSize`.
- **Response `200`:** `{ data: [Booking], meta }`, newest first.
- **Errors:** `401`, `403 FORBIDDEN` (staff), `422`.
- **Rules:** only that passenger's bookings. Staff have no passenger booking list; they read manifests (`FR-ST-02`).

### 8.4 `GET /bookings/{bookingId}`

- **Access:** booking owner or Admin.
- **Response `200`:** `{ data: Booking }` — includes embedded `trip` summary, `seatNumbers`, `passengers`, `totalPaisa`, `status`, `holdExpiresAt`, `paidAfterExpiryAt`, `cancelledAt`, `ticketSummary`.
- **Errors:** `401`, `404 NOT_FOUND` (another passenger's booking — never `403`, `SRS §1.4`), `422`.
- **Rules:** `FR-BK-10`. Admin may read any booking; no other role may read a booking.

### 8.5 `GET /bookings/{bookingId}/ticket`

- **Access:** booking owner or Admin.
- **Response `200`:** `{ data: Ticket }` — see §10.
- **Errors:** `401`, `404 NOT_FOUND` (booking not visible), `404 TICKET_NOT_AVAILABLE` (pending, expired, failed, or cancelled booking), `422`.
- **Rules:** `FR-TK-02`, `FR-TK-05`, `FR-TK-07`. The ticket is available in the account regardless of email delivery.

### 8.6 `GET /bookings/{bookingId}/payments`

- **Access:** booking owner or Admin.
- **Response `200`:** `{ data: [Payment] }` — attempts, newest first.
- **Errors:** `401`, `404 NOT_FOUND`, `403 FORBIDDEN` (staff), `422`.
- **Rules:** read-only. No endpoint mutates payment state; only the PSP webhook does (`FR-PY-03`).

### 8.7 Unsupported booking operations

No passenger endpoint cancels a booking, changes seats, extends a hold, or requests a refund (`FR-BK-11`, `C-05`). Such paths do not exist and return the framework `404 NOT_FOUND`. See §17.

---

## 9. Payments

### 9.1 `POST /bookings/{bookingId}/payment-sessions`

Begin an SSLCommerz sandbox hosted checkout (`FR-PY-01`, `FR-PY-12`).

- **Access:** authenticated `passenger` who owns the booking. CSRF required. Rate-limited.
- **Request:** `{ "acceptedFinalSalePolicy": true, "captchaToken": "…" }`
- **Validation:** `acceptedFinalSalePolicy` must be exactly `true`; missing or `false` → `422 VALIDATION_FAILED` (`FR-BK-09`). CAPTCHA as configured.
- **Preconditions:** booking `status === "pending_payment"` **and** `holdExpiresAt > now`.
- **Response `201`:** `{ data: PaymentSession }` — `{ id, bookingId, provider: "sslcommerz", mode: "sandbox", redirectUrl, expiresAt }`.
- **Response `200`:** an unexpired session for this booking already exists and is reused `[ASSUMPTION — duplicate-initiation policy is `[UNRESOLVED]`]`.
- **Errors:** `401`, `403 FORBIDDEN` (not owner / not passenger), `404 NOT_FOUND`, `409 HOLD_EXPIRED` (hold elapsed; booking becomes `expired` and seats are released), `409 INVALID_STATE` (already confirmed, failed, expired, cancelled, or `paid_after_expiry`), `422`, `429`, `502 PROVIDER_ERROR` (PSP unavailable — no false success), `503 SERVICE_UNAVAILABLE`.
- **Rules:**
  - No card, wallet, PAN, CVV, or PIN field is accepted or stored; `redirectUrl` points at the hosted PSP (`FR-PY-02`).
  - The API never marks a booking paid from this call or from a browser redirect. Only §9.3 does.
  - Production credentials or a live-mode guard breach must fail closed (`FR-PY-12`). The enforcement mechanism is **[UNRESOLVED]**.

### 9.2 `GET /payments`

Payment reconciliation list (`FR-PY-08`).

- **Access:** `staff` (own trips only) or `admin`. Passenger → `403 FORBIDDEN`.
- **Query:** `status?` ∈ payment status enum, `tripId?`, `bookingId?`, `from?`, `to?` (ISO dates), `page`, `pageSize`.
- **Response `200`:** `{ data: [Payment], meta }` with `bookingReference`, `tripId`, `amountPaisa`, `currency`, `status`, `method`, `pspTransactionId`, timestamps.
- **Errors:** `401`, `403`, `404 NOT_FOUND` (staff supplying a `tripId` they do not own), `422`.
- **Rules:** Staff results are restricted to bookings on owned trips; there is no Staff all-access path (`FR-ST-03`). No mutation is exposed.

### 9.3 `POST /payments/sslcommerz/ipn`

PSP server-to-server callback. **The only authority that moves a payment or booking to a paid state.**

- **Access:** unauthenticated; authenticated by PSP signature (`EX-06`). No CSRF, no cookies.
- **Request:** provider payload. Required for verification: the provider signature field, `pspTransactionId`, `bookingReference` (or the merchant transaction reference carrying it), `status`, `amount`, `currency`, and method. Exact SSLCommerz field names and signature algorithm are **[UNRESOLVED]** pending sandbox verification (`SRS-U-24`); the OpenAPI request body is therefore an open object with documented required semantic fields.
- **Response `200`:** `{ data: { received: true, outcome } }`, `outcome` ∈ `processed | duplicate | ignored_unknown_booking | mismatch_flagged`.
- **Errors:** `401 INVALID_SIGNATURE` (no state change, attempt logged and alerted), `400 BAD_REQUEST` (malformed body), `503 SERVICE_UNAVAILABLE` (transient storage failure, so the PSP retries).
- **Rules:**
  - Verify the signature **before** reading payload values. Never trust the payload.
  - Verify booking reference, amount, and `BDT` currency against the stored booking (`FR-PY-06`). A mismatch: no confirmation, payment flagged `mismatch_flagged`, alert raised, record retained for Admin (`EX-07`).
  - Idempotency key is the PSP transaction ID. A duplicate is a no-op returning `200 duplicate` (`EX-02`, `C-18`).
  - `succeeded` with an active hold → booking `confirmed`, seats `booked`, one ticket, one receipt email.
  - `failed` → booking `payment_failed`, seats released immediately, no ticket (`FR-PY-05`).
  - `succeeded` after hold expiry → booking `paid_after_expiry`, flagged for Admin review, no seat re-allocation and no automatic refund (`FR-PY-09`, `EX-01`). If a seat was rebooked, it is not double-allocated.
  - An unknown booking reference returns `200 ignored_unknown_booking` after logging an alert — the payment is not discarded silently, but the PSP is not asked to retry forever `[ASSUMPTION]`.
  - Handler is thin; transition logic lives in the payment/booking service (`ARCHITECTURE.md` §2).

### 9.4 `GET /payments/sslcommerz/return`

Browser return URL from the hosted checkout.

- **Access:** public.
- **Query:** provider-supplied parameters, passed through unmodified.
- **Response `302`:** `Location` = the web app's booking confirmation page. No body.
- **Errors:** none reachable — malformed parameters still redirect to the booking page, which re-reads authoritative state. `503` only if the redirect target is misconfigured.
- **Rules:** **never confirms a payment** (`FR-PY-01`; "success, cancel, and timeout returns are handled without false confirmation"). The web app must reflect booking state from `GET /bookings/{bookingId}` until the IPN arrives. A timeout return leaves the booking `pending_payment` until hold expiry.

---

## 10. Tickets

`Ticket` is returned only by `GET /bookings/{bookingId}/ticket`.

- **Access:** booking owner or Admin.
- **Response `200` fields:** `id`, `ticketCode` (unique), `bookingId`, `bookingReference`, `tripId`, `trainName`, `trainNumber`, `origin`, `destination`, `departureAt`, `arrivalAt`, `seatNumbers`, `passengers`, `totalPaisa`, `currency`, `issuedAt`, `upstreamTicketRef` (nullable), `qrData` (nullable string), `demoMarker`.
- **`demoMarker` is always exactly `DEMO – NOT VALID FOR TRAVEL`** (`FR-TK-07`, `NFR-19`). It is a response field, not a client-side toggle, and must be rendered on every ticket and confirmation surface.
- **Errors:** `401`, `404 NOT_FOUND` (booking not visible), `404 TICKET_NOT_AVAILABLE` (no ticket for the booking state), `422`.
- **Rules:**
  - Exactly one ticket per confirmed booking, enforced by a unique `ticketCode` and unique `bookingId` (`FR-TK-01`).
  - Pending, expired, failed, cancelled, and `paid_after_expiry` bookings have no ticket code and receive `TICKET_NOT_AVAILABLE`.
  - `upstreamTicketRef` is optional and persists when supplied; it never replaces `ticketCode` (`FR-TK-08`).
  - `qrData` encoding is **[UNRESOLVED]** (`SRS-U-07`); until resolved the field may be `null`.
  - Ticket/QR generation sits behind an interface (`FR-TK-09`); this response shape is the interface-neutral projection.
  - No public ticket lookup by code exists in the MVP; station check-in is future scope.

---

## 11. Staff operations

All staff endpoints are scoped to `ownerStaffId === actor`. Another staff member's trip, manifest, bookings, or payments return `404 NOT_FOUND` (`FR-ST-03`, `EX-09`). Ownership is evaluated in one policy (`FR-ST-06`).

### 11.1 `GET /staff/trips`

- **Access:** `staff`, own trips only. Admin uses `GET /admin/trips`.
- **Query:** `status?` ∈ `draft | published | cancelled`, `page`, `pageSize`.
- **Response `200`:** `{ data: [Trip], meta }`; each trip includes `bookingCounts: { total, confirmed, pendingPayment, cancelled, paidAfterExpiry }`.
- **Errors:** `401`, `403`, `422`.
- **Rules:** `FR-ST-01`. Zero trips returns an empty array. Counts match stored booking states.

### 11.2 `POST /staff/trips`

- **Access:** `staff`. CSRF required.
- **Request:** `{ trainName, trainNumber, origin, destination, departureAt, arrivalAt, farePaisa }`
- **Validation:** all fields required; `trainName` 1–120 chars; `trainNumber` 1–50 chars (format **[UNRESOLVED]**); `origin`/`destination` 1–100 chars and different; `departureAt`/`arrivalAt` valid RFC 3339 with `Z`; `departureAt < arrivalAt` (`FR-TR-01`); `farePaisa` integer `> 0`. Unknown fields → `422`.
- **Response `201`:** `{ data: Trip }` with `status: "draft"` and `ownerStaffId = actor`.
  Initial state is **[UNRESOLVED]** in `FR-TR-01`; this contract proposes `draft` `[ASSUMPTION]`, consistent with `FR-TR-03`.
- **Errors:** `401`, `403`, `422`.
- **Rules:** exactly 100 seats numbered 1–100 are materialized by publication (§11.5), not creation; seat-creation timing is **[UNRESOLVED]** (`FR-TR-02`, `DATABASE.md` §5). Creator becomes owner (`FR-ST-06`).

### 11.3 `GET /staff/trips/{tripId}`

- **Access:** owning `staff`. Admin uses `/admin/trips/{tripId}`.
- **Response `200`:** `{ data: Trip }` including `bookingCounts` and `seatCounts`.
- **Errors:** `401`, `403`, `404 NOT_FOUND` (not owned or unknown), `422`.
- **Rules:** drafts are visible to their owner (`FR-TR-03`).

### 11.4 `PATCH /staff/trips/{tripId}`

- **Access:** owning `staff`. CSRF required.
- **Request:** any of `trainName`, `trainNumber`, `origin`, `destination`, `departureAt`, `arrivalAt`, `farePaisa`; at least one required.
- **Validation:** same per-field rules as creation; `status` and `ownerStaffId` are not writable here.
- **Response `200`:** `{ data: Trip }`
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (cancelled trip; or published trip with confirmed bookings while edit policy is unresolved), `422`.
- **Rules:** `UD-08` (edit after bookings exist) is **[UNRESOLVED]**. This contract allows editing draft trips and published trips with no confirmed bookings; it rejects other cases with `409` `[ASSUMPTION]`. Editing must never change an existing booking's recorded `totalPaisa`.

### 11.5 `POST /staff/trips/{tripId}/publication`

Publish, making the trip searchable (`FR-TR-04`).

- **Access:** owning `staff`. CSRF required.
- **Request:** no body.
- **Response `200`:** `{ data: Trip }` with `status: "published"`. Publishing an already published trip is idempotent → `200`.
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (cancelled trip), `422 VALIDATION_FAILED` (invalid or past trip).
- **Rules:**
  - Publication requires: future `departureAt` in Asia/Dhaka, `farePaisa > 0`, `origin ≠ destination`, and exactly 100 distinct seats `1`–`100` (`FR-TR-02`). The precise "past" cut-off is **[UNRESOLVED]**; this contract requires `departureAt > now` `[ASSUMPTION]`.
  - A published future trip appears in passenger search immediately.

### 11.6 `DELETE /staff/trips/{tripId}/publication`

Unpublish, returning the trip to `draft`.

- **Access:** owning `staff`. CSRF required.
- **Response `200`:** `{ data: Trip }` with `status: "draft"`; the trip is removed from search.
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (cancelled trip, or confirmed bookings exist while `UD-08` is unresolved), `422`.
- **Rules:** `[ASSUMPTION]` unpublish is permitted only when the trip has no confirmed bookings; otherwise `409` until `UD-08` is decided. Unpublishing never cancels or refunds anything.

### 11.7 `GET /staff/trips/{tripId}/manifest`

- **Access:** owning `staff`. Admin may use the same shape via trip detail + `GET /admin/bookings`.
- **Response `200`:** `{ data: TripManifest }` — `tripId`, `generatedAt`, `totals { seatsTotal, seatsBooked, seatsHeld, seatsAvailable, confirmedBookings }`, and `seats: [{ seatNumber, seatStatus, bookingReference, bookingStatus, paymentStatus, passengerName }]` ordered by `seatNumber`.
- **Errors:** `401`, `403`, `404`, `422`.
- **Rules:** `FR-ST-02`, `FR-ST-03`. Includes passenger names for the owned trip only. No other staff member's data appears. Pagination/export is **[UNRESOLVED]**; this contract returns all 100 seats.

### 11.8 `POST /staff/trips/{tripId}/cancellation-requests`

Request operational cancellation (`FR-ST-05`, `S` priority).

- **Access:** owning `staff`. CSRF required.
- **Request:** `{ reason? }` (free text, ≤500 chars).
- **Response `202`:** `{ data: TripCancellationRequest }` with `status: "pending"`.
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (trip already cancelled), `422`.
- **Rules:** creates a request record and **no** trip state change. A duplicate pending request returns the same request with `202` (idempotent). Audited. Admin approval/execution happens at §12.9.

---

## 12. Admin operations

Every admin mutation writes an audit entry with actor, action, target, UTC timestamp, correlation ID, and outcome (`FR-AC-08`). Admin trips and staff trips delegate to the same trip service and central ownership policy — no rule divergence.

### 12.1 `GET /admin/users`

- **Access:** `admin`.
- **Query:** `role?` ∈ `passenger | staff | admin`, `status?` ∈ `active | deactivated`, `q?` (name/email contains, ≤100 chars), `page`, `pageSize`.
- **Response `200`:** `{ data: [User], meta }` ordered newest first.
- **Errors:** `401`, `403`, `422`.
- **Rules:** `FR-AD-01`. Search is server-side; no bulk export.

### 12.2 `POST /admin/staff`

- **Access:** `admin`. CSRF required.
- **Request:** `{ name, email, initialPassword }`
- **Validation:** `name` 1–120 chars; valid unique email; `initialPassword` must satisfy the password policy **[UNRESOLVED]**.
- **Response `201`:** `{ data: User }` with `role: "staff"`, `status: "active"`.
- **Errors:** `401`, `403`, `409 EMAIL_ALREADY_REGISTERED`, `422`, `429`.
- **Rules:** `FR-AC-07`, `A12` — no public staff signup. An invite-based alternative to `initialPassword` is **[UNRESOLVED]**; this contract requires an initial password `[ASSUMPTION]`.

### 12.3 `GET /admin/users/{userId}`

- **Access:** `admin`.
- **Response `200`:** `{ data: User }`
- **Errors:** `401`, `403`, `404 NOT_FOUND`, `422`.

### 12.4 `PATCH /admin/users/{userId}`

- **Access:** `admin`. CSRF required.
- **Request (at least one):** `{ name?, phone?, role?, status? }`
- **Validation:** `role` ∈ `passenger | staff | admin` (anything else → `422`, `FR-AC-06`); `status` ∈ `active | deactivated`; `phone` valid or `null`.
- **Response `200`:** `{ data: User }`
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (deactivating self, or removing the last active admin), `422`.
- **Rules:**
  - Deactivation blocks login and protected requests immediately (`403 ACCOUNT_DISABLED`); existing sessions are revoked on the next request. Exact revocation timing is **[UNRESOLVED]**; immediate is proposed `[ASSUMPTION]`.
  - Role changes take effect on the next request (`US-10`). Because roles are privileged, this transition is audited. Allowing arbitrary role promotion through `PATCH` is an `[ASSUMPTION]` that needs Product confirmation.
  - Every change is audited (`FR-AC-08`).

### 12.5 `GET /admin/trips`

- **Access:** `admin`.
- **Query:** `status?`, `ownerStaffId?`, `from?`, `to?`, `q?`, `page`, `pageSize`.
- **Response `200`:** `{ data: [Trip], meta }` — all trips, including drafts and cancelled, with `bookingCounts` and `seatCounts`.
- **Errors:** `401`, `403`, `422`.
- **Rules:** `FR-AD-02`. No ownership restriction.

### 12.6 `GET /admin/trips/{tripId}`

- **Access:** `admin`.
- **Response `200`:** `{ data: Trip }`
- **Errors:** `401`, `403`, `404`, `422`.

### 12.7 `PATCH /admin/trips/{tripId}`

- **Access:** `admin`. CSRF required.
- **Request:** same writable fields as §11.4, plus `ownerStaffId` is **not** writable here (use §12.10).
- **Response `200`:** `{ data: Trip }`
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE` (cancelled trip), `422`.
- **Rules:** same validation as §11.4. Audited.

### 12.8 `POST` / `DELETE` `/admin/trips/{tripId}/publication`

- **Access:** `admin`. CSRF required.
- **Request:** no body.
- **Response `200`:** `{ data: Trip }` with the new `status`.
- **Errors:** `401`, `403`, `404`, `409 INVALID_STATE`, `422`.
- **Rules:** identical semantics to §11.5/§11.6 for any trip; audited.

### 12.9 `POST /admin/trips/{tripId}/cancellations`

Execute an operational cancellation (`FR-AD-05`, `EX-05`).

- **Access:** `admin`. CSRF required.
- **Request:** `{ reason? }` (free text, ≤500 chars).
- **Response `200`:** `{ data: TripCancellationResult }` — `tripId`, `status: "cancelled"`, `cancelledAt`, `confirmedBookingsCancelled`, `pendingRefundRecordsCreated`, `pendingBookingsExpired`, `passengersNotified`.
- **Errors:** `401`, `403`, `404`, `422`.
- **Rules:**
  - Trip → `cancelled` and removed from passenger search (`FR-TR-10`).
  - Every confirmed booking on the trip → `cancelled_by_admin` **and** receives a `pending` refund record with `reasonCode: "operator_cancellation"` (`FR-AD-05`). *Note:* `DOMAIN.md` §3 does not draw a `Confirmed → CancelledByAdmin` edge; see §21.
  - Every `pending_payment` booking → `expired`, seats released, **no** refund record (`SRS-U-10`).
  - Affected passengers are emailed with cancellation, refund amount, and expected timeline. Email failure never rolls back the cancellation (`FR-TK-04`); notification copy is **[UNRESOLVED]**.
  - No PSP refund call is made (`FR-AD-09`, `C-08`). Refunds are recorded manually per §12.12/§12.13.
  - Idempotent: repeating returns `200` with the existing result and creates no duplicate refund records (`FR-AD-05`).
  - A pending staff cancellation request for the trip is marked executed.
  - Audited.

### 12.10 `POST /admin/trips/{tripId}/owner-assignments`

Reassign the owning staff member (`FR-ST-07`, `S` priority).

- **Access:** `admin`. CSRF required.
- **Request:** `{ ownerStaffId }`
- **Validation:** target user exists, `role: "staff"`, `status: "active"` → otherwise `422`; target must differ from the current owner → otherwise `409 INVALID_STATE`.
- **Response `200`:** `{ data: Trip }`
- **Errors:** `401`, `403`, `404 NOT_FOUND` (trip or staff not found), `409 INVALID_STATE`, `422`.
- **Rules:** old owner loses access on the next request; new owner gains it. Existing bookings are unchanged (`FR-ST-07`). Audited.

### 12.11 `GET /admin/trip-cancellation-requests`

- **Access:** `admin`.
- **Query:** `status?` ∈ `pending | executed`, `tripId?`, `page`, `pageSize`.
- **Response `200`:** `{ data: [TripCancellationRequest], meta }`
- **Errors:** `401`, `403`, `422`.
- **Rules:** read-only view of staff requests (`FR-ST-05`). Approval is expressed by executing §12.9; there is no separate approve endpoint.

### 12.12 `GET /admin/bookings`

- **Access:** `admin`.
- **Query:** `status?`, `tripId?`, `passengerId?`, `from?`, `to?`, `q?` (booking reference, ≤100 chars), `page`, `pageSize`.
- **Response `200`:** `{ data: [Booking], meta }`
- **Errors:** `401`, `403`, `422`.
- **Rules:** `FR-AD-03`. Admin-only; staff use manifests, which are trip-scoped. PII access logging and retention are **[UNRESOLVED]**.

### 12.13 `GET /admin/refunds`

- **Access:** `admin`.
- **Query:** `status?` ∈ `pending | approved_and_recorded`, `reasonCode?` ∈ `operator_cancellation | system_failure`, `bookingId?`, `page`, `pageSize`.
- **Response `200`:** `{ data: [RefundRecord], meta }`
- **Errors:** `401`, `403`, `422`.
- **Rules:** exposes pending records created by trip cancellation and recorded records (`FR-AD-05`, `FR-AD-07`).

### 12.14 `POST /admin/refunds`

Record a manual `system_failure` refund, including for `paid_after_expiry` (`FR-AD-07`, `FR-PY-09`).

- **Access:** `admin`. CSRF required. Staff → `403 FORBIDDEN`.
- **Request:** `{ bookingId, paymentId, reasonCode: "system_failure", amountPaisa, refundMethod, creditAcceptedByPassenger?, note? }`
- **Validation:** `reasonCode` must be `system_failure` here — `operator_cancellation` uses §12.15 and is rejected with `422`; `amountPaisa` integer `> 0` and `≤` the referenced payment amount (partial refund policy **[UNRESOLVED]**; this contract accepts full amount only `[ASSUMPTION]`); `refundMethod` ∈ `original_payment_method | credit`; `credit` requires `creditAcceptedByPassenger === true` (`FR-AD-08`); `note` ≤1000 chars.
- **Response `201`:** `{ data: RefundRecord }` with `status: "approved_and_recorded"`, `approverId`, `recordedAt`, `auditEntryId`.
- **Errors:** `401`, `403`, `404 NOT_FOUND`, `409 INVALID_STATE` (refund already recorded for the booking), `422`, `429`.
- **Rules:** legal basis for `system_failure` refunds is **[UNRESOLVED]** (`SRS-U-11`). No PSP refund API is called (`FR-AD-09`). The record is immutable except that it cannot be edited at all; corrections require a new record `[ASSUMPTION]`.

### 12.15 `POST /admin/refunds/{refundId}/recordings`

Approve and record a pending `operator_cancellation` refund (`FR-AD-07`).

- **Access:** `admin`. CSRF required.
- **Request:** `{ refundMethod, creditAcceptedByPassenger?, note? }`
- **Validation:** the refund must be `pending` → otherwise `409 INVALID_STATE`; amount is taken from the pending record (full refund, `FR-AD-08`); `credit` requires explicit passenger opt-in.
- **Response `201`:** `{ data: RefundRecord }` with `status: "approved_and_recorded"`, `approverId`, `recordedAt`.
- **Errors:** `401`, `403`, `404 NOT_FOUND`, `409 INVALID_STATE`, `422`.
- **Rules:** each decision is audited (`NFR-20`). No automated PSP refund. Refund timeline is **[UNRESOLVED]** (`SRS-U-11`).

### 12.16 `GET /admin/reports`

- **Access:** `admin`. `S` priority (`FR-AD-04`).
- **Query:** `from` (required), `to` (required), `tripId?`.
- **Response `200`:** `{ data: Report }` — `{ from, to, currency, bookings { total, confirmed, pendingPayment, expired, paymentFailed, cancelledByAdmin, paidAfterExpiry }, revenue { grossPaisa, refundedPaisa }, payments { succeeded, failed, abandoned, mismatchFlagged }, trips { published, cancelled }, utilization [{ tripId, seatsBooked, seatsAvailable, utilizationPercent }] }`.
- **Errors:** `401`, `403`, `422` (missing or inverted range).
- **Rules:** totals must reconcile to source records. Date range bounds, revenue definitions (gross vs net of refunds), and export format are **[UNRESOLVED]** (`SRS-U-12`); the field names above are proposals.

### 12.17 `GET /audit-entries`

- **Access:** `staff` (own actions only) and `admin` (all). Passenger → `403 FORBIDDEN`.
- **Query:** `actorId?` (admin only), `action?`, `targetType?`, `targetId?`, `from?`, `to?`, `page`, `pageSize`.
- **Response `200`:** `{ data: [AuditEntry], meta }` — `id`, `actorId`, `actorRole`, `action`, `targetType`, `targetId`, `outcome`, `correlationId`, `createdAt`.
- **Errors:** `401`, `403`, `422`.
- **Rules:** append-only; no create/update/delete endpoint exists (`FR-AC-08`, `NFR-20`). Staff queries are forced to `actorId = self`; supplying another `actorId` → `403`. Retention is **[UNRESOLVED]**.

---

## 13. State machines enforced by the API

Only the states in `FR-BK-12` are accepted. Any other transition → `409 INVALID_STATE`, and terminal states are immutable.

### Booking

| From | To | Trigger | Endpoint / process | Seats |
|---|---|---|---|---|
| — | `pending_payment` | Booking created | `POST /bookings` | held |
| `pending_payment` | `confirmed` | Valid success IPN, hold active | `POST /payments/sslcommerz/ipn` | booked |
| `pending_payment` | `payment_failed` | PSP-confirmed failure | `POST /payments/sslcommerz/ipn` | released immediately |
| `pending_payment` | `expired` | Hold elapsed, or trip cancelled | time evaluation / `POST /admin/trips/{id}/cancellations` | released |
| `pending_payment` | `paid_after_expiry` | Valid success IPN after hold expiry | `POST /payments/sslcommerz/ipn` | unchanged (no re-allocation) |
| `confirmed` | `cancelled_by_admin` | Admin trip cancellation | `POST /admin/trips/{id}/cancellations` | released; refund record `pending` |
| `paid_after_expiry` | — | Admin manual resolution | `POST /admin/refunds` (`system_failure`) | unchanged |

`paid_after_expiry` has no API-driven exit; the booking remains flagged for Admin review after the manual refund record (`FR-PY-09`). Whether it ever leaves this state is **[UNRESOLVED]**.

### Trip

| From | To | Trigger | Endpoint |
|---|---|---|---|
| — | `draft` | Created `[ASSUMPTION]` | `POST /staff/trips`, `POST /admin/trips` |
| `draft` | `published` | Valid future trip | `POST …/publication` |
| `published` | `draft` | Unpublish | `DELETE …/publication` |
| `published` | `cancelled` | Admin operational cancellation | `POST /admin/trips/{id}/cancellations` |

`draft → cancelled` is not offered; a draft can be abandoned. Trip deletion is not exposed.

### Payment / Refund / Hold

- Payment: `initiated → succeeded | failed | abandoned | mismatch_flagged`; only the IPN writes these. Canonical payment enum names are **[UNRESOLVED]**; these are proposals.
- Refund: `pending → approved_and_recorded`; only §12.15.
- Seat hold: `held → released | expired`; driven by the booking transitions above, evaluated from `expiresAt` at read/write time (`C-16`). A hold is never extended or released by a public endpoint.

---

## 14. Error catalogue

`code` values are stable; new values may be added, existing ones never change meaning.

| HTTP | `code` | Meaning | Retry? |
|---|---|---|---|
| 400 | `BAD_REQUEST` | Malformed JSON, missing `Content-Type`, bad header value | No |
| 400 | `INVALID_TOKEN` | Email-verification or password-reset token invalid, expired, or used | No (request a new one) |
| 400 | `INVALID_OTP` | OTP wrong, expired, or reused | No (request a new one) |
| 400 | `INVALID_CAPTCHA` | CAPTCHA missing, invalid, or replayed | No |
| 401 | `UNAUTHENTICATED` | No, expired, or invalid session | Re-authenticate |
| 401 | `INVALID_CREDENTIALS` | Login rejected (generic) | No |
| 401 | `INVALID_SIGNATURE` | PSP callback signature invalid | No |
| 403 | `FORBIDDEN` | Authenticated but role not permitted | No |
| 403 | `ACCOUNT_DISABLED` | Account deactivated | No |
| 403 | `CSRF_TOKEN_INVALID` | CSRF token missing or invalid | Refresh token, retry once |
| 404 | `NOT_FOUND` | Missing, unknown, or intentionally hidden resource | No |
| 404 | `TICKET_NOT_AVAILABLE` | No ticket exists for this booking state | No |
| 409 | `SEAT_UNAVAILABLE` | At least one selected seat is held or booked | Re-fetch availability |
| 409 | `SOLD_OUT` | Trip has no remaining seats | No |
| 409 | `HOLD_EXPIRED` | Booking hold elapsed; booking expired | Start a new booking |
| 409 | `INVALID_STATE` | Illegal state transition or duplicate terminal operation | No |
| 409 | `EMAIL_ALREADY_REGISTERED` | Email already has an account | No |
| 422 | `VALIDATION_FAILED` | Field, enum, range, or unknown-field violation | No |
| 429 | `RATE_LIMITED` | Rate limit exceeded; see `Retry-After` | After delay |
| 500 | `INTERNAL_ERROR` | Unexpected failure; correlation ID only | Maybe |
| 502 | `PROVIDER_ERROR` | PSP, SMS, or email provider failed; no false success | Yes |
| 503 | `SERVICE_UNAVAILABLE` | Dependency unavailable; request not processed | Yes |

Status codes are the contract; `SRS §1.4` maps condition classes to these statuses. Exact localized copy remains a web-app concern.

---

## 15. Cross-cutting validation summary

| Concern | Rule | Error |
|---|---|---|
| Unknown body field | Reject | `422` |
| Unknown query parameter | Reject | `422` |
| Wrong type (string for integer, float for paisa) | Reject | `422` |
| Enum outside allowed set | Reject | `422` |
| ObjectId shape | `^[a-f0-9]{24}$` | `422` |
| Empty PATCH body | Reject | `422` |
| Page `< 1`, `pageSize` outside `1–100` | Reject | `422` |
| Money | integer paisa `> 0`, `currency` must be `BDT` | `422` |
| Timestamps | RFC 3339 `Z`; dates `YYYY-MM-DD` | `422` |
| Seat numbers | integers `1–100`, unique within request | `422` |
| Passenger/seat mapping | exactly one name per selected seat | `422` |
| Client-supplied price/role/owner/status | not accepted | `422` |
| Resource not visible to actor | indistinguishable from missing | `404` |

---

## 16. Exceptional scenarios → API behavior

| Scenario | Endpoint(s) | Contract behavior |
|---|---|---|
| `EX-01` Payment succeeds after hold expiry | IPN | Payment recorded once; booking `paid_after_expiry`; no re-allocation; no auto-refund; flagged for Admin; `200 processed`. |
| `EX-02` Duplicate webhook | IPN | Exactly one transition, ticket, receipt; duplicate returns `200 duplicate`. |
| `EX-03` Double-booking race | `POST /bookings` | Exactly one `201`; losers `409 SEAT_UNAVAILABLE`; no partial hold. |
| `EX-04` OTP failure | OTP endpoints | `400 INVALID_OTP`; provider failure `502`; never a false verified state. |
| `EX-05` Trip cancelled with active bookings | §12.9 | Confirmed → `cancelled_by_admin` + pending refund records; pending → `expired`, seats released, no refund; emails; audited; idempotent. |
| `EX-06` Invalid webhook signature | IPN | `401 INVALID_SIGNATURE`; no state change; logged and alerted. |
| `EX-07` Amount/currency mismatch | IPN | No confirmation; `mismatch_flagged`; `200 mismatch_flagged`; retained for Admin. |
| `EX-08` Email delivery failure | Notification side effects | Booking stays confirmed; retries; ticket still readable; no rollback. No endpoint exposes email status. |
| `EX-09` Cross-staff access | Any `/staff/*` | `404 NOT_FOUND`; no target data. |

---

## 17. Explicitly unsupported operations

These paths **do not exist**. A request to them returns the framework `404 NOT_FOUND`; if a path exists but the role is wrong, `403 FORBIDDEN` (for example, a passenger calling `/admin/*`).

| Unsupported operation | Reason |
|---|---|
| Passenger cancel a booking / request refund | `FR-BK-11`, `C-05` — passenger-initiated sales are final |
| Passenger change seats after booking | not defined; a new booking is the only path |
| Extend or release a seat hold | expiry is authoritative (`C-16`) |
| Staff create or amend a booking | `C-25`, `FR-ST-04` |
| Staff record or approve a refund | `FR-ST-04`, `FR-AD-07` |
| Admin create or amend a booking | `UD-22` `[UNRESOLVED]` — no endpoint until decided |
| Automated PSP refund or chargeback API | `FR-AD-09`, `C-08` |
| Waitlist / seat classes / intermediate stops / reschedule | `PROJECT.md` §5.3 |
| Train, station, route, or schedule master-data CRUD | No such entity exists in `DOMAIN.md`; `origin`/`destination` are free-text fields on a trip and station representation is `[UNRESOLVED]` |
| Public ticket lookup by code, gate check-in, QR validation | future scope; `FR-TK-09` interface only |
| Email/SMS templates or notification resend API | Demo v1 backend concern; no public surface |
| Report export / scheduled reports | `SRS-U-12` |
| Delete a trip, user, booking, payment, ticket, or audit entry | no lifecycle is defined; audit is append-only |
| Multi-currency or non-BDT payment | `C-21` |

---

## 18. Demo v0 vs Demo v1 coverage

**Demo v0** (pre-loaded passenger and published trip; no email, OTP, abuse controls, or staff/admin UI):

1. `POST /auth/login`, `POST /auth/logout`
2. `GET /trips`, `GET /trips/{tripId}`, `GET /trips/{tripId}/seats`
3. `POST /bookings`, `GET /bookings`, `GET /bookings/{bookingId}`
4. `POST /bookings/{bookingId}/payment-sessions`
5. `POST /payments/sslcommerz/ipn`, `GET /payments/sslcommerz/return`
6. `GET /bookings/{bookingId}/ticket`
7. `GET /health`

Demo v0 must still enforce `NFR-03`/`NFR-04` (no oversell), `NFR-05` (authorization and validation), and `NFR-06` (webhook signature, idempotency, amount/currency checks). `paid_after_expiry` handling is Demo v0 scope.

**Demo v1** adds all authentication/OTP endpoints, `/me`, payment and booking history views, staff trip management and manifests, and every admin endpoint.

---

## 19. OpenAPI specification

[`docs/openapi.yaml`](./openapi.yaml) is the machine-readable form of this document (OpenAPI 3.1). It encodes:

- the same paths, methods, security requirements, request bodies, response envelopes, and validation constraints;
- a shared error-response component set matching §14;
- `x-demo-scope` extensions (`v0` / `v1`) and `x-requirement` extensions carrying the FR/NFR identifiers.

The YAML is authoritative for payload shape and constraints; this document is authoritative for rationale, rules, and semantics. If they disagree, treat it as a defect and fix both.

### 19.1 Defaults used in the YAML

| Item | Value | Status |
|---|---|---|
| Hold duration | 10 minutes | approved 2026-12-13 (`A10`, `UD-10`) |
| Session lifetime | 7 days | assumption (`C-19`) |
| Page size default / max | 20 / 100 | proposal |
| New trip initial status | `draft` | assumption (`FR-TR-01`) |
| Search match | exact, case-insensitive origin/destination | assumption (`FR-TR-05`) |
| Duplicate payment session | reuse active session, `200` | assumption |
| Unknown-booking IPN | `200 ignored_unknown_booking` | assumption |
| Booking reference format | opaque, server-generated | proposal (`SRS-U-07`) |

---

## 20. Unresolved decisions and assumptions introduced here

This contract resolves `SRS-U-03` (envelope, error codes) as a proposal. The following remain open and must be closed before the dependent endpoint is implemented.

| ID | Item | Affects | Owner |
|---|---|---|---|
| `SRS-U-03` | **Proposed resolution:** envelope §1.7, errors §1.8/§14. Needs Product/Engineering/QA approval. | All | Product |
| `SRS-U-04` | OTP length, TTL, attempt cap, resend window, provider | §5.9, §5.10 | Product |
| `SRS-U-05` | Rate-limit thresholds, CAPTCHA provider and protected actions | §1.11, registration/login/booking/payment | Product |
| `SRS-U-07` | Booking reference format, ticket QR payload | §8.2, §10 | Engineering |
| `SRS-U-11` | Credit-choice capture, refund timeline, `system_failure` legal basis | §12.14, §12.15 | Legal/Product |
| `SRS-U-12` | Report definitions, date range, export | §12.16 | Product |
| `SRS-U-21` | Password policy, auto-login after registration, concurrent sessions | §5.1, §5.2 | Product |
| `SRS-U-22` | Email verification required before booking, token TTL | §5.4, §5.5 | Product |
| `SRS-U-24` | SSLCommerz sandbox payment methods and callback field names | §9.3, §9.4 | User verification |
| `SRS-U-25` | Whether Admin may create/amend bookings | §17 | Product |
| `UD-08` | Editing/unpublishing a trip after bookings exist | §11.4, §11.6 | Product |
| `SRS-U-19` | Production PSP and merchant eligibility | §9.1 | Product |
| — | BetterAuth cookie name, CSRF token issuance, adapter mapping, mount point | §1.4, §1.5 | Engineering |
| — | Station/origin representation and search matching | §7.1 | Product |
| — | Password delivery for Admin-created staff | §12.2 | Product |
| — | Role-change policy through `PATCH /admin/users/{userId}` | §12.4 | Product |
| — | Email/ticket notification copy and retry schedule | §9.3, §12.9 | Product |

**Resolved 2026-12-13:** `SRS-U-06` — the seat hold is fixed at **10 minutes** (`PROJECT.md` v0.5, A10/UD-10). No pay-first/refund-on-seat-conflict flow is introduced; a late payment after expiry remains `paid_after_expiry`, requires Admin review, and never triggers an automatic refund.

---

## 21. Consistency notes against the source documents

1. **`DOMAIN.md` §3 Booking diagram lacks `Confirmed → CancelledByAdmin`.** `FR-AD-05` requires confirmed bookings on a cancelled trip to receive refund records, which implies a cancellation state for them. The API models `confirmed → cancelled_by_admin` (§13). Recommend adding that edge to `DOMAIN.md`.
2. **`SRS §1.3` deferred the contract to this document.** Once approved, `SRS-U-03` and `SRS §8` should be updated to point here, not left as unresolved.
3. **`ARCHITECTURE.md` §2 says route names are governed by "the approved API contract".** This draft should be linked there when approved.
4. **Demo v0 scope tension** (`DOMAIN.md` §8): `paid_after_expiry` is Demo v0 scope but the Admin review surface is not in the 30-ID trace set. This contract keeps the Admin refund endpoints in Demo v1 and treats the Demo v0 flag as a data state visible only through `GET /bookings/{bookingId}`. That still needs a Product decision on how Admin reviews it in Demo v0.
5. **`FR-BK-11` allows `404` or `405`** for a passenger cancellation attempt. This contract chooses `404` by defining no such route.
6. **`FR-AC-07` requires `403` on deactivated-login**, which confirms the account exists even though `FR-AC-03` requires a generic login error. The API follows both as written; this is a deliberate, documented tension.
7. **`FR-TR-01` leaves the initial trip state unresolved**, while `FR-TR-03` assumes drafts. This contract proposes `draft` and records it in §20.

---

## 22. Approval

| Role | Responsibility | Status |
|---|---|---|
| Product | Confirm envelope, error codes, and every §20 item owned by Product | Pending |
| Engineering | Confirm BetterAuth integration, idempotency, and schema feasibility | Pending |
| QA | Confirm status codes and validation rules are testable | Pending |
| Security | Confirm CSRF, signature verification, and rate limits | Pending |
