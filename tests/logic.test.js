// Plain node test, no packages. Run:  node tests/logic.test.js
// Loads the pure-logic block (<script id="ris-logic">) out of index.html and tests it.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = html.match(/<script id="ris-logic">([\s\S]*?)<\/script>/);
assert(m, 'logic block not found in index.html');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(m[1], ctx);
const RIS = ctx.RIS;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}
// Objects made inside vm have another prototype, so compare as JSON.
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, (msg || '') + ' expected ' + b + ' +-' + tol + ', got ' + a);

test('isValidLatLon accepts real points and rejects bad ones', () => {
  assert(RIS.isValidLatLon(52.09, 5.12));
  assert(RIS.isValidLatLon(-90, 180));
  assert(!RIS.isValidLatLon(91, 0));
  assert(!RIS.isValidLatLon(0, 181));
  assert(!RIS.isValidLatLon(NaN, 0));
  assert(!RIS.isValidLatLon('52', '5'));
});

test('haversineM: 0 for same point, about 111.2 km per degree of latitude', () => {
  assert.strictEqual(RIS.haversineM({ lat: 52, lon: 5 }, { lat: 52, lon: 5 }), 0);
  near(RIS.haversineM({ lat: 52, lon: 5 }, { lat: 53, lon: 5 }), 111195, 200, 'one degree');
});

test('nudgeLatLon moves 50 m north and 50 m east (checked with haversine)', () => {
  const p = { lat: 52.0907, lon: 5.1214 };
  const n = RIS.nudgeLatLon(p.lat, p.lon, 50, 0);
  near(RIS.haversineM(p, n), 50, 0.1, 'north');
  assert(n.lat > p.lat && n.lon === p.lon);
  const e = RIS.nudgeLatLon(p.lat, p.lon, 0, 50);
  near(RIS.haversineM(p, e), 50, 0.1, 'east');
  assert(e.lon > p.lon && e.lat === p.lat);
  const s = RIS.nudgeLatLon(p.lat, p.lon, -50, 0);
  assert(s.lat < p.lat);
});

test('nudgeLatLon east step is wider in degrees at high latitude', () => {
  const lo = RIS.nudgeLatLon(0, 0, 0, 50).lon, hi = RIS.nudgeLatLon(60, 0, 0, 50).lon;
  near(hi / lo, 2, 0.01, 'cos(60) = 0.5');
});

test('parseCoords reads typed coordinates and rejects the rest', () => {
  same(RIS.parseCoords('52.0907, 5.1214'), { lat: 52.0907, lon: 5.1214 });
  same(RIS.parseCoords('  -33.86 151.21 '), { lat: -33.86, lon: 151.21 });
  assert.strictEqual(RIS.parseCoords('95, 5'), null, 'latitude out of range');
  assert.strictEqual(RIS.parseCoords('Church Street 14'), null);
  same(RIS.parseCoords('14 2'), { lat: 14, lon: 2 }); // a plain pair is valid
  assert.strictEqual(RIS.parseCoords(''), null);
  assert.strictEqual(RIS.parseCoords(null), null);
});

test('validateQuery trims, collapses spaces, and enforces 2..200 characters', () => {
  same(RIS.validateQuery('  Church   Street  '), { ok: true, value: 'Church Street' });
  assert.strictEqual(RIS.validateQuery('a').ok, false);
  assert.strictEqual(RIS.validateQuery('a').reason, 'short');
  assert.strictEqual(RIS.validateQuery('   ').reason, 'short');
  assert.strictEqual(RIS.validateQuery(undefined).reason, 'short');
  assert.strictEqual(RIS.validateQuery('x'.repeat(201)).reason, 'long');
  assert.strictEqual(RIS.validateQuery('x'.repeat(200)).ok, true);
});

test('shortLabel builds "street number, place" and falls back to display_name', () => {
  assert.strictEqual(RIS.shortLabel({ address: { road: 'Domplein', house_number: '1', city: 'Utrecht' } }), 'Domplein 1, Utrecht');
  assert.strictEqual(RIS.shortLabel({ address: { road: 'Domplein', town: 'Zeist' } }), 'Domplein, Zeist');
  assert.strictEqual(RIS.shortLabel({ display_name: 'Dom Tower, Domplein, Utrecht, Netherlands' }), 'Dom Tower, Domplein');
  assert.strictEqual(RIS.shortLabel({}), '');
  assert.strictEqual(RIS.shortLabel(null), '');
});

test('parseSearchResults keeps valid rows, drops bad ones, respects max, and never trusts markup', () => {
  const json = [
    { lat: '52.1', lon: '5.1', display_name: 'A, B', address: { road: 'Main Road', city: 'X' } },
    { lat: 'nope', lon: '5.1', display_name: 'broken' },
    { lat: '95', lon: '5.1', display_name: 'out of range' },
    { lat: '52.2', lon: '5.2', display_name: '<img src=x onerror=alert(1)>, B' },
    { lat: '52.3', lon: '5.3', display_name: 'C, D' }
  ];
  const r = RIS.parseSearchResults(json, 2);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].label, 'Main Road, X');
  assert.strictEqual(typeof r[0].lat, 'number');
  assert(r[1].label.includes('<img'), 'text is kept as plain text; the page shows it with textContent only');
  same(RIS.parseSearchResults(null, 5), []);
  same(RIS.parseSearchResults({}, 5), []);
});

test('nextDelay keeps requests at least the gap apart', () => {
  assert.strictEqual(RIS.nextDelay(1000, 1500, 1100), 600);
  assert.strictEqual(RIS.nextDelay(1000, 3000, 1100), 0);
  assert.strictEqual(RIS.nextDelay(0, 0, 1100), 1100);
});

