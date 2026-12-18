# RunInShape: Product Requirements Document

| | |
|---|---|
| Status | Draft 1 (16 December 2026) |
| Owner | The builder (personal project) |
| Sources | `ontwerpbrief.md` (design brief, 16 Dec 2026), `CLAUDE.md` (project rules), clickable sketch in `design/` |
| Route | One `index.html`, plain JavaScript and CSS, no npm, no build step |

---

## 1. Summary

RunInShape proposes a running route that, drawn on a map, looks like a shape the user picks (a square, a "27", a heart, a star, or their own text). The route is a loop: it starts and finishes at one and the same location. The user sets the start, the distance and the shape; the app shows three proposals to choose from, plans the route over real footpaths and streets, and hands over a GPX file or a shareable link.

The target experience: someone opens the app on their phone just before a run and, about a minute later, has a route they trust to look right and be safe to run.

## 2. Problem and opportunity

Runners who like "GPS art" today either draw routes by hand in a planner (slow, needs many clicks, hard to hit a distance) or follow a template that does not fit their neighbourhood. Nothing makes it a one-minute, phone-first task with a distance target, a start at your own door, and a clear way to share without exposing your home address.

## 3. Goals and non-goals

### Goals
1. **Shape recognisable.** The route reads as the chosen shape when drawn on the map.
2. **Distance honest.** The real distance is always shown, and stays within a margin the user sets (default 10%).
3. **Fast.** From opening the app to a GPX file or link in about one minute, on a phone, one-handed.
4. **Private by default at the point of sharing.** Every export shows which start leaves the app and offers to move it.
5. **Trustworthy.** Mismatches (outside the margin, no route, offline, service error) are stated plainly, never hidden.

### Non-goals (v1)
- Accounts, login, social features, scores, badges, leaderboards, mascots.
- AI-based shape generation. Matching words to shapes uses a fixed keyword library.
- Turn-by-turn navigation or live tracking.
- Saved routes with JSON backup and restore (unconfirmed; decide after the core flow is validated).
- A language switch. English only; Dutch can be added later because the structure is localisation-ready.
- Protected characters such as Mickey Mouse. Set aside on 16 Dec 2026; reopening needs a legal check first.
- Native apps. v1 is a web page.

## 4. Users

- **Primary:** the builder, running from their own front door, on a phone.
- **Secondary:** a few people they share a link or GPX with. No team, no accounts.

There are no brand personas. The design brief confirms persona testing does not apply.

## 5. Principles

1. One primary action per screen. If a screen has a second goal, cut it.
2. The route is the loudest thing on screen. One accent colour (deep coral) for the primary button, selected states and the route line.
3. Map-first, thumb-zone controls: map in the top ~40-45%, a bottom sheet carries the task. The map is a preview on steps 2-4.
4. Never colour alone: selected states use a thick outline, a check icon and the word "Selected"; errors use icon and text; markers differ by shape and label.
5. Honest over impressive: no fake progress percentages, no hidden mismatches.
6. Every map gesture has a non-map alternative (search, "Use my location", pin nudge buttons).

## 6. User flow

```
Step 1 Start  ->  Step 2 Shape  ->  Step 3 Distance  ->  3 proposals  ->  Routing  ->  Result  ->  (export) Start point sheet
```
"Step 1 of 3" counts start, shape and distance only. Proposals and result sit outside the count so the promise of three steps holds.

## 7. Functional requirements

Priority: **P0** must for v1, **P1** should, **P2** later. Acceptance criteria (AC) are written so they can be tested.

### 7.1 Start location (Step 1)

