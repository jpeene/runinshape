# RunInShape: Product Requirements Document

| | |
|---|---|
| Status | Draft 2 (18 December 2026). Section 16 added: shape quality, Google Maps export, text shape input |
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
2. **Distance honest.** The real distance is always shown, and stays within a margin the user sets (default 20% for now, see D7).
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
| FR-3.3 | **Maximum deviation** in a closed "More options" disclosure: 5, 10, 15, 20%. Default 20% for now (D7); to be tightened once the shape search of section 16 is in. | P0 |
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
5. Search for the best candidate: vary orientation, scale and waypoint placement, and keep the candidate with the best shape-match score whose real distance is within the user's margin (default 20%). The old rule "stop as soon as the distance is within 5%" is replaced; see section 16.3 and 16.4.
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
| M8 | **Benchmark and shape-match score** (round 2) | A node script scores a fixed set of places x shapes x distances with the metric of 16.3 and prints a table; baseline numbers of the current build are saved. No app behaviour changes. |
| M9 | **Shape search** (round 2, built 18 Dec 2026; full benchmark and by-eye check still open) | 20% margin; rotation, anchor and scale search; retrace allowed; anytime search with a time budget and a stop button. Benchmark score clearly beats the M8 baseline. |
| M10 | **Stroke shapes and pen-written "27"** (round 2) | Shape model with strokes and pen-up connectors; "27" is written as a pen path. |
| M11 | **Text shape input** (round 2) | A shape pasted or typed as text is validated, previewed, routed and saved. |
| M12 | **Google Maps export** (round 2) | A button opens the route as a Google Maps walking-directions link; GPX download as the exact fallback. Tested on the owner's phone. |
| Later | Saved shapes and backup; stretch shapes (Mickey Mouse: legal check first, D3) | Only after v1 is validated. |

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
- **D7 Distance margin (18 Dec 2026):** 20% for now, up from the 5% in the first build. The margin is a hard limit inside which the shape is optimised, not a stop condition. Revisit (tighten) once the shape-match score exists. Closes OQ-7.
- **D8 Text shape input (18 Dec 2026):** the builder wants to type or paste a shape as text into the app. This is input for the builder's own use, not sharing with other people, so OQ-8 stays as in `CLAUDE.md` (personal tool).

### Open
| ID | Question | Working assumption |
|---|---|---|
| OQ-1 | What are the three proposals for a chosen shape? Three placements of that shape, or three different shapes? | Three placements (start bottom, left, right). Needs confirming; "three different shapes" would make the shape step feel redundant. |
| OQ-2 | How much safety signal does the working app give: a reminder only, or flags for busy roads and unlit paths? | Reminder only in v1. Depends on routing data. |
| OQ-3 | Without a score, is the "Show ideal shape" overlay enough to judge fit, or should the result add a plain-language fit line ("The shape fits well" / "The shape is approximate")? | Overlay only in the sketch. Decide before build. |
| OQ-4 | Does the link encode inputs only (short, may re-route differently) or also the route polyline (exact, longer URL)? | Inputs only. |
| OQ-5 | Typed text limit and character set: 1-4 characters, letters and digits only; are lowercase, accents and spaces in or out? | Letters and digits only, case-insensitive. |
| OQ-6 | Saved routes with JSON backup/restore? | Leave out of v1. |
| OQ-7 | Deviation margin default and range. | **Closed by D7:** default 20%, choices 5/10/15/20%. |
| OQ-8 | **Sharing scope.** `CLAUDE.md` says the app is a personal tool and "nothing is shared", while the design brief and this PRD include sharing a GPX file or link with a few people. Which is right? | Sharing is in scope for v1 (the brief and the privacy requirement depend on it). Update `CLAUDE.md` answers 1-2 to match. |
| OQ-9 | **Device.** `CLAUDE.md` mentions clicking on the map (desktop-style); the design is phone-first. | Phone-first, desktop must not break. |

## 15. Appendix: reference to the prototype

