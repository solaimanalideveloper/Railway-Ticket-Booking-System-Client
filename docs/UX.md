# RailwayX UI/UX Design

| Field | Value |
|---|---|
| Status | **Draft for approval** |
| Version | 0.2 |
| Date | 2026-12-13 |
| Scope | Demo v0 and Demo v1 UI surfaces; production is out of scope |
| Subordinate to | [`PROJECT.md`](./PROJECT.md), [`requirements/SRS.md`](./requirements/SRS.md), [`API.md`](./API.md) |
| Related | [`DOMAIN.md`](./DOMAIN.md), [`DATABASE.md`](./DATABASE.md), [`ARCHITECTURE.md`](./ARCHITECTURE.md), `AGENTS.md` |

> This document designs the web interface only. It adds no business rules. Every page and state below traces to a requirement ID or to the approved API contract; anything the sources leave open is marked `[UNRESOLVED]` or `[ASSUMPTION]` and collected in §21.
>
> **Demo only.** The UI is a demo of an independent booking platform. It must never imply railway affiliation, valid travel ticketing, or real payment. Every ticket and confirmation surface shows the exact marker **DEMO – NOT VALID FOR TRAVEL**.
>
> **Scope conflict flagged:** "Staff ticket verification" is a **future feature**, not Demo v0 or Demo v1 scope (`PROJECT.md` §5.3; `API.md` §17). It is designed here in §11 as a **gated, read-only concept** and is excluded from the release matrix (§19). Building it requires a scope decision and an API contract extension.

---

## 1. Sources and design constraints

### 1.1 What this document may assume

| Area | Approved source |
|---|---|
| Roles, permissions | `PROJECT.md` §2, `SRS.md` §2.2 |
| Booking, payment, ticket rules | `PROJECT.md` §3, `SRS.md` §4, `API.md` §8–§10 |
| API shapes and error codes | `API.md`, `openapi.yaml` |
| Money, time, locale | `PROJECT.md` `A24`–`A26`; BDT paisa; UTC storage; Asia/Dhaka display |
| Stack | Next.js + TypeScript only (`AGENTS.md` §1) |
| Component library / CSS framework | **Not approved** — see §21 |

### 1.2 Hard UI rules

1. **No client-side authorization.** Hiding a control is never a control; the API returns `403`/`404` regardless (`SRS.md` §2.2).
2. **No false success.** A payment is "paid" in the UI only after the server reports `confirmed`. Browser redirects and query strings never confirm anything.
3. **Exact demo marker.** `DEMO – NOT VALID FOR TRAVEL` (en dash) appears on the ticket, the confirmation page, and, from Demo v1, the confirmation email. It is never hidden by CSS, image, tooltip, or print style (`FR-TK-07`, `NFR-19`).
4. **Server-authoritative money.** The UI never computes or accepts a total; it displays `totalPaisa` from the API (`FR-BK-03`).
5. **No passenger cancellation or refund control exists.** No button, link, or menu item may imply one (`FR-BK-11`, `C-05`).
6. **Staff cannot create or amend bookings and cannot record refunds** (`C-25`, `FR-ST-04`). No such control appears in the staff UI.
7. **Show the truth about state.** Pending, pending-after-expiry, held, and expired are visible states — never a blank screen or an invented "processing" state.
8. **Bangla and English are peers.** Layouts must survive the longer Bangla strings and taller line height (`NFR-13`, `NFR-17`).
9. **Mobile-first.** Design at 360 px first, then scale up (`NFR-12`).
10. **Low bandwidth.** No autoplay video, no heavy hero images, no blocking web fonts.

---

## 2. Personas and primary jobs

| Role | Primary job | Secondary job | Frequency |
|---|---|---|---|
| **Passenger** | Find a future trip and book specific seats | Retrieve a ticket later | Occasional, mobile |
| **Staff** | Publish and operate trips they own | Read the manifest, request cancellation | Daily, desktop |
| **Admin** | Oversee trips, bookings, payments, refunds | Resolve exceptions, manage accounts | Daily, desktop |

Secondary: support (admin-handled), legal/compliance review, and demo viewers.

**Constraints that shape the UI:** no seat classes, no waitlist, no reschedule, no per-person purchase cap, no passenger cancellation (`PROJECT.md` §5.3). The interface must not hint at features that do not exist.

---

## 3. Information architecture

### 3.1 Passenger sitemap

```mermaid
flowchart TD
  HOME["/ Home + search"] --> RESULTS["/trips Results"]
  RESULTS --> TRIP["/trips/[tripId] Trip + seats"]
  TRIP --> CHECKOUT["/checkout/[tripId] Details"]
  CHECKOUT --> PAY["/bookings/[bookingId]/payment Handoff"]
  PAY --> PSP["SSLCommerz sandbox checkout"]
  PSP --> RETURN["/payments/return"]
  RETURN --> BOOKING["/bookings/[bookingId]"]
  BOOKING --> TICKET["/bookings/[bookingId]/ticket"]
  BOOKING --> LIST["/bookings My bookings"]
  HOME --> LOGIN["/login"]
  LOGIN --> REGISTER["/register"]
  LOGIN --> FORGOT["/forgot-password"]
  FORGOT --> RESET["/reset-password"]
  REGISTER --> VERIFY["/verify-email"]
  HOME --> ACCOUNT["/account"]
  ACCOUNT --> SECURITY["/account/security"]
  HOME --> TERMS["/legal/terms"]
  HOME --> PRIVACY["/legal/privacy"]
```

### 3.2 Staff sitemap

```mermaid
flowchart TD
  SD["/staff Dashboard"] --> ST["/staff/trips Trips"]
  ST --> NEW["/staff/trips/new Create"]
  ST --> EDIT["/staff/trips/[tripId] Manage"]
  EDIT --> MAN["/staff/trips/[tripId]/manifest Manifest"]
  EDIT --> CANREQ["Cancellation request dialog"]
  SD --> VERIFY["/staff/verify Future, gated"]
  SD --> AUD["/staff/audit My actions"]
```

### 3.3 Admin sitemap

```mermaid
flowchart TD
  AD["/admin Dashboard"] --> USERS["/admin/users Users"]
  USERS --> UD["/admin/users/[userId]"]
  USERS --> NEWSTAFF["/admin/staff/new"]
  AD --> TRIPS["/admin/trips All trips"]
  TRIPS --> TD["/admin/trips/[tripId]"]
  AD --> BOOK["/admin/bookings"]
  BOOK --> BD["/admin/bookings/[bookingId]"]
  AD --> PAY["/admin/payments"]
  AD --> REF["/admin/refunds"]
  AD --> CAN["/admin/cancellation-requests"]
  AD --> EXC["/admin/exceptions"]
  AD --> REP["/admin/reports"]
  AD --> AUD["/admin/audit"]
```

### 3.4 Access boundaries

- Each account has exactly one role; there is **no role switcher** and no "view as" impersonation. Impersonation would add a privileged capability that no document defines.
- `/staff/*` requires `staff`; `/admin/*` requires `admin`; a wrong-role visit renders **403**, never a login loop.
- An unauthenticated visit to a protected route redirects to `/login?next=<path>` and returns there after success.
- Another user's booking or a staff member's non-owned trip renders **404**, not 403 (`SRS.md` §1.4).

---

## 4. Navigation and shells

### 4.1 Shells

| Shell | Used by | Composition |
|---|---|---|
| **Public shell** | `/`, `/trips/*`, `/login`, legal | Header (logo, language, account), main, footer (demo disclaimer, legal, support placeholder) |
| **Passenger shell** | `/bookings/*`, `/account/*` | Same header plus account menu; mobile bottom navigation |
| **Checkout shell** | `/checkout/*`, `/bookings/*/payment` | Minimal header (logo, "Sandbox" badge, help), no navigation, footer with policy links |
| **Staff shell** | `/staff/*` | Persistent left sidebar, top bar with role chip and account menu |
| **Admin shell** | `/admin/*` | Persistent left sidebar with grouped sections, top bar with environment/demo badge |
| **Print layout** | Ticket | No chrome; ticket content only |

### 4.2 Header (public and passenger)

| Slot | Content | Notes |
|---|---|---|
| Left | Wordmark + "Independent demo" micro-label | Never resemble Bangladesh Railway branding |
| Center | "Search" · "My bookings" (signed in only) | Current section gets `aria-current="page"` |
| Right | Language toggle (`EN` / `বাংলা`) · Account menu | Language toggle hidden in Demo v0 (`FR-LC-01` is v1) |
| Below | Dismissible demo banner | Exact marker text; dismiss state is per session only |

Account menu: name, email, "My bookings", "Profile", "Sign out". No admin/staff links for passengers.

### 4.3 Mobile navigation (passenger)

- Header collapses to wordmark + account icon.
- **Bottom navigation** (proposed): Search · Bookings · Account. Height 56 px + safe-area inset.
- Bottom nav is hidden during checkout and on the ticket page to protect focus.
- Bottom nav is `[ASSUMPTION]`; a hamburger drawer is an acceptable alternative if approved.

### 4.4 Staff sidebar

Sections: **Overview**, **Trips**, **Verification** (future, disabled with "Not in demo" tooltip), **My activity**.
Bottom: account chip, sign out. No link to admin surfaces.

### 4.5 Admin sidebar

Grouped:

| Group | Items |
|---|---|
| Overview | Dashboard, Exceptions (badge with open count) |
| Inventory | Trips, Cancellation requests |
| Customers | Users |
| Money | Bookings, Payments, Refunds |
| Insight | Reports, Audit log |

Badges show counts only when the count is known from a list response; no invented totals.

### 4.6 Navigation behavior

- Active item uses weight + underline/left bar + `aria-current="page"`; never color alone.
- Sidebar collapses to a drawer under `lg` (1024 px) with a visible menu button and focus trap.
- Breadcrumbs on admin detail pages: `Admin / Trips / Trip 1234`, each level linkable.
- Browser back always works: search filters live in the URL query string so results are shareable and restorable.
- Skip-to-content link is the first focusable element on every page.

---

## 5. Layout system and responsive rules

### 5.1 Breakpoints (proposed)

| Token | Range | Columns | Container | Notes |
|---|---|---|---|---|
| `xs` | 0–479 | 4 | fluid, 16 px gutter | Base design width 360 px |
| `sm` | 480–767 | 4 | fluid, 20 px gutter | Large phones |
| `md` | 768–1023 | 8 | 720 px | Tablets; tables become cards |
| `lg` | 1024–1279 | 12 | 960 px | Sidebar appears |
| `xl` | ≥1280 | 12 | 1200 px | Admin density increases |

Breakpoints are a proposal; the supported-browser matrix remains `[UNRESOLVED]` (`SRS-U-14`).

### 5.2 Spacing, type, radius

- Spacing scale (px): 0, 4, 8, 12, 16, 24, 32, 48, 64.
- Type scale (px/line): 12/16, 14/20, 16/24, 20/28, 24/32, 32/40, 40/48. Body is 16/24 English, 16/28 Bangla.
- Radius: 8 px default, 12 px for cards, 999 px for chips.
- Elevation: two levels only (resting card, overlay/modal).
- Maximum reading width for legal and help text: 720 px.

### 5.3 Responsive composition

| Surface | xs/sm | md | lg+ |
|---|---|---|---|
| Search form | Stacked fields, full-width buttons | 2 columns | Single row with inline submit |
| Results | 1 card per row | 2 cards | 3 cards or list rows |
| Trip + seat map | Seat grid 5 per row, sticky summary bar | 8 per row, summary card | 10 per row, right-hand summary column |
| Checkout | Single column; summary collapsible above the form | Form + summary stacked | Form (8 col) + sticky summary (4 col) |
| Bookings | Cards | Cards | Table-like rows with actions |
| Ticket | Full-width card, vertical | Centered 480–560 px | Centered, print-friendly |
| Staff/Admin tables | Card list with labeled values | Card list or compact table | Full table with sticky header |
| Sidebar | Drawer | Drawer | Persistent 240 px (admin 264 px) |

### 5.4 Density and touch

- Minimum interactive target 44×44 px, minimum 8 px gap between adjacent targets.
- Seat buttons: ≥40×40 px at xs, ≥44×44 px from md.
- Forms: labels above inputs; 12 px label-to-input gap; 8 px between fields.
- No horizontal scrolling at 320 px width; the seat grid and tables are the only surfaces allowed to scroll horizontally, and only inside a labeled scroll container.

---

## 6. Visual language and content style

The component library, CSS approach, icon set, and brand palette are **not selected** (`AGENTS.md` §1). Until approved, this document defines semantic roles only.

### 6.1 Semantic color roles

| Role | Use | Constraint |
|---|---|---|
| `surface` | Page and card backgrounds | 4.5:1 text contrast minimum |
| `text` / `text-muted` | Primary and secondary copy | Muted text still ≥4.5:1 |
| `border` | Dividers, input outlines | ≥3:1 against surface |
| `primary` | Primary actions, links | Focus ring must remain visible on it |
| `danger` | Destructive actions, failed states | Always paired with an icon + label |
| `warning` | Holds expiring, sandbox notices | Not used for errors |
| `success` | Confirmed states | Not used for pending |
| `info` | Neutral notices | — |
| `demo` | Demo marker band/watermark | Must maintain contrast in print and forced-colors |

### 6.2 Status chips

Status is always **text + icon + color**. Chip labels are localized; raw API enums never appear.

| API value | Passenger label | Staff label | Admin label |
|---|---|---|---|
| `pending_payment` | Awaiting payment | Pending payment | Pending payment |
| `confirmed` | Confirmed | Confirmed | Confirmed |
| `expired` | Hold expired | Expired | Expired |
| `payment_failed` | Payment failed | Payment failed | Payment failed |
| `cancelled_by_admin` | Cancelled by operator | Cancelled | Cancelled by admin |
| `paid_after_expiry` | Payment under review | Paid after expiry | Paid after expiry — review |

Passenger-facing "under review" copy is `[ASSUMPTION]`; the final wording is `[UNRESOLVED]` (`EX-01`).

### 6.3 Content rules

- Sentence case, second person, no jargon ("seat hold" → "reserved for you until…").
- Numbers: BDT as `৳1,250` or `BDT 1,250` — final format `[UNRESOLVED]`; always integer paisa on the wire, formatted for display only.
- Dates: `Sat, 19 Dec 2026 · 07:40` in Asia/Dhaka; Bangla numerals are `[UNRESOLVED]`.
- Never say "official", "Bangladesh Railway ticket", or "valid for travel".
- Empty and error copy always states the next action.

---

## 7. Page inventory

43 pages. `Scope` uses Demo v0 / v1 from `PROJECT.md` §5.1–5.2.

