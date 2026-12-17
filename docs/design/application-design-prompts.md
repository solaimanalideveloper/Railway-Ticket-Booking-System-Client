# RailwayX Application Design Prompts

These are small, independent prompts for a UI/UX design assistant. Copy one
complete prompt at a time. Each prompt includes the context needed for its
task; it does not depend on repository access or another prompt's answer.

The prompts ask for design work, not application code. If the design tool can
create a visual mockup or prototype, include one; always include the written
screen structure, interactions, and states as well. Use only the product facts
inside the selected prompt. If a necessary fact is missing or unresolved, flag
it instead of deciding it.

## Prompt 1 — Confirm product scope

```text
You are a product designer preparing a design brief for RailwayX, an
independent railway-booking demo. It is not Bangladesh Railway and has no
official railway integration.

For Demo v0:
- Use internal demo trips and inventory, with a preloaded verified passenger.
- The passenger can sign in, search future trips, select seats, create a
  booking, use SSLCommerz hosted sandbox checkout, and view booking/ticket
  information.
- No real money is collected. No demo ticket is valid for travel.
- A booking can select 1–100 seats. Each trip has exactly 100 numbered seats
  and no seat classes.
- A successful payment is accepted only after the server confirms it.
- Every Demo v0 ticket and confirmation page must show this exact text:
  DEMO – NOT VALID FOR TRAVEL
- Registration, email verification, Bangla/English localization, phone OTP,
  Staff/Admin tools, email delivery, support UI, and broader payment-method
  coverage belong to Demo v1, not Demo v0.
- Passenger cancellation and passenger-initiated refunds, waitlists, seat
  classes, and production payments are out of scope.

Task:
1. Restate the product purpose and primary users.
2. Separate confirmed Demo v0 scope, Demo v1 scope, and excluded features.
3. List constraints that every screen must follow.
4. List unresolved decisions without answering them.
5. Point out any conflict or missing information that could block design.

Do not design screens or invent product rules.

Return:
- A concise design brief.
- A three-column scope table: Demo v0, Demo v1, excluded.
- A numbered list of unresolved questions.

The brief is complete only when no v1 feature is presented as v0 and no
assumption is presented as an approved rule.
```

## Prompt 2 — Map the passenger journey

```text
You are a product designer mapping the Demo v0 journey for RailwayX, an
independent railway-booking demo, not an official railway service. No real
money is collected; payment uses SSLCommerz hosted sandbox checkout only.

The journey is: search → results → trip and seat selection → passenger details
and booking → hosted payment → return to RailwayX → booking status → ticket
when eligible. A passenger must sign in to create a booking. A seat is only a
local selection until the server successfully creates the booking. A successful
booking holds its seats for 10 minutes. The server calculates the total in
integer paisa (BDT).

Task:
1. Map each step in order.
2. For every step, state the passenger's goal, visible information, action, and
   server-dependent result.
3. Include these branches: no matching trips, sold-out trip, seat becomes
   unavailable, booking validation failure, payment failure, payment
   abandonment, delayed payment confirmation, and successful payment after
   the hold expires.
4. For a late successful payment, show that the booking needs Admin review;
   do not promise a ticket or automatic refund.
5. Mark missing or unresolved behavior as [UNRESOLVED].

Rules:
- A browser redirect, URL parameter, or provider page is never proof of payment.
- Show payment as successful only after the server reports a confirmed booking.
- Do not add cancellation, refund-request, waitlist, or support flows.
- Start the layout at 360 px, keep it accessible, and avoid bandwidth-heavy
  elements.

Return a numbered journey with normal path, alternate paths, and recovery
actions. Do not design visual styling yet.
```

## Prompt 3 — Create the screen map