| ID | Requirement | Pri |
|---|---|---|
| FR-1.1 | The user can set the start by **address or place search**. Results appear as a short list; selecting one drops the pin. | P0 |
| FR-1.2 | The user can set the start by **"Use my location"** (GPS). Location is requested on tap only, never on page load. | P1 |
| FR-1.3 | The user can set the start by **dropping a pin**: a fixed crosshair at the map centre, the user pans the map, then taps "Set pin here". Nudge buttons move the pin in about 50 m steps. Dragging the pin is secondary. | P0 |
| FR-1.4 | Start and finish are the same point, always. | P0 |
| FR-1.5 | "Choose your shape" is enabled only once a start exists. | P0 |
| FR-1.6 | **Edit start** (from the result and from the shared-link banner) returns to Step 1 with shape, distance and settings kept. The primary button reads "Show 3 proposals" and skips steps 2-3; "Edit shape" and "Edit distance" are quiet links. | P0 |

AC:
- GPS denied or unavailable: an inline message under the button (not a modal) names the two other ways to continue. The button stays, marked "Unavailable".
- Address not found: the message sits next to the field, the typed text is kept, and it suggests checking the spelling or dropping a pin.
- Long addresses truncate with an ellipsis; the full text stays available (title attribute / screen reader).

### 7.2 Shape (Step 2)

| ID | Requirement | Pri |
|---|---|---|
| FR-2.1 | A grid of large cards for predefined shapes: **square, "27", heart, star**. | P0 |
| FR-2.2 | **Type it:** 1-4 characters, letters A-Z and digits 0-9, converted locally into a letter shape. Counter shown ("2/4"). | P1 for "27" only; P1 for general text |
| FR-2.3 | **Describe it:** words are matched against a fixed keyword library (for example heart, star, square, box). The screen states plainly that there is no AI. | P1 |
| FR-2.4 | **Custom outline:** the user draws their own closed outline on the map (CLAUDE.md build step 5). | P2 |
| FR-2.5 | Shape names and keyword libraries are per-locale data, not code. | P0 |

AC:
- Too long or unsupported characters: field-level message with the limit and allowed characters; the typed value is preserved.
- No keyword match: message "We don't have a shape for '{query}'. These 3 are the closest.", followed by three tappable closest-shape cards and a link back to the shape list. Never a dead end.

### 7.3 Distance and settings (Step 3)

| ID | Requirement | Pri |
|---|---|---|
| FR-3.1 | Distance **2-30 km**, large readout in km (decimal point, for example "10.5 km"), stepper in 0.5 km steps, slider, and quick chips (5, 10, 15, 21 km). | P0 |
| FR-3.2 | **Road preference**, chosen per route: **Quiet** (footpaths, parks, quiet streets; the shape is less exact) or **Accurate shape** (anything walkable; the shape fits best). Each carries a one-line consequence. | P0 |
| FR-3.3 | **Maximum deviation** in a closed "More options" disclosure: 5, 10, 15, 20%. Default 10%. | P0 |
| FR-3.4 | Primary button: "Show 3 proposals". | P0 |

### 7.4 Three proposals

| ID | Requirement | Pri |
|---|---|---|
| FR-4.1 | The app always shows **exactly three** proposals before any routing. Each previews the ideal shape placed at the start and scaled to the requested distance, with an approximate distance. | P0 |
| FR-4.2 | One proposal is selected (thick outline + check + "Selected"); one "Make route" button. Back keeps all inputs. | P0 |
| FR-4.3 | **Working assumption:** for a predefined or typed shape, the three proposals are three placements of the same shape around the start (start at the bottom, on the left, on the right). For a described shape with no exact match, they are the closest shapes. See open question OQ-1. | P0 |

### 7.5 Routing

| ID | Requirement | Pri |
|---|---|---|
| FR-5.1 | Routing shows a short, honest progress state with a cancel action. No fake percentages. On completion it moves automatically to the result. | P0 |
| FR-5.2 | Route generation follows section 8. | P0 |

### 7.6 Result

| ID | Requirement | Pri |
|---|---|---|
| FR-6.1 | Map grows to about 60% of the viewport and shows the real route (solid, thick line). | P0 |
| FR-6.2 | Show the **real distance** next to the target and margin. | P0 |
| FR-6.3 | Switch **"Show ideal shape"** overlays the ideal shape (thin, dashed, neutral dark) with a legend. | P0 |
| FR-6.4 | Two export actions side by side: **Download GPX** and **Copy link**. Each opens the start point sheet first (7.7). | P0 |
| FR-6.5 | Secondary actions: Edit start (re-routes from the new start), Edit settings, New route. | P0 |
| FR-6.6 | A one-line safety reminder near the export actions: "Check the route for traffic and surface before you run. Routes are suggestions." | P0 |