The clickable sketch (`design/project/Main.dc.html`, published as a private artifact) covers: start (first visit, GPS denied, address not found, pin placement, start confirmed, edit arrival), shape (grid, typed error, no match), distance (with and without more options), three proposals, routing, result (success, ideal shape shown, outside margin, no route, service error, offline), start point sheet (exact, nearby, confirmed) and the shared-link entry. Its limits: the map is illustrative, routes are pre-drawn on a street grid, and typed text always previews as "27".

---

## 16. Round 2: shape quality, Google Maps export, text shape input (18 December 2026)

Source: the builder's observations on the working app. The heart works well; other shapes do not. Three asks: make the shapes come out right, open the route in Google Maps on a phone, and let the builder enter a shape as text.

### 16.1 What limits the current build (checked in `index.html`)

| Observation | Where it comes from |
|---|---|
| The shape is never rotated. The heart's tip always points south, the square is always axis-aligned. | `buildPlan` only scales and translates the outline. Orientation is a free parameter that is not used. |
| "27" is the outline of two block digits, so the route circles both sides of every stroke and the digit shapes come out fat. | `TWO_SEVEN` is a ring of block-digit corners. |
| Every outline point must be passed exactly once, and every out-and-back is deleted. | `removeSpurs` drops all turn-arounds except at sharp corners of the ideal shape. |
| The search stops at the first candidate within 5% (at most 6 tries). Nothing measures how well the shape matches. | `TOLERANCE`, `MAX_TRIES`, `withinTolerance`. Only distance is scored. |
| Search time is bounded by the public router: one request per 1.1 s. | `ROUTE_MIN_GAP_MS`. |
| There is no export of any kind (M5 not built). A custom shape can only be drawn on the map as a closed polygon of up to 20 points. | `MAX_DRAW_POINTS`, no GPX or link code. |

The heart probably works because it is smooth and round: a street network can approximate a curve in many ways. Corner shapes (square, "27") only work if the shape lines up with the street grid, which is exactly the freedom that is missing.

### 16.2 The builder's list, challenged

| Point | Verdict | What changes or is added |
|---|---|---|
| 1.1 Free orientation | **Agree, with limits.** A heart upside down is no heart, and "27" must stay readable. | Allowed rotation per shape: square and star free; heart within about 45 degrees; text shapes within about 30 degrees; never mirrored. Switch "Keep north up" for people who want the old behaviour. **Added:** which point of the shape sits on the start, and in which direction the loop is run, is chosen by the search and is never a user setting (nobody cares where on the shape the run begins). The start may also lie a short way off the outline, reached by a lead-in that is run out and back (counts as retrace, see 1.3). |
| 1.2 "27" written like a pen | **Agree.** | Shapes become pen paths: strokes plus short pen-up connectors (16.5). The 2 and the 7 are each one stroke of a thin line. Thin glyphs are hard on a street network, so glyphs stay simple (few curves) and the scale search may use the full margin. |
| 1.3 Short sections may be run twice | **Agree, decided by the metric, with a cap.** | A turn-around is kept when keeping it lowers the shape error, instead of being deleted by rule. Cap: at most 10% of the route length is run twice, in short pieces (about 300 m or less each). Retraced pieces count twice in the real distance. |
| 1.4 Margin 5% to 20% | **Agree.** Note the change of meaning. | The margin is now the hard limit inside which the shape is optimised, not a stop condition. A 10 km request may come back as 12 km; the result says so plainly. Decision D7. |
| 1.5 A shape-match metric | **Agree.** | Defined in 16.3. Mostly about whether the shape is covered. Stray detours count only lightly, and an out-and-back line (such as a line from the start to a heart and back) is not counted at all, so a recognisable shape is not punished. Insensitive to a small overall shift; calibrated by eye. Also the test oracle for the benchmark. |
| 1.6 More time to perfect, speed later | **Agree.** | An anytime search with a time budget instead of an arbitrary tries parameter (16.4). The best candidate so far is shown while it improves; a stop button ends it. Honest progress: "Option 7 of about 40", no fake percentage. |
| Added: benchmark first | Proposed | Routing is live and noisy, so "better" cannot be judged by eye on one address. A fixed set of places, shapes and distances is scored before and after every change (16.8). Build this before changing the search. |
| Added: find the orientation cheaply | Proposed | See 16.4. Candidate ways to learn the best orientation without one routing request per angle. |
| Added: snap waypoints before routing | Proposed | A waypoint in the middle of a block makes the router drive into a side street and back. Moving waypoints onto nearby junctions or street segments beforehand attacks the cause of spurs rather than cleaning up afterwards. |
| Added: offer the best three orientations | Proposed, P1 | Once orientations are scored, the three best distinct ones are the natural "three proposals" of FR-4.3 (instead of three arbitrary placements). |
| Added: say when a shape is too small for the area | Proposed, P1 | If every candidate scores poorly, say so and suggest a larger distance or another shape. |

