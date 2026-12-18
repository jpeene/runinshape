# Routing spike (16 December 2026)

Goal: find a public routing service with a **pedestrian profile**, callable from the browser, with **no API key** (PRD risk 1, `CLAUDE.md` open choice).

Test: one short walk between two public landmarks (about 1 km apart in a city centre), sent with `curl` and an `Origin` header to see if the browser may call it. Only coordinates were sent.

| Service | Profile really used? | CORS from a browser | Key needed | Verdict |
|---|---|---|---|---|
| `router.project-osrm.org` (OSRM demo) with `/route/v1/foot/` | **No.** Returned 1300.2 m / 196 s, identical to the car result. The demo server ignores the profile. | `*` | no | **Not usable.** Confirms the warning in `CLAUDE.md`. |
| `routing.openstreetmap.de/routed-foot/route/v1/foot/` (OSRM, foot) | **Yes.** 972.3 m / 779.5 s, different from the car route 1300.2 m / 196 s. | `*` | no | **Candidate A.** OSRM API; many waypoints in one request (`a;b;c;...`). |
| `valhalla1.openstreetmap.de/route` (Valhalla, `"costing":"pedestrian"`) | **Yes.** 0.958 km, walkway and footpath manoeuvres. | `*` | no | **Candidate B.** Takes several locations in one request; pedestrian costing has tunable options that may map to "Quiet" vs "Accurate shape" (verify option names before relying on them). |

## What this means for the build

- Use Candidate A or B. Start with **A** (simplest API, geometry as GeoJSON), keep the service behind one small function so B can replace it.
- Both are community-run servers for OpenStreetMap. **Check and respect their usage terms and fair-use limits before M2** (not verified here). Keep requests few: send the whole loop as one multi-waypoint request instead of one request per pair when possible; this also changes step 4 in `CLAUDE.md`'s route generation (one request per iteration, not one per segment).
- Nothing in these tests needed a key. If a service later needs one, the user adds it; it never goes into the file or the chat.
- Still open for M2/M3: does a foot profile hit shape fidelity and distance tolerance on real streets? That is decided by testing a square and a heart on a real address, not by this spike.

## Usage terms (checked 16 December 2026, M2)

Source: the "Usage policy" section of `routing.openstreetmap.de/about.html` (short excerpt of the FOSSGIS policy).

- At most **one request per second**. The app spaces routing calls at least 1.1 s apart (`ROUTE_MIN_GAP_MS`).
- **No scraping, no heavy usage.** A personal tool making a few requests per route is within this. M3 iteration must stay at a handful of requests per route.
- Show the **OpenStreetMap attribution** (already on the map) and use a valid user agent / referrer. A browser sends its own; opening `index.html` by double-click sends no referrer. If the server ever rejects those calls, serve the file from localhost instead.
- The service logs requests (coordinates). The app sends only waypoint coordinates, nothing else.
- Decision: use Candidate A (OSRM foot) behind `routeUrl` / `parseRoute`, so Candidate B can replace it.