Result states (all keep inputs, all show icon + text):

| State | Behaviour |
|---|---|
| Distance outside the margin | Shows actual distance, target and margin; states plainly that it is outside; offers "Change distance" and "Try another proposal". The route stays viewable and exportable. |
| No route found (start in water or unroutable) | Explains the start cannot be routed; points to "Edit start". |
| Offline | Plain message naming the connection; "Try again". |
| Routing service error | Our failure, so a short "Sorry" is allowed; "Try again". |

### 7.7 Start point choice on export (privacy)

The builder decided this is a requirement, not an option.

| ID | Requirement | Pri |
|---|---|---|
| FR-7.1 | Tapping "Download GPX" or "Copy link" opens a compact bottom sheet **on every export**; it is never skipped silently. | P0 |
| FR-7.2 | One two-option radio group "Start point": **Exact start** (preselected for both GPX and link) and **Move start nearby**. | P0 |
| FR-7.3 | "Move start nearby" does **not** re-route. It rotates the loop so start and finish become a different point on the same route, at least about 300 m along the route from the real start. Applies to both GPX and link. | P0 |
| FR-7.4 | The map above the sheet updates immediately: a filled marker "Start in file and link" and, only when different, a hollow ring "Your start". The route line does not change. The ring is never exported. | P0 |
| FR-7.5 | Privacy line: "Your link and GPX include the start point. Move it so it isn't your front door." Helper under the second option: "Start and finish move about 300 m along the same route. The route stays the same." | P0 |
| FR-7.6 | The confirm button names the action ("Download GPX" / "Copy link"). On confirm the sheet closes and a visible, screen-reader-announced confirmation appears ("Link copied."). | P0 |

AC: with "Move start nearby" selected, the exported GPX starts and ends at the moved point; a link opened by someone else contains only the moved start, nothing about the original.

### 7.8 Shared link entry

| ID | Requirement | Pri |
|---|---|---|
| FR-8.1 | The link encodes start, distance, shape and settings. It opens with everything prefilled on the proposals step, because the start is someone else's location. | P0 |
| FR-8.2 | A banner states where the settings came from and offers "Edit start": "You're opening someone else's route. Start, distance and shape are ready." | P0 |
| FR-8.3 | State is serialisable from the start (URL-safe). See open question OQ-4 on re-routing differences. | P0 |

## 8. Route generation (to validate with a prototype)

From `CLAUDE.md`:

1. Take the shape as a closed outline in latitude/longitude, placed so that it passes through the chosen start.
2. Scale the outline so its length approximates the target distance.
3. Sample waypoints along the outline. First and last waypoint are the start, so the loop closes in one place.
4. Ask the routing service for the pedestrian route between consecutive waypoints; sum the lengths.
5. Adjust the scale and repeat for a few iterations until the total is within the user's margin (target: about 5% where possible, never beyond the user-set maximum without saying so).
6. Draw the real route, the ideal shape faintly beneath it, and the actual distance.

Logic that must live in clearly named, tested functions: shape scaling, waypoint placement, loop closure, distance calculation, loop rotation for "Move start nearby".

**Loop rotation checks:** along-route distance does not guarantee straight-line distance (a route can double back). The moved start should also be meaningfully away in a straight line (about 150 m or more). Note that the moved route still passes the real start, so "Move start nearby" reduces exposure but does not hide the location completely. Say this honestly in the UI copy if it can be done in one line.

## 9. Non-functional requirements