| ID | Route | Page | Access | Scope | Primary API | Requirement |
|---|---|---|---|---|---|---|
| P-01 | `/` | Home + search | Public | v0 | `GET /trips` | FR-TR-05 |
| P-02 | `/trips` | Search results | Public | v0 | `GET /trips` | FR-TR-05, FR-TR-06 |
| P-03 | `/trips/[tripId]` | Trip detail + seat selection | Public | v0 | `GET /trips/{id}`, `GET /trips/{id}/seats` | FR-TR-07, FR-BK-01 |
| P-04 | `/checkout/[tripId]` | Passenger details + review | Passenger | v0 | `POST /bookings` | FR-BK-02, FR-BK-03, FR-BK-09 |
| P-05 | `/bookings/[bookingId]/payment` | Payment handoff | Passenger owner | v0 | `POST /bookings/{id}/payment-sessions` | FR-PY-01, FR-PY-12 |
| P-06 | `/payments/return` | Return handler | Public | v0 | `GET /bookings/{id}` | FR-PY-01, FR-PY-04 |
| P-07 | `/bookings/[bookingId]` | Booking detail | Owner, Admin | v0 | `GET /bookings/{id}`, `GET /bookings/{id}/payments` | FR-BK-10 |
| P-08 | `/bookings` | My bookings | Passenger | v0 | `GET /bookings` | FR-BK-10 |
| P-09 | `/bookings/[bookingId]/ticket` | Digital ticket | Owner, Admin | v0 | `GET /bookings/{id}/ticket` | FR-TK-02, FR-TK-07 |
| P-10 | `/login` | Sign in | Public | v0 | `POST /auth/login` | FR-AC-03 |
| P-11 | `/register` | Register | Public | v1 | `POST /auth/register` | FR-AC-01 |
| P-12 | `/verify-email` | Verify email | Public | v1 | `POST /auth/email/verifications` | FR-AC-02 |
| P-13 | `/forgot-password` | Request reset | Public | v1 | `POST /auth/password/reset-requests` | FR-AC-04 |
| P-14 | `/reset-password` | Set new password | Public | v1 | `POST /auth/password/resets` | FR-AC-04 |
| P-15 | `/account` | Profile | Authenticated | v1 | `GET /me`, `PATCH /me`, `POST /auth/phone/*` | FR-AC-05, FR-AC-09, FR-AC-10 |
| P-16 | `/account/security` | Password change | Authenticated | v1 | `POST /auth/password/changes` | C-20 |
| P-17 | `/legal/terms` | Terms, no-refund, independence | Public | v0 | — | NFR-16, FR-TK-06 |
| P-18 | `/legal/privacy` | Privacy notice | Public | v0 | — | NFR-07 |
| S-01 | `/staff` | Staff dashboard | Staff | v1 | `GET /staff/trips` | FR-ST-01 |
| S-02 | `/staff/trips` | My trips | Staff | v1 | `GET /staff/trips` | FR-ST-01, FR-TR-09 |
| S-03 | `/staff/trips/new` | Create trip | Staff | v1 | `POST /staff/trips` | FR-TR-01, FR-TR-03 |
| S-04 | `/staff/trips/[tripId]` | Manage trip | Staff owner | v1 | `GET/PATCH /staff/trips/{id}`, publication, cancellation request | FR-TR-03, FR-TR-04, FR-ST-05 |
| S-05 | `/staff/trips/[tripId]/manifest` | Manifest | Staff owner | v1 | `GET /staff/trips/{id}/manifest` | FR-ST-02 |
| S-06 | `/staff/verify` | Ticket verification | Staff | **future** | none (contract gap) | §11 |
| S-07 | `/staff/audit` | My activity | Staff | v1 | `GET /audit-entries` | FR-AC-08 |
| A-01 | `/admin` | Admin dashboard | Admin | v1 | multiple | FR-AD-02, FR-AD-03, FR-AD-07 |
| A-02 | `/admin/users` | Users | Admin | v1 | `GET /admin/users` | FR-AD-01 |
| A-03 | `/admin/users/[userId]` | User detail | Admin | v1 | `GET/PATCH /admin/users/{id}` | FR-AD-01, FR-AC-07 |
| A-04 | `/admin/staff/new` | Create staff | Admin | v1 | `POST /admin/staff` | FR-AC-07 |
| A-05 | `/admin/trips` | All trips | Admin | v1 | `GET /admin/trips` | FR-AD-02 |
| A-06 | `/admin/trips/[tripId]` | Trip detail and management | Admin | v1 | `GET/PATCH /admin/trips/{id}`, publication, cancellation, owner assignment | FR-AD-02, FR-AD-05, FR-ST-07 |
| A-07 | `/admin/bookings` | All bookings | Admin | v1 | `GET /admin/bookings` | FR-AD-03 |
| A-08 | `/admin/bookings/[bookingId]` | Booking detail | Admin | v1 | `GET /bookings/{id}`, `POST /admin/refunds` | FR-AD-03, FR-AD-07 |
| A-09 | `/admin/payments` | Payments and reconciliation | Admin | v1 | `GET /payments` | FR-PY-08 |
| A-10 | `/admin/refunds` | Refunds | Admin | v1 | `GET /admin/refunds`, `POST /admin/refunds/{id}/recordings` | FR-AD-05, FR-AD-07 |
| A-11 | `/admin/cancellation-requests` | Staff cancellation requests | Admin | v1 | `GET /admin/trip-cancellation-requests` | FR-ST-05, FR-AD-05 |
| A-12 | `/admin/exceptions` | Exceptions queue | Admin | v1 | `GET /admin/bookings?status=paid_after_expiry`, `GET /payments?status=mismatch_flagged` | FR-PY-09, EX-01, EX-07 |
| A-13 | `/admin/reports` | Reports | Admin | v1 | `GET /admin/reports` | FR-AD-04 |
| A-14 | `/admin/audit` | Audit log | Admin | v1 | `GET /audit-entries` | FR-AC-08, FR-AD-06 |
| X-01 | `not-found` | 404 | Any | v0 | — | SRS §1.4 |
| X-02 | `forbidden` | 403 | Any | v1 | — | SRS §1.4 |
| X-03 | `error` | 500 | Any | v0 | — | SRS §1.4 |
| X-04 | `offline` | Offline banner + page | Any | v1 | — | NFR-12 |

**Not a page:** payment provider screens are hosted by SSLCommerz and are outside our design scope. We design only the handoff and return.

---

## 8. Passenger experience

The passenger journey is a single linear path:

`Search → Results → Trip + seats → Checkout → Hosted sandbox payment → Return → Booking → Ticket`

Two rules hold on every step:

- **No seat is held until `POST /bookings` succeeds.** The trip page must say so; a selected seat is only a local choice.
- **No payment is confirmed until the server says `confirmed`.** The return URL, query string, or provider screen is never evidence of payment.

### 8.1 Home and passenger dashboard (P-01)

**Route:** `/` · **Access:** public · **Scope:** Demo v0 · **Primary API:** `GET /trips`

#### Guest layout

```text
┌──────────────────────────────────────────────────────────────┐
│ Header: wordmark · Search · My bookings · EN/বাংলা · Account  │
├──────────────────────────────────────────────────────────────┤
│ Demo banner: DEMO – NOT VALID FOR TRAVEL                      │
│                                                              │
│  Find a train                     [ one clear H1 ]            │
│  ┌──────────────┬──────────────┬──────────────┬───────────┐  │
│  │ From         │ To           │ Date         │ Search    │  │
│  └──────────────┴──────────────┴──────────────┴───────────┘  │
│  Helper: exact city name, future trips only                  │
│                                                              │
│  How it works: Search → Choose seats → Pay in sandbox        │
│  One lightweight, contained journey illustration             │
├──────────────────────────────────────────────────────────────┤
│ Footer: demo disclaimer · Terms · Privacy · Support          │
└──────────────────────────────────────────────────────────────┘
```

- The search panel is the first interactive element and the visual focus. A single, original, locally served lightweight illustration may support the hero; it must not be full-bleed. No carousel or autoplay.
- Keep motion to a short entrance or user-triggered interaction; do not loop or parallax the hero, and respect reduced-motion preferences.
- `origin` and `destination` are free-text inputs, because no station-master endpoint exists. They are not dropdowns backed by invented data. Helper copy explains that the entered city must match the trip exactly (case-insensitive match is an assumption, `API.md` §19.1).
- A swap control exchanges origin and destination. It is keyboard-operable and has an accessible label.
- `date` uses the browser date picker, constrained to today or later in Asia/Dhaka. Past dates are blocked in the UI **and** rejected by the API.
- The submit button enters a loading state and prevents a second submission.
- On success, push `/trips?origin=…&destination=…&date=…&page=1`.

#### Signed-in passenger dashboard

The same route, with the search panel plus a compact personal section above it:

| Block | Content | Source |
|---|---|---|
| Next journey | Earliest `confirmed` booking with a future departure: route, date/time, seats, booking reference, "View booking", "View ticket" | `GET /bookings?status=confirmed` |
| Awaiting payment | Up to one booking with `pending_payment` and an unexpired hold, with countdown and "Continue payment" | `GET /bookings?status=pending_payment` |
| Recent bookings | Last three bookings, any status, linking to P-07 | `GET /bookings` |
| Search | Same form as guest, prefilled with the last search in this session | Local state only |

If the list request fails, the search panel must still work. The personal section shows an inline error with "Retry" and never blocks search.

#### States

| State | Presentation |
|---|---|
| Loading | Static search panel; personal blocks show two card skeletons. No layout shift. |
| Empty (guest) | Search panel only; no fake "popular trips". |
| Empty (signed in) | Personal section: "No bookings yet. Your first trip starts with a search." Search remains primary. |
| Error (personal data) | Inline alert: "We could not load your bookings." + Retry + correlation ID in details. Search unaffected. |
| Success | Results page, or personal cards rendered with real data. |
| Validation error | Field-level messages; focus moves to the first invalid field. |

#### Responsive

- `xs–sm`: fields stacked; date and submit full width; personal cards in one column.
- `md`: two-column field grid; submit aligns with the second row.
- `lg+`: four-part single-row search bar; personal section above it uses a 2/3 + 1/3 split.

---

### 8.2 Search results (P-02)

**Route:** `/trips` · **Access:** public · **Scope:** Demo v0 · **Primary API:** `GET /trips`

#### Layout

```text
Header
Demo banner
┌──────────────────────────────────────────────────────────────┐
│ ← New search                                                  │
│ Dhaka → Chattogram · Sat, 19 Dec 2026        [ Edit search ] │
│ 6 trips found                                                 │
├──────────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Subarna Express · 701            ৳1,250 per seat         │ │
│ │ 07:40 → 13:10 · 5h 30m           42 seats left            │ │
│ │ [ View seats ]                                            │ │
│ └──────────────────────────────────────────────────────────┘ │
│ …                                                            │
├──────────────────────────────────────────────────────────────┤
│ Pagination: Previous  1 2 3  Next                             │
└──────────────────────────────────────────────────────────────┘
```

- The heading restates origin, destination, and the Bangladesh calendar date so the result set is unambiguous.
- Result count comes from `meta.total`; it is announced through a polite live region after loading.
- Order is whatever the API returns (departure, then id). The UI does not offer an unsupported sort control.
- Each card shows only server-provided fields: train name and number, route, `departureAt`, `arrivalAt`, `farePaisa` formatted as BDT, `seatsRemaining`, and `soldOut`.
- Duration is derived from the two timestamps for display only. It is labelled as duration, not stored as a business value.
- A sold-out trip remains visible with a "Sold out" chip and a disabled primary action. The card still opens P-03 so the passenger can inspect the trip; the seat page explains that no seats remain.
- The whole card is not a link if it contains a button. The title and a dedicated "View seats" link are the targets.

#### Filters and URL state

Only the API-supported search parameters are exposed: `origin`, `destination`, `date`, `page`, `pageSize`. No price, train, class, or departure-time filters are shown, because the contract supports none. "Edit search" reveals the same three fields inline; applying them resets to page 1.

#### States

| State | Presentation |
|---|---|
| Loading | Three result-card skeletons with the search summary visible. `aria-busy="true"` on the list. |
| Empty | "No trips match this search." Suggest changing the date or checking the city spelling; keep the search form open. No error styling. |
| Error (`422`) | Return to the search form with field errors. Unknown query parameters are not generated by the UI. |
| Error (`429`) | "Too many searches. Try again in N seconds." Countdown from `Retry-After`. |
| Error (network/500) | Full-width inline error with Retry; the last successful results may remain visible but are marked stale. |
| Success | Cards + result count + pagination. |
| Stale | If the passenger returns with browser Back, cached results render immediately and revalidate in the background. |

#### Responsive

- `xs`: one card per row; fare and availability stack below the route; pagination becomes Previous/Next with a page indicator.
- `sm`: one card per row with route and fare on opposite ends.
- `md`: two cards per row.
- `lg+`: three cards per row or a dense list; the search summary stays at the top.

---

### 8.3 Trip detail and seat selection (P-03)

**Route:** `/trips/[tripId]` · **Access:** public · **Scope:** Demo v0 · **Primary APIs:** `GET /trips/{tripId}`, `GET /trips/{tripId}/seats`

#### Desktop composition

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Trip summary: Subarna Express 701 · Dhaka → Chattogram              │
│ Sat, 19 Dec 2026 · 07:40–13:10 · ৳1,250 per seat · 42 available       │
├───────────────────────────────────────────┬──────────────────────────┤
│ Seat map                                   │ Your selection           │
│ Legend: Available · Selected · Held ·      │ Seats: 12, 13            │
│         Booked                             │ 2 seats                 │
│                                            │ Fare shown per seat      │
│  1   2   3   4   5   6   7   8   9  10      │ Total calculated at      │
│ 11  12  13  14  15  16  17  18  19  20      │ reservation              │
│ …                                          │ [ Continue ]             │
│                                            │ Seats are not held yet.  │
│ Last updated 10:42:15 · [ Refresh ]        │                          │
└───────────────────────────────────────────┴──────────────────────────┘
```

#### Seat map rules

- Exactly 100 seats, numbered 1–100, no classes and no coach grouping (`DATABASE.md`, `PROJECT.md` §5.3). The grid is ordered by seat number, ten per row at `lg+`.
- Each seat is a button with three visual states plus selected:
  - **Available** — enabled.
  - **Selected** — enabled, toggles off, high-contrast outline and checkmark, never color alone.
  - **Held** — disabled, labelled "Held until 10:57"; the identity behind the hold is never shown.
  - **Booked** — disabled, labelled "Booked".
- The accessible name includes the seat number and state, for example "Seat 12, available" or "Seat 12, held until 10:57".
- Arrow keys move focus within the grid; Space/Enter toggles. A roving `tabindex` keeps one stop in the grid.
- Selected seats appear as removable chips in the summary, so a passenger can deselect without hunting the grid.
- No selection cap is imposed by the UI beyond the API's 100-seat maximum. If all 100 are selected, the action remains enabled and the server validates.
- The page states plainly: **"Selecting a seat does not reserve it. Seats are held only after you continue and the booking is created."**
- `generatedAt` is displayed as "Last updated". A manual refresh is always available; the page also refreshes on window focus and every 30 seconds while visible (`[ASSUMPTION]`). Polling stops when the tab is hidden.
- If a refresh changes a selected seat to held or booked, that seat is removed from the selection and an inline warning names it. Remaining selections are kept.
- The price is shown as fare per seat. The page **does not multiply** to show a total; the total is server-computed at booking (`FR-BK-03`, `AGENTS.md` §6).

#### Continue behavior

- If signed out: `Continue` goes to `/login?next=/trips/{tripId}`. Seat numbers are kept for the session only; no passenger names are stored client-side (`[ASSUMPTION]`). After login, the passenger returns to the trip page with still-available seats preselected.
- If signed in: `Continue` goes to `/checkout/{tripId}` with the selected seat numbers. The checkout page re-reads the seat map before submission.
- If `soldOut` is true or no seat remains available, the primary action is disabled and the page explains that the trip is sold out.

#### States

| State | Presentation |
|---|---|
| Loading | Trip header skeleton + seat-grid skeleton of 100 neutral tiles. Summary card skeleton. |
| Empty | A published trip always has 100 seats; if the seat array is unexpectedly empty, show a data error with Retry, not a "no seats" fiction. |
| Sold out | All seats disabled; a prominent "Sold out" notice replaces Continue. |
| Error `404` | The shared not-found page. Draft, past, or cancelled trips are indistinguishable from missing (`API.md` §7.2). |
| Error (network) | Header may remain; seat panel shows inline error with Retry and keeps the last snapshot labelled stale. |
| Conflict at booking | Handled on P-04; on return to P-03 the seat map is refreshed and the conflicting seat is named. |
| Success | Seat toggles update the summary immediately; no toast for each click. |

#### Responsive

- `xs–sm`: trip header condensed; seat grid 5 per row with 44×44 px targets; summary becomes a sticky bottom bar showing "2 seats · Continue" that expands into a sheet for details.
- `md`: 8 seats per row; summary card above the grid if vertical space is tight.
- `lg+`: 10 seats per row; right-hand sticky summary column.

---

### 8.4 Checkout and review (P-04)

**Route:** `/checkout/[tripId]` · **Access:** authenticated passenger · **Scope:** Demo v0 · **Primary API:** `POST /bookings`

#### Flow

1. **Guard** — no session → `/login?next=…`. A staff or admin session is not a passenger session: the page explains that bookings are made from a passenger account and offers sign-out, not a role switch.
2. **Revalidate** — fetch trip and seat map; drop seats no longer available; if none remain, return to P-03 with an explanation.
3. **Details** — one name field per selected seat, plus lead email.
4. **Review** — route, date, seats, per-seat fare, and the statement that the server calculates the final total.
5. **Reserve** — `POST /bookings`. On success, go to P-05 with the booking and hold expiry.

#### Layout

```text
Checkout shell: wordmark · Sandbox badge · Help
Step 1 Seats  ✓   Step 2 Details  ●   Step 3 Payment  ○

