# RunInShape

A running-route generator. Pick a start point, a distance and a shape; the app proposes a loop that, drawn on a map, looks like that shape. Every route starts and finishes at the same place.

A personal tool: one `index.html`, plain JavaScript and CSS, no npm, no build step.

## Use it

Open `index.html` in a browser (double-click), or serve the folder locally:

```powershell
node .claude/serve.js
```

then open <http://localhost:8780>. Opening the file by double-click sends no referrer to the map and routing services; if a service ever rejects the calls, use the local server.

1. Set the start: type an address, use your location, or drop a pin on the map.
2. Choose a shape (square, "27", heart, star, or your own drawing) and a distance (2 to 30 km).
3. Make the route. The solid line follows real paths, the dotted line is the ideal shape, and the real distance is shown.

## Tests

The shape, waypoint, loop-closure, distance and route clean-up logic is plain functions in one `<script id="ris-logic">` block, tested with a plain node script (no packages):

```powershell
node tests/logic.test.js
```

## Benchmark

`tests/benchmark.js` runs the real route search on a fixed set of places, shapes and distances (`tests/benchmark.cases.json`) and scores each route with the shape-match metric (`docs/PRD.md` 16.3). Router answers are recorded in `tests/fixtures/routes.json`, so a run needs no network:

```powershell
node tests/benchmark.js                      # replay recorded answers, print the table
node tests/benchmark.js --live               # ask the public router for answers not recorded yet (1 request per 1.1 s)
node tests/benchmark.js --out=tests/baseline/name.json --gallery=tests/out/gallery.html
node tests/benchmark.js --algo=v2 --live --budget=30 --vs=tests/baseline/m8-current-build.json   # the shape search (free rotation, 20% margin), compared with the old build
```

`--algo=v2` records its router answers in `tests/fixtures/routes-v2.json` and only reads `routes.json`. `--keepnorth` keeps the shape upright. Use `--only=` or `--pick=` for a small run: every live case costs about 10 to 15 requests to the public router.

`tests/baseline/m8-current-build.json` holds the numbers of the build before the round-2 changes. The 0-100 shape match is calibrated on 12 routes you rated by eye (`tests/baseline/calibration-2026-12-18.txt`): about 75 and up looked good, 50 to 75 okay, below 50 bad. `--calibrate=tests/out/calibrate.html` makes a fresh rating page.

## External services

Only coordinates and address text are sent. No keys are used.

| Service | Used for |
|---|---|
| [OpenStreetMap tiles](https://www.openstreetmap.org/copyright) and [Leaflet 1.9.4](https://leafletjs.com) (pinned, integrity-checked, from unpkg) | The map |
| [Nominatim](https://nominatim.openstreetmap.org) | Address search (at most one request per second) |
| `routing.openstreetmap.de` (OSRM, foot profile) | Walking routes (at most one request per second) |

Saved settings and the custom drawing stay in the browser (`localStorage`).

## Known limits

Routes are shortest paths through waypoints on a real street network, so shapes with thin parts (a star's points) come out rough, especially under about 5 km or in areas with few suitable streets. The router has no notion of shape. See `docs/ROUTING_SPIKE.md` for the routing-service research and `docs/PRD.md` for the product brief.

## Layout

| Path | What |
|---|---|
| `index.html` | The whole app |
| `tests/logic.test.js` | Logic tests |
| `tests/benchmark.js`, `tests/benchmark.cases.json`, `tests/fixtures/`, `tests/baseline/` | Benchmark, its case list, recorded router answers, saved results |
| `docs/` | Product brief and routing-service spike |
| `design/` | Clickable sketch prototype |
| `.claude/serve.js`, `.claude/launch.json` | Tiny local static server for previewing |