### Platform and technology
- Mobile-first web, designed for 360-430 px wide; desktop must not break (centred column).
- One self-contained `index.html`. Leaflet pinned and loaded from a CDN with OpenStreetMap tiles is the one accepted exception to "no external libraries" (CLAUDE.md). The sketch itself is fully self-contained.
- Handles dynamic browser chrome and safe-area insets so the sticky button is never hidden.
- GPS needs HTTPS, so a shared link needs hosting (for example as an artifact).

### Accessibility
- Touch targets at least 44 x 44 pt; body text at least 16 px (prevents iOS zoom on focus).
- WCAG AA contrast: white text on the accent must reach 4.5:1 (sketch uses `#C8400B`, about 4.9:1); route line and control borders at least 3:1 against their background.
- Every icon-only control has a text label; real buttons, labels and a native radio group.
- Live regions announce errors, "Link copied.", the start-point change ("Start moved about 300 m along the route") and routing completion.
- The map has a text equivalent: "Route of {distance_km} km, start and finish at {street}." When the start is moved it names the shared start, not the real one.

### Localisation readiness
- All strings in one object keyed by id; no concatenated sentences; named placeholders (`{distance_km}`, `{target_km}`, `{margin_pct}`, `{query}`, `{max_chars}`, `{street}`, `{step}`, `{total}`).
- Numbers and units through one locale-aware formatter, with a non-breaking space between number and unit.
- Leave 30-40% expansion room in buttons, chips and cards; buttons may wrap to two lines.
- Shape names and keyword libraries are per-locale data.

### Copy rules
Sentence case, verb-first buttons, plain language, errors that name the next step, no exclamation marks, no "please"; "Sorry" only for our own failures. Distances in km with a decimal point.

### Privacy, security and external services
- Send only what is needed to external services: coordinates and search text. Nothing else.
- No secrets in code or chat. If a routing service needs a key, discuss where it lives first; it never goes into the shared file.
- Validate all input (distance, address, shape text, link parameters) and show friendly messages; technical detail goes to the console only. Render user text safely (no raw HTML).
- No company data and no personal data beyond the start the user chooses. If that changes, rethink where the app is hosted and how it is shared.
- Respect service usage policies: Nominatim at most one request per second with a generic app identifier.

## 10. Data and storage

- v1 keeps nothing server-side; settings and (later) saved shapes live in `localStorage` on this browser.
- Saved routes with JSON backup/restore are out of scope until decided (OQ-6).

## 11. Success measures (proposed, to confirm)

| Measure | Target |
|---|---|
| Time from opening to GPX or link, on a phone | about 60 seconds or less |
| Routes whose real distance is within the user's margin | 90% or more on real addresses |
| Shapes recognised by a person who did not choose them | 4 of 5 for the four predefined shapes |
| Exports where the privacy sheet was shown | 100% |
| Taps from Step 1 to GPX with defaults | at most 9 |

Because the app is personal and has no analytics (and should not add any), measures are checked by hand testing with real addresses, not telemetry.

## 12. Milestones

Smallest useful version first; each step works in the browser, on a real address, before the next begins (CLAUDE.md).

| # | Milestone | Done when |
|---|---|---|
| M0 | **Design sketch** | Clickable prototype with all states exists (done: `design/`). |
| M1 | Map and start selection | Click-to-set and address search work on a real address; pin nudge works. |
| M2 | Distance input and the square | A loop route over real paths is drawn from the start. |
| M3 | Distance accuracy | Iteration brings the real distance within the margin; actual distance shown. |
| M4 | Predefined shapes incl. "27", three proposals, result states | Heart, star, "27" route recognisably; all error states reachable. |
| M5 | Export | GPX download, link, start point sheet with "Move start nearby" and loop rotation, tested. |
| M6 | Typed and described shapes | Keyword library and local letter shapes. |
| M7 | Review | New conversation reviews with `CODE_REVIEW.md`; no blockers open. |
| Later | Custom drawn outline; saved shapes and backup; stretch shapes | Only after v1 is validated. |

Definition of done for v1 (CLAUDE.md): it works in the owner's browser with real addresses and the distances are checked; logic tests (plain test page or node script, no installs) are green; review has no open blockers.

