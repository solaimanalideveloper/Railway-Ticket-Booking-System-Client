# RailwayX Application Design Prompts

Use these prompts in order with a UI/UX design assistant or design tool. Paste
only the relevant project excerpts alongside a prompt; do not ask the tool to
invent product rules. Treat the results as design proposals until reviewed
against the source documents.

## Project guardrails

- RailwayX is an independent demo booking platform, not Bangladesh Railway.
- Demo v0 uses internal demo inventory and sandbox payments only. No real money
  is collected, and no demo ticket is valid for travel.
- Every demo ticket and confirmation must visibly show the exact text:
  **DEMO – NOT VALID FOR TRAVEL**
- Demo v0 is the first design target. Clearly label Demo v1 surfaces as later
  scope; do not silently add them to v0.
- The interface must not invent routes, policies, statuses, fees, payment
  outcomes, or business rules. Mark unresolved details for product review.
- Design mobile-first from 360 px, support low bandwidth, and target accessible
  controls and contrast. Do not select or introduce a UI library.

## Step 1 — Establish the design brief

**Prompt**

> You are the product designer for RailwayX. Read the supplied project brief
> and the relevant sections of `docs/PROJECT.md` and `docs/UX.md`. Summarize
> the product, audience, Demo v0 scope, exclusions, constraints, and unresolved
> decisions. Separate confirmed requirements from assumptions. Do not design
> screens yet and do not invent product behavior.

**Deliverable:** a one-page design brief and a list of questions requiring
product decisions.

## Step 2 — Map Demo v0 user journeys

**Prompt**

> Using the approved Demo v0 requirements only, map the passenger journey from
> searching for a trip through seat selection, booking, sandbox payment, and
> viewing the resulting ticket or booking state. Include entry and exit points,
> user decisions, server-dependent outcomes, and failure branches. The browser
> redirect must never imply payment success; show success only when the server
> reports the booking as confirmed. Mark any unresolved transition instead of
> choosing one.

**Deliverable:** a journey map with normal, error, and recovery paths.

## Step 3 — Create the Demo v0 information architecture

**Prompt**

> Turn the approved Demo v0 journey into a minimal passenger sitemap and
> navigation model. Include only pages needed by the supplied v0 requirements.
> Do not add registration, staff/admin tools, waitlists, seat classes,
> cancellation, refunds, support UI, or other excluded features. Identify any
> route or page whose existence is not settled by the source documents as a
> proposal, not an approved requirement.

**Deliverable:** sitemap, page inventory, and navigation notes.

## Step 4 — Define the visual direction and design tokens

**Prompt**

> Propose a restrained visual direction for an independent Bangladesh-focused
> railway booking demo. Do not imitate Bangladesh Railway branding, seals,
> logos, or official tickets. Define accessible color, typography, spacing,
> border, focus, and elevation tokens, plus light/dark behavior only if justified.
> Keep the design legible on low-end mobile devices and low bandwidth. Do not
> choose a CSS framework, icon pack, component library, or custom font dependency.
> Present color and branding choices as proposals for review.

**Deliverable:** mood board description, token table, and rationale.

## Step 5 — Design search and trip discovery

**Prompt**

> Design the Demo v0 passenger home/search, search results, and trip-detail
> screens for a 360 px mobile viewport first, then desktop. Search uses origin,
> destination, and a Bangladesh calendar date. Results show only published,
> future trips and use server-provided fare and seat availability. Include
> loading, empty, unavailable, sold-out, and API error states. Do not fabricate
> trips, fares, availability, station choices, or filters; use clearly marked
> placeholders in the mockup.

**Deliverable:** annotated wireframes and component/state inventory.

## Step 6 — Design seat selection and booking details

**Prompt**

> Design seat selection and passenger-detail screens for a trip with exactly
> 100 numbered seats and no seat classes. Let the server remain authoritative
> for availability and totals. Show how a user understands selected, held,
> booked, and no-longer-available seats without implying a client-side
> reservation is final. Provide a passenger name per selected seat and one lead
> email. Include validation, conflict, and expired-hold recovery states. Do not
> invent passenger limits, hold countdown rules, or seat-selection policies
> beyond the supplied requirements.