### 16.3 Shape-match score

Let the *ideal* be the placed, rotated and scaled shape, sampled every 25 m along its ink strokes (pen-up connectors are not ink). Let the *route* be sampled every 25 m.

- **Coverage C:** the mean distance from each ideal ink sample to the nearest route point. Answers "is the shape drawn?".
- **Stray S:** the mean distance from each route sample to the nearest ideal ink sample. Answers "does the route add noise?", and is forgiving on purpose: a recognisable shape with a line out to the start and back is still that shape. Not counted: samples on pen-up connectors, on the lead-in, and on any other out-and-back piece (up to the 10% cap of 1.3). Of the remaining samples the worst 10% are ignored. Stray carries a lower weight than coverage.
- **Tail T:** the 90th percentile of the *coverage* distances only (not the stray ones), so one missing part of the shape cannot hide behind a good mean, while a long lead-in cannot raise it.
- **Shift tolerance:** before measuring, the ideal may be shifted by the translation that minimises the error, up to 10% of the shape's size. A recognisable shape drawn 40 m east of where it was meant is still the shape. The overlay on the map is drawn at that fitted position.
- **Size normalisation:** divide by the shape's diagonal so the number does not depend on the distance asked.
- **Result:** shape error E = (C + T + w x S) / (2 + w), with a stray weight w of about 0.5 (set at calibration), as a percentage of the shape size, shown to the user as "Shape match" from 0 to 100 (100 = lies on the outline).
- **Calibration (done 18 Dec 2026):** the builder rated 12 real routes by eye (3 per shape, scores hidden; saved in `tests/baseline/calibration-2026-12-18.txt`). The score ordered the ratings well (5 of 48 rating pairs the wrong way round), and changing the weights of C, T and S did not improve that; dropping the size normalisation made it much worse. So only the scale was changed: match = 100 x (1 - E / 0.07). On that scale about 75 and up looked good, 50 to 75 okay, below 50 bad, with noise around 50 to 65 (the builder rated a rough square "good" at 52 and a star "bad" at 52). Only 12 ratings: re-check when the shapes (M10) or the metric change.
- **Follow-up on the disagreements (18 Dec 2026).** Four routes were scored against the builder's rating. Two the builder, looking again at large drawings, called unclear (a star and a "27" first rated "bad", now "between okay and good"); they are treated as ambiguous and left out of the fit, so absolute ratings are noisy near the middle. One is a wobbly 10 km square rated "good": it has bulges of up to about 5% of its size, yet reads as a clear square. One is a 5 km heart rated "okay" whose top cleft is not pronounced enough. Tried and rejected on the data: a wobble tolerance (deviations below 0.5% to 3% of the shape size cost nothing) and smoothing the route before scoring (2% to 10% of the shape size). Neither reduced the wrong-order pairs (3 of 32 informative pairs stay wrong). The cleft idea (distance from the ideal cleft to the route) does not separate the heart ratings either (the 10 km heart rated "okay" has the best cleft of all). Conclusion: the score is good enough to rank candidates for the search (M9); simple shapes such as a square seem to be forgiven more than the score allows, and missing features are not yet measured. Do not tune further on 12 absolute ratings. Instead, collect pairwise judgements ("which of these two looks more like the shape?") on real M9 candidates, which is both easier for the builder to give and exactly the decision the search has to make.
- **Not scored initially, only tracked:** order of traversal (discrete Fréchet distance), to catch routes that touch every part of the shape in a tangled order.