┌──────────────────────────────────────────┬───────────────────────────┐
│ Passenger details                        │ Order summary             │
│ Seat 12  [ Full name                  ]  │ Dhaka → Chattogram        │
│ Seat 13  [ Full name                  ]  │ Sat, 19 Dec · 07:40       │
│                                          │ Seats 12, 13              │
│ Lead email [ passenger@example.com    ]  │ ৳1,250 per seat           │
│                                          │ Total calculated by the   │
│ [ Reserve seats and continue ]           │ server at reservation     │
│                                          │                           │
│ Seats are not held until you continue.   │                           │
└──────────────────────────────────────────┴───────────────────────────┘
```

- Names are per seat and map exactly to `passengers[].seatNumber`. The form prevents duplicate or missing names before submission.
- Lead email is prefilled from `/me` and editable. It is the address used for the confirmation email in Demo v1.
- No phone, NID, address, or payment field is collected. No client-supplied price, role, ownership, or seat status exists in the request.
- The final-sale policy is **not** acknowledged here. The explicit `acceptedFinalSalePolicy` checkbox belongs to P-05, where the contract requires it.
- "Reserve seats and continue" is disabled while the request is in flight and shows a spinner plus "Reserving…". A second click cannot create a second booking.
- If the request succeeds, the button area becomes a success handoff: "Seats held until 10:57. Continue to payment." The countdown is based on `holdExpiresAt` from the response.

#### Conflict and error handling

| Response | UI behavior |
|---|---|
| `409 SEAT_UNAVAILABLE` | Return to the seat map with a banner naming the lost seats. Preserve entered names for seats that remain selected. |
| `409 SOLD_OUT` | Show sold-out state on P-03; do not keep the checkout form open. |
| `401 UNAUTHENTICATED` | Preserve non-sensitive form state, redirect to login, then return. |
| `403 FORBIDDEN` | Explain that only a passenger account can book. No role switch. |
| `404 NOT_FOUND` | Shared not-found page. |
| `422 VALIDATION_FAILED` | Map `details[].field` to the matching name input or lead email; focus the first error. |
| `429 RATE_LIMITED` | Disable submit for `Retry-After` seconds with a visible countdown. |
| `500` / network | Inline error above the action with Retry and the correlation ID. Form values are kept. |

#### States

| State | Presentation |
|---|---|
| Loading | Checkout skeleton with the summary card; no editable fields until the seat map is verified. |
| Empty | If no seats were passed, redirect to P-03 with "Choose at least one seat." |
| Error | Inline, field-level, or full-page depending on scope, as above. |
| Success | Booking created → P-05; the summary shows the server `totalPaisa` for the first time. |
| Hold expires while typing | A non-blocking warning appears at `expiresAt − 2 min`; on submit the API returns `409 HOLD_EXPIRED` and the UI offers "Start a new booking". |

#### Responsive

- `xs–sm`: single column; summary collapses into an accordion above the form and stays expanded for review; the primary action sticks above the safe area.
- `md`: form and summary stacked, summary first.
- `lg+`: 8-column form + 4-column sticky summary.

---

### 8.5 Payment handoff and return (P-05, P-06)

#### P-05 — `/bookings/[bookingId]/payment`

**Access:** booking owner · **Scope:** Demo v0 · **Primary API:** `POST /bookings/{bookingId}/payment-sessions`

```text
Checkout shell · Sandbox badge
┌──────────────────────────────────────────────────────────────┐
│ Complete payment                                09:42 left    │
│ Booking RX-… · 2 seats · ৳2,500                               │
│                                                              │
│ [ ] I understand this is a final sale and this demo ticket   │
│     is not valid for travel.                                 │
│                                                              │
│ [ Continue to SSLCommerz sandbox ]                            │
│ You will leave RailwayX. No card details are entered here.   │
└──────────────────────────────────────────────────────────────┘
```

- The countdown uses `holdExpiresAt` and stops at zero. At zero the payment action is disabled and the page states the hold expired; it re-reads the booking to get the authoritative state.
- The checkbox is the explicit final-sale acknowledgement (`FR-BK-09`). The action stays disabled until it is checked.
- The button calls `POST …/payment-sessions` with `acceptedFinalSalePolicy: true`. Both `201` (new session) and `200` (reused session) lead to a full-page redirect to `data.redirectUrl`.
- No payment method selector, card field, wallet number, or amount input exists. Method choice happens on the hosted PSP page and is not part of our UI.
- `409 HOLD_EXPIRED` → expired state with "Start a new booking". `409 INVALID_STATE` → booking is no longer payable; explain the current status. `502/503` → stay on the page, keep the hold countdown, offer Retry; never show a payment as started.
- The page warns that leaving the sandbox flow does not cancel the booking; it expires automatically.

#### P-06 — `/payments/return`

**Access:** public · **Scope:** Demo v0 · **Primary API:** `GET /bookings/{bookingId}`

```text
┌──────────────────────────────────────────────────────────────┐
│ Checking your payment…                                       │
│ We are waiting for the payment provider's confirmation.      │
│ This can take a few seconds.                                  │
│                                                              │
│ [ Refresh status ]                                            │
└──────────────────────────────────────────────────────────────┘
```

- The handler reads only the booking identifier needed for `GET /bookings/{bookingId}`. It **ignores** any status, amount, or success parameter in the URL.
- It never renders "Paid" from the redirect. It renders the server's `status`.
- If the session is missing or expired, redirect to sign-in with the return path; do not reveal whether the booking exists. After sign-in, read the booking state from the server.
- While `pending_payment` and the hold is active, show a calm waiting state with a manual refresh and a bounded automatic poll every 5 seconds for 90 seconds (`[ASSUMPTION]`). Polling stops when the tab is hidden or the state changes.
- Outcomes:

| Server status | Screen |
|---|---|
| `confirmed` | Success: "Booking confirmed" + booking reference + seats + the exact **DEMO – NOT VALID FOR TRAVEL** marker + "View ticket". Confetti is optional and must respect reduced motion; no sound. |
| `pending_payment` | Waiting state, still unpaid. "If you completed payment, it may take a moment." |
| `paid_after_expiry` | Warning: "Payment received after the hold expired. Your booking is under review." No ticket. Explain that no automatic refund occurs (`FR-PY-09`). |
| `payment_failed` | Error: payment failed; no seats are held. "Start a new booking." |
| `expired` | Hold expired; no payment taken by this booking. "Start a new booking." |
| `cancelled_by_admin` | Trip cancelled; the operator will review the refund. No ticket. |
| `404` | Shared not-found page; never reveal another passenger's booking. |
| Network error | "We could not check the payment." Retry; do not guess. |

#### Responsive

Both pages are single-column at every breakpoint, max 560 px, centered. The countdown is sticky to the top of the content on `xs` so it remains visible without hiding the action.

---

### 8.6 Booking detail (P-07)

**Route:** `/bookings/[bookingId]` · **Access:** owner or admin · **Scope:** Demo v0 · **Primary APIs:** `GET /bookings/{bookingId}`, `GET /bookings/{bookingId}/payments` (v1)

#### Layout

```text
┌──────────────────────────────────────────────────────────────┐
│ Booking RX-7K2M9Q                    [ Confirmed ]           │
│ Dhaka → Chattogram · Sat, 19 Dec 2026 · 07:40                 │
│ Seats 12, 13 · 2 passengers · ৳2,500                          │
├──────────────────────────────────────────────────────────────┤
│ Status panel: what happened, what happens next               │
│ [ View ticket ]                                               │
├──────────────────────────────────────────────────────────────┤
│ Passengers: 12 — Name · 13 — Name                             │
│ Payment attempts (v1)                                         │
│ Reference and support                                         │
└──────────────────────────────────────────────────────────────┘
```

#### Status-aware actions

| Status | Primary action | Copy and constraints |
|---|---|---|
| `pending_payment`, hold active | **Continue payment** | Countdown visible. Secondary: "Start over" only after expiry. |
| `pending_payment`, hold passed | **Start a new booking** | Treat as expired; do not offer payment when `holdExpiresAt ≤ now`, even before the API state changes. |
| `confirmed` | **View ticket** | Ticket exists. No cancel control. |
| `payment_failed` | **Start a new booking** | Terminal; no retry on the same booking. |
| `expired` | **Start a new booking** | Seats released. |
| `cancelled_by_admin` | **Back to my bookings** | Explain operator cancellation and that a refund will be recorded. No self-service refund action. |
| `paid_after_expiry` | **Contact support** | Under review; no ticket; no automatic refund. |

- There is **no** passenger cancel, refund, reschedule, or seat-change control anywhere on this page (`FR-BK-11`, `C-05`).
- Payment attempts are read-only and, in Demo v0, hidden because the endpoint is v1.
- The raw API enum is never displayed; the localized chip label from §6.2 is.
- If an admin views the page, an "Admin view" chip appears and links to the admin booking page. Admin-only controls are never rendered for the owner.

#### States

| State | Presentation |
|---|---|
| Loading | Header and status-card skeletons; no action until state is known. |
| Empty | Not applicable: the page always has one booking or 404. |
| Error `404` | Shared not-found page; no distinction between missing and another passenger's booking. |
| Error (network/500) | Full-page message with Retry and correlation ID; cached data, if any, is marked stale. |
| Success | Status panel and the actions allowed by that state. |
| State changed while open | Re-fetch on focus and before any action; if the state changed, replace the actions and show a short notice. |

#### Responsive

Single column; max 880 px. Status and primary action appear first at every size. Passenger and payment sections become stacked definition lists on `xs`.

---

### 8.7 My bookings (P-08)

**Route:** `/bookings` · **Access:** passenger · **Scope:** Demo v0 · **Primary API:** `GET /bookings`

#### Layout

- Heading "My bookings" with a short line: "Tickets are available here after payment is confirmed."
- Status filter chips: All · Awaiting payment · Confirmed · Completed/other? Do **not** invent a "completed" state. Use All, `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancelled_by_admin`, `paid_after_expiry` mapped to passenger labels. The filter maps directly to the API `status` query.
- Rows/cards sorted newest first, showing route, departure, booking reference, seats, total, status chip, and one contextual action.
- Pagination from `meta`. Page size 10 on mobile, 20 on desktop.

No date-range or "upcoming/past" server filter is offered because the API has none. The UI may visually group loaded results by departure date, but it must not claim that grouping is server-filtered.

#### States

| State | Presentation |
|---|---|
| Loading | Five row skeletons. |
| Empty (no bookings) | "No bookings yet." + Search trips. |
| Empty (filtered) | "No bookings with this status." + Clear filter. |
| Error | Inline error + Retry; filters remain usable. |
| Success | Rows + count + pagination. |
| Partial data | If a page loads but one row's ticket lookup fails, the row still renders; only the ticket action is disabled. |

#### Responsive

- `xs–sm`: cards with route as the title, status chip top-right, action full width.
- `md`: two-column card grid.
- `lg+`: list rows with aligned columns and a right-hand action.

---

### 8.8 Digital ticket (P-09)

**Route:** `/bookings/[bookingId]/ticket` · **Access:** owner or admin · **Scope:** Demo v0 · **Primary API:** `GET /bookings/{bookingId}/ticket`

#### Ticket anatomy

```text
┌──────────────────────────────────────────────────────────────┐
│ DEMO – NOT VALID FOR TRAVEL        [ repeated in the body ]   │
│                                                              │
│ RailwayX · DEMO TICKET                                       │
│ Dhaka → Chattogram                                           │
│ Sat, 19 Dec 2026 · 07:40–13:10                               │
│                                                              │
│ Passenger 1  Name                  Seat 12                   │
│ Passenger 2  Name                  Seat 13                   │
│                                                              │
│ Booking RX-7K2M9Q                  ৳2,500 · BDT              │
│ Ticket code ······················                           │
│ [ QR image or "QR unavailable" ]                             │
│                                                              │
│ Issued 13 Dec 2026, 10:42 (Asia/Dhaka)                       │
│ This is a demonstration ticket. It cannot be used for travel.│
└──────────────────────────────────────────────────────────────┘
[ Print ]  [ Back to booking ]
```

- The marker is literal text, present twice: a top band and the body. It is not an image, pseudo-element, tooltip, or `aria-label` only.
- The ticket is displayed only for `confirmed` bookings. Pending, expired, failed, cancelled, and `paid_after_expiry` bookings have no ticket; the API returns `404 TICKET_NOT_AVAILABLE`. The booking page must not show a ticket link for those states.
- QR: the API permits `qrData` to be `null`. When present, render a scannable code. When absent, show a bordered "QR unavailable" block plus the ticket code so the page is still useful. Do not generate a fake QR from unrelated data.
- `upstreamTicketRef` is shown only if present, clearly labelled as an optional partner reference; it never replaces the RailwayX ticket code.
- The page is readable without color and at 200% zoom.
- **Print:** dedicated print stylesheet hides navigation, buttons, and footer chrome; keeps the marker, route, passengers, seats, code, and issue time; uses black on white; avoids background images. Browser print/save-as-PDF is the only export. A generated PDF file is not part of the approved contract.
- **Screen reader:** the marker is the first text in the main landmark, followed by route and passenger/seat pairs read as a list.
- No "Add to wallet", no barcode format promise, no real-travel language.

#### States

| State | Presentation |
|---|---|
| Loading | Ticket-shaped skeleton with the demo band visible as static text. |
| Not available (`404`) | Explain: "A ticket appears after payment is confirmed." Link back to the booking. Not the generic 404. |
| Error (network/500) | Ticket frame with an inline error and Retry; do not print a blank ticket. |
| Success | Full ticket with marker and print action. |
| Print | Chrome removed; one page where possible; marker never clipped. |

#### Responsive

- `xs`: full-width card, vertical passenger list, print button moved below the ticket.
- `md+`: centered 480–560 px card.
- The ticket never requires horizontal scrolling.

---

### 8.9 Authentication, account, and legal pages

| Page | Route | Scope | Key layout and states |
|---|---|---|---|
| Sign in (P-10) | `/login` | v0 | Centered card; email, password, submit, "Forgot password". Generic `401 INVALID_CREDENTIALS` copy that never confirms an account. `403 ACCOUNT_DISABLED` gets a distinct, non-revealing explanation and a support link. Loading disables submit; success returns to `next` or `/`. |
| Register (P-11) | `/register` | v1 | Name, email, password, optional language; CAPTCHA slot. `409 EMAIL_ALREADY_REGISTERED` is shown on email. Success leads to "Check your email" rather than a session. |
| Verify email (P-12) | `/verify-email` | v1 | Token from the link is consumed once. Valid → success + "Sign in". Invalid/expired → `400 INVALID_TOKEN` with "Request a new link". Never auto-retries the token. |
| Forgot password (P-13) | `/forgot-password` | v1 | Email + CAPTCHA. Always shows the same 202 confirmation, whether or not the address exists. |
| Reset password (P-14) | `/reset-password` | v1 | New password + confirmation; token invalid → request again. Success revokes every session (`C-20`) and sends the user to sign in with a notice. |
| Profile (P-15) | `/account` | v1 | Name, email (read-only), phone + verification state, language. Phone change warns that verification resets and opens the OTP flow. |
| Security (P-16) | `/account/security` | v1 | Change password with current + new password. Success signs the user out and explains why. No session list exists in the contract, so none is shown. |
| Terms (P-17) | `/legal/terms` | v0 | Demo independence, sandbox-only payment, final-sale policy, no passenger cancellation, refund method, and the exact demo marker. |
| Privacy (P-18) | `/legal/privacy` | v0 | What is stored (name, email, phone if provided, booking data), why, retention `[UNRESOLVED]`, and contact route `[UNRESOLVED]`. |

Auth pages use the public shell with no bottom navigation. Error summaries are announced and link to the invalid fields. Success is a page-level confirmation, not a toast that can be missed.

---

## 9. Staff experience

Staff screens are operational tools, not a passenger view with extra buttons. They use the staff shell (§4.4), one persistent sidebar, and a desktop-first density that still collapses to cards on mobile.

**What staff can do:** create and edit their own trips, publish/unpublish them, read manifests, request cancellation, and read their own audit entries.

**What staff cannot do anywhere:** create or amend a booking, cancel a booking directly, record a refund, manage users, see another staff member's trip, or execute a trip cancellation. No disabled-looking button for those actions exists; they are absent (`C-25`, `FR-ST-04`).

### 9.1 Staff dashboard (S-01)

**Route:** `/staff` · **Access:** staff · **Scope:** Demo v1 · **Primary API:** `GET /staff/trips`

```text
┌────────────┬───────────────────────────────────────────────────────┐
│ Staff nav  │ Good morning, Name              [ Staff ] [ Account ] │
│            │                                                       │
│ Overview ● │ ┌─────────────┬─────────────┬─────────────┐           │
│ Trips      │ │ Published   │ Drafts      │ Cancelled   │           │
│ Verify 🔒  │ │ 4           │ 2           │ 1           │           │
│ Activity   │ └─────────────┴─────────────┴─────────────┘           │
│            │                                                       │
│            │ Your trips                              [ New trip ]  │
│            │ ┌───────────────────────────────────────────────────┐ │
│            │ │ Subarna Express 701 · Dhaka → Chattogram          │ │
│            │ │ Sat 19 Dec 07:40 · Published · 42/100 available   │ │
│            │ │ Confirmed 38 · Pending 4 · ⚠ 1 paid after expiry  │ │
│            │ │ [ Manage ] [ Manifest ]                           │ │
│            │ └───────────────────────────────────────────────────┘ │
│            │ …                                                     │
└────────────┴───────────────────────────────────────────────────────┘
```

- The three counters are `meta.total` from `GET /staff/trips?status=published|draft|cancelled&pageSize=1`. They are never estimated from a partial list.
- The list shows only `ownerStaffId = actor`. There is no owner column and no "all trips" tab.
- Each row surfaces `bookingCounts`, including `paidAfterExpiry`, because it is already in the trip payload. A warning icon is paired with text, never color alone.
- "Verification" is visible but disabled with the tooltip "Not in this demo" and links to §11. It is not a working feature.
- Primary action: **New trip**. Secondary: Manage, Manifest.
- No revenue figure is shown here; staff reports do not exist in the contract.

| State | Presentation |
|---|---|
| Loading | Three counter skeletons + two trip-card skeletons. |
| Empty | "No trips yet. Create your first draft." + New trip. Counters show 0 only when the server returned 0. |
| Error | Inline alert at the top: "We could not load your trips." + Retry + correlation ID. New trip remains available only if the create route is known to work independently. |
| Success | Counters, trip cards, and status chips from real data. |
| Partial error | If one counter fails, that card shows "—" with Retry; other cards and the list stay usable. |

### 9.2 My trips (S-02)

**Route:** `/staff/trips` · **Access:** staff · **Scope:** Demo v1 · **Primary API:** `GET /staff/trips`

- Page title "My trips" with New trip.
- Status filter: All, Draft, Published, Cancelled. It maps to `status`.
- Desktop table columns: Trip (train + number), Route, Departure, Status, Seats available, Confirmed bookings, Actions.
- Row action menu: Manage, Manifest. No Edit inline, to avoid accidental changes.
- `pageSize` 20 on desktop, 10 on mobile; pagination uses `meta`.
- Mobile cards: status chip top-right, route as title, departure, availability, booking count, then actions.
- The empty state distinguishes "no trips at all" from "no trips with this status".
- On `404`, the shared not-found page. Staff never see another owner's trip in this list; a direct URL to one also returns 404 (§9.4).

### 9.3 Create trip (S-03)

**Route:** `/staff/trips/new` · **Access:** staff · **Scope:** Demo v1 · **Primary API:** `POST /staff/trips`

#### Form

| Group | Fields | Rules shown in UI |
|---|---|---|
| Train | Train name, train number | Required, 1–120 / 1–50 characters; train-number format is unresolved |
| Route | Origin, destination | Required, 1–100 characters each; must differ |
| Schedule | Departure, arrival | Required; arrival after departure; entered and displayed in Asia/Dhaka and stored as UTC |
| Fare | Fare per seat | Required; BDT amount converted exactly to integer paisa; no floating point; must be above zero |

- A two-column layout at `md+`; one column at `xs`.
- Date-time inputs use a local Asia/Dhaka picker and show the timezone explicitly. The payload sends UTC ISO-8601.
- Fare accepts a BDT decimal string and converts by string manipulation to paisa. It never uses `parseFloat` for the total. The helper shows "৳1,250.00 = 125000 paisa" as a read-only confirmation.
- Seats are **not** configured. Publication creates exactly 100 seats numbered 1–100. The form says so.
- Primary: **Save draft**. Secondary: Cancel. "Save and publish" is not atomic in the contract, so it is not offered as one button. After save, the user lands on S-04 and can publish.
- The owner is the signed-in staff member; no owner field is shown.

| State | Presentation |
|---|---|
| Loading | Form skeleton if any reference data is needed; fields disabled during submit only. |
| Validation | Inline messages; summary at the top; focus to the first invalid field. |
| Error `422` | Server `details[]` mapped to fields; unknown-field behavior is not exposed by the UI. |
| Error `401` | Session ended → sign-in with return path. |
| Error `403` | Explain that only staff can create trips. |
| Success | 201 → navigate to `/staff/trips/{id}` with a success banner: "Draft saved. Review it, then publish." |
| Network/500 | Keep all fields; inline Retry; do not navigate. |

Validation mirrors the API boundary but never replaces it. The form does not allow status, owner, seat count, or client-side timestamps to be supplied.

### 9.4 Manage trip (S-04)

**Route:** `/staff/trips/[tripId]` · **Access:** owning staff · **Scope:** Demo v1 · **Primary APIs:** `GET/PATCH /staff/trips/{tripId}`, `POST/DELETE /staff/trips/{tripId}/publication`, `POST /staff/trips/{tripId}/cancellation-requests`

#### Header

- Train name + number, route, departure, status chip, owner (self).
- Actions depend on state:
  - `draft`: **Publish**, **Edit**, **Request cancellation**.
  - `published`: **Unpublish**, **Edit**, **Manifest**, **Request cancellation**.
  - `cancelled`: no mutating action; Manifest remains readable.
- Every action has a text label; no icon-only destructive control.

#### Sections

1. **Trip details** — read view with an Edit mode using the same fields as S-03. Status and owner are read-only.
2. **Operations** — publication status, seat counts, booking counts, manifest link, cancellation request state.
3. **Ownership** — "Owned by you". Admin reassignment is the only way ownership changes; staff cannot transfer.
4. **Activity** — "View my activity" link filtered to this trip, not an embedded audit dump.

#### Edit rules

- `PATCH` sends only changed fields. Empty submissions are impossible from the UI.
- If the trip is published and has confirmed bookings, the current contract returns `409 INVALID_STATE` (assumption pending `UD-08`). The UI shows: "This trip has confirmed bookings and cannot be edited here. Contact an administrator." It does not offer a workaround.
- A cancelled trip cannot be edited. The edit action is absent.
- Existing booking totals are never recalculated or re-rendered from edited fare values. The server remains authoritative.

#### Publish

`POST /staff/trips/{tripId}/publication` with no body. Before calling, the page shows a checklist derived from server-validatable facts:

- departure is in the future,
- fare is above zero,
- origin and destination differ,
- all trip fields are present,
- publishing will create 100 seats (1–100).

The checklist is explanatory, not a guarantee. The server decides.

- Publishing an already published trip is idempotent; the response is `200` and the UI simply refreshes.
- `422` → map validation errors to the relevant field/section.
- `409 INVALID_STATE` → explain that a cancelled trip cannot be published.
- Success: status chip becomes Published; a banner says "Published. The trip is now searchable." Search indexing is not modeled separately, so do not promise a delay.

#### Unpublish

`DELETE /staff/trips/{tripId}/publication` → the trip returns to draft. A confirmation dialog explains that it will disappear from passenger search. The UI does **not** claim what happens to existing bookings; if the server rejects with `409`, show that message. Success updates the status and removes the Manifest action if the contract no longer permits it.

#### Request cancellation

- Opens a modal: optional reason (≤500 characters), a plain-language consequence summary, and "Send request".
- The copy is exact about authority: **"This sends a request to an administrator. It does not cancel the trip."**
- `202` returns the request record. Show a persistent "Cancellation requested" banner with the request time and reason.
- Repeating while pending is idempotent: the same request is returned with `202`. The UI disables the action while pending.
- `409 INVALID_STATE` (already cancelled) → refresh and explain.
- Staff cannot approve, execute, or reverse the request. No control suggests otherwise.

#### States

| State | Presentation |
|---|---|
| Loading | Header + section skeletons; actions disabled until state is known. |
| Not found / not owner (`404`) | Shared not-found page with no trip data. Never 403 for another owner (`FR-ST-03`). |
| Read-only | Cancelled trips render all sections but no mutating actions. |
| Action success | Status chip and sections update from the response; toast + inline confirmation. |
| Action error `409` | Field/section-level explanation of the current state; refresh action. |
| Network/500 | Keep the current view; inline Retry; do not optimistically change status. |

#### Responsive

- `xs–sm`: sections stack; header actions become a single "Actions" menu with labelled items. Destructive items are separated and require confirmation.
- `md+`: two-column details + operations; header actions inline.

### 9.5 Manifest (S-05)

**Route:** `/staff/trips/[tripId]/manifest` · **Access:** owning staff · **Scope:** Demo v1 · **Primary API:** `GET /staff/trips/{tripId}/manifest`

```text
Subarna Express 701 · Dhaka → Chattogram · Sat 19 Dec 07:40
Generated 10:42 · 38 confirmed · 42 available · 4 held · 16 booked? 
[ Filter seat or name ]                         [ Back to trip ]