```text
You are a product designer creating the smallest useful screen map for
RailwayX Demo v0. RailwayX is an independent demo, not Bangladesh Railway.
Demo v0 uses a preloaded verified passenger, internal demo trips, and hosted
SSLCommerz sandbox payment; it collects no real money.

The confirmed passenger screens are:
- Sign in.
- Home and trip search.
- Search results.
- Trip details and seat selection.
- Passenger details and booking review.
- Payment handoff and payment return.
- Booking list and booking detail.
- Ticket and confirmation.
- Terms and privacy information.
- Shared not-found and unexpected-error states.

Task:
1. Group these screens by the passenger's goal.
2. Show the allowed path between screens.
3. Identify which screens require a signed-in passenger and which are public.
4. Add a separate, clearly gated Demo v1 list for registration, account
   security, Bangla/English, Staff operations, and Admin operations.
5. Do not include production, future, or unresolved features in the v0 map.

Rules:
- No passenger cancellation or refund-request screen.
- No provider-hosted screen is part of RailwayX; include only handoff and
  return.
- Do not invent a support screen, station directory, or additional account
  capability.
- Flag uncertainty rather than choosing a route or policy.

Return a compact sitemap, a screen inventory with scope/access, and a short
list of uncertain items. Do not create individual screen layouts.
```

## Prompt 4 — Propose the visual foundation

```text
You are a product designer proposing a visual foundation for RailwayX, an
independent Bangladesh-focused railway-booking demo. It must not look official
or imitate Bangladesh Railway branding, logos, seals, or tickets.

Design constraints:
- Mobile-first, starting at 360 px.
- Readable with keyboard navigation, screen readers, zoom, and high contrast.
- Suitable for low-bandwidth use: no autoplay video, heavy hero images, or
  blocking custom fonts.
- No UI framework, component library, icon pack, or new font dependency has
  been approved.
- Use restrained, clear visual hierarchy; payment and booking states must not
  depend on color alone.

Task:
1. Propose a visual direction and explain how it communicates independence,
   clarity, and trust without implying official affiliation.
2. Define suggested color roles, typography scale, spacing, borders, focus
   states, and status indicators.
3. Show how warning, error, success, and sandbox states differ accessibly.
4. Mark branding and token choices as proposals, not product requirements.

Return a short rationale and a token table. Do not design screens, select a
technology, or invent brand assets.
```

## Prompt 5 — Design the home and search screen

```text
You are a product designer designing only the public home and trip-search
screen for RailwayX Demo v0. RailwayX is an independent demo, not an official
railway service. Search uses internal demo trips; only published trips with
future departure times can appear.

The search needs origin, destination, and a Bangladesh calendar date
(Asia/Dhaka). No approved station-directory data is available, so do not
invent station options or present a fabricated dropdown. The passenger may
enter city names. The page must work for a guest and must not require sign-in
just to search.

Task:
1. Create a 360 px mobile-first wireframe, then describe how it expands for
   tablet and desktop.
2. Make the search form the primary action and label each field clearly.
3. Include date validation, a keyboard-accessible origin/destination swap, and
   a clear loading state that prevents duplicate submission.
4. Include validation and network-error states with a useful next action.
5. Use at most one lightweight, locally served, original hero illustration if
   it supports the search task. Keep motion to a short entrance or
   user-triggered interaction; do not use loops or parallax, and respect
   reduced-motion preferences.
6. Keep the screen useful without fake trip suggestions.

Rules:
- Do not invent fares, trips, popular destinations, filters, or station data.
- Do not add registration, language switching, support UI, or payment controls
  to Demo v0.
- Keep the page accessible and usable on a slow connection.

Return an annotated wireframe, interactions, and state list. Mark any copy or
behavior not established above as [UNRESOLVED].
```

## Prompt 6 — Design search results

```text
You are a product designer designing only RailwayX Demo v0 trip-search
results. RailwayX is an independent booking demo. Results come from the server
and contain only published trips with future departures matching the origin,
destination, and Bangladesh calendar date (Asia/Dhaka).

Each result may show train name/number, route, departure/arrival times, fare
per seat, and seats remaining. The server is authoritative for fare and
availability. Do not calculate or fabricate either.

Task:
1. Design the results heading, trip cards, and the action to inspect a trip.
2. Restate the search criteria so the passenger can verify them.
3. Design loading, no-results, sold-out, stale-data, validation, and network
   failure states.
4. Make it clear when a trip cannot be booked.
5. Describe a mobile-first layout at 360 px and its desktop adaptation.

Rules:
- Do not show draft, past, cancelled, or invented trips.
- Do not add a waitlist, seat classes, filters, or unapproved sorting.
- Use Asia/Dhaka for displayed trip times.
- Use accessible labels and do not communicate availability by color alone.

Return one annotated result-card wireframe plus the state and interaction
specification. Flag any missing API information as [UNRESOLVED].
```

## Prompt 7 — Design trip details and seat selection