Selection rule: among candidates with a real distance within the margin, take the best shape match. Among candidates whose match is within about 5% of the best, prefer the one closest to the requested distance.

### 16.4 Search and the time budget

Stages. Each stage uses the result of the one before; the app can stop after any of them.

1. **Orientation scan:** rank candidate rotation angles (and anchor points) cheaply (table below), keep the best few.
2. **Scale fit:** for each kept orientation, find the scale that brings the real distance into the margin (existing interpolation logic, reused).
3. **Refine:** nudge single waypoints or the shape's position by a few tens of metres and keep changes that improve the score (a local search).
4. **Pick and show:** apply the selection rule of 16.3, draw the route and the ideal shape, state the real distance and the shape match.

Ways to learn the best orientation quickly:

| Way | Cost | What it needs | Notes |
|---|---|---|---|
| A. Street-fit proxy | One request to a street-data service for the area, then all angles and scales are scored on the device in milliseconds | New external service: Overpass API (OpenStreetMap data), sending the bounding box only. CORS and fair-use limits to be verified. | Scores each angle by how close the ideal outline runs to real streets. Needs no routing request. Probably the strongest option; a 5 km area of a city may be several MB. |
| B. Dominant street bearing | Same data as A | Same | A histogram of street directions gives the grid angle. Good for squares and "27"; useless for smooth shapes. |
| C. Coarse router scan | About 12 routing requests (30 degree steps), 13 s at 1.1 s per request | Nothing new | Uses the real router and the real metric. Simple and robust; slow. |
| D. Local router | One street-data download, then own routing on the device with no request limit | A graph build and shortest-path code in the single file | The big step; removes the request limit entirely. Only if A to C prove too slow. |

The M9 spike decides between them with the benchmark: which proxy ranks angles the same way as the final routed score does. Start with C because it needs nothing new, and try A in parallel.

Time budget (first version, deliberately generous): up to 2 minutes and at most 100 routing requests per route, both constants in one place. Later: speed-ups (A, D, caching per area). The routing service asks for no heavy usage, so the request budget must be checked against its policy before it is raised (OQ-10).

### 16.5 Shape model v2 and text input

**Model.** A shape is an ordered list of *strokes*. A stroke is a polyline, open or closed. Between consecutive strokes the path travels in a straight line from the end of one stroke to the start of the next (a *pen-up connector*); the route follows streets there and the connector is not scored as ink. The last stroke returns to the start the same way. The strokes and connectors together form one closed loop, so the start can be any point on it and the loop can be run in either direction. The search chooses both (and, for a shape with several parts, the order of the parts); none of this is a user setting. The built-in square, heart, star become one closed stroke each (nothing changes for them); "27" becomes two open strokes.

**Why this matters for shapes that are not text.** Strokes only change things for shapes that are not a single outline. A shape made of several parts (a face: outline, two eyes, a mouth; a house with a door and a window) cannot be drawn as one outline, so the parts are separate strokes joined by connectors. A connector is only travel: it is not scored as shape, but its length counts in the real distance, so the parts use up distance that the ink cannot. Shapes are therefore designed with their parts close together, and the search tries the order of the parts that keeps the connectors short. A shape that is a line rather than an outline (a lightning bolt, an arrow, a stick figure) is an open stroke; the old approach of tracing its outline would circle both sides of a thin line.

**Text format (proposal, finalised in M11).** One line, easy to type, paste and for an AI assistant to write:

```
RIS1|<name>|<stroke>|<stroke>|...
stroke = c:x,y x,y ...   (closed)   or   o:x,y x,y ...   (open)
```

Example: `RIS1|Square|c:0,0 100,0 100,100 0,100`. Coordinates are plain numbers, y up (north), any scale; the app normalises them. The shape carries no location; the app places it at the chosen start. The format is for the builder's own input: type or paste it into a box in the custom-shape step, see a preview, then use it. A shape can also be copied out as text (so one drawn on the map can be kept in a note and pasted back).