Seat  Passenger        Booking      Booking status   Payment status
 1    A. Rahman        RX-7K2M9Q    Confirmed        Succeeded
 2    —               —            —                —
 3    S. Akter         RX-8P1L2C    Pending payment  Initiated
…
```

- Shows all 100 seats, ordered by seat number, with `seatNumber`, `seatStatus`, `passengerName`, `bookingReference`, `bookingStatus`, and `paymentStatus`.
- Header totals come from the response and must reconcile with the rows: total 100, confirmed bookings, booked/held/available seats.
- A client-side filter matches seat number, passenger name, or booking reference across the loaded 100 rows. It is clearly labelled "Filter this manifest", not a server search.
- No pagination and no export control; the API leaves both unresolved (`FR-ST-02`). Browser print is not advertised as a product export.
- Passenger PII is limited to the name already returned. No email, phone, or payment credential is displayed.
- A held seat shows the hold state but not an identity unless the server supplies `passengerName`; null renders as "—".
- Empty booking cells are not clickable. There is no "create booking" action (`C-25`).
- Mobile: card per seat with labeled values; a "Booked only" toggle filters client-side. The 100-row list is virtualized only if needed for performance; no pagination is invented.

| State | Presentation |
|---|---|
| Loading | Table header + 10 row skeletons; totals skeleton. |
| Success | Full manifest + reconciliation totals. |
| Empty (no bookings) | All 100 seats render as available; a banner says "No seats are booked yet." This is not a blank page. |
| Error `404` | Another owner's manifest is indistinguishable from missing. Shared 404. |
| Error (network) | Inline error + Retry; keep the trip header. |
| Data mismatch | If totals and rows disagree, show a warning "Manifest totals need review" and the correlation ID; do not silently pick one. |

### 9.6 My activity (S-07)

**Route:** `/staff/audit` · **Access:** staff · **Scope:** Demo v1 · **Primary API:** `GET /audit-entries`

- Table: time, action, target type, target, outcome, correlation ID (secondary).
- Filters: action, target type, target id, from, to, page.
- The `actorId` filter is **not shown**. The API forces staff queries to self; exposing a disabled filter would be misleading.
- Read-only. No create, edit, delete, or export action.
- Empty: "No activity in this range."
- Error: inline retry. A missing target still renders the stored target id rather than resolving data the staff cannot access.

### 9.7 Staff permission boundaries in the UI

| Surface | Allowed | Absent by design |
|---|---|---|
| Trips | Create own, edit own, publish/unpublish own | View or edit another owner's trip; create on behalf of another owner |
| Manifest | Read own trip's 100 rows | Booking creation/amendment, passenger contact details |
| Cancellation | Request only | Approve, execute, reverse |
| Users | none | List, create, deactivate, change role |
| Refunds | none | Create, approve, record |
| Audit | Own entries only | Actor filter, all-staff view, mutation |

A 403 from the API is rendered as a permission explanation, not a crash. A 404 is rendered as not-found; the UI never upgrades it to "you do not own this", which would leak existence.

---

## 10. Admin experience

Admin screens use the admin shell (§4.5), grouped navigation, and denser tables. Admin is the only role that can execute trip cancellation, reassign ownership, manage users, record refunds, and read all audit entries.

Admin is **not** a super-powered booking editor: there is no endpoint to create, amend, or cancel an individual booking, no endpoint to delete a trip or user, and no PSP refund call. The UI exposes none of those.

### 10.1 Admin dashboard (A-01)

**Route:** `/admin` · **Access:** admin · **Scope:** Demo v1 · **Primary APIs:** several list endpoints with `pageSize=1` to read `meta.total`

```text
┌──────────────┬─────────────────────────────────────────────────────────┐
│ Admin nav    │ Admin · Demo environment              [ Admin ] [Account]│
│              │                                                         │
│ Overview  ●  │ Needs attention                                        │
│ Exceptions 3 │ ┌──────────────────┬──────────────────┬───────────────┐ │
│ Inventory    │ │ Paid after expiry│ Mismatch flagged │ Pending refunds│ │
│ Trips        │ │ 1                │ 2                │ 5             │ │
│ Cancellations│ └──────────────────┴──────────────────┴───────────────┘ │
│ Customers    │                                                         │
│ Users        │ Pending cancellation requests           [ View all ]   │
│ Money        │ ┌─────────────────────────────────────────────────────┐ │
│ Bookings     │ │ Trip 1234 · requested by Name · 2h ago              │ │
│ Payments     │ └─────────────────────────────────────────────────────┘ │
│ Refunds      │                                                         │
│ Insight      │ Shortcuts: All trips · All bookings · Audit log         │
│ Reports      │                                                         │
│ Audit        │                                                         │
└──────────────┴─────────────────────────────────────────────────────────┘
```

- Counters are real `meta.total` values from:
  - `GET /admin/bookings?status=paid_after_expiry&pageSize=1`
  - `GET /payments?status=mismatch_flagged&pageSize=1`
  - `GET /admin/refunds?status=pending&pageSize=1`
  - `GET /admin/trip-cancellation-requests?status=pending&pageSize=1`
- No revenue or booking total is shown unless it comes from a defined source. The report page is the place for totals.
- Each counter links to its filtered list. Zero is shown as `0`, not hidden.
- If one counter fails, its card shows "—" plus Retry; the rest remain.
- The demo environment badge is always visible in the top bar.
- No bulk actions are offered; no bulk endpoint exists.

| State | Presentation |
|---|---|
| Loading | Counter skeletons and one list skeleton. |
| Empty | "Nothing needs attention." Counters that are genuinely zero show 0. |
| Error | Per-card error, not a full dashboard failure. |
| Success | Counters + pending request preview list. |

### 10.2 Users (A-02), user detail (A-03), create staff (A-04)

#### A-02 — `/admin/users`

- Filters: role, status, `q` (name or email contains), page.
- Table: name, email, role, status, email/phone verification, created, action.
- Status chip uses text + icon; deactivated rows are visually muted but still readable.
- Primary action: **Create staff**. Passenger accounts cannot be created by an admin through the UI; public registration is the only passenger path.
- No export, bulk deactivate, or password display.
- Empty: "No users match these filters." Error: inline Retry.
- Mobile: cards; email wraps at `break-all`; actions in a menu.

#### A-03 — `/admin/users/[userId]`

- Identity: name, email (read-only), role, status, verification badges, created/updated.
- Editable: name, phone, role, status. The role editor is marked as an assumption pending Product confirmation (§21); the UI does not present it as settled policy.
- **Deactivate** confirmation explains immediate effect and that sessions are blocked. Self-deactivation and removing the last active admin are rejected by the API with `409`; show the server message, do not pre-compute a fragile client rule.
- Role change warns that it takes effect on the next request and is audited.
- No password reset on behalf of the user in this contract. Send the user to the normal reset flow instead of inventing an admin reset.
- Success: updated record + toast. Error: field-level for `422`, inline for `409`, full-page for `404`.
- Every mutation is audited; the page links to the audit log filtered by this target.

#### A-04 — `/admin/staff/new`

- Fields: name, email, initial password.
- The form warns that the initial password must be communicated securely and changed by the staff member. There is no invite-email endpoint in the contract; an invite flow is unresolved.
- Password is never revealed after submission and never logged.
- `409 EMAIL_ALREADY_REGISTERED` → email field error.
- Success: 201 → user detail with "Staff account created."
- Mobile: single column, autocomplete attributes for name/email/new-password.

### 10.3 Trips (A-05) and trip detail (A-06)

#### A-05 — `/admin/trips`

- Filters: status, owner staff, from/to departure date, `q` (train name/number).
- Table: train, route, departure, owner, status, seats available, booking counts, actions.
- Admin sees drafts and cancelled trips. A passenger does not.
- No create-trip action; trip creation belongs to staff (`API.md` §11.2). Admin can edit, publish, unpublish, cancel, and reassign.
- Empty and error states are explicit; owner filter uses an active-staff lookup, not free-typed ObjectIds.

#### A-06 — `/admin/trips/[tripId]`

- Header: status, owner, route, departure, demo badge in shell.
- Actions: Edit, Publish/Unpublish, Assign owner, Cancel trip, View manifest? The admin contract has no manifest endpoint; admin reads bookings through `/admin/bookings?tripId=`. Do not link to a staff-only manifest. Provide "View bookings for this trip" instead.
- Edit uses the same fields as staff. Status and owner are not writable through `PATCH`; owner uses the assignment endpoint.
- **Assign owner** modal: search active staff (`GET /admin/users?role=staff&status=active&q=…`), select one, confirm. Current owner is disabled. `409` if unchanged; `422` if target is not active staff.
- **Cancel trip** is the highest-risk action in the product:
  - A review screen lists what will happen in plain language: trip cancelled; confirmed bookings cancelled and pending refund records created; pending bookings expired; passengers emailed; no automatic PSP refund.
  - It shows counts from `bookingCounts` before confirmation.
  - A reason (≤500 characters) is optional.
  - Confirmation requires an explicit checkbox and typing the train number or trip reference (`[ASSUMPTION]` UI safeguard, not a business rule).
  - On `200`, show the result summary (confirmed cancelled, refunds created, pending expired, passengers notified). This is the idempotent result; repeating returns the same.
  - On `404`, shared not-found page. On network error, do not claim cancellation succeeded; refresh state.
- Cancelled trips render read-only. No delete control.

### 10.4 Bookings (A-07) and booking detail (A-08)

#### A-07 — `/admin/bookings`

- Filters: status, trip, passenger id, from/to, `q` (booking reference exact), page.
- Table: reference, passenger, trip, departure, seats, total, status, created, action.
- Passenger ids are not typed by hand in normal use; the filter is populated from a selected user or a link from another screen.
- PII is limited to what the API returns. Access logging and retention are unresolved; the page shows no export or bulk download.
- Empty/error states inline. A `422` filter error returns to the filter controls with field messages.

#### A-08 — `/admin/bookings/[bookingId]`

- Full booking: reference, status, passenger account, trip, seats, passengers, total, timestamps, hold expiry, cancellation time, ticket summary.
- Payment attempts from `GET /bookings/{bookingId}/payments`.
- Admin-only panels:
  - **Paid after expiry review** when status is `paid_after_expiry`: explanation, no ticket, link to record a `system_failure` refund.
  - **Record refund** only when a valid unpaid/paid condition exists in the data; the form is never shown for states the API would reject.
  - **View ticket** when confirmed; admin may read the ticket.
- No "edit booking", "change seats", "cancel booking", or "mark as paid" control exists.
- Refund modal:
  - Reason code fixed to `system_failure` on this screen.
  - Payment selection from the booking's payment attempts.
  - Amount defaults to the full payment amount. The API currently accepts full amount only (assumption); no partial slider.
  - Refund method: original payment method or credit. Choosing credit requires an explicit passenger opt-in checkbox with recorded consent.
  - Note (≤1000 characters).
  - Confirmation states clearly: **"This records a refund in RailwayX. It does not call the payment provider."**
  - Success: 201 with `approved_and_recorded`; link to the audit entry.

### 10.5 Payments and reconciliation (A-09)

**Route:** `/admin/payments` · **Access:** admin · **Scope:** Demo v1 · **Primary API:** `GET /payments`

- Filters: status, trip, booking, from/to date, page.
- Table: created, booking reference, trip, provider/mode, amount, status, method, PSP transaction id (truncated with copy), updated.
- Read-only. No retry, capture, void, or refund action. Payment state changes only through the PSP callback (`API.md` §9).
- `mismatch_flagged` rows get a warning chip and a "Review booking" link.
- The `sandbox` mode is displayed on every row; a live value should be impossible because sandbox-only is enforced server-side.
- Empty: "No payments match these filters." Error: inline retry.
- Mobile: cards with amount and status first; the PSP id is hidden behind "Details".

### 10.6 Refunds (A-10) and cancellation requests (A-11)

#### A-10 — `/admin/refunds`

- Filters: status, reason code, booking, page.
- Table: created, booking, reason, amount, method, status, approver, recorded.
- Pending `operator_cancellation` rows have **Record refund**. Recorded rows have no action.
- Recording modal:
  - Amount is fixed to the pending record's full booking total; not editable.
  - Method: original method or credit; credit requires the passenger opt-in checkbox.
  - Note (≤1000 characters).
  - Copy: "This records the refund. No PSP refund is sent."
  - `409 INVALID_STATE` means it was already recorded; refresh and show the recorded record.
- `system_failure` records are created from the booking screen, not here. The list still shows them.
- No delete, edit, or reverse action.
- Empty: pending zero + recorded zero states are distinguished.

#### A-11 — `/admin/cancellation-requests`

- Filters: status (`pending|executed`), trip, page.
- Table: requested at, trip, requested by, reason, status, executed at.
- Primary row action: **Review trip**. It opens A-06 with the cancellation confirmation, because approval is expressed by executing the cancellation; there is no separate approve endpoint.
- No bulk approve, no reject endpoint. A request cannot be "rejected" in the contract; do not invent a reject button.
- Empty: "No cancellation requests."
- Mobile: cards with the reason expandable.

### 10.7 Exceptions queue (A-12)

**Route:** `/admin/exceptions` · **Access:** admin · **Scope:** Demo v1 · **Primary APIs:** filtered booking, payment, and refund lists

Tabs, each mapped to a real query:

| Tab | Query | Action |
|---|---|---|
| Paid after expiry | `GET /admin/bookings?status=paid_after_expiry` | Review booking → record `system_failure` refund if appropriate |
| Payment mismatches | `GET /payments?status=mismatch_flagged` | Review booking and payment; no state mutation from this tab |
| Pending refunds | `GET /admin/refunds?status=pending` | Record refund |
| Pending cancellations | `GET /admin/trip-cancellation-requests?status=pending` | Review trip |

- Each tab has its own count from `meta.total`, loading, empty, and error state. A failure in one tab does not blank the others.
- No combined endpoint is invented; tabs issue separate requests.
- The page explains that `paid_after_expiry` never auto-refunds and requires a manual record (`FR-PY-09`, `EX-01`).
- Rows link to the exact resource; no inline destructive action.

### 10.8 Reports (A-13)

**Route:** `/admin/reports` · **Access:** admin · **Scope:** Demo v1 (should-have) · **Primary API:** `GET /admin/reports`

- Required date range `from`/`to` in Asia/Dhaka, optional trip filter.
- Results:
  - Booking counts by state.
  - Revenue: gross and refunded, integer paisa formatted as BDT.
  - Payment counts: succeeded, failed, abandoned, mismatch flagged.
  - Trip counts: published, cancelled.
  - Utilization table per trip with booked, available, and percent.
- No chart is required. If a chart is added, every value must be available as text/table and the chart must not imply a definition the API does not state.
- No CSV/PDF export; export is unresolved. A print stylesheet is acceptable only if it prints the same on-screen values.
- Empty: "No data in this range." Not an error.
- Error: inline retry; filter values remain.
- `422` for an invalid range: field errors and focus.
- Revenue definitions are unresolved; the page labels values exactly as the API names them and does not add "profit" or "net".

### 10.9 Audit log (A-14)

**Route:** `/admin/audit` · **Access:** admin · **Scope:** Demo v1 · **Primary API:** `GET /audit-entries`

- Filters: actor, action, target type, target id, from/to, page.
- Table: time, actor + role, action, target, outcome, correlation ID.
- Row opens a read-only drawer with all returned fields and a copyable correlation ID.
- Append-only: no edit, delete, or export.
- Empty and error states are explicit. A `403` is a permission explanation; a `404` is not used to mask audit rows.
- Actor filter is a user picker backed by the users list; no raw ObjectId typing.
- Mobile: cards; the correlation ID is secondary and copyable.

---

## 11. Staff ticket verification (future, gated)

> **Scope warning.** Staff ticket verification / check-in is listed as a **future feature**, not Demo v0 or Demo v1 (`PROJECT.md` §5.3). The current API has **no verification operation**, no ticket-consumption state, and no check-in model in `DOMAIN.md`. This section is a design concept only. It must not ship behind a hidden route, a fake success screen, or a guessed endpoint.

### 11.1 What would be verified

A RailwayX demo ticket is not a travel document. The screen can only answer: "Does this ticket code belong to a confirmed demo booking, and is it for the trip I am checking?" It must never say "valid for travel".

The ticket acceptance model is unresolved (`UD-02`). Until it is approved, verification is **read-only**: no "mark as used", no seat release, no boarding state, and no mutation.

### 11.2 Page concept

**Proposed route:** `/staff/verify` · **Access:** staff, scope undecided · **Status:** disabled in the sidebar with "Not in this demo"

```text
┌────────────┬────────────────────────────────────────────────────────┐
│ Staff nav  │ Verify a ticket                    [ Not in demo ]     │
│            │                                                        │
│ Overview   │ This feature is not available in the demo.             │
│ Trips      │ Ticket verification needs an approved acceptance model  │
│ Verify 🔒  │ and a staff verification API.                           │
│ Activity   │                                                        │
│            │ ── Design preview (disabled) ─────────────────────────  │
│            │ Ticket code  [ RX-7K2M9Q            ]  [ Verify ]       │
│            │ or [ Scan QR ]                                          │
│            │                                                        │
│            │ Result area                                             │
└────────────┴────────────────────────────────────────────────────────┘
```

- In Demo v0/v1, the page is a **feature-flagged explanation**, not a working form. If the flag is off, `/staff/verify` renders "Not available" and no verification control.
- If and when a contract is approved, the page becomes a two-column desktop layout: entry/scan on the left, result on the right. On mobile it is a single column with the camera action first.
- Access scope is unresolved: should any staff member verify any trip, or only the owning staff member? The design cannot decide this. Default to the stricter "owning staff only" only if a decision confirms it.

### 11.3 Entry methods

| Method | Behavior | Constraints |
|---|---|---|
| **Ticket code** | Text input, uppercase-normalized for display, submit on Enter | Exact code match, rate-limited by the future API; no partial search |
| **QR scan** | Opens the device camera after an explicit user gesture; decodes locally, then sends the payload/code to the server | Camera permission denied → manual entry remains; no photo is uploaded or retained; HTTPS only |
| **Hardware scanner** | Acts as keyboard input into the code field | No special library; no assumption of a scanner model |

The screen never displays a list of all tickets, a passenger search, or a booking search. Verification requires a presented credential.

### 11.4 Result states (design only)

| Result | Visual | Copy | Next action |
|---|---|---|---|
| **Confirmed, correct trip, not previously verified** | Success panel, green accent + check icon | "Confirmed demo booking. DEMO – NOT VALID FOR TRAVEL." Show passenger name, seats, trip, departure, booking reference | "Verify another" |
| **Already verified** | Warning panel, amber | "This ticket was already verified at 09:14." Include operator if the future model records one | "Verify another" |
| **Wrong trip** | Danger panel | "This ticket is for a different trip." Show the ticket's trip name/time but no passenger contact data | "Verify another" |
| **Not found** | Neutral/danger | "No ticket matches this code." Do not reveal whether a code exists for another trip | Retry |
| **Cancelled trip/booking** | Danger | "This booking was cancelled. The ticket is not usable." | Retry |
| **Pending/expired/failed payment** | Danger | "No ticket has been issued for this booking." | Retry |
| **Paid after expiry** | Warning | "Payment is under review and no ticket has been issued." | Retry |
| **Network/error** | Inline error | "We could not verify this ticket." + correlation ID | Retry |

The demo marker appears in **every** result, including failure states, so a cropped success panel cannot imply real travel.

### 11.5 What must be decided before building

1. Scope: future feature or Demo v1? Who approved it?
2. Acceptance model: read-only verification or a check-in mutation? If mutation, what state, who can reverse it, and what happens offline?
3. Authorization: any staff or owning staff only? Cross-trip verification?
4. API: a staff-scoped verification operation, its request/response, rate limits, audit action, and error codes. **Do not implement against a guessed path.**
5. QR payload: `qrData` in the ticket schema may be `null`; the encoding and signing model are unresolved.
6. Offline behavior: not designed; no local cache of ticket validity.
7. PII: how much passenger data may appear on the verification result, and for how long.
8. Audit: is every verification attempt logged, including failures? Retention?

Until all eight are answered, the page stays disabled. A mock "verified" screen would violate the no-false-success rule.

### 11.6 Responsive and accessibility

- Mobile: camera permission is requested only after tapping "Scan QR"; manual code entry is always visible.
- Camera preview has a text alternative and a visible "Enter code instead" control.
- Result panels use text + icon + color, are announced with `role="status"` for success and `role="alert"` for failure, and move focus to the result heading.
- The screen is usable at 200% zoom and with a keyboard only. No timing-out result that disappears before it can be read.

---

## 12. Cross-cutting states and feedback

Every page must be designed in five states before it is considered complete: **loading, empty, error, success, and partial/stale**. A spinner alone is not a state design.

### 12.1 Feedback hierarchy

| Level | Use | Behavior |
|---|---|---|
| **Field** | One invalid input | Message below the field; `aria-describedby`; focus moves to the first invalid field on submit |
| **Inline / section** | One block failed, rest is usable | Alert inside the section, Retry, correlation ID in a details element |
| **Page** | The route cannot render | Full-page message with one clear action; shared 404/403/500 shells |
| **Toast** | Non-blocking success or background failure | Bottom or top corner, auto-dismiss after 5 s, pause on hover/focus, dismiss button, `role="status"` |
| **Dialog** | Destructive or irreversible action | Focus trap, Esc closes unless the action is in flight, explicit confirm label, no default destructive focus |
| **Banner** | Persistent condition (demo mode, pending cancellation, stale data) | Stays until resolved or dismissed if dismissible; never hides the demo marker |

Rules:

- Errors are never communicated by color alone.
- A toast never carries the only copy of an error or a required action.
- No empty catch, no silent failure: every failed request produces a visible, safe message.
- Correlation IDs are shown in a copyable "Details" area, not shouted in the main copy.

### 12.2 Loading

| Pattern | Use |
|---|---|
| **Skeleton** | First load of a page or card list with a known shape |
| **Inline spinner + label** | A button action; label changes to the verb ("Reserving…", "Publishing…") |
| **Progress text** | Multi-second payment/return wait; explain what is happening |
| **Background refresh** | Existing data stays visible with a subtle "Updating…" indicator; never blank the page |
| **Suspense boundary** | Route-level chunks; fallback matches the final layout to avoid shift |

- Skeletons mirror the final layout, including the demo banner and seat-grid shape.
- `aria-busy="true"` on the updating region; a polite live region announces completion.
- Reduced motion: no shimmer; use a static neutral block.
- Do not show a fake percentage. Do not delay content to make a spinner visible.
- Buttons disable during submit and re-enable on failure. Navigation is not blocked globally.

### 12.3 Empty

| Type | Copy pattern | Example |
|---|---|---|
| **First-use** | Explain the value + primary action | "No trips yet. Create your first draft." |
| **Filtered** | Say the filter caused it + clear action | "No bookings with this status." + Clear filter |
| **Search miss** | Suggest changing a field | "No trips match this search." + Edit search |
| **No attention needed** | Calm confirmation, not an error | "Nothing needs attention." |
| **Not applicable** | Do not render an empty block | A booking detail always has data or is 404 |

Empty states never show invented demo rows, lorem ipsum, or "coming soon" in place of a real empty list.

### 12.4 Errors

#### Global mapping

| HTTP / code | UI treatment | Message intent | Action |
|---|---|---|---|
| `400 BAD_REQUEST` | Inline or page | "The request could not be processed." | Retry only if the client can correct it |
| `400 INVALID_TOKEN` | Page | "This link is invalid or has expired." | Request a new link |
| `400 INVALID_OTP` | Field | "The code is incorrect or expired." | Re-enter / resend |
| `400 INVALID_CAPTCHA` | Field | "The challenge could not be verified." | Refresh challenge |
| `401 UNAUTHENTICATED` | Page/redirect | "Please sign in to continue." | Sign in, return to the same route |
| `401 INVALID_CREDENTIALS` | Form | Generic: "Email or password is incorrect." | Retry; never reveal account existence |
| `401 INVALID_SIGNATURE` | Never shown to a passenger | PSP-only failure | No UI |
| `403 FORBIDDEN` | Page | "You do not have access to this page." | Go to your own dashboard |
| `403 ACCOUNT_DISABLED` | Page | "This account is disabled." | Support route `[UNRESOLVED]` |
| `403 CSRF_ORIGIN_INVALID` | Inline | "This request could not be verified. Reload the page and try again." | Retry from the application |
| `404 NOT_FOUND` | Shared 404 | "We could not find that page." | Home / back |
| `404 TICKET_NOT_AVAILABLE` | Ticket-specific | "A ticket appears after payment is confirmed." | Back to booking |
| `409 SEAT_UNAVAILABLE` | Inline | "One or more seats are no longer available." | Refresh seat map, choose again |
| `409 SOLD_OUT` | Page state | "This trip is sold out." | Back to results |
| `409 HOLD_EXPIRED` | Page state | "Your seat hold expired." | Start a new booking |
| `409 INVALID_STATE` | Inline/dialog | Explain the current state, not the enum | Refresh; no blind retry |
| `409 EMAIL_ALREADY_REGISTERED` | Field | "An account already uses this email." | Sign in / reset |
| `422 VALIDATION_FAILED` | Field summary | "Some fields need attention." | Map `details[]` to fields |
| `429 RATE_LIMITED` | Inline/banner | "Too many attempts. Try again in N seconds." | Countdown from `Retry-After` |
| `500 INTERNAL_ERROR` | Page/inline | "Something went wrong on our side." | Retry + correlation ID |
| `502 PROVIDER_ERROR` | Inline | "The payment provider did not respond." | Retry; no false success |
| `503 SERVICE_UNAVAILABLE` | Inline | "This service is temporarily unavailable." | Retry-After; keep data |

- The web app maps `code`, not the HTTP status alone, to localized copy.
- Server `message` is safe but not the final UX copy; the UI may replace it with a better localized string while preserving the code.
- `404` is deliberately used for resources the actor may not see. The UI must not add "not yours" or a 403 hint (`SRS.md` §1.4).
- A `409` is a state explanation, not a validation error. Never tell the user to "fix a field" when the state changed.
- On repeated failure, offer the correlation ID and a support path. Do not loop retries automatically.

#### Error page shells

| Shell | Content |
|---|---|
| **404** | Short apology, Home, Search trips, My bookings (if signed in). No search bar if the route is deep in checkout. |
| **403** | "You do not have access", role-appropriate dashboard link, sign out. No resource details. |
| **500** | "Something went wrong", Retry, correlation ID, Home. Never a stack trace, route name, or environment value. |
| **Offline** | Persistent banner "You are offline" + Retry when connection returns; forms disable submit and preserve input. |

### 12.5 Success

| Moment | Feedback | Must include |
|---|---|---|
| Booking created | Page transition + inline confirmation | Booking reference, seats, hold expiry, "Continue to payment" |
| Payment confirmed | Success page/panel | "Confirmed", booking reference, seats, ticket link, demo marker |
| Payment pending | Waiting panel | "Waiting for confirmation", refresh, no success language |
| Payment after expiry | Warning panel | "Under review", no ticket, no refund promise |
| Trip published | Banner + status chip | "Published", search visibility statement |
| Trip unpublished | Banner + status chip | "Moved to draft" |
| Cancellation requested | Persistent banner | Request time, reason, "Waiting for admin" |
| Cancellation executed | Result summary | Counts, refund records created, notification result |
| Refund recorded | Toast + updated record | Status `approved_and_recorded`, audit link, "No PSP call" reminder |
| Profile/password change | Inline/page | Password change signs out and explains why |

Success is never an animated overlay that blocks the next action. Confetti, if used at all, is limited to payment confirmation, respects `prefers-reduced-motion`, and never obscures the ticket.

### 12.6 Page state matrix

| Surface | Loading | Empty | Error | Success |
|---|---|---|---|---|
| Home/search | Static form + personal skeletons | Search only / no bookings copy | Personal data inline error; search usable | Search results or personal cards |
| Results | 3 card skeletons | No-match copy + edit search | Inline retry / field errors | Cards + count + pagination |
| Trip + seats | Header + 100-seat skeleton | Data error if seat array missing | 404 / stale snapshot + retry | Seat map + selection summary |
| Checkout | Form skeleton after seat recheck | No seats → P-03 | Field/conflict/expiry/hold errors | Booking created → payment |
| Payment handoff | Button spinner | Not applicable | Provider/expiry/state inline | Redirect to PSP |
| Return | "Checking payment" | Not applicable | Network retry; never guesses | Confirmed / pending / failed states |
| Booking detail | Header + status skeleton | Not applicable | 404 or inline retry | Status panel + allowed action |
| My bookings | Row skeletons | No bookings / no filter match | Inline retry | Rows + pagination |
| Ticket | Ticket skeleton | Ticket not available copy | Inline retry | Ticket + print |
| Auth pages | Button spinner | Not applicable | Generic field/page errors | Redirect or check-email confirmation |
| Staff dashboard | Counter/card skeletons | No trips copy | Per-card retry | Counters + recent trips |
| Staff trip form | Form skeleton | Not applicable | Field errors | Draft saved / published |
| Staff manage | Section skeletons | Not applicable | 404 / 409 state copy | Updated status + banner |
| Manifest | Table skeletons | No bookings banner + 100 available seats | 404 / inline retry | 100 rows + reconciled totals |
| Admin dashboard | Counter skeletons | "Nothing needs attention" | Per-card retry | Counters + queue preview |
| Admin users/bookings/payments | Row skeletons | Filtered/no-data copy | Inline retry | Table + pagination |
| Admin trip cancellation | Confirm dialog busy | Not applicable | 404/network; never assume success | Result summary |
| Reports | Metric skeletons | "No data in this range" | Inline retry | Cards + utilization table |
| Audit | Row skeletons | No activity in range | Inline retry | Table + details drawer |
| Verification (future) | Scan/verify spinner | Not applicable | Not found / network / invalid | Read-only result + demo marker |

### 12.7 Destructive confirmations

Used for: unpublish, request cancellation, execute trip cancellation, deactivate user, role change, record refund, credit refund.

- Title names the object, not "Are you sure?".
- Body states the consequence and what does **not** happen.
- Confirm button repeats the verb: "Cancel this trip", "Record refund", "Unpublish trip".
- Destructive button is not the default focus.
- `Esc` closes; focus returns to the trigger.
- While in flight, the dialog cannot be dismissed by accident; show progress and keep the result.
- A server `409` replaces the dialog body with the state explanation; it does not close silently.

### 12.8 Stale data and polling

- Any screen that shows seat availability, hold expiry, booking status, or payment status revalidates on focus and before a mutating action.
- Seat map: refresh every 30 s while visible (`[ASSUMPTION]`).
- Payment return: poll every 5 s for up to 90 s (`[ASSUMPTION]`); then manual only.
- Never poll faster than the API rate limits allow. Stop when hidden, offline, or terminal.
- Stale data is labelled "Last updated …" and never presented as live.

### 12.9 Forms

- Labels above inputs; required fields marked in text, not only with `*`.
- Autocomplete tokens: `name`, `email`, `current-password`, `new-password`, `tel`.
- Server validation is authoritative; client validation only shortens the loop.
- Unknown-field rules are invisible to the user; the UI sends only documented fields.
- Submit is disabled only while in flight or while a required acknowledgement is unchecked, not merely because a field is empty (show errors on submit instead).
- On success, preserve no sensitive values in the form. On failure, preserve safe values.

---

## 13. Responsive layout specification

### 13.1 Principles

- Design at **360 px** first; every page must work at 320 px with no horizontal scroll except inside an explicitly labelled seat-grid or table container.
- Content order is the same at every size, even when the visual order changes. The DOM order is the accessible reading order.
- Touch targets are at least 44×44 px; adjacent targets have at least 8 px separation.
- Sticky elements never cover the focused input, the demo marker, or the primary action. Use `scroll-margin` and safe-area insets.
- Mobile bottom navigation is hidden in checkout, payment, ticket, and print views.

### 13.2 Shell behavior

| Breakpoint | Public / passenger | Staff | Admin |
|---|---|---|---|
| `xs–sm` | Header wordmark + account; bottom nav on P-01/P-02/P-07/P-08/P-15; drawer for secondary links | Top bar + menu button; sidebar drawer with focus trap | Top bar + menu; grouped drawer; breadcrumbs collapse to back link |
| `md` | Header links visible; bottom nav may remain | Sidebar still drawer; tables become cards | Drawer; tables become cards or compact tables |
| `lg` | Full header; bottom nav hidden | Persistent 240 px sidebar; tables | Persistent 264 px sidebar; denser tables |
| `xl` | Wider container; result grid 3 columns | Wider tables, more columns | Full density, sticky table headers |

### 13.3 Page composition

| Page | `xs` | `md` | `lg+` |
|---|---|---|---|
| Home/search | Stacked fields; personal cards | 2-column fields; 2-column cards | Single-row search; 2/3 + 1/3 personal split |
| Results | 1 card; Previous/Next | 2 cards | 3 cards or dense rows |
| Trip + seats | 5 seats/row; bottom summary sheet | 8 seats/row; summary above grid | 10 seats/row; right sticky summary |
| Checkout | 1 column; summary accordion; sticky action | Stacked, summary first | 8/4 form + sticky summary |
| Payment handoff | 1 column; countdown sticky top | 1 column, max 560 px | Same |
| Return | 1 column | 1 column | Same |
| Booking detail | Stacked; action first | 1 column, max 880 px | Same |
| My bookings | Cards | 2-column cards | Rows |
| Ticket | Full width; vertical | Centered 480–560 px | Same |
| Staff dashboard | Cards stacked | 3 counters + cards | Sidebar + counters + table |
| Staff trip form | 1 column | 2 columns | 2 columns, max 960 px |
| Staff manage | Stacked sections; action menu | 2 columns | Sidebar + 2 columns |
| Manifest | Cards with filter | Compact table | Full 100-row table, sticky header |
| Admin dashboard | Counters stacked | 2×2 counters | Sidebar + 4 counters + queue |
| Admin lists | Cards | Compact table | Full table with filters row |
| Admin trip cancel | Full-screen dialog | Modal | Modal, max 640 px |
| Reports | Cards stacked | 2-column metrics | Metrics row + utilization table |
| Audit | Cards | Compact table | Table + details drawer |

### 13.4 Tables

- `lg+`: real `<table>` with `<caption>`, sticky header, aligned numeric columns, sort only where the API supports it (no fake client sort across pages).
- `md`: either a compact table with fewer columns or cards; choose one per page and keep it consistent.
- `xs`: cards. Each card uses a definition-list pattern: label + value. Primary identity is the card title, status is top-right, actions are full-width at the bottom.
- Horizontal scroll is allowed only if the table is wrapped in a labelled, keyboard-scrollable container and the first column is sticky. Never on the page body.
- Numeric values are right-aligned in tables and use tabular figures.
- Empty/loading/error rows span the full table width and preserve the header where useful.

### 13.5 Seat map

- 5 columns at `xs`, 6 at `sm`, 8 at `md`, 10 at `lg+`.
- Seat cells are square, at least 40×40 px at `xs` and 44×44 px from `md`.
- Aisle gaps are visual only and never imply a class or coach.
- The legend wraps above the grid and remains visible while scrolling if it fits; otherwise it collapses into an info disclosure.
- The mobile summary bar shows count + Continue. Tapping it opens a sheet with seat chips and the "not held yet" statement.
- Zoom to 200% reflows to fewer columns; it never clips seat numbers.

### 13.6 Orientation and input

- Landscape phones: the seat summary becomes a side rail if width ≥ 640 px; otherwise the bottom sheet remains.
- Hover-only affordances are forbidden. Every hover state has a focus and active equivalent.
- Virtual keyboard must not cover the active field: scroll the field into view and use `visualViewport` handling where available.
- Date/time pickers are native where possible; custom pickers must be keyboard-operable and localized.

### 13.7 Print

- Ticket and report print styles are explicit.
- Ticket print: no header/sidebar/buttons, black on white, marker retained, one page if possible, QR at least 32 mm if present.
- Report print: title, date range, generated timestamp, all values visible as text; no chart-only data.
- Print never includes another passenger's data or admin navigation.

---

## 14. Accessibility

**Target:** WCAG 2.1 AA for core passenger flows (`NFR-11`; proposed). Admin and staff screens follow the same standard even where the requirement text names passenger flows.

### 14.1 Structure and navigation

- One `<h1>` per page; heading levels never skip.
- Landmarks: `header`, `nav`, `main`, `footer`; staff/admin sidebar is a labelled `nav`.
- Skip-to-content is the first focusable element on every page and becomes visible on focus.
- The current navigation item uses `aria-current="page"` plus a visual indicator.
- Breadcrumbs are a labelled navigation list; the last item is not a link.
- Page titles change on client-side navigation and include the page identity, not just "RailwayX".

### 14.2 Keyboard and focus

- Every action is reachable and operable by keyboard.
- Visible focus ring: at least 3:1 against the adjacent background, never removed without a replacement.
- Focus order follows visual order; no positive `tabindex`.
- Modals/drawers trap focus, set initial focus on the title or first safe control, close on `Esc` unless busy, and return focus to the trigger.
- Menus close on `Esc` and on outside click; arrow-key navigation is supported where a menu pattern is used.
- Sticky headers and bottom bars must not obscure the focused control (`scroll-padding` accounts for them).
- The seat selection uses a **roving tabindex**: one seat is tabbable, arrow keys move within the seat group, Space/Enter toggles. If full ARIA grid semantics are not implemented correctly, use a labelled group of buttons rather than a half-working `role="grid"`.
- No keyboard trap in the payment handoff; leaving by browser navigation remains possible.

### 14.3 Screen readers and announcements

- Loading regions use `aria-busy`; result counts and status changes use a polite live region.
- Errors use `role="alert"` or an alert region; field errors are linked with `aria-describedby` and `aria-invalid`.
- Status chips have text, not icon-only meaning. The icon is `aria-hidden`.
- The demo marker is the first readable text in the ticket main region.
- Seat buttons announce number and state: "Seat 12, available", "Seat 13, selected", "Seat 14, held until 10:57", "Seat 15, booked".
- The ticket passenger/seat pairs are a list, not a table without headers.
- Charts are supplemented by a table or text summary.
- Timing: countdowns announce only at meaningful thresholds, not every second. No content disappears on a timer.

### 14.4 Visual

- Text contrast ≥4.5:1; large text ≥3:1; UI boundaries and focus indicators ≥3:1.
- Status is never color-only: text + icon + color.
- The demo marker remains legible in forced-colors mode and print.
- Layout survives 200% text zoom and 320 px width without loss of content or function.
- No horizontal scrolling on the page body; allowed only inside a labelled seat-grid/table container.
- Motion: honor `prefers-reduced-motion`; no parallax, autoplay, or flashing. Confetti is optional and disabled under reduced motion.
- Hover-only information is duplicated on focus/click.

### 14.5 Forms and authentication

- Persistent visible labels; placeholders are examples, not labels.
- Required fields are indicated in text; errors are specific and adjacent.
- Password fields support password managers, paste, and a show/hide control with an accessible name.
- CAPTCHA has an accessible alternative or an audio option. If the provider cannot meet this, the flow fails `NFR-11` and needs a decision (`[UNRESOLVED]`).
- OTP inputs support paste of the full code and do not auto-submit on the last digit.
- Timeouts warn before session expiry where the session lifetime is known; otherwise a `401` redirects with a clear message and preserves safe state.

### 14.6 Bangla and screen readers

- `lang="bn"` on Bangla content and `lang="en"` on English content, including inline switches.
- Bangla line height and font metrics are tested at 200% zoom.
- Avoid fixed-height buttons and chips that clip Bangla glyphs.
- Screen-reader testing includes at least one Bangla screen reader/browser pair; the exact matrix is `[UNRESOLVED]` with `SRS-U-14`.
- Numerals and dates follow the chosen locale; if Bangla numerals are not approved, do not mix them inconsistently.

### 14.7 Verification

- Automated checks (axe or equivalent) on every page in the component test suite.
- Manual keyboard pass for search → seats → checkout → payment return → ticket.
- Manual screen-reader pass for the same flow.
- Manual check of the ticket in print and forced-colors.
- Accessibility defects are release blockers for the affected flow (`NFR-11`).

---

## 15. Language, content, and formatting

### 15.1 Languages

- English and Bangla are peers (`NFR-13`). Every passenger-facing string, including errors, empty states, and status labels, exists in both.
- The language toggle is visible in the header from Demo v1. Demo v0 may ship English only because Bangla UI is a v1 item (`PROJECT.md` §5.1), but no layout may be designed in a way that cannot accommodate Bangla later.
- The account's `preferredLanguage` seeds the choice; a logged-out choice is stored in a cookie/local preference. The exact locale-routing strategy (sub-path vs cookie) is `[UNRESOLVED]`.
- Staff and admin surfaces are localized too; the requirement text names the passenger UI, but mixed-language admin screens are a quality defect. If time-boxed, admin may ship English first, explicitly marked as a gap.
- Email and ticket localization are explicitly **not** MVP scope (`NFR-13`); the UI does not promise them.

### 15.2 Formatting

| Value | Display rule | Status |
|---|---|---|
| Money | Integer paisa on the wire; display as BDT. Exact symbol/spacing (`৳1,250` vs `BDT 1,250`) | `[UNRESOLVED]` |
| Date | Asia/Dhaka, unambiguous: `Sat, 19 Dec 2026` | Approved display timezone |
| Time | 24-hour `07:40`; timezone shown on checkout/ticket | Proposed |
| Duration | Derived from timestamps; `5h 30m` | Display-only |
| Phone | E.164 stored; display grouped, masked in admin lists where possible | Format `[UNRESOLVED]` |
| Booking reference | Displayed exactly as returned; never truncated in a copyable context | Format `[UNRESOLVED]` |
| Ticket code | Monospace, copyable, never wrapped mid-code | Encoding `[UNRESOLVED]` |
| Bangla numerals | Not approved; do not invent a mixed convention | `[UNRESOLVED]` |

- The client never converts money with floating point. Formatting is presentation only; all arithmetic is server-side.
- Dates and times are rendered from UTC ISO strings into Asia/Dhaka; the original UTC value is available in developer tools/debug views only.
- A date-only search uses the Asia/Dhaka calendar date, not the browser's local timezone.

### 15.3 Status vocabulary

- API enums are never shown raw. Use the labels in §6.2.
- `paid_after_expiry` passenger copy ("Payment under review") is an assumption; final wording needs approval (`EX-01`).
- `cancelled_by_admin` is "Cancelled by operator" for passengers and "Cancelled by admin" internally.
- "Hold" is explained as "reserved for you until…"; "expired" as "the hold ended".
- "Refund recorded" is not "money returned". The UI says the refund was recorded in RailwayX; it does not claim the PSP has paid it.

### 15.4 Voice and safety

- Sentence case, plain language, second person.
- No "official", "Bangladesh Railway", "valid ticket", "boarding pass", or "confirmed with the railway".
- The independent-platform disclaimer appears in the footer and Terms.
- The exact marker **DEMO – NOT VALID FOR TRAVEL** (en dash) is never altered, translated, truncated, or hidden. The English marker is a fixed legal string; Bangla explanatory copy may sit beside it, not replace it.
- Error copy says what happened and what to do next; it never blames the user or exposes internals.
- Empty copy is calm and actionable; no jokes about missing data.
- Payment copy distinguishes "sandbox payment" from real money on every handoff and confirmation.

### 15.5 Required legal content

Terms (P-17) must cover:

- independent demo platform, not affiliated with Bangladesh Railway;
- no real money, sandbox payments only;
- every ticket invalid for travel;
- final-sale acknowledgement;
- no passenger-initiated cancellation or refund;
- operator-cancellation refund method and manual recording;
- `paid_after_expiry` review with no automatic refund;
- limitation of liability and governing law `[UNRESOLVED]`;
- legal review before launch (`NFR-16`).

Privacy (P-18) must cover data collected, purpose, retention `[UNRESOLVED]`, access, and contact `[UNRESOLVED]`. It must not promise deletion mechanics that do not exist.

---

## 16. Security and privacy in the interface

### 16.1 Session and CSRF

- Auth uses the BetterAuth server-side cookie session; the web app never reads the cookie value in JavaScript and never stores a session token in `localStorage`.
- State-changing requests use the session cookie and originate from the configured trusted application origin. Do not send or invent a custom CSRF-token header or endpoint.
- A `401` clears local user state and redirects to sign-in with a safe return path. It must not loop.
- Sign-out is available from the account menu on every shell. It calls the logout endpoint and clears client caches of personal data.
- Session expiry during checkout preserves only non-sensitive seat/trip state; passenger names are not kept after a failed session.

### 16.2 Data minimization

- No passenger name, email, phone, booking reference, or ticket code in a URL path/query where avoidable. Booking and ticket pages use opaque ids; the id is still authorization-checked server-side.
- No PII in analytics events, page titles, referrer URLs, or error messages.
- No card/wallet data ever enters our DOM; the hosted PSP handles it.
- Selected seat numbers may be kept in session storage for the login round-trip; passenger names must not be. `[ASSUMPTION]`
- Admin PII screens have no export and no bulk download. Access logging and retention are `[UNRESOLVED]`.
- The ticket print view warns that it contains personal data and should not be shared publicly. This is a notice, not a technical control.

### 16.3 Error and log hygiene

- The UI displays safe messages and the correlation ID. It never displays stack traces, database errors, provider payloads, tokens, or full phone numbers.
- Copying an error for support copies only the code and correlation ID, not the payload.
- Client-side logging must not include passwords, OTPs, session cookies, full phone numbers, or payment data.
- `401 INVALID_SIGNATURE` is a PSP-only condition and has no passenger UI.
- Hidden admin/staff routes are not security. The API enforces roles; the UI also renders 403/404 correctly.

### 16.4 Abuse protections

- Login, registration, password reset, OTP, booking, and payment-session requests are rate-limited. The UI shows `Retry-After` and never auto-hammers the endpoint.
- CAPTCHA appears where the contract requires it; a failed CAPTCHA is a field error, not a page crash.
- Booking submit is disabled while in flight. There is no client idempotency key in the contract, so the UI must not promise duplicate protection beyond the seat-conflict response.
- A `429` is not retried automatically; the user sees a countdown.
- Admin destructive actions require explicit confirmation and are audited server-side. Client-side confirmation is not an authorization control.

---

## 17. Performance and low-bandwidth behavior

### 17.1 Targets

- Honor the API targets: search p95 < 2 s, core API p95 < 500 ms (`NFR-01`; proposed).
- The UI must not add a blocking waterfall before search. Trip and seat requests may run in parallel after the trip id is known.
- Core passenger pages should remain usable on a slow 3G connection with images disabled. Exact Core Web Vitals budgets are `[UNRESOLVED]`; proposed targets should be approved with the performance plan.

### 17.2 Loading strategy

- Server-render the page shell and first meaningful content where possible; hydrate only interactive islands (search form, seat grid, checkout, polling).
- Do not ship admin/staff bundles to public routes. Route-level code splitting keeps role bundles separate.
- No autoplay video, full-bleed hero image, carousel, or large decorative illustration. One contained, locally served lightweight hero illustration is allowed when it supports the search task.
- If a custom Bangla webfont is used, subset it, preload only the required weights, and provide a system-font fallback that does not break metrics. Font choice is `[UNRESOLVED]`.
- QR images are generated/loaded only on the ticket page, not prefetched globally.
- Skeletons match final dimensions to avoid layout shift.
- Avoid blocking third-party scripts. CAPTCHA loads only when the form needs it, if the provider allows deferred loading.
- Public trip/search responses may be cached briefly at the edge only if seat counts are not stale in a misleading way; exact caching is `[UNRESOLVED]`. Booking, payment, and admin data are never cached in a shared cache.

### 17.3 Request discipline

- Parallelize independent requests (trip + seats; bookings + profile) rather than chaining.
- Cancel in-flight requests on navigation.
- Debounce search submit, not every keystroke; there is no autocomplete endpoint.
- Stop polling when the tab is hidden, offline, or the state is terminal.
- Back/forward restores URL state without refetching everything; stale data is revalidated.
- Image/QR requests have explicit dimensions to prevent shift.
- A slow request shows a skeleton or progress text after a short threshold; it never shows a false empty state while still loading.

### 17.4 Offline and flaky networks

- A persistent offline banner appears when `navigator.onLine` is false and the app detects a failed request.
- Forms disable submit while offline and preserve input.
- The payment return page never guesses success offline; it shows "We could not check the payment" and retries on reconnect.
- The ticket page, once loaded, may remain readable from the current page state, but no offline ticket-validity claim is made. Offline verification is out of scope.
- Retry uses exponential backoff with a cap for background checks; user-initiated retry is immediate.

---

## 18. Implementation shape

This section describes the semantic front-end structure. It does not select a component library, CSS framework, icon set, or state-management library; those choices are not approved (`AGENTS.md` §1, §21).

### 18.1 Rendering boundaries

| Concern | Server-rendered | Client island |
|---|---|---|
| Public trip list/detail text | Yes, where caching/auth allows | Search form, pagination interactions |
| Seat map | Shell and legend | Grid, selection, refresh/polling |
| Checkout | Summary shell | Passenger fields, submit, conflict handling |
| Payment handoff | Booking summary | Acknowledgement, session creation, redirect |
| Payment return | Waiting shell | Polling, state transitions |
| Booking list/detail | First page where possible | Filters, pagination, status refresh |
| Ticket | Ticket content | Print action, QR rendering |
| Staff/admin lists | Shell and first page | Filters, row actions, dialogs |
| Manifest | Header/totals | Client-side filter, responsive cards |
| Verification (future) | Explanation page | Camera/manual entry if approved |

Roles and personal data must be authorized on the server for every render, not only in the client island. A client component never receives data the actor may not see.

### 18.2 Component inventory

#### Layout

- `AppShell` (public/passenger), `CheckoutShell`, `StaffShell`, `AdminShell`
- `Header`, `AccountMenu`, `LanguageToggle`, `DemoBanner`
- `StaffSidebar`, `AdminSidebar`, `MobileBottomNav`, `Breadcrumbs`
- `PageHeader`, `PageFooter`, `SkipLink`
- `PrintLayout` for ticket/report

#### Primitives

- `Button` (primary, secondary, destructive, ghost), `IconButton` with required label
- `TextField`, `PasswordField`, `TextArea`, `Select`, `DateField`, `DateTimeField`, `Checkbox`, `RadioGroup`
- `FormErrorSummary`, `FieldError`, `HelperText`
- `Dialog`, `ConfirmDialog`, `Drawer`, `Sheet`
- `Alert`, `Banner`, `Toast`, `InlineError`, `EmptyState`, `ErrorState`
- `Skeleton`, `Spinner`, `ProgressText`
- `StatusChip`, `DemoMarker`, `SandboxBadge`
- `Pagination`, `FilterBar`, `DataTable`, `DefinitionList`
- `Tabs`, `Disclosure`, `Tooltip` (never the sole carrier of meaning)

#### Domain components

- `SearchForm`, `SearchSummary`, `TripCard`, `TripSummaryHeader`
- `SeatGrid`, `SeatButton`, `SeatLegend`, `SelectionSummary`, `HoldCountdown`
- `PassengerFields`, `OrderSummary`, `FinalSaleAcknowledgement`
- `PaymentHandoff`, `PaymentStatusPanel`, `PaymentAttemptList`
- `BookingStatusPanel`, `BookingCard`, `BookingRow`
- `TicketCard`, `TicketQR`, `TicketPassengerList`
- `ManifestTable`, `ManifestTotals`, `ManifestFilter`
- `TripForm`, `PublishChecklist`, `TripStatusActions`, `CancellationRequestDialog`
- `OwnerAssignmentDialog`, `TripCancellationReview`, `CancellationResultSummary`
- `UserTable`, `UserDetailForm`, `CreateStaffForm`
- `AdminTripTable`, `AdminBookingTable`, `PaymentTable`, `RefundTable`
- `ExceptionQueue`, `ReportMetrics`, `UtilizationTable`, `AuditTable`, `AuditDrawer`
- `VerificationPanel` (future, feature-flagged)

Each domain component receives already-authorized, already-shaped data and emits intents; it does not call the API directly except through the page-level client controller. This keeps route handlers thin and UI presentational (`AGENTS.md` §2).

### 18.3 Proposed route grouping

```text
app/
  (public)/
    page.tsx                         P-01 /
    trips/page.tsx                   P-02 /trips
    trips/[tripId]/page.tsx          P-03 /trips/[tripId]
    login/page.tsx                   P-10 /login
    register/page.tsx                P-11 /register
    verify-email/page.tsx            P-12 /verify-email
    forgot-password/page.tsx         P-13 /forgot-password
    reset-password/page.tsx          P-14 /reset-password
    legal/terms/page.tsx             P-17 /legal/terms
    legal/privacy/page.tsx           P-18 /legal/privacy
    payments/return/page.tsx         P-06 /payments/return
  (passenger)/
    checkout/[tripId]/page.tsx       P-04 /checkout/[tripId]
    bookings/page.tsx                P-08 /bookings
    bookings/[bookingId]/page.tsx    P-07 /bookings/[bookingId]
    bookings/[bookingId]/payment/    P-05 /bookings/[bookingId]/payment
    bookings/[bookingId]/ticket/     P-09 /bookings/[bookingId]/ticket
    account/page.tsx                 P-15 /account
    account/security/page.tsx        P-16 /account/security
  (staff)/staff/
    page.tsx                         S-01 /staff
    trips/page.tsx                   S-02 /staff/trips
    trips/new/page.tsx               S-03 /staff/trips/new
    trips/[tripId]/page.tsx          S-04 /staff/trips/[tripId]
    trips/[tripId]/manifest/page.tsx S-05 /staff/trips/[tripId]/manifest
    verify/page.tsx                  S-06 /staff/verify (future, gated)
    audit/page.tsx                   S-07 /staff/audit
  (admin)/admin/
    page.tsx                         A-01 /admin
    users/page.tsx                   A-02 /admin/users
    users/[userId]/page.tsx          A-03 /admin/users/[userId]
    staff/new/page.tsx               A-04 /admin/staff/new
    trips/page.tsx                   A-05 /admin/trips
    trips/[tripId]/page.tsx          A-06 /admin/trips/[tripId]
    bookings/page.tsx                A-07 /admin/bookings
    bookings/[bookingId]/page.tsx    A-08 /admin/bookings/[bookingId]
    payments/page.tsx                A-09 /admin/payments
    refunds/page.tsx                 A-10 /admin/refunds
    cancellation-requests/page.tsx   A-11 /admin/cancellation-requests
    exceptions/page.tsx              A-12 /admin/exceptions
    reports/page.tsx                 A-13 /admin/reports
    audit/page.tsx                   A-14 /admin/audit
  not-found.tsx                      X-01
  forbidden/page.tsx                 X-02
  error.tsx                          X-03
  offline/page.tsx                   X-04