```text
You are a product designer designing only the RailwayX Demo v0 trip-details
and seat-selection screen. Each trip has exactly 100 seats numbered 1–100.
There are no coaches or seat classes. The API is authoritative for availability
and fare.

Seat rules:
- Available seats can be selected.
- A selected seat is only the passenger's local choice; it is not reserved.
- Held and booked seats cannot be selected.
- A seat is held only after the server creates a booking.
- The passenger may select 1–100 seats. The UI must not impose a lower cap.
- The server calculates the total; do not multiply the fare in the browser to
  present an authoritative total.

Task:
1. Design a numbered seat map and a selection summary.
2. Include available, selected, held, and booked states using text/labels as
   well as visual styling.
3. Support keyboard navigation and a clear way to remove selected seats.
4. Explain that selecting a seat does not reserve it.
5. Include loading, sold-out, stale availability, refresh, and lost-seat
   conflict states.
6. Describe the 360 px mobile layout and wider-screen layout.

Rules:
- Do not add seat classes, coach groups, or a waitlist.
- Never show the identity of a person holding or booking a seat.
- Do not invent a selection expiry or promise that a locally selected seat is
  available at booking time.

Return an annotated wireframe, accessible seat labels, and interaction/state
notes. Mark unresolved behavior explicitly.
```

## Prompt 8 — Design passenger details and booking review

```text
You are a product designer designing only the RailwayX Demo v0 booking
checkout before payment. RailwayX is an independent demo. The passenger must
be signed in. A valid submission asks the server to create a pending booking
and hold the selected seats; no hold exists before the server confirms success.

The form contains one passenger name for each selected seat and one lead
contact email. The server calculates the total in integer paisa (BDT). Do not
collect phone, NID, address, card, wallet, PIN, role, ownership, or client-made
price data. The final-sale acknowledgement belongs on the payment handoff,
not this screen.

Task:
1. Design a review layout showing route, date/time, selected seats, per-seat
   fare, passenger names, and lead email.
2. Provide one name field per seat and prevent missing or duplicate seat
   assignments.
3. Design the submit, in-progress, success, and retry states. Prevent a second
   submission while the first is in progress.
4. On success, show the server-returned total and hold-expiry time; the hold
   lasts 10 minutes.
5. Cover unavailable-seat conflict, validation, unauthenticated access, and
   network failure without losing non-sensitive form input.
6. Describe the 360 px layout and accessible error association.

Rules:
- Never claim seats are held before the server confirms booking creation.
- Never calculate the authoritative total in the UI.
- Do not add cancellation, refund, or payment-entry controls.

Return an annotated wireframe, field behavior, and response-to-screen table.
Flag any unprovided policy as [UNRESOLVED].
```

## Prompt 9 — Design the sandbox payment handoff

```text
You are a product designer designing only the RailwayX Demo v0 payment
handoff. RailwayX is an independent demo, collects no real money, and supports
SSLCommerz hosted sandbox checkout only.

The passenger has a pending booking with a server-provided hold-expiry time.
Before leaving RailwayX, the passenger must acknowledge the documented
final-sale policy. The payment session is created by the server; provider
payment fields are hosted by SSLCommerz, not RailwayX.

Task:
1. Show booking reference, seat count, server-provided amount, hold expiry, and
   a clear sandbox label.
2. Design the required acknowledgement and disabled/enabled button states.
3. Show what happens while the server creates or reuses a payment session.
4. Explain that the passenger will leave RailwayX for hosted checkout.
5. Cover expired hold, invalid booking state, and temporary service failure.
6. Describe the layout at 360 px and accessible focus order.

Rules:
- Do not draw card, wallet, PIN, or provider credential fields.
- Do not offer live payment, a payment-method selector, or an automatic refund.
- Do not claim payment started until the server returns a valid handoff result.
- Do not say that leaving the page cancels the booking; the hold expires by
  its server-provided time.

Return an annotated handoff wireframe and state/action table. Do not design the
provider-hosted screens.
```

## Prompt 10 — Design the payment return and status screen