**Deliverable:** wireframes, interaction notes, and state variants.

## Step 7 — Design sandbox payment handoff

**Prompt**

> Design the payment handoff for SSLCommerz sandbox only. Make the demo/sandbox
> context clear and state that no real money is collected. Do not display or
> request card, wallet, PIN, or provider credentials inside RailwayX. Cover
> pending, provider failure, abandonment/expiry, return from provider, and
> delayed status confirmation. A browser return or query parameter is never
> proof of payment; wait for server-confirmed booking state. Do not design a
> live-payment mode or automated refund flow.

**Deliverable:** handoff screens and state/return diagrams.

## Step 8 — Design confirmation and ticket

**Prompt**

> Design the confirmed booking page and demo ticket view using only
> server-confirmed booking and ticket data. Include trip, seats, passenger
> names, amount, ticket code/QR placeholder, and the exact prominent marker
> **DEMO – NOT VALID FOR TRAVEL**. State honestly that it is not an official
> railway ticket and is not valid for travel. The marker must remain visible in
> responsive, print, and reduced-color layouts. Do not create real-looking
> railway security graphics or imply gate acceptance.

**Deliverable:** responsive confirmation and ticket layouts, including print.

## Step 9 — Design exceptional and system states

**Prompt**

> Create a state matrix and screen treatments for validation errors, 401/403/404,
> seat conflicts, payment failure, duplicate payment notification, amount or
> currency mismatch, unavailable service, and `paid_after_expiry`. For
> `paid_after_expiry`, explain that the payment needs Admin review; never promise
> a ticket, seat, or automatic refund. Use safe messages, preserve the
> correlation ID only where appropriate for support/debug display, and avoid
> exposing internal details. Do not invent exact policy or copy where it is
> unresolved.

**Deliverable:** state matrix, user-facing message proposals, and recovery actions.

## Step 10 — Prepare a separate Demo v1 design track

**Prompt**

> Based on the supplied Demo v1 requirements, list the additional passenger,
> Staff, and Admin design surfaces separately from Demo v0. Include account
> registration/security, Bangla/English localization, passenger booking
> history, Staff-owned trip and manifest operations, and Admin operations only
> where documented. Enforce the documented role and ownership boundaries in
> the design, but note that authorization is always server-side. Staff cannot
> create or amend bookings or record refunds. Mark unresolved policies and
> optional requirements for approval; do not add future features from the
> excluded list.

**Deliverable:** gated v1 sitemap and role-based screen inventory, with v0/v1
labels.

## Step 11 — Accessibility, localization, and responsive review

**Prompt**

> Audit the proposed screens at 360 px, tablet, and desktop sizes. Check keyboard
> navigation, visible focus, semantic headings, form labels, error association,
> contrast, touch targets, zoom, and screen-reader status announcements. Test
> the layout with longer Bangla text and appropriate line height as a Demo v1
> readiness check; do not imply Bangla support is part of Demo v0 unless the
> scope changes. Check that low-bandwidth and text-only/failure cases remain
> usable.

**Deliverable:** accessibility findings, responsive corrections, and localization
risks.

## Step 12 — Run the final product and design audit

**Prompt**

> Compare the final design against the supplied `docs/PROJECT.md`,
> `docs/requirements/SRS.md`, and `docs/UX.md` excerpts. Report each requirement
> as covered, not covered, or unresolved. Verify the exact demo marker on all
> applicable surfaces; no official affiliation or travel validity is implied;
> no client-side authorization or payment-success claim is shown; no passenger
> cancellation/refund controls or out-of-scope features appear. List remaining
> decisions without resolving them yourself.

**Deliverable:** requirement-to-screen checklist, design risks, and open decisions.

## Source documents

- Product scope and business rules: `../PROJECT.md`
- UI/UX requirements: `../UX.md`
- Detailed acceptance and authorization requirements: `../requirements/SRS.md`
- Domain states and invariants: `../DOMAIN.md`
- Proposed API behavior (draft): `../API.md`