test('strings: placeholders are filled, unknown ones stay visible, no id is missing', () => {
  assert.strictEqual(RIS.t('stepOf', { step: 1, total: 3 }), 'Step 1 of 3');
  assert.strictEqual(RIS.t('stepOf', { step: 1 }), 'Step 1 of {total}');
  assert.strictEqual(RIS.t('liveStartSet', { label: 'Domplein' }), 'Start set: Domplein.');
  for (const id of ['appName', 'startH', 'gpsDenied', 'addrNotFound', 'offline', 'serviceErr', 'setPin', 'chooseShape']) {
    assert(RIS.STR[id], 'missing string ' + id);
  }
  // every data-s id used in the page exists
  const ids = [...html.matchAll(/data-s="(\w+)"/g)].map(x => x[1]);
  ids.forEach(id => assert(RIS.STR[id] !== undefined, 'page uses unknown string id: ' + id));
  // no exclamation marks and no "please" in the copy (writing rules)
  Object.values(RIS.STR).forEach(s => { assert(!/!/.test(s), 'exclamation mark in: ' + s); assert(!/please/i.test(s), 'please in: ' + s); });
});

test('parseDistanceKm: accepts 2..30 with point or comma, rejects the rest', () => {
  same(RIS.parseDistanceKm('10.5'), { ok: true, km: 10.5 });
  same(RIS.parseDistanceKm(' 7,5 '), { ok: true, km: 7.5 });
  same(RIS.parseDistanceKm('2'), { ok: true, km: 2 });
  same(RIS.parseDistanceKm('30'), { ok: true, km: 30 });
  assert.strictEqual(RIS.parseDistanceKm('1.9').reason, 'range');
  assert.strictEqual(RIS.parseDistanceKm('30.1').reason, 'range');
  assert.strictEqual(RIS.parseDistanceKm('abc').reason, 'invalid');
  assert.strictEqual(RIS.parseDistanceKm('').reason, 'invalid');
  assert.strictEqual(RIS.parseDistanceKm('-5').reason, 'invalid');
  assert.strictEqual(RIS.parseDistanceKm('1e3').reason, 'invalid');
  assert.strictEqual(RIS.parseDistanceKm(null).reason, 'invalid');
});

test('stepKm moves in 0.5 steps, snaps odd values, and clamps at the limits', () => {
  assert.strictEqual(RIS.stepKm(10, 1), 10.5);
  assert.strictEqual(RIS.stepKm(10, -1), 9.5);
  assert.strictEqual(RIS.stepKm(10.2, 1), 10.5);
  assert.strictEqual(RIS.stepKm(2, -1), 2);
  assert.strictEqual(RIS.stepKm(30, 1), 30);
});

test('formatKm uses a decimal point and a non-breaking space', () => {
  assert.strictEqual(RIS.formatKm(9840), '9.8\u00A0km');
  assert.strictEqual(RIS.formatKm(10000), '10.0\u00A0km');
});

test('routeUrl: lon,lat order, ; separators, only coordinates in the URL', () => {
  const u = RIS.routeUrl([{ lat: 52.1, lon: 5.2 }, { lat: 52.2, lon: 5.3 }, { lat: 52.1, lon: 5.2 }]);
  assert(u.startsWith('https://routing.openstreetmap.de/routed-foot/route/v1/foot/5.200000,52.100000;5.300000,52.200000;5.200000,52.100000?'));
  assert(u.includes('geometries=geojson'));
});

test('parseRoute accepts a good response and rejects broken ones', () => {
  const good = { code: 'Ok', routes: [{ distance: 1234.5, geometry: { coordinates: [[5.1, 52.1], [5.2, 52.2]] } }] };
  const r = RIS.parseRoute(good);
  assert.strictEqual(r.distanceM, 1234.5);
  same(r.line[0], { lat: 52.1, lon: 5.1 });
  assert.strictEqual(RIS.parseRoute({ code: 'NoRoute' }), null);
  assert.strictEqual(RIS.parseRoute({ code: 'Ok', routes: [] }), null);
  assert.strictEqual(RIS.parseRoute(null), null);
  assert.strictEqual(RIS.parseRoute({ code: 'Ok', routes: [{ distance: 'x', geometry: { coordinates: [[5, 52], [5, 52]] } }] }), null);
  assert.strictEqual(RIS.parseRoute({ code: 'Ok', routes: [{ distance: 5, geometry: { coordinates: [[500, 52], [5, 52]] } }] }), null);
});

test('deviation and withinTolerance', () => {
  near(RIS.deviation(10500, 10000), 0.05, 1e-12);
  assert(RIS.withinTolerance(10500, 10000, 0.05));
  assert(RIS.withinTolerance(9500, 10000, 0.05));
  assert(!RIS.withinTolerance(10501, 10000, 0.05));
  assert(!RIS.withinTolerance(9400, 10000, 0.05));
});

test('nextScale corrects by the ratio, is damped, clamped and safe on bad input', () => {
  near(RIS.nextScale(0.8, 10000, 13600), 0.8 * 10000 / 13600, 1e-12);
  near(RIS.nextScale(0.8, 10000, 5000), 1.6, 1e-12, 'ratio capped at 2, then clamped at max 1.6');
  near(RIS.nextScale(1, 10000, 100000), 0.5, 1e-12, 'ratio floor 0.5');
  assert.strictEqual(RIS.nextScale(0.8, 10000, 0), 0.8);
  assert.strictEqual(RIS.nextScale(0.8, 0, 5000), 0.8);
  assert(RIS.nextScale(0.25, 10000, 100000) >= 0.2);
});

test('simulated iteration converges when routed length is a constant detour times the outline', () => {
  const target = 10000, detour = 1.36; // measured in Amsterdam: 13.6 km for a 10 km target at scale 0.8 -> about 1.7 x ideal
  const actual = scale => scale * target * detour * 1.25;
  let scale = RIS.DETOUR_GUESS, tries = 0, a;
  do { a = actual(scale); tries++; if (RIS.withinTolerance(a, target, RIS.TOLERANCE)) break; scale = RIS.nextScale(scale, target, a); } while (tries < RIS.MAX_TRIES);
  assert(RIS.withinTolerance(a, target, RIS.TOLERANCE), 'converged');
  assert(tries <= 3, 'in few requests: ' + tries);
});