## 13. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| A free pedestrian routing service cannot hit both shape fidelity and distance tolerance. | Core promise fails. | Spike in M1-M3 before building more UI; test several services; keep "Show ideal shape" so the mismatch is visible. |
| The public OSRM demo is car-oriented and has no pedestrian profile. | Wrong routes. | Verify before relying on it; look at pedestrian-capable public services; if a key is needed, the user adds it, never in the file. |
| Shape fidelity versus real streets: thin letter shapes (like "27") snap badly. | Shape unrecognisable. | Scale shapes to thick outlines; allow larger distances for text shapes; warn when a shape is too small for the distance. |
| "Cannot be run safely" is the biggest named risk. | Safety. | Reminder copy now; in the working app, prefer paths and quiet streets for the Quiet mode; investigate flagging busy roads and unlit paths from routing data. |
| Moving the start still passes the real start. | Privacy exposure is reduced, not removed. | State it honestly; enforce a straight-line minimum; keep Exact start's warning line. |
| A moved start in the link makes the recipient re-route differently from what the sender saw. | Confusion. | Decide OQ-4 (inputs only, or also the route polyline). |
| Public tile and search services have usage limits. | App stops working. | Respect policies; cache; keep a friendly offline/service-error state. |

## 14. Open questions and decisions

### Decided
- **D1 Start exposure:** an option to adjust the start is required. "Edit start" on the result; "Start point" choice on export with Exact start (default) and Move start nearby; chosen start shown on the map before export; link recipients can edit the start too.
- **D2 Language:** English only for now; localisation-ready structure.
- **D3 Protected figures** (Mickey Mouse): set aside; legal check needed before reopening.
- **D4 No AI:** shape description uses a fixed keyword library; typed text is converted locally.
- **D5 Route style:** real streets and paths by default; a switch shows the ideal shape for comparison.
- **D6 Validation first:** always three proposals before any routing.

### Open
| ID | Question | Working assumption |
|---|---|---|
| OQ-1 | What are the three proposals for a chosen shape? Three placements of that shape, or three different shapes? | Three placements (start bottom, left, right). Needs confirming; "three different shapes" would make the shape step feel redundant. |
| OQ-2 | How much safety signal does the working app give: a reminder only, or flags for busy roads and unlit paths? | Reminder only in v1. Depends on routing data. |
| OQ-3 | Without a score, is the "Show ideal shape" overlay enough to judge fit, or should the result add a plain-language fit line ("The shape fits well" / "The shape is approximate")? | Overlay only in the sketch. Decide before build. |
| OQ-4 | Does the link encode inputs only (short, may re-route differently) or also the route polyline (exact, longer URL)? | Inputs only. |
| OQ-5 | Typed text limit and character set: 1-4 characters, letters and digits only; are lowercase, accents and spaces in or out? | Letters and digits only, case-insensitive. |
| OQ-6 | Saved routes with JSON backup/restore? | Leave out of v1. |
| OQ-7 | Deviation margin default and range. | 10%, choices 5/10/15/20%. |
| OQ-8 | **Sharing scope.** `CLAUDE.md` says the app is a personal tool and "nothing is shared", while the design brief and this PRD include sharing a GPX file or link with a few people. Which is right? | Sharing is in scope for v1 (the brief and the privacy requirement depend on it). Update `CLAUDE.md` answers 1-2 to match. |
| OQ-9 | **Device.** `CLAUDE.md` mentions clicking on the map (desktop-style); the design is phone-first. | Phone-first, desktop must not break. |

## 15. Appendix: reference to the prototype

The clickable sketch (`design/project/Main.dc.html`, published as a private artifact) covers: start (first visit, GPS denied, address not found, pin placement, start confirmed, edit arrival), shape (grid, typed error, no match), distance (with and without more options), three proposals, routing, result (success, ideal shape shown, outside margin, no route, service error, offline), start point sheet (exact, nearby, confirmed) and the shared-link entry. Its limits: the map is illustrative, routes are pre-drawn on a street grid, and typed text always previews as "27".