**SVG path input (P1).** Also accept SVG path data limited to the commands M, L, H, V, Z (upper and lower case), plus C and Q flattened to short lines. The SVG y-axis points down; the app flips it.

**Limits and validation (all input is untrusted text).** At most 4,000 characters, 12 strokes, 400 points in total; numbers must be finite and within plus or minus 100,000; name up to 24 letters, digits, spaces or hyphens; each stroke at least 2 points (3 if closed); the shape must not be flat or tiny (existing `validateDrawing` idea). Friendly messages name the problem and the position ("Stroke 2 has a point that is not a number"). Names are shown as text, never as HTML. Technical detail goes to the console.

**Storage.** Shapes entered as text are kept in `localStorage` next to the drawn custom shape, in this browser only. Nothing is sent anywhere.

### 16.6 Google Maps export

Checked in Google's Maps URLs documentation on 18 December 2026:

- Link form: `https://www.google.com/maps/dir/?api=1&origin=...&destination=...&waypoints=a|b|c&travelmode=walking`. Coordinates are allowed (`lat,lon`, comma encoded as `%2C`, separator `|` as `%7C`).
- **Waypoint limit: 3 on mobile browsers, 9 otherwise.** URL length limit 2,048 characters.
- Not stated, so to be tested on the owner's phone: whether origin and destination may be the same point; whether the Google Maps app (as opposed to a mobile browser) allows more than 3 waypoints; whether waypoints act as stops or pass-through points.

Consequence: Google plans **its own** walking route between the points it is given. With at most 3 to 9 waypoints it cannot follow our route street by street, so the shape can be lost between points. An exact line needs a file format (GPX) opened in an app that follows it (for example a running or hiking app). The Google Maps link is therefore a convenient approximation, and the app says so.

Design:

1. **Choose the points.** From the final route pick the few points (3 to 9, depending on the limit that applies) that keep Google's route closest to ours: corners and turns of the shape first, spread along the route, each on a real street point of our route.
2. **Check the choice.** Route through exactly those points with our own router and score the result with 16.3. This is a stand-in for what Google will draw, not the same thing. If the score drops a lot, say so in one line next to the button.
3. **Open in parts (P1).** For an exact-ish route on a phone with the 3-waypoint limit: "Part 1 of N", "Part 2 of N", each its own link whose origin is the previous destination. Keeps Google's deviation local.
4. **Always offer GPX download** as the exact version (PRD FR-6.4, same button row).
5. **Phone delivery.** On a phone the button is a plain link and opens the Google Maps app. Where the page is open on a computer, "Copy link" and (where the browser offers it) the share sheet get the link to the phone.
6. **Privacy.** The link contains the start point and is opened on Google's service by the builder's own tap. The start-point sheet of 7.7 applies when a link or file is shared with someone else; for opening on the builder's own phone it adds nothing (OQ-11).

### 16.7 Requirements