test('closer picks the result nearer to the target', () => {
  assert(RIS.closer(9800, null, 10000));
  assert(RIS.closer(9800, 11000, 10000));
  assert(!RIS.closer(11000, 9800, 10000));
});

test('nextScaleFromHistory: ratio with one try, interpolation once bracketed, never repeats a scale', () => {
  const T = 10000;
  near(RIS.nextScaleFromHistory([{ scale: 0.8, m: 13600 }], T), 0.8 * T / 13600, 1e-9, 'single try = ratio rule');
  // below 0.5 -> 8000, above 0.9 -> 12000: target 10000 is halfway
  near(RIS.nextScaleFromHistory([{ scale: 0.5, m: 8000 }, { scale: 0.9, m: 12000 }], T), 0.7, 1e-9, 'bracket interpolation');
  // picks the nearest below / above, ignoring far-off older tries
  near(RIS.nextScaleFromHistory([{ scale: 0.2, m: 3000 }, { scale: 1.5, m: 20000 }, { scale: 0.6, m: 9000 }, { scale: 0.8, m: 11000 }], T), 0.7, 1e-9, 'nearest bracket');
  // a repeated answer is nudged
  const hist = [{ scale: 0.7, m: 9000 }, { scale: 0.9, m: 11000 }, { scale: 0.8, m: 10000.5 }];
  const s = RIS.nextScaleFromHistory(hist, T);
  assert(hist.every(e => Math.abs(e.scale - s) >= 0.003), 'new scale differs from all tries: ' + s);
  const lim = RIS.nextScaleFromHistory([{ scale: 1.6, m: 5000 }], T);
  assert(lim <= 1.6 && lim >= 0.2, 'stays in limits');
});

test('simulated noisy routing still lands within 10% inside the try limit', () => {
  const target = 15000;
  const noise = [1.0, 0.93, 1.08, 0.97, 1.05, 0.99]; // wobble as waypoints snap to other streets
  let scale = RIS.DETOUR_GUESS, hist = [], best = null;
  for (let i = 0; i < RIS.MAX_TRIES; i++) {
    const m = scale * target * 1.7 * noise[i];
    if (RIS.closer(m, best, target)) best = m;
    if (RIS.withinTolerance(m, target, RIS.TOLERANCE)) break;
    hist.push({ scale, m }); scale = RIS.nextScaleFromHistory(hist, target);
  }
  assert(RIS.withinTolerance(best, target, 0.1), 'best is ' + best);
});

const SQ = RIS.shapeById('square').ring;

test('square ring starts on the outline at (0,0) and has a perimeter of 4 units', () => {
  same(SQ[0], { x: 0, y: 0 });
  near(RIS.ringLengthM(SQ), 4, 1e-9, 'perimeter');
});

test('resampleRing: n+1 points, first equals last (loop closure), equal spacing', () => {
  const ring = SQ.map(p => ({ x: p.x * 1000, y: p.y * 1000 }));
  const r = RIS.resampleRing(ring, 16);
  assert.strictEqual(r.length, 17);
  same(r[0], r[16]);
  for (let i = 1; i < 17; i++) near(Math.hypot(r[i].x - r[i-1].x, r[i].y - r[i-1].y), 250, 1e-6, 'step ' + i);
});

test('every shape: known ids, ring starts at (0,0), ring is closed-by-wrap with no repeated neighbours', () => {
  assert.deepStrictEqual([...RIS.SHAPE_IDS], ['square', 's27pen', 's27', 'heart', 'star']);
  for (const id of RIS.SHAPE_IDS) {
    const ring = RIS.SHAPES[id].ring;
    same(ring[0], { x: 0, y: 0 });
    assert(ring.length >= 4, id);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      assert(Math.hypot(a.x - b.x, a.y - b.y) > 1e-9, id + ' has a zero-length edge at ' + i);
    }
  }
  assert.strictEqual(RIS.shapeById('nope'), RIS.SHAPES.square, 'unknown id falls back to the square');
});

test('buildPlan, every shape: loop closes at the start, ideal length = target x scale, waypoint count is sane', () => {
  const start = { lat: 52.0907, lon: 5.1214 };
  for (const id of RIS.SHAPE_IDS) {
    const p = RIS.buildPlan(start, id, 10000, 0.8);
    same(p.waypoints[0], start, id + ' first waypoint');
    same(p.waypoints[p.waypoints.length - 1], start, id + ' last waypoint');
    same(p.ideal[0], p.ideal[p.ideal.length - 1], id + ' ideal closes');
    near(RIS.polylineLengthM(p.ideal), 8000, 40, id + ' ideal length');
    assert(p.waypoints.length >= 12 && p.waypoints.length <= 45, id + ' waypoints: ' + p.waypoints.length);
    const half = RIS.buildPlan(start, id, 5000, 0.8);
    near(RIS.polylineLengthM(half.ideal) * 2, RIS.polylineLengthM(p.ideal), 25, id + ' scales with target');
  }
});

test('corner shapes are routed through every corner', () => {
  for (const id of ['square', 's27', 's27pen', 'star']) {
    const ring = RIS.SHAPES[id].ring.map(p => ({ x: p.x * 100, y: p.y * 100 }));
    const wp = RIS.cornerWaypoints(ring, RIS.SHAPES[id].n);
    ring.forEach((c, i) => assert(wp.some(w => Math.abs(w.x - c.x) < 1e-9 && Math.abs(w.y - c.y) < 1e-9), id + ' misses corner ' + i));
  }
});