```text
You are a product designer designing only the RailwayX Demo v0 screen shown
after a passenger returns from hosted sandbox checkout. The browser redirect
and its URL parameters are untrusted. The screen must read the booking status
from the server and must never infer success from the redirect.

Design these server-reported outcomes:
- confirmed: show booking confirmation and a path to the ticket.
- pending_payment: clearly say payment is not yet confirmed; allow a manual
  status refresh.
- payment_failed: say payment failed and explain the next allowed step.
- expired: say the hold expired and explain the next allowed step.
- paid_after_expiry: say payment was received after the hold expired and the
  case needs Admin review. Do not show a ticket or promise an automatic refund.
- booking not found or network failure: show a safe message and retry or return
  path without revealing another passenger's booking.

Task:
1. Create one wireframe for the waiting state and one for the confirmed state.
2. Create a compact state table for every outcome above.
3. Specify how refresh and any bounded automatic polling behave. If a polling
   duration is not approved in the supplied context, mark it [UNRESOLVED].
4. Ensure the exact text DEMO – NOT VALID FOR TRAVEL is prominent on confirmed
   confirmation content.

Rules:
- Only server-reported confirmed status counts as success.
- Ignore redirect claims, query-string status, amount, and success flags.
- Never show a ticket for paid_after_expiry.
- Do not create a passenger refund or support flow.

Return annotated wireframes, state-specific copy, and recovery actions.
```

## Prompt 11 — Design the booking list and booking detail

```text
You are a product designer designing the signed-in passenger's RailwayX Demo
v0 booking list and booking-detail screens. A passenger may see only their own
bookings. Booking state and trip/payment data come from the server.

Bookings can be pending_payment, confirmed, expired, payment_failed,
cancelled_by_admin, or paid_after_expiry. Use clear passenger-friendly labels;
do not expose raw technical enum names as the only explanation. A ticket is
available only after confirmed status. Payment-attempt history is not part of
the Demo v0 passenger screen.

Task:
1. Design a booking list item showing route, departure, booking reference,
   seats, server-provided total, status, and one appropriate action.
2. Design a booking detail summary with passenger-seat assignments and
   status-specific next steps.
3. Include loading, empty, filtered-empty, not-found, and network-error states.
4. Explain how stale status is refreshed before an action.
5. Describe the mobile-first layout and accessible status announcements.

Rules:
- Do not add passenger cancellation, refund, rescheduling, or seat-change
  controls.
- Do not show a ticket link unless the booking is confirmed.
- For paid_after_expiry, show that Admin review is needed; do not promise a
  ticket or automatic refund.
- Do not disclose whether a different passenger's booking exists.

Return annotated wireframes and a status-to-action table. Mark any unclear
policy [UNRESOLVED].
```

## Prompt 12 — Design the demo ticket and confirmation

```text
You are a product designer designing only the RailwayX Demo v0 confirmed
booking confirmation and digital ticket. RailwayX is an independent demo, not
an official railway service. A ticket is shown only when the server reports a
confirmed booking.

The ticket must show the exact, prominent text:
DEMO – NOT VALID FOR TRAVEL

Show only server-provided information, including trip, route, date/time,
passenger names, seat numbers, amount, booking/ticket code, and any supplied
QR data. The QR data may be unavailable; if so, state that it is unavailable
and keep the ticket code visible. Never generate a fake QR or imply gate
acceptance.

Task:
1. Design a mobile ticket and a wider-screen version.
2. Keep the exact demo warning visible in the main content and in print.
3. Design loading, unavailable-ticket, and network-error states.
4. Describe screen-reader order, 200% zoom behavior, and a black-on-white
   print layout.
5. Remove navigation and action controls from the printed version while
   retaining the warning and essential ticket details.

Rules:
- Never call it an official railway ticket or say it is valid for travel.
- Do not add wallet export, a promised QR format, or partner verification.
- Never show a ticket for a non-confirmed booking.

Return annotated mobile/desktop/print wireframes and an exact-marker checklist.
```

## Prompt 13 — Design Demo v1 passenger access and localization