| ID | Requirement | Pri |
|---|---|---|
| FR-9.1 | The distance margin defaults to 20% and is a hard limit for the search (D7). | P0 |
| FR-9.2 | A shape-match score per 16.3 is computed for every candidate and shown on the result as "Shape match" next to the real distance. | P0 |
| FR-9.3 | The search varies orientation within the allowed range per shape, with a "Keep north up" switch. Text shapes are never mirrored. | P0 |
| FR-9.4 | The search chooses the start point on the shape and the direction of travel by itself (no user setting), and may accept a short lead-in from the start to the outline. | P1 |
| FR-9.5 | A turn-around is kept when it lowers the shape error. At most 10% of the route may be run twice, in short pieces. | P0 |
| FR-9.6 | The search follows the stages of 16.4 and the selection rule of 16.3. | P0 |
| FR-9.7 | The search is anytime: it shows the best candidate so far, has a stop button, and has a time and request budget (first version 2 minutes, 100 requests) kept in one place. | P0 |
| FR-9.8 | "27" is a two-stroke pen path. Shapes use the model of 16.5. | P0 |
| FR-9.9 | A benchmark script (16.8) scores a fixed set of cases offline from recorded router answers and, when asked, live. | P0 |
| FR-9.10 | The three best distinct orientations can be offered as the proposals of FR-4.3. | P1 |
| FR-9.11 | When every candidate scores poorly, the result says the shape is a poor fit for this area and suggests a larger distance or another shape. | P1 |
| FR-10.1 | The result has an "Open in Google Maps" button that opens a walking-directions link per 16.6. | P0 |
| FR-10.2 | Waypoints are chosen per 16.6 step 1, within the limit that applies, and the choice is checked with the shape-match score. | P0 |
| FR-10.3 | The app states plainly that Google plans its own path between the points and may differ from the drawn route. | P0 |
| FR-10.4 | GPX download is offered next to it as the exact version. | P1 |
| FR-10.5 | "Copy link", and the share sheet where available. | P1 |
| FR-10.6 | "Open in parts" for the 3-waypoint limit. | P1 |
| FR-11.1 | A text box in the custom-shape step accepts a shape in the format of 16.5, with live validation and a preview, then routes it like any other shape. | P0 |
| FR-11.2 | Invalid text gets a friendly message that names the problem; the text is kept in the box. Limits as in 16.5. | P0 |
| FR-11.3 | A shape (built-in or drawn) can be copied out as text. | P1 |
| FR-11.4 | SVG path data (M, L, H, V, Z, flattened C and Q) is accepted. | P1 |
| FR-11.5 | Shapes entered as text are saved in this browser only. | P1 |

### 16.8 Benchmark and definition of done for round 2