test('shape geometry: 27 is wider than tall; heart is left-right symmetric; star has 5 tips and 5 dents', () => {
  const box = ring => { const xs = ring.map(p => p.x), ys = ring.map(p => p.y); return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) }; };
  const bb27 = box(RIS.SHAPES.s27.ring); near(bb27.w / bb27.h, 1.4, 1e-9, 'block 27 aspect 14:10'); assert.strictEqual(RIS.SHAPES.s27.ink, undefined, 'the block 27 is one outline, all ink');
  const b27 = box(RIS.SHAPES.s27pen.ring); near(b27.w / b27.h, 14 / 11, 1e-9, '27 aspect 14:11 (10 high, plus the via point of the way back)');
  const bh = box(RIS.SHAPES.heart.ring); near(bh.x0 + bh.x1, 0, 1e-6, 'heart symmetric about the start x'); near(bh.y0, 0, 1e-9, 'start is the bottom tip');
  const st = RIS.SHAPES.star.ring; assert.strictEqual(st.length, 10);
  const ctr = { x: -Math.cos(234 * Math.PI / 180), y: -Math.sin(234 * Math.PI / 180) };
  const rr = i => Math.hypot(st[i].x - ctr.x, st[i].y - ctr.y);
  for (let i = 0; i < 10; i++) near(rr(i), i % 2 ? 0.5 : 1, 1e-9, 'radius ' + i);
  near(box(st).y0, 0, 1e-9, 'star starts at a bottom tip');
});

// a 600 m x 400 m rectangle drawn around Utrecht, as lat/lon points
const O = { lat: 52.09, lon: 5.12 };
const pt = (e, n) => RIS.nudgeLatLon(O.lat, O.lon, n, e);
const RECT = [pt(0, 0), pt(600, 0), pt(600, 400), pt(0, 400)];

test('validateDrawing: needs 3..20 real, non-flat points', () => {
  assert.strictEqual(RIS.validateDrawing(RECT).ok, true);
  assert.strictEqual(RIS.validateDrawing(RECT.slice(0, 2)).reason, 'few');
  assert.strictEqual(RIS.validateDrawing(null).reason, 'few');
  const many = Array.from({ length: 21 }, (_, i) => pt(Math.cos(i) * 300, Math.sin(i) * 300));
  assert.strictEqual(RIS.validateDrawing(many).reason, 'many');
  assert.strictEqual(RIS.validateDrawing([pt(0, 0), pt(300, 0), pt(600, 0)]).reason, 'flat', 'points on a line');
  assert.strictEqual(RIS.validateDrawing([pt(0, 0), pt(5, 0), pt(5, 5), pt(0, 5)]).reason, 'flat', 'tiny');
  assert.strictEqual(RIS.validateDrawing([pt(0, 0), pt(0, 0), pt(0, 0)]).reason, 'flat', 'all the same point');
  assert.strictEqual(RIS.validateDrawing([pt(0, 0), pt(600, 0), { lat: NaN, lon: 5 }]).reason, 'flat', 'bad coordinate');
});

test('nearestOnRing finds the closest point on an edge, clamped to the edge ends', () => {
  const ring = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  const a = RIS.nearestOnRing(ring, { x: 5, y: -3 }); assert.strictEqual(a.i, 0); near(a.t, 0.5, 1e-9); near(a.d, 3, 1e-9);
  const b = RIS.nearestOnRing(ring, { x: 20, y: 20 }); near(b.x, 10, 1e-9); near(b.y, 10, 1e-9); near(b.d, Math.hypot(10, 10), 1e-9);
});

test('drawingToRing puts the start on the outline: ring[0] is (0,0), shape and orientation kept, outline length unchanged', () => {
  const start = pt(300, -50); // 50 m south of the bottom edge, halfway along it
  const ring = RIS.drawingToRing(RECT, start);
  same(ring[0], { x: 0, y: 0 });
  assert.strictEqual(ring.length, 5, 'start inserted as a new vertex in the middle of the bottom edge');
  near(RIS.ringLengthM(ring), 2000, 3, 'perimeter of 600 x 400');
  const xs = ring.map(p => p.x), ys = ring.map(p => p.y);
  near(Math.max(...xs) - Math.min(...xs), 600, 2, 'width'); near(Math.max(...ys) - Math.min(...ys), 400, 2, 'height');
  near(Math.min(...ys), 0, 1e-6, 'start is on the bottom edge');
  near(Math.min(...xs), -300, 2, 'start is in the middle of the bottom edge');
});

test('drawingToRing: start near a corner reuses that vertex; duplicate taps are ignored', () => {
  const ring = RIS.drawingToRing([RECT[0], RECT[0], RECT[1], RECT[2], RECT[3], RECT[3]], pt(-5, -5));
  assert.strictEqual(ring.length, 4);
  same(ring[0], { x: 0, y: 0 });
  near(RIS.ringLengthM(ring), 2000, 3, 'perimeter');
});

test('buildPlan with a custom ring: closes at the start, ideal length = target x scale, waypoint count is sane', () => {
  const start = { lat: 52.0907, lon: 5.1214 };
  const ring = RIS.drawingToRing(RECT, pt(300, -50));
  const p = RIS.buildPlan(start, 'custom', 10000, 0.8, ring);
  same(p.waypoints[0], start); same(p.waypoints[p.waypoints.length - 1], start);
  near(RIS.polylineLengthM(p.ideal), 8000, 40, 'ideal length');
  assert(p.waypoints.length >= 5 && p.waypoints.length <= 50, 'waypoints ' + p.waypoints.length);
  const bad = RIS.buildPlan(start, 'custom', 10000, 0.8); // no ring given: falls back to the square, never crashes
  near(RIS.polylineLengthM(bad.ideal), 8000, 40);
});

test('worst case: 20 jagged points stays within the waypoint cap', () => {
  const pts = Array.from({ length: 20 }, (_, i) => { const r = i % 2 ? 150 : 600; const a = i / 20 * 2 * Math.PI; return pt(r * Math.cos(a), r * Math.sin(a)); });
  assert.strictEqual(RIS.validateDrawing(pts).ok, true);
  const p = RIS.buildPlan(O, 'custom', 10000, 0.8, RIS.drawingToRing(pts, O));
  assert(p.waypoints.length <= 50, 'waypoints ' + p.waypoints.length);
});