```

The route groups are a proposal, not a mandate. They keep role bundles separate and make the auth boundary explicit. The actual Next.js version and routing conventions must be verified against current official documentation before implementation.

### 18.4 Client state ownership

| State | Owner | Persistence |
|---|---|---|
| Search fields | URL query string | Shareable, restorable |
| Result page | URL `page` | Reload-safe |
| Selected seats before booking | Page/session state | Cleared on navigation away or after 10 minutes (`[ASSUMPTION]`); never PII |
| Passenger names | Form state | Not persisted across session expiry; cleared after booking |
| Booking/payment state | Server | Re-fetched; never inferred from URL or local cache |
| Hold countdown | Server `holdExpiresAt` + client clock | Recomputed from the server timestamp; no local extension |
| Language | Account preference + cookie/local preference | Approved locale strategy pending |
| Toast/dialog | Ephemeral UI state | Cleared on navigation |
| Filters | URL where the list is shareable; otherwise ephemeral | Documented per page |

No client state may override a server status. A disabled button is a UX hint, not an authorization or state control.

### 18.5 API boundary

- One typed API client in the web app, generated from or checked against `docs/openapi.yaml`. It maps the envelope and error shape once; pages do not parse raw responses.
- Every state-changing call uses the cookie session and credentials; browser origin and Fetch Metadata headers are handled by the browser.
- 401 handling is centralized; 403/404 are handled per route because their copy differs.
- Query parameters are built from allowed keys only. No unknown-field or unknown-param leakage from UI state.
- Mutations invalidate the relevant server data and re-fetch authoritative state; no optimistic status changes for booking, payment, publication, cancellation, or refund.
- The generated client must not be hand-edited to add endpoints absent from the contract. Contract gaps block the feature.

---

## 19. Scope, release slices, and definition of done

### 19.1 Page scope summary

| Scope | Pages | Notes |
|---|---|---|
| **Demo v0** | P-01 to P-10, P-17, P-18, X-01, X-03 | 14 pages. Pre-loaded verified passenger and published future trip; sandbox payment; ticket; demo marker. No staff/admin surfaces, no registration, no account, no Bangla toggle. |
| **Demo v1** | P-11 to P-16, S-01 to S-05, S-07, A-01 to A-14, X-02, X-04 | Adds auth lifecycle, account, Bangla/English, staff operations, admin operations, reports, audit, exceptions. |
| **Future, not scheduled** | S-06 | Staff ticket verification / check-in. Blocked by scope and API decisions (§11). |

Demo v0 is a thin vertical slice, not a broken v1. A v0 page still needs every state, responsive behavior, accessibility, and the exact demo marker. It simply hides features that are not in its 30-requirement set.

### 19.2 Demo v0 acceptance path

1. Open `/`, search a pre-loaded route and date.
2. See published future trips; open a trip; see 100 seats.
3. Select seats; sign in as the pre-loaded passenger; enter names.
4. Create a pending-payment booking; see the hold countdown.
5. Continue to SSLCommerz sandbox; complete a sandbox payment.
6. Return; see "pending" until the signed callback confirms, then "confirmed".
7. Open the ticket; marker is visible; print keeps the marker.
8. Re-open "My bookings"; status and ticket link are correct.
9. Trigger a late-payment case in a controlled test; see "under review", no ticket, no automatic refund language.
10. No page offers passenger cancellation or refund.

### 19.3 Definition of done per page

A page is done only when all of the following are true:

- [ ] Every value comes from the approved API; no mock/demo data remains.
- [ ] Loading, empty, error, success, and partial/stale states are implemented and reviewed.
- [ ] Responsive at 360 px and 1280 px; no body horizontal scroll; touch targets meet the minimum.
- [ ] Keyboard-only path works; focus is visible and managed.
- [ ] Automated accessibility check passes; manual screen-reader check done for the flow.
- [ ] English and Bangla strings exist (v1) and the layout does not clip.
- [ ] Every API error code maps to a deliberate message and action (§12.4).
- [ ] No client-side authorization; 403/404 behavior matches §3.4.
- [ ] No forbidden control: passenger cancel/refund, staff booking edit, staff refund, admin booking edit.
- [ ] Demo marker is exact and present wherever required.
- [ ] No secrets, tokens, full phone numbers, or payment payloads in logs or URLs.
- [ ] `docs/API.md`/`openapi.yaml` and this document are updated if behavior changes.

### 19.4 Release gates by surface

| Surface | Gate |
|---|---|
| Search/results | Public, fast, no auth; empty/error states; URL-restorable |
| Seats | 100 seats, accessible grid, stale handling, no false hold claim |
| Checkout | Server total only; no duplicate booking; conflict recovery |
| Payment | Sandbox-only badge; no false success; return never trusts query |
| Ticket | Exact marker, print, QR-null fallback, 404 for non-ticket states |
| Staff | Ownership isolation (404), no booking/refund controls, manifest reconciles |
| Admin | Destructive confirmations, audited mutations, no bulk action, no PSP refund claim |
| Verification | Disabled until scope, acceptance model, and API are approved |

### 19.5 QA matrix

| Dimension | Minimum coverage |
|---|---|
| Viewports | 360, 390, 768, 1024, 1440 |
| Browsers | Current Chrome, Firefox, Safari, Edge; exact versions `[UNRESOLVED]` (`SRS-U-14`) |
| Zoom | 200% on search, seats, checkout, ticket |
| Keyboard | Full passenger path + one staff and one admin mutation |
| Screen reader | Passenger path on at least one desktop and one mobile pair |
| Network | Slow 3G, offline, timeout, 500, 502, 503, 429 |
| Data | Empty, one item, 100 seats, full page, max-length strings, Bangla strings |
| Concurrency | Two tabs selecting the same seat; stale hold; payment return race |
| Security | 401/403/404 isolation; CSRF failure; no PII in URL/logs |

---

## 20. Traceability to requirements

This is a design trace, not a replacement for the SRS traceability section.

| Requirement group | UI surfaces |
|---|---|
| FR-AC-01..FR-AC-12 (accounts, verification, OTP, sessions, audit) | P-10..P-16, A-02..A-04, S-07, A-14 |
| FR-TR-01..FR-TR-10 (trip creation, publishing, search, availability) | P-01..P-03, S-02..S-05, A-05..A-06 |
| FR-BK-01..FR-BK-12 (search-to-book, holds, totals, final sale, states) | P-03..P-08, A-07..A-08 |
| FR-PY-01..FR-PY-12 (sandbox session, callback, idempotency, reconciliation) | P-05, P-06, A-08, A-09, A-12 |
| FR-TK-01..FR-TK-09 (confirmation, ticket, QR, email, demo marker) | P-06..P-09, A-08 |
| FR-ST-01..FR-ST-07 (staff dashboard, manifest, isolation, requests, ownership) | S-01..S-05, S-07, A-06 |
| FR-AD-01..FR-AD-09 (users, trips, bookings, reports, cancellation, audit, refunds) | A-01..A-14 |
| FR-LC-01.. (localization) | Header toggle, all v1 passenger pages, P-15 |
| FR-NT-01.. (email/SMS notifications) | Confirmation copy, P-12/P-13, A-06 cancellation result; provider UI is out of scope |
| NFR-11 (accessibility) | All pages, §14 |
| NFR-12 (responsive) | All pages, §13 |
| NFR-13/NFR-17 (Bangla) | All v1 passenger pages, §15 |
| NFR-19 (demo labeling) | P-06, P-07, P-09, A-08; email from v1 |
| NFR-20 (refund auditability) | A-08, A-10, A-14 |

**Requirement gaps surfaced by the design:**

- `FR-ST-*` has no ticket-verification requirement; the future S-06 is outside the traced set.
- The API has no staff-facing manifest export or pagination; the UI does not add one.
- The API has no passenger cancellation/refund endpoint; the UI has no control.
- The API has no booking-edit endpoint; admin cannot edit a booking.
- `paid_after_expiry` has no exit state; the UI can only flag and record a refund.
- `DOMAIN.md` lacks `Confirmed → CancelledByAdmin`, although `FR-AD-05` and the API require it; the admin cancellation UI follows the API and flags the domain gap.

---

## 21. Unresolved decisions, assumptions, and design risks

### 21.1 Inherited unresolved decisions

| ID / area | Question | UI impact | Current design stance |
|---|---|---|---|
| `UD-02` / ticket acceptance | What makes a ticket acceptable, and is verification a future feature? | S-06 cannot ship | Read-only concept, gated, no endpoint |
| `UD-08` | Can a published trip with bookings be edited? | S-04/A-06 edit | Assume `409` when confirmed bookings exist; show explanation |
| `UD-21` | Must email be verified before booking? | P-04/P-11 | Not enforced in UI until decided; show verification prompt if API rejects |
| `UD-41` | Which sandbox payment methods are enabled? | P-05 | No method selector; hosted PSP decides |
| Station master | How are origin/destination represented? | P-01 search | Free-text exact match; no invented dropdown |
| Booking reference format | Length/charset? | Everywhere | Display as returned; never parse it |
| Better Auth cookie/CSRF | Cookie name and CSRF mechanism | All auth/mutations | `__Secure-railwayx.session_token`; trusted-origin/Fetch Metadata; no custom token (`API.md` §1.5, ADR-0003) |
| Session lifetime | Seven days, explicitly configured | Auth pages | Read expiry from login response |
| Rate limits / CAPTCHA | Thresholds and provider | Auth/booking/payment | Show `Retry-After`; CAPTCHA slot, provider unresolved |
| Supported browsers | Exact matrix | All pages | Current major browsers assumed (`SRS-U-14`) |
| Component library / CSS | Not selected | All pages | Semantic inventory only; no library choice |
| Locale routing | Sub-path vs cookie | All v1 | Toggle designed; routing unresolved |
| Money format | `৳1,250` vs `BDT 1,250` | All money | Integer paisa on wire; display format unresolved |
| Bangla numerals | Required? | All v1 | Not assumed; consistent locale formatting |
| `paid_after_expiry` copy | Passenger wording | P-06/P-07/A-08 | "Payment under review" is an assumption |
| Refund legal basis / partial refunds | Full only? Legal terms? | A-08/A-10/P-17 | Full amount assumption; legal review required |
| PII retention / support contact | How long, where to get help | P-18, errors, A-08 | Not promised; placeholders marked |
| Staff verification scope | Any staff or owner only? | S-06 | Undecided; stricter default if approved |
| QR payload | Encoding/signing? | P-09/S-06 | `qrData` may be null; no fake QR |
| Reports definitions/export | Revenue definition? CSV? | A-13 | Display API fields; no export |
| Role-change UI | Should Admin edit roles? | A-03 | Exposed as an assumption pending Product approval |
| Admin access logging | Is PII access logged? | A-07/A-08 | Not claimed; unresolved |
| Bottom navigation | Bottom nav vs drawer? | P-01/P-02/P-07/P-08 | Bottom nav assumption |
| Polling intervals | Seat 30 s, payment 5 s/90 s? | P-03/P-06 | Assumptions; stop when hidden/terminal |
| PDF/export | Is a generated PDF required? | P-09/A-13 | Browser print only; no PDF contract |

**Resolved 2026-12-13:** the seat hold is fixed at **10 minutes** (`PROJECT.md` v0.5, UD-10/SRS-U-06). The UI reads `holdExpiresAt`; no pay-first/refund-on-seat-conflict flow is introduced. A late payment after expiry remains `paid_after_expiry`, requires Admin review, and never triggers an automatic refund.

### 21.2 Design assumptions introduced here

These are UI assumptions, not business rules. Each needs review if it affects behavior:

1. Seat selection is preserved across the login round-trip for 10 minutes using seat numbers only, never names (`P-03`).
2. Seat map auto-refreshes every 30 seconds while visible; payment return polls every 5 seconds for 90 seconds.
3. A mobile bottom navigation for passengers; staff/admin use a drawer below `lg`.
4. The cancellation confirmation asks the admin to type the train number/trip reference as a deliberate friction step.
5. Admin role editing is visible but marked as pending Product confirmation.
6. Staff dashboard counters are fetched per status with `pageSize=1` rather than from an aggregate endpoint.
7. `paid_after_expiry` passenger copy is "Payment under review".
8. The ticket page uses browser print/save-as-PDF; no generated PDF endpoint.
9. The client maps API error codes to localized copy instead of displaying server messages verbatim.
10. Page state uses skeletons rather than full-page spinners for first load.

### 21.3 Risks

| Risk | Mitigation |
|---|---|
| A fake "paid" success from the return URL | Server-status-only design; test the return race; no query trust |
| Seat map looks live but is stale | `generatedAt`, polling, revalidate before booking, 409 recovery |
| Bangla text breaks dense admin tables | Card fallback, flexible heights, 200% zoom tests |
| 100-seat grid unusable on small screens | 5-per-row minimum, sticky summary, keyboard support |
| Staff accidentally executes an admin action | No control exists; role checks server-side; 403/404 handling |
| Admin cancels a trip without understanding refunds | Consequence summary + typed confirmation + result counts |
| Refund recorded is mistaken for money returned | Copy says "recorded in RailwayX; no PSP refund sent" |
| Demo marker lost in print/screenshot | Literal text twice, print CSS, forced-colors test |
| PII leaks in URLs/analytics | Opaque ids, no names in query, analytics allowlist |
| Contract gap blocks verification | Feature flag off; no guessed endpoint |

---

## 22. Approval

**Status:** Draft for approval. This document proposes interface behavior; it does not approve scope, business rules, or a design system.

| Area | Needs approval from | Blocking? |
|---|---|---|
| Sitemap, page inventory, navigation | Product + Design | Yes |
| Demo v0 page slice (14 pages) | Product | Yes |
| Staff/admin surfaces and destructive flows | Product + Operations | Yes |
| `paid_after_expiry` and refund copy | Product + Legal | Yes |
| Terms/privacy content | Legal | Yes, before launch |
| Component library, CSS, icon set, fonts | Engineering + Design | Yes, before build |
| Accessibility target and browser matrix | Product + Engineering | Yes |
| Staff verification scope and API | Product + Engineering + Legal | Blocks S-06 only |
| Responsive breakpoints and bottom nav | Design | No, but should be settled before build |

### 22.1 What this document does not do

- It does not add, remove, or reinterpret a business rule.
- It does not approve a component library, hosting topology, or deployment model.
- It does not define a staff verification endpoint or a check-in state.
- It does not promise passenger cancellation, refunds, reschedule, waitlist, seat classes, or real travel ticketing.
- It does not replace `PROJECT.md`, `SRS.md`, `DOMAIN.md`, `DATABASE.md`, `ARCHITECTURE.md`, or `API.md`. On conflict, the source-of-truth order in `AGENTS.md` §0 applies.

### 22.2 Change control

- Any page added or removed updates §7 and this approval table.
- Any new API dependency must exist in `docs/API.md` and `docs/openapi.yaml` first.
- Any change to money, time, status, role, or demo-labeling behavior requires the corresponding source document to change first.
- Any new unresolved item is added to §21 rather than silently assumed in a component.