- **Cases:** about 5 places (a grid-like city centre, a canal city, a suburb, a village, a park edge; public landmarks, not the builder's home) x the shapes square, heart, star, "27" x 3 distances (5, 10, 15 km). The case list is a small data file in `tests/`.
- **Recording:** live router answers are saved as fixtures so the scoring and search logic can be tested offline and repeatably; refreshing the fixtures is a separate, rate-limited command.
- **Output:** a table of shape match, real distance, deviation, requests used and seconds taken, per case, before and after.
- **Unit tests** (plain node, no installs) for: the metric (identical shapes score 100; a shifted shape scores within the shift tolerance; a stray detour lowers the score), rotation ranges, stroke and connector handling, the text parser (valid, invalid, hostile input), Google link building (waypoint count, URL length, encoding).
- **M8 baseline (18 Dec 2026, current build, 60 cases, saved in `tests/baseline/m8-current-build.json`):** median shape match 62.6 (calibrated scale, see above). By shape: heart 71.6, star 70.3, square 53.7, "27" 50.6. Real distance within 5% of the target in 53 of 60 cases (the 5% margin of the old build; round 2 uses 20%). Worst cases are a 15 km square in Rotterdam and Amsterdam canal belt, and the Almere "27" at 10 and 15 km. Router requests per case: 1 to 6. Known limit: "27" is scored against the block-digit outline the app draws today, which flatters it (the gallery shows it is hard to read); it is re-scored against the pen path in M10.
- **M9 first measurement (18 Dec 2026, 12 cases: Utrecht, Amsterdam Westerkerk and Rotterdam Centraal x four shapes x 10 km, saved in `tests/baseline/m9-v2-subset-10km.json`):** median shape match 63.9 (M8 build) to 77.2 (shape search); better in 12 of 12 cases, worse in none. By shape: square 53.7 to 71.5, "27" 59.6 to 70.4, heart 73.0 to 80.3, star 70.3 to 80.1. Distance within 20% in 12 of 12 (within 5% in 9; the worst is a Rotterdam square at 19.3%, which the shape-search accepts because the match stays 71.5). Router requests per case 9 to 14 (budget 30), so about 10 to 15 seconds in the app. The search does not yet use the whole budget; a longer refine stage (finer angles, scale fit of the second-best angle) is the next lever. Still to do: the full 60-case run, and the builder's by-eye check.
- **Choice of options (18 Dec 2026, builder's request after a "27" at Domplein, Utrecht):** the builder saw better-looking tries during the search than the one the app ended on. The search now returns up to six options, one per orientation (inside the 20% margin preferred; one outside is shown dashed with its distance off), the suggested one first, and the result screen shows them as small drawings with match and distance so the builder picks by eye. For that "27" the options all scored 66 to 70, so the metric cannot tell them apart; this is the clearest sign that the block-digit "27" needs the pen-written version of M10, and it gives the pairwise by-eye data to calibrate with.
- **M10 first build (18 Dec 2026): pen-written "27".** A shape is now a closed loop in which every segment is ink or a pen-up connector (`fromStrokes`, `idealParts`, `plan.ink`). The "27" is a 2 and a 7, each one thin stroke, joined by two connectors: along the baseline from the 2 to the 7, and the way back over the top of the 2 through a via point. The score ignores connectors: they are not covered, do not pull the best-fit shift, and a route sample within 8% of the shape's diagonal that is nearer a connector than any ink is not counted as stray. The map and the option thumbnails draw connectors fainter and dashed. Rotation for the "27" is limited to +-20 degrees in steps of 5: at 30 degrees it no longer reads as text. Benchmark, 5 places at 10 km (`tests/baseline/m10-s27-pen-10km.json`; not comparable with the old block-digit "27" because the ideal is a different drawing): median match 78.6, from 64.6 (Almere) to 81.1; distance within 5% in four of five, Almere at 18.4%. With +-15 degrees Almere scored only 18.8 (every orientation scored 7 to 19; the streets there fit a "27" only at about 35 degrees, which is not readable), so the range was widened to 20 and the result screen now says when a shape fits poorly (match under 50, FR-9.11). Still to do: the stroke-based custom shapes and the text input (M11), where the same model is used.
- **Both "27" styles offered (18 Dec 2026, builder's request).** The shape list has "27 pen" (`s27pen`, the two-stroke pen path) and "27 block" (`s27`, the original fat digits, unchanged so the M8 baseline stays comparable). The list is now a grid of three columns; the pen card draws its connectors faint and dashed. The benchmark cases include both (`s27`, `s27pen`).
- **Done when:** the benchmark's median shape match beats the M8 baseline by a margin the builder accepts, the builder rates routes at the calibration addresses as clearly better by eye, the logic tests are green, the Google link has been opened on the builder's phone, and a fresh-conversation review with `CODE_REVIEW.md` has no open blockers.

### 16.9 Risks and open questions

| Risk | Impact | Mitigation |
|---|---|---|
| About 100 routing requests per route may exceed what the public router tolerates ("no heavy usage"). | The service blocks the app. | Check the policy before raising the budget; keep the budget one constant; prefer the street-data proxy (A) or a local router (D) to cut requests. |
| Overpass is a new external service and city areas are large downloads. | Slow, or blocked by fair-use limits. | Bounding box only; verify CORS and limits in a spike; fall back to C. |
| Rotation hurts recognisability (an upside-down heart). | A good score for a wrong-looking shape. | Per-shape rotation ranges; "Keep north up". |
| The score does not match what the builder thinks looks good. | Optimising the wrong thing. | Calibrate against the builder's own ratings; keep the overlay visible. |
| Google re-routes between our points. | The shape is lost on the phone. | State it; choose points with care; check with our own router; "Open in parts"; GPX as the exact fallback. |
| Thin pen-stroke glyphs are hard on a street network. | "27" stays rough in some areas. | Simple glyphs; full margin for scale; say when a shape is a poor fit (FR-9.11). |

| ID | Open question | Working assumption |
|---|---|---|
| OQ-10 | Request budget per route, and whether a second external service (Overpass) is acceptable. | 2 minutes and 100 requests for now, checked against the router's usage policy first; Overpass allowed if the spike shows it helps. |
| OQ-11 | Does the start-point sheet (7.7) also apply to the Google Maps link, or only when sharing with others? | Only when sharing with others. |
| OQ-12 | Text format: own one-line format plus SVG path input, or SVG path only? | Own format (short, easy for an AI assistant to write) plus the SVG subset. |
| OQ-13 | Is "Shape match" shown to the user, or kept as a developer number? (Closes OQ-3 if shown.) | Shown, as a plain number next to the distance. |