// ---- spur clean-up (accidental out-and-back detours caused by waypoints snapping onto dead-end streets)
const L = (lat, lon) => ({ lat, lon });
const road = [L(52.000, 5.000), L(52.001, 5.000), L(52.002, 5.000), L(52.003, 5.000), L(52.004, 5.000)];
const stub = [L(52.002, 5.001), L(52.002, 5.002)]; // dead-end side street off the point (52.002, 5.000)
const withSpur = [road[0], road[1], road[2], stub[0], stub[1], stub[0], road[2], road[3], road[4]];

test('removeSpurs drops an out-and-back tail and keeps the through road', () => {
  const out = RIS.removeSpurs(withSpur, [], 50);
  same(out, road);
});

test('removeSpurs keeps a turn-around that is at a wanted tip, and drops it when the tip is elsewhere', () => {
  same(RIS.removeSpurs(withSpur, [stub[1]], 50), withSpur, 'tip wanted at the end of the stub');
  same(RIS.removeSpurs(withSpur, [L(52.004, 5.000)], 50), road, 'tip wanted far away');
});

test('removeSpurs removes nested spurs and never touches a line without U-turns', () => {
  const stub2 = [L(52.003, 5.001), L(52.003, 5.002)];
  const nested = [road[0], road[1], road[2], stub[0], stub[1], stub[0], road[2], road[3], stub2[0], stub2[1], stub2[0], road[3], road[4]];
  same(RIS.removeSpurs(nested, [], 50), road);
  same(RIS.removeSpurs(road, [], 50), road);
  same(RIS.removeSpurs([L(52, 5), L(52.001, 5)], [], 50), [L(52, 5), L(52.001, 5)], 'two points');
});

test('removeSpurs removes a spur that retraces several points, up to the junction', () => {
  const longStub = [L(52.002, 5.001), L(52.002, 5.002), L(52.002, 5.003)];
  const line = [road[0], road[1], road[2], longStub[0], longStub[1], longStub[2], longStub[1], longStub[0], road[2], road[3]];
  same(RIS.removeSpurs(line, [], 50), [road[0], road[1], road[2], road[3]]);
});

test('sharpVertices: a star has 5 sharp tips, a square has none', () => {
  assert.strictEqual(RIS.sharpVertices(RIS.SHAPES.star.ring, 125).length, 5);
  assert.strictEqual(RIS.sharpVertices(RIS.SHAPES.square.ring, 125).length, 0);
});

test('cleanRoute: distance is measured along the cleaned line; an untouched route keeps the router distance', () => {
  const plan = { sharp: [], keepM: 50 };
  const dirty = RIS.cleanRoute({ distanceM: 999999, line: withSpur }, plan);
  same(dirty.line, road);
  near(dirty.distanceM, RIS.polylineLengthM(road), 1e-6, 'distance of the cleaned line');
  const clean = RIS.cleanRoute({ distanceM: 1234, line: road }, plan);
  assert.strictEqual(clean.distanceM, 1234);
});

test('buildPlan gives tip positions and a keep distance; star has 5 tips, all on the ideal outline', () => {
  const start = { lat: 52.0907, lon: 5.1214 };
  const p = RIS.buildPlan(start, 'star', 10000, 0.7);
  assert.strictEqual(p.sharp.length, 5);
  assert(p.keepM > 50 && p.keepM < 500, 'keepM ' + p.keepM);
  p.sharp.forEach((s) => assert(p.ideal.some((q) => RIS.haversineM(s, q) < 1), 'tip is an outline vertex'));
  assert.strictEqual(RIS.buildPlan(start, 'square', 10000, 0.7).sharp.length, 0);
});

// ---- shape match (M8)
const M8SQ = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }];
const sqStrokes = () => [{ closed: true, pts: M8SQ.map((p) => ({ x: p.x, y: p.y })) }];
const dense = (pts) => RIS.sampleStroke(pts, true, 5).concat([{ x: pts[0].x, y: pts[0].y }]); // the outline as a loop, starting and ending at pts[0]
const moved = (pts, dx, dy) => pts.map((p) => ({ x: p.x + dx, y: p.y + dy }));