```text
You are a product designer preparing gated Demo v1 passenger screens for
RailwayX, an independent booking demo. This is not Demo v0 work. Demo v1 adds
passenger registration, email verification, password reset, phone OTP, account
security, and a Bangla/English passenger interface.

Task:
1. Design one small flow at a time: registration; email verification; sign-in;
   password reset; phone verification; account/security; or language selection.
2. For the selected flow, state its user goal, fields, primary action, and
   success/error states.
3. Show how the selected screen works in both Bangla and English, including
   longer Bangla text and line height.
4. Keep keyboard navigation, visible focus, screen-reader labels, and 360 px
   layout usable.

Rules:
- Do not treat any v1 feature as available in Demo v0.
- Do not invent password, OTP, email-verification, or rate-limit policies.
- Never reveal whether an account exists in a password-reset response.
- Do not add social login, new identity checks, or extra profile fields.
- Flag unspecified behavior as [UNRESOLVED].

Return a single-flow wireframe, bilingual copy table, and state list. Stop after
the selected flow; do not design all account pages at once.
```

## Prompt 14 — Design Staff trip operations

```text
You are a product designer preparing a gated Demo v1 Staff experience for
RailwayX. Staff can create, edit, publish, and unpublish only trips they own,
and view manifests for those trips. Authorization is enforced by the server.

Task:
1. Design one screen only: Staff dashboard, owned-trip list, trip form, trip
   detail, or owned-trip manifest.
2. Show the current trip state and only actions allowed for the selected
   screen.
3. For a trip form, include train name/number, origin, destination,
   departure/arrival time, and one fare; distinguish draft from published.
4. For a manifest, show seat number, passenger name, booking reference, and
   payment status without exposing another Staff member's trip.
5. Include loading, empty, validation, forbidden/not-found, and network states
   as relevant.

Rules:
- This is Demo v1, not Demo v0.
- Staff cannot create or amend bookings, cancel a booking, manage users, or
  record refunds. Do not show these actions, even as disabled controls.
- Do not design Staff ticket verification; it is a future feature.
- Do not imply that hiding a control provides authorization.
- Flag unspecified trip policies as [UNRESOLVED].

Return one annotated screen, its allowed actions, and its state table. Do not
design the entire Staff area in one response.
```

## Prompt 15 — Design Admin payment oversight

```text
You are a product designer preparing a gated Demo v1 Admin screen for
RailwayX payment oversight. Admin may review all bookings and payments and
handle documented operational exceptions. Staff cannot access this all-system
view or record refunds. Authorization is enforced by the server.

Task:
1. Design only one Admin screen: payment reconciliation, booking review,
   late-payment exception review, or refund-record review.
2. Show useful, server-provided fields such as booking reference, trip,
   amount/currency, payment status, provider transaction reference, and time.
3. Include loading, empty, filter, pagination, and safe error states relevant
   to that screen.
4. For a late success, show paid_after_expiry and that Admin review is
   required.
5. If designing refund review, distinguish a pending manual refund record from
   a completed action and include an audit-conscious confirmation step.

Rules:
- This is Demo v1, not Demo v0.
- Never add automatic refunds, passenger refund requests, chargeback workflows,
  or Staff refund controls.
- Do not invent refund eligibility, legal basis, or undocumented statuses.
- Do not expose secrets or full payment credentials.
- Mark unresolved business rules as [UNRESOLVED].

Return one annotated Admin screen, role/access notes, and its state table. Do
not design the full Admin console at once.
```

## Prompt 16 — Audit one finished design

```text
You are a careful design reviewer. Review only the RailwayX screen or flow
provided below. RailwayX is an independent railway-booking demo; it is not an
official railway service. Demo v0 uses internal demo inventory and hosted
SSLCommerz sandbox payment, with no real money.

Check the supplied design against these rules:
- The screen is clearly identified as Demo v0 or gated Demo v1.
- The server remains authoritative for identity, authorization, booking state,
  seat availability, fare, and payment outcome.
- A selected seat is not shown as reserved before booking creation.
- A browser redirect is not shown as proof of payment.
- Confirmed tickets and confirmations show the exact text
  DEMO – NOT VALID FOR TRAVEL.
- No passenger cancellation/refund control, waitlist, seat class, or
  unsupported feature is introduced.
- The design starts at 360 px, supports keyboard and screen-reader use, and
  remains understandable without color alone.
- The design avoids heavy assets and does not imitate official railway
  branding.

Task:
1. List each check as PASS, FAIL, or NEEDS A PRODUCT DECISION.
2. For every FAIL, quote the relevant design element and give the smallest
   correction.
3. Separate verified issues from assumptions.
4. Do not redesign unrelated screens or invent missing policy.

Design to review:
[Paste the screen, wireframe, or interaction description here.]

Return a concise findings table and a short prioritized correction list.
```