test('sampleStroke: a closed 1000 m square gives about one point per 25 m, evenly spaced, without repeating the start', () => {
  const s = RIS.sampleStroke(M8SQ, true, 25);
  assert.strictEqual(s.length, 160);
  for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length]; near(Math.hypot(b.x - a.x, b.y - a.y), 25, 0.01, 'gap ' + i); }
});
test('sampleStroke: an open line keeps both ends', () => {
  const s = RIS.sampleStroke([{ x: 0, y: 0 }, { x: 100, y: 0 }], false, 25);
  same(s[0], { x: 0, y: 0 }); same(s[s.length - 1], { x: 100, y: 0 }); assert.strictEqual(s.length, 5);
});
test('shapeScore: a route on the outline scores (almost) 100 and has no coverage or stray error', () => {
  const r = RIS.shapeScore(sqStrokes(), dense(M8SQ));
  assert(r.ok && r.match > 99, 'match ' + r.match); near(r.C, 0, 1); near(r.S, 0, 1); assert(r.E < 0.001);
});
test('shapeScore: a route drawn a little to one side still scores high, because the ideal may shift by up to 10% of its size', () => {
  const r = RIS.shapeScore(sqStrokes(), dense(moved(M8SQ, 30, 20)));
  assert(r.match > 95, 'match ' + r.match); near(r.shift.x, 30, 3); near(r.shift.y, 20, 3);
});
test('shapeScore: a route drawn far to one side (beyond the shift limit) scores low', () => {
  const r = RIS.shapeScore(sqStrokes(), dense(moved(M8SQ, 400, 0)));
  assert(r.match < 20, 'match ' + r.match); near(Math.hypot(r.shift.x, r.shift.y), 0.1 * r.diag, 1, 'shift is capped');
});
test('shapeScore: a route that leaves out half of the shape scores low', () => {
  const route = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 0 }].reduce((acc, p, i, a) => i ? acc.concat(RIS.sampleStroke([a[i - 1], p], false, 5).slice(1)) : [p], []);
  const r = RIS.shapeScore(sqStrokes(), route), full = RIS.shapeScore(sqStrokes(), dense(M8SQ));
  assert(r.match < 60 && r.match < full.match - 30, 'match ' + r.match);
  assert(r.T > r.C, 'the tail picks up the missing part');
});
const loopWith = (detour) => { // the square loop, with a detour added at the start (0,0)
  const sq = RIS.sampleStroke(M8SQ, true, 5).concat([{ x: 0, y: 0 }]), out = [];
  detour.forEach((p, i) => { out.push(...(i ? RIS.sampleStroke([detour[i - 1], p], false, 5).slice(1) : [p])); });
  return sq.concat(out.slice(1));
};
test('shapeScore: a short line out to the start and back (an out-and-back) costs next to nothing', () => {
  const perfect = RIS.shapeScore(sqStrokes(), dense(M8SQ)), spur = RIS.shapeScore(sqStrokes(), loopWith([{ x: 0, y: 0 }, { x: -100, y: -100 }, { x: 0, y: 0 }]));
  assert(spur.match > perfect.match - 4, 'spur ' + spur.match + ' perfect ' + perfect.match);
  assert(spur.retracedFrac > 0.03, 'retraced share is reported: ' + spur.retracedFrac);
});
test('shapeScore: a detour that is not retraced (a loop out and back by another way) is punished more than an out-and-back of the same size', () => {
  const spur = RIS.shapeScore(sqStrokes(), loopWith([{ x: 0, y: 0 }, { x: -250, y: -250 }, { x: 0, y: 0 }]));
  const loop = RIS.shapeScore(sqStrokes(), loopWith([{ x: 0, y: 0 }, { x: -250, y: -100 }, { x: -250, y: -250 }, { x: -100, y: -250 }, { x: 0, y: 0 }]));
  assert(loop.match < spur.match - 0.5, 'loop ' + loop.match + ' spur ' + spur.match);
});
test('shapeScore: out-and-back is only free up to the cap; a very long one is counted', () => {
  const short = RIS.shapeScore(sqStrokes(), loopWith([{ x: 0, y: 0 }, { x: -150, y: -150 }, { x: 0, y: 0 }]));
  const long = RIS.shapeScore(sqStrokes(), loopWith([{ x: 0, y: 0 }, { x: -1200, y: -1200 }, { x: 0, y: 0 }]));
  assert(long.match < short.match - 10, 'long ' + long.match + ' short ' + short.match);
});
test('shapeScore: rejects an empty ideal or a one-point route', () => {
  assert.strictEqual(RIS.shapeScore([{ closed: true, pts: [{ x: 1, y: 1 }] }], dense(M8SQ)).ok, false);
  assert.strictEqual(RIS.shapeScore(sqStrokes(), [{ x: 0, y: 0 }]).ok, false);
});
test('idealStrokes + routeToXY: a plan routed exactly along its own outline scores 100', () => {
  const start = { lat: 52.0907, lon: 5.1214 }, plan = RIS.buildPlan(start, 'heart', 10000, 0.7);
  const line = RIS.sampleStroke(RIS.idealStrokes(start, plan)[0].pts, true, 10); line.push(line[0]);
  const r = RIS.shapeScore(RIS.idealStrokes(start, plan), line);
  assert(r.ok && r.match > 99, 'match ' + r.match);
  const viaLatLon = RIS.routeToXY(start, plan.ideal); near(viaLatLon[0].x, 0, 0.01);
});

// ---- the search loop, with a pretend router that returns the waypoints themselves, 1.3 times as long
const pending = [];
function testAsync(name, fn) {
  pending.push(fn().then(() => { passed++; console.log('ok   ' + name); }, (e) => { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }));
}
const M8START = { lat: 52.0907, lon: 5.1214 };
const fakeRouter = (factor) => (wps) => Promise.resolve({ distanceM: RIS.polylineLengthM(wps) * factor, line: wps });
testAsync('searchRoute finds a distance within the tolerance and counts its requests', async () => {
  const res = await RIS.searchRoute({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: fakeRouter(1.3) });
  assert(res.best && RIS.withinTolerance(res.best.route.distanceM, 10000, RIS.TOLERANCE), 'distance ' + (res.best && res.best.route.distanceM));
  assert(res.requests >= 1 && res.requests <= RIS.MAX_TRIES && res.requests === res.tries);
});
testAsync('searchRoute reports progress with onTry and never exceeds maxTries', async () => {
  const seen = []; let calls = 0;
  const res = await RIS.searchRoute({ start: M8START, shapeId: 'heart', targetM: 10000, maxTries: 3, fetchRoute: (w) => { calls++; return fakeRouter(1)(w).then((r) => Object.assign(r, { distanceM: r.distanceM * (1 + 0.5 * (calls % 2 ? 1 : -1)) })); }, onTry: (n) => seen.push(n) });
  assert(res.requests <= 3 && calls <= 3, 'requests ' + res.requests); assert(seen.every((n, i) => n === i + 2));
});
testAsync('searchRoute stops at once when cancelled', async () => {
  const res = await RIS.searchRoute({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: fakeRouter(1.3), isCancelled: () => true });
  assert.strictEqual(res.cancelled, true);
});
testAsync('searchRoute: an unusable answer with nothing found yet gives best = null; a later failure keeps the closest route', async () => {
  const none = await RIS.searchRoute({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: () => Promise.resolve(null) });
  assert.strictEqual(none.best, null);
  let n = 0;
  const kept = await RIS.searchRoute({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: (w) => (++n === 1 ? fakeRouter(2)(w) : Promise.reject(new Error('boom'))) });
  assert(kept.best, 'the first route is kept');
  await assert.rejects(RIS.searchRoute({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: () => Promise.reject(new Error('boom')) }), /boom/);
});

// ---- shape search (M9)
test('rotationAngles: 0 first, the range of each shape, only 0 with keepNorth', () => {
  same(RIS.rotationAngles('heart', false), [0, -15, 15, -30, 30, -45, 45]);
  same(RIS.rotationAngles('square', false), [0, 15, 30, 45, 60, 75]);
  same(RIS.rotationAngles('s27pen', false), [0, -5, 5, -10, 10, -15, 15, -20, 20]);
  same(RIS.rotationAngles('s27', false), [0, -10, 10, -20, 20, -30, 30]);
  same(RIS.rotationAngles('star', false), [0, 12, 24, 36, 48, 60]);
  same(RIS.rotationAngles('custom', false).length, 7);
  same(RIS.rotationAngles('heart', true), [0]);
});
test('rotateRing keeps the start at the origin and every length; 90 degrees turns east into north', () => {
  const r = RIS.rotateRing([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], 90);
  near(r[0].x, 0, 1e-9); near(r[1].x, 0, 1e-9); near(r[1].y, 1, 1e-9); near(r[2].x, -1, 1e-9);
});
test('buildPlan with an angle: same outline length, starts at the start, waypoints turn, angle 0 is unchanged', () => {
  const a0 = RIS.buildPlan(M8START, 'heart', 10000, 0.7), a30 = RIS.buildPlan(M8START, 'heart', 10000, 0.7, null, 30), none = RIS.buildPlan(M8START, 'heart', 10000, 0.7, null, 0);
  near(RIS.polylineLengthM(a30.ideal), RIS.polylineLengthM(a0.ideal), 5);
  near(RIS.haversineM(a30.ideal[0], M8START), 0, 0.01);
  same(none.waypoints, a0.waypoints);
  assert(RIS.haversineM(a30.waypoints[5], a0.waypoints[5]) > 100, 'turned');
  assert.strictEqual(a30.angle, 30);
});
test('pickBest details', () => {
  const c = (d, m) => ({ route: { distanceM: d }, match: m });
  const r1 = RIS.pickBest([c(10000, 70), c(11000, 80), c(10400, 79)], 10000, 0.2, 2);
  assert.strictEqual(r1.best.match, 79); assert(r1.within);
  const r2 = RIS.pickBest([c(10000, 70), c(11000, 90)], 10000, 0.2, 2);
  assert.strictEqual(r2.best.match, 90, 'a clearly better match beats a closer distance');
  const r3 = RIS.pickBest([c(15000, 99), c(13000, 50)], 10000, 0.2, 2);
  assert.strictEqual(r3.within, false); assert.strictEqual(r3.best.route.distanceM, 13000, 'nothing inside: the closest distance');
  assert.strictEqual(RIS.pickBest([], 10000, 0.2, 2), null);
  const r4 = RIS.pickBest([c(12000, 80)], 10000, 0.2, 2); assert(r4.within, 'exactly on the margin is inside');
});
test('rescale moves the scale by the distance ratio, damped and clamped', () => {
  near(RIS.rescale(0.7, 5000, 10000), 0.7 * 1.6, 1e-9, 'at most 1.6x'); near(RIS.rescale(0.7, 20000, 10000), 0.7 * 0.6, 1e-9);
  near(RIS.rescale(0.7, 9000, 10000), 0.7 * 10000 / 9000, 1e-9);
});
test('pickOptions: the chosen best first, one per orientation, inside-margin preferred, flags the ones outside, at most max', () => {
  const c = (angle, d, m) => ({ angle: angle, route: { distanceM: d }, match: m });
  const best = c(30, 10000, 80);
  const opts = RIS.pickOptions([c(0, 10000, 60), c(0, 9000, 70), c(30, 10000, 80), c(30, 10100, 75), c(15, 13000, 90), c(45, 10500, 65), c(60, 11000, 50)], 10000, 0.2, best, 4);
  same(opts.map((o) => o.best.angle), [30, 15, 0, 45], 'best first, then by match; 15 is outside the margin but shown');
  assert.strictEqual(opts[1].within, false);
  assert.strictEqual(opts[0].best, best);
  assert.strictEqual(opts[2].best.match, 70, 'angle 0: the better of two inside the margin');
  assert.strictEqual(opts.length, 4, 'the 4-limit');
  const all = RIS.pickOptions([c(15, 13000, 90), c(30, 10000, 80)], 10000, 0.2, c(30, 10000, 80), 6);
  assert.strictEqual(all.length, 2); assert.strictEqual(all[1].within, false, 'outside the margin is flagged, not hidden'); assert.strictEqual(all[1].best.match, 90);
  assert.strictEqual(RIS.pickOptions([], 10000, 0.2, null, 6).length, 0);
});
testAsync('searchShape offers several different orientations as options, the first being best', async () => {
  const res = await RIS.searchShape({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: bearingRouter(30) });
  assert(res.options.length >= 3 && res.options.length <= 6, 'options ' + res.options.length);
  assert.strictEqual(res.options[0].best, res.best);
  assert.strictEqual(new Set(res.options.map((o) => o.best.angle)).size, res.options.length, 'all different orientations');
});
// ---- pen strokes and connectors (M10)
test('27 is written as two pen strokes joined by two connectors; plain shapes are all ink', () => {
  const p = RIS.buildPlan(M8START, 's27pen', 10000, 0.7), parts = RIS.idealParts(p);
  same(parts.map((x) => x.ink), [true, false, true, false], 'the way back, with its via point, is one connector');
  same(p.ink.filter((x) => !x).length, 3, 'three connector segments: across to the 7, and the way back over the top in two'); assert.strictEqual(p.ink.length, p.waypoints.length > 0 ? RIS.SHAPES.s27pen.ring.length : -1);
  const blk = RIS.buildPlan(M8START, 's27', 10000, 0.7); assert.strictEqual(blk.ink, null, 'the block 27 is a plain outline'); assert.strictEqual(RIS.idealParts(blk).length, 1);
  const sq = RIS.buildPlan(M8START, 'square', 10000, 0.7); assert.strictEqual(sq.ink, null);
  const sp = RIS.idealParts(sq); assert.strictEqual(sp.length, 1); assert(sp[0].ink);
  const st = RIS.idealStrokes(M8START, p); same(st.map((s) => !!s.connector), [false, true, false, true]); assert(st.every((s) => !s.closed));
  near(RIS.polylineLengthM(p.ideal), 7000, 40, 'the loop, connectors included, is what is scaled to the target');
});
test('shapeScore: running along a pen-up connector is free, running elsewhere is stray', () => {
  const p = RIS.buildPlan(M8START, 's27pen', 10000, 0.7), strokes = RIS.idealStrokes(M8START, p), loop = RIS.routeToXY(M8START, p.ideal);
  const exact = RIS.shapeScore(strokes, loop); assert(exact.match > 99 && exact.S < 1, 'exact loop: ' + exact.match);
  // the same loop with the second connector (the way back, 8 units long) bent far out of the way: that part is not on any connector any more
  const con = strokes[3].pts, a = con[0], b = con[con.length - 1], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 2500 };
  const bent = loop.slice(0, loop.length - 1).concat([mid, loop[loop.length - 1]]);
  const away = RIS.shapeScore(strokes, bent);
  assert(away.S > exact.S + 20 || away.match < exact.match - 3, 'bent away: S ' + away.S + ' match ' + away.match);
  // a slightly different way along the connector (30 m beside it) still counts as the connector
  const near30 = loop.slice(0, loop.length - 1).concat([{ x: (a.x + b.x) / 2 + 30, y: (a.y + b.y) / 2 + 30 }, loop[loop.length - 1]]);
  assert(RIS.shapeScore(strokes, near30).match > exact.match - 3, 'near the connector is fine');
});
test('shapeScore: connectors are not coverage: a route that follows only the connectors scores badly', () => {
  const p = RIS.buildPlan(M8START, 's27pen', 10000, 0.7), strokes = RIS.idealStrokes(M8START, p);
  const route = strokes[1].pts.concat(strokes[3].pts); // the two connectors only
  assert(RIS.shapeScore(strokes, route).match < 30);
});
test('shapeScore: a shape that is only connectors is rejected', () => {
  assert.strictEqual(RIS.shapeScore([{ closed: false, connector: true, pts: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }], [{ x: 0, y: 0 }, { x: 100, y: 0 }]).ok, false);
});
// A pretend router for the square: follows the waypoints exactly (and the route is 1.3x as long) when the shape was turned by 30 degrees,
// and wobbles all over the place for any other angle. The first waypoint after the start shows which way the shape was turned.
function bearingRouter(goodDeg, calls) {
  return (wps) => {
    if (calls) calls.push(wps);
    const xy = wps.map((p) => RIS.toXY(wps[0], p)), a = Math.atan2(xy[1].y, xy[1].x) * 180 / Math.PI;
    const size = Math.max(...xy.map((p) => Math.hypot(p.x, p.y)));
    const good = Math.abs(a - goodDeg) < 1;
    const line = wps.map((p, i) => (good || i === 0 || i === wps.length - 1) ? p : RIS.nudgeLatLon(p.lat, p.lon, 0, 0.12 * size * Math.sin(i * 1.7)));
    return Promise.resolve({ distanceM: RIS.polylineLengthM(wps) * 1.3, line: line });
  };
}
testAsync('searchShape finds the orientation that looks best, and reports the stages through onProgress', async () => {
  const stages = new Set();
  const res = await RIS.searchShape({ start: M8START, shapeId: 'square', targetM: 10000, fetchRoute: bearingRouter(30), onProgress: (p) => stages.add(p.stage) });
  assert(res.best && res.within, 'found one'); assert.strictEqual(res.best.angle, 30); assert(res.best.match > 90, 'match ' + res.best.match);
  assert(RIS.withinTolerance(res.best.route.distanceM, 10000, RIS.MARGIN), 'inside the margin');
  assert(['scale', 'angles'].every((s) => stages.has(s)), 'stages ' + [...stages]);
  assert(res.requests >= 6 && res.requests <= 40, 'requests ' + res.requests);
});
testAsync('searchShape with keepNorth only tries angle 0', async () => {
  const res = await RIS.searchShape({ start: M8START, shapeId: 'square', targetM: 10000, keepNorth: true, fetchRoute: bearingRouter(30) });
  assert.strictEqual(res.best.angle, 0); assert(res.requests <= RIS.MAX_TRIES);
});
testAsync('searchShape never uses more requests than maxRequests, and stops on shouldStop with the best so far', async () => {
  const calls = [];
  const res = await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, maxRequests: 4, fetchRoute: bearingRouter(0, calls) });
  assert(res.requests <= 4 && calls.length <= 4, 'requests ' + res.requests);
  let n = 0;
  const res2 = await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: (w) => { n++; return bearingRouter(0)(w); }, shouldStop: () => n >= 2 });
  assert(res2.best && res2.requests === 2 && n === 2, 'stopped after ' + n);
});
testAsync('searchShape stops when the time budget is used up', async () => {
  let t = 0;
  const res = await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, maxMs: 3000, now: () => t, fetchRoute: (w) => { t += 1000; return bearingRouter(0)(w); } });
  assert(res.requests <= 3, 'requests ' + res.requests); assert(res.best);
});
testAsync('searchShape when a newer request replaced it: cancelled', async () => {
  assert.strictEqual((await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: bearingRouter(0), isCancelled: () => true })).cancelled, true);
});
testAsync('searchShape: nothing inside the margin gives the closest route and within = false; no usable answer gives best = null; failure with nothing rejects', async () => {
  const far = await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: (w) => bearingRouter(0)(w).then((r) => Object.assign(r, { distanceM: r.distanceM * 5 })), maxRequests: 6 });
  assert(far.best && far.within === false);
  assert.strictEqual((await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: () => Promise.resolve(null) })).best, null);
  await assert.rejects(RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: () => Promise.reject(new Error('boom')) }), /boom/);
  let n = 0;
  const kept = await RIS.searchShape({ start: M8START, shapeId: 'heart', targetM: 10000, fetchRoute: (w) => (++n <= 2 ? bearingRouter(0)(w) : Promise.reject(new Error('boom'))) });
  assert(kept.best, 'a later failure keeps what was found');
});

Promise.all(pending).then(() => console.log('\n' + passed + ' passed' + (process.exitCode ? ', some FAILED' : '')));
