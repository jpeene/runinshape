// Benchmark for the route search (docs/PRD.md 16.8). No packages. Runs the real search (RIS.searchRoute) from index.html on a fixed set
// of places x shapes x distances and scores every result with RIS.shapeScore.
//
//   node tests/benchmark.js                       replay recorded router answers (tests/fixtures/routes.json), no network
//   node tests/benchmark.js --live                ask the public router for answers that are not recorded yet, and record them
//   node tests/benchmark.js --refresh --live      ignore recorded answers and ask again (the router changes over time)
//   --algo=v2                                    run the shape search (RIS.searchShape: free rotation, 20% margin) instead of the old one (default --algo=old);
//                                                v2 answers are recorded in tests/fixtures/routes-v2.json (the old file is only read)
//   options: --budget=40 (v2: most router requests per case)  --keepnorth (v2: do not turn the shape)  --vs=tests/baseline/m8-current-build.json (compare with a saved run)
//            --only=utrecht-dom,heart,10   (every word must match the place id, shape id or km of a case)
//            --out=tests/baseline/name.json   save the rows and summary as JSON
//            --gallery=tests/out/gallery.html   write a page with every route drawn next to its ideal shape (for rating by eye)
//
// Live requests are spaced at least 1.1 s apart (service policy) and carry a generic User-Agent. Only waypoint coordinates are sent.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const args = process.argv.slice(2);
const flag = (n) => args.includes('--' + n);
const val = (n) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const LIVE = flag('live'), REFRESH = flag('refresh');
const MATCH_OVERRIDE = val('match') ? JSON.parse(val('match')) : undefined; // e.g. --match={"deadZone":0.01,"zeroAtError":0.06}, to try scoring settings
const ALGO = val('algo') || 'old', BUDGET = Number(val('budget')) || 40, KEEPNORTH = flag('keepnorth');
if (ALGO !== 'old' && ALGO !== 'v2') { console.error('--algo must be old or v2'); process.exit(2); }
const GAP_MS = 1100, UA = 'RunInShape-benchmark/1 (personal tool)';

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ctx = {}; vm.createContext(ctx); vm.runInContext(html.match(/<script id="ris-logic">([\s\S]*?)<\/script>/)[1], ctx);
const RIS = ctx.RIS;

// ---- recorded answers: one entry per request, keyed by a hash of the request URL. Lines are stored as encoded polylines (precision 6,
// the same 6 decimals the router returns, so a replay is exact).
// Two files: routes.json (answers recorded for the old search) and routes-v2.json. Both are read; new answers go into the file of the chosen algorithm.
const FIX_OLD = path.join(__dirname, 'fixtures', 'routes.json'), FIX_V2 = path.join(__dirname, 'fixtures', 'routes-v2.json');
const FIX = ALGO === 'v2' ? FIX_V2 : FIX_OLD, OTHER = ALGO === 'v2' ? FIX_OLD : FIX_V2;
const readRoutes = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).routes || {} : {});
const cache = { routes: readRoutes(FIX) }, otherRoutes = readRoutes(OTHER);
let dirty = 0;
function saveCache() {
  fs.mkdirSync(path.dirname(FIX), { recursive: true });
  const keys = Object.keys(cache.routes).sort();
  fs.writeFileSync(FIX, '{"version":1,"routes":{\n' + keys.map((k) => JSON.stringify(k) + ':' + JSON.stringify(cache.routes[k])).join(',\n') + '\n}}\n');
  dirty = 0;
}
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0') + '-' + s.length; }
function encNum(v) { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); }
function encode(line) { let a = 0, o = 0, s = ''; line.forEach((p) => { const la = Math.round(p.lat * 1e6), lo = Math.round(p.lon * 1e6); s += encNum(la - a) + encNum(lo - o); a = la; o = lo; }); return s; }
function decode(str) {
  const out = []; let i = 0, la = 0, lo = 0;
  const num = () => { let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < str.length) { la += num(); lo += num(); out.push({ lat: la / 1e6, lon: lo / 1e6 }); }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastAt = 0, liveCalls = 0;
async function liveFetch(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const wait = Math.max(0, lastAt + GAP_MS - Date.now()); await sleep(wait); lastAt = Date.now(); liveCalls++;
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429) { await sleep(15000); continue; }
      if (!r.ok) throw new Error('http ' + r.status);
      return await r.json();
    } catch (e) { if (attempt === 3) throw e; await sleep(3000 * attempt); }
  }
  throw new Error('router did not answer');
}
async function fetchRoute(waypoints) {
  const url = RIS.routeUrl(waypoints), key = fnv(url);
  if ((!cache.routes[key] && !(otherRoutes[key] && !REFRESH)) || REFRESH && !fetchRoute.seen.has(key)) {
    if (!LIVE) { const e = new Error('no recorded answer'); e.code = 'NOFIXTURE'; throw e; }
    const parsed = RIS.parseRoute(await liveFetch(url));
    cache.routes[key] = parsed ? { d: parsed.distanceM, p: encode(parsed.line) } : { bad: 1 };
    if (++dirty >= 10) saveCache();
  }
  fetchRoute.seen.add(key);
  const e = cache.routes[key] || otherRoutes[key]; // an answer recorded for the other algorithm is reused, not copied
  return e.bad ? null : { distanceM: e.d, line: decode(e.p) };
}
fetchRoute.seen = new Set();
process.on('SIGINT', () => { if (dirty) saveCache(); process.exit(130); });

// ---- cases
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'benchmark.cases.json'), 'utf8'));
const only = (val('only') || '').split(',').filter(Boolean);
const list = [];
// --pick=place/shape/km[/note],...  runs exactly these cases (the optional note is printed under the drawing in --compare pages)
const pickArg = (val('pick') || '').split(',').filter(Boolean);
if (pickArg.length) pickArg.forEach((s) => {
  const [pid, sh, km, note] = s.split('/'), pl = cases.places.find((p) => p.id === pid);
  if (pl && cases.shapes.includes(sh) && cases.distancesKm.includes(Number(km))) list.push({ pl: pl, sh: sh, km: Number(km), note: note || '' });
  else console.error('unknown case in --pick: ' + s);
});
else cases.places.forEach((pl) => cases.shapes.forEach((sh) => cases.distancesKm.forEach((km) => {
  if (only.every((w) => w === pl.id || w === sh || w === String(km))) list.push({ pl: pl, sh: sh, km: km });
})));

const median = (a) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');

async function runCase(c) {
  const start = { lat: c.pl.lat, lon: c.pl.lon }, target = c.km * 1000, t0 = Date.now(), live0 = liveCalls;
  const row = { place: c.pl.id, shape: c.sh, km: c.km }, note = c.note;
  try {
    const res = ALGO === 'v2' ? await RIS.searchShape({ start: start, shapeId: c.sh, targetM: target, fetchRoute: fetchRoute, maxRequests: BUDGET, maxMs: 1e9, keepNorth: KEEPNORTH })
      : await RIS.searchRoute({ start: start, shapeId: c.sh, targetM: target, fetchRoute: fetchRoute });
    row.requests = res.requests; row.tries = res.tries;
    if (!res.best) { row.error = 'no route'; return { row: row }; }
    const best = res.best, sc = RIS.shapeScore(RIS.idealStrokes(start, best.plan), RIS.routeToXY(start, best.route.line), MATCH_OVERRIDE);
    Object.assign(row, { realKm: +(best.route.distanceM / 1000).toFixed(2), devPct: +(RIS.deviation(best.route.distanceM, target) * 100).toFixed(1),
      match: +sc.match.toFixed(1), C: +sc.C.toFixed(1), S: +sc.S.toFixed(1), T: +sc.T.toFixed(1), Epct: +(sc.E * 100).toFixed(2), retracedPct: +(sc.retracedFrac * 100).toFixed(1) });
    row.angle = best.angle || 0; row.inMargin = ALGO === 'v2' ? !!res.within : undefined; row.seconds = +((Date.now() - t0) / 1000).toFixed(1); row.liveRequests = liveCalls - live0;
    return { row: row, start: start, best: best, score: sc, note: note };
  } catch (e) {
    row.error = e.code === 'NOFIXTURE' ? 'needs --live (no recorded answer)' : String(e.message || e);
    return { row: row };
  }
}

function gallerySvg(r, size, withIdeal) {
  if (withIdeal === undefined) withIdeal = true;
  const strokes = RIS.idealStrokes(r.start, r.best.plan).map((s) => ({ closed: s.closed, connector: s.connector, pts: s.pts.map((p) => ({ x: p.x + r.score.shift.x, y: p.y + r.score.shift.y })) }));
  const ideal = [].concat(...strokes.map((s) => s.pts));
  const route = RIS.routeToXY(r.start, r.best.route.line), all = ideal.concat(route);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  all.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  const k = Math.max(x1 - x0, y1 - y0) || 1, W = size || 220, sc = (W - 20) / k, ox = 10 + ((W - 20) - (x1 - x0) * sc) / 2, oy = 10 + ((W - 20) - (y1 - y0) * sc) / 2;
  const pt = (p) => ((p.x - x0) * sc + ox).toFixed(1) + ',' + ((y1 - p.y) * sc + oy).toFixed(1);
  return '<svg viewBox="0 0 ' + W + ' ' + W + '" width="' + W + '" height="' + W + '">' + (withIdeal ? strokes.map((s) => '<' + (s.closed ? 'polygon' : 'polyline') + ' class="ideal" points="' + s.pts.map(pt).join(' ') + '" fill="none" stroke="#1B1B1B" stroke-width="' + (s.connector ? 1 : 1.5) + '" stroke-opacity="' + (s.connector ? 0.35 : 1) + '" stroke-dasharray="' + (s.connector ? '6 4' : '2 4') + '"/>').join('') : '') +
    '<polyline points="' + route.map(pt).join(' ') + '" fill="none" stroke="#C8400B" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<circle cx="' + pt({ x: 0, y: 0 }).split(',')[0] + '" cy="' + pt({ x: 0, y: 0 }).split(',')[1] + '" r="4" fill="#1B1B1B"/></svg>';
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

(async () => {
  const results = [];
  for (let i = 0; i < list.length; i++) {
    const r = await runCase(list[i]); results.push(r);
    if (LIVE) console.error('[' + (i + 1) + '/' + list.length + '] ' + r.row.place + ' ' + r.row.shape + ' ' + r.row.km + ' km: ' + (r.row.error || 'match ' + r.row.match + ', ' + r.row.realKm + ' km, ' + r.row.requests + ' requests'));
  }
  if (dirty) saveCache();
  const rows = results.map((r) => r.row), ok = rows.filter((r) => !r.error);
  const pad = (s, n) => String(s).padEnd(n);
  console.log(pad('place', 22) + pad('shape', 8) + pad('km', 4) + pad('real km', 9) + pad('dev %', 8) + pad('match', 7) + pad('C m', 7) + pad('S m', 7) + pad('T m', 7) + pad('retr %', 8) + pad('angle', 7) + pad('reqs', 6) + 'live req');
  rows.forEach((r) => console.log(r.error ? pad(r.place, 22) + pad(r.shape, 8) + pad(r.km, 4) + r.error
    : pad(r.place, 22) + pad(r.shape, 8) + pad(r.km, 4) + pad(r.realKm, 9) + pad(r.devPct, 8) + pad(r.match, 7) + pad(r.C, 7) + pad(r.S, 7) + pad(r.T, 7) + pad(r.retracedPct, 8) + pad(r.angle, 7) + pad(r.requests, 6) + r.liveRequests));
  const summary = { cases: rows.length, scored: ok.length, failed: rows.length - ok.length, medianMatch: median(ok.map((r) => r.match)), meanMatch: ok.length ? ok.reduce((s, r) => s + r.match, 0) / ok.length : NaN,
    withinTolerance: ok.filter((r) => Math.abs(r.devPct) <= RIS.TOLERANCE * 100 + 1e-9).length, within20: ok.filter((r) => Math.abs(r.devPct) <= 20 + 1e-9).length,
    medianRequests: median(ok.map((r) => r.requests)), algo: ALGO, byShape: {} };
  cases.shapes.forEach((sh) => { const m = ok.filter((r) => r.shape === sh).map((r) => r.match); if (m.length) summary.byShape[sh] = { n: m.length, medianMatch: +median(m).toFixed(1), minMatch: Math.min.apply(null, m) }; });
  console.log('\nsummary: ' + summary.scored + '/' + summary.cases + ' scored, median match ' + f1(summary.medianMatch) + ', mean ' + f1(summary.meanMatch) + ', distance within ' + RIS.TOLERANCE * 100 + '%: ' + summary.withinTolerance + '/' + summary.scored + ', within 20%: ' + summary.within20 + '/' + summary.scored + ', median requests ' + f1(summary.medianRequests));
  Object.keys(summary.byShape).forEach((sh) => console.log('  ' + pad(sh, 8) + 'median ' + f1(summary.byShape[sh].medianMatch) + '  worst ' + f1(summary.byShape[sh].minMatch) + '  (' + summary.byShape[sh].n + ' cases)'));
  console.log('Shape match scale: calibrated on 12 routes rated by eye (18 Dec 2026). About 75+ looked good, 50-75 okay, below 50 bad. Not a percentage.');
  const vs = val('vs');
  if (vs) { // per case difference in match with a saved run, and the summary side by side
    const base = JSON.parse(fs.readFileSync(vs, 'utf8')), key = (r) => r.place + '/' + r.shape + '/' + r.km, was = {};
    base.rows.forEach((r) => { if (!r.error) was[key(r)] = r; });
    const both = ok.filter((r) => was[key(r)]), d = both.map((r) => r.match - was[key(r)].match);
    console.log('\ncompared with ' + vs + ' (' + both.length + ' cases in both):');
    console.log('  median match ' + f1(median(both.map((r) => was[key(r)].match))) + ' -> ' + f1(median(both.map((r) => r.match))) + ', better in ' + d.filter((x) => x > 1).length + ', same (within 1 point) in ' + d.filter((x) => Math.abs(x) <= 1).length + ', worse in ' + d.filter((x) => x < -1).length);
    cases.shapes.forEach((sh) => { const b = both.filter((r) => r.shape === sh); if (b.length) console.log('  ' + pad(sh, 8) + 'median ' + f1(median(b.map((r) => was[key(r)].match))) + ' -> ' + f1(median(b.map((r) => r.match))) + '   (distance off by up to ' + Math.max.apply(null, b.map((r) => Math.abs(r.devPct))).toFixed(1) + '%, was ' + Math.max.apply(null, b.map((r) => Math.abs(was[key(r)].devPct))).toFixed(1) + '%)'); });
  }
  const out = val('out');
  if (out) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ meta: { algo: ALGO, budget: ALGO === 'v2' ? BUDGET : undefined, margin: ALGO === 'v2' ? RIS.MARGIN : undefined, date: new Date().toISOString(), tolerance: RIS.TOLERANCE, maxTries: RIS.MAX_TRIES, match: RIS.MATCH, live: LIVE }, summary: summary, rows: rows }, null, 1) + '\n');
    console.log('saved ' + out);
  }
  const cal = val('calibrate');
  if (cal) {
    // 3 routes per shape: the lowest, the middle and the highest score. Shown in a fixed shuffled order, scores hidden, so the rating is by eye.
    const picks = [];
    cases.shapes.forEach((sh) => {
      const rs = results.filter((r) => r.best && r.row.shape === sh).sort((a, b) => a.row.match - b.row.match);
      if (rs.length >= 3) [rs[0], rs[rs.length >> 1], rs[rs.length - 1]].forEach((r) => picks.push(r));
    });
    const order = picks.map((p, i) => ({ p: p, k: (i * 7 + 3) % picks.length })).sort((a, b) => a.k - b.k).map((x) => x.p);
    const figs = order.map((r, i) => {
      const meta = r.row.shape + ' | ' + r.row.place + ' ' + r.row.km + ' km | real ' + r.row.realKm + ' km | match ' + r.row.match;
      const names = { square: 'Square', s27: '27 block', s27pen: '27 pen', heart: 'Heart', star: 'Star' };
      return '<figure data-meta="' + esc(meta) + '"><figcaption><b>' + (i + 1) + '. ' + esc(names[r.row.shape] || r.row.shape) + '</b>, ' + r.row.realKm + ' km</figcaption>' + gallerySvg(r) +
        '<div class="rate" role="group" aria-label="Rate route ' + (i + 1) + '"><button type="button" data-v="good">Good</button><button type="button" data-v="okay">Okay</button><button type="button" data-v="bad">Bad</button></div></figure>';
    }).join('\n');
    fs.mkdirSync(path.dirname(cal), { recursive: true });
    fs.writeFileSync(cal, '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rate the routes</title>' +
      '<style>body{font:16px system-ui;margin:16px auto;max-width:980px;padding:0 12px;color:#1B1B1B}figure{display:inline-block;margin:0 10px 14px 0;vertical-align:top;border:1px solid #C9C9C0;padding:8px;border-radius:10px}figcaption{margin-bottom:4px}' +
      '.rate{display:flex;gap:6px;margin-top:6px}.rate button{flex:1;min-height:44px;font:inherit;font-weight:600;border:2px solid #1B1B1B;background:#fff;border-radius:10px;cursor:pointer}.rate button[aria-pressed=true]{background:#1B1B1B;color:#fff}' +
      'textarea{width:100%;height:240px;font:13px ui-monospace,monospace}.ideal{display:none}body.showideal .ideal{display:inline}p{line-height:1.45}</style>' +
      '<h1>Rate the routes</h1><p>Each drawing is a running route. Does it look like the shape named above it? <b>Good</b>: clearly that shape. <b>Okay</b>: you can tell, but it is rough. <b>Bad</b>: you would not recognise it. Judge the drawing, not the distance. Scores are hidden on purpose.</p>' +
      '<p><label><input type="checkbox" id="ideal"> Show the ideal shape as a dotted line (rate without it first)</label></p>\n' + figs +
      '\n<h2>Your ratings (<span id="n">0</span> of ' + order.length + ')</h2><p>When you have rated all of them, copy this text and paste it into the chat.</p><textarea id="out" readonly></textarea>' +
      '<script>const figs=[...document.querySelectorAll("figure")];document.getElementById("ideal").onchange=e=>document.body.classList.toggle("showideal",e.target.checked);' +
      'function upd(){const lines=["Calibration ratings (route | place | match | rating)"];let n=0;figs.forEach((f,i)=>{const b=f.querySelector("button[aria-pressed=true]");if(b)n++;lines.push((i+1)+". "+f.dataset.meta+" | "+(b?b.dataset.v:"not rated"));});document.getElementById("n").textContent=n;document.getElementById("out").value=lines.join("\\n");}' +
      'figs.forEach(f=>f.querySelectorAll("button").forEach(b=>b.onclick=()=>{f.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));upd();}));document.getElementById("out").onclick=e=>e.target.select();upd();</script>\n');
    console.log('saved ' + cal + ' (' + order.length + ' routes)');
  }
  const cmp = val('compare');
  if (cmp) { // big pictures with the numbers, for talking about single routes: left the route alone, right with the ideal shape
    const cards = results.filter((r) => r.best).map((r) => '<figure><figcaption><b>' + esc(r.row.shape) + '</b>, ' + esc(r.row.place) + ', ' + r.row.km + ' km asked, ' + r.row.realKm + ' km real' +
      (r.note ? '<br>your rating: <b>' + esc(r.note) + '</b>' : '') + '<br>match <b>' + r.row.match + '</b> &nbsp; coverage ' + r.row.C + ' m, stray ' + r.row.S + ' m, worst-10% ' + r.row.T + ' m, shape size ' + Math.round(r.score.diag) + ' m, retraced ' + r.row.retracedPct + '%</figcaption>' +
      gallerySvg(r, 330, false) + gallerySvg(r, 330, true) + '</figure>').join('\n');
    fs.mkdirSync(path.dirname(cmp), { recursive: true });
    fs.writeFileSync(cmp, '<!doctype html><meta charset="utf-8"><title>Compare routes</title><style>body{font:14px system-ui;margin:16px;color:#1B1B1B}figure{margin:0 0 20px;border:1px solid #D5D5CC;padding:8px;border-radius:8px}figcaption{margin-bottom:6px;line-height:1.5}svg{margin-right:8px;max-width:48%;height:auto}</style><h1>Compare routes</h1>' + cards + '\n');
    console.log('saved ' + cmp);
  }
  const g = val('gallery');
  if (g) {
    fs.mkdirSync(path.dirname(g), { recursive: true });
    const cards = results.filter((r) => r.best).map((r) => '<figure><figcaption><b>' + esc(r.row.place) + '</b><br>' + esc(r.row.shape) + ', ' + r.row.km + ' km asked, ' + r.row.realKm + ' km real<br>match ' + r.row.match + '</figcaption>' + gallerySvg(r) + '</figure>').join('\n');
    fs.writeFileSync(g, '<!doctype html><meta charset="utf-8"><title>Benchmark gallery</title><style>body{font:14px system-ui;margin:16px;background:#fff;color:#1B1B1B}figure{display:inline-block;margin:0 12px 16px 0;vertical-align:top;border:1px solid #D5D5CC;padding:6px;border-radius:8px}figcaption{margin-bottom:4px;line-height:1.35}</style><h1>Benchmark gallery</h1><p>Solid line: the route. Dotted line: the ideal shape, drawn at its best-fit position. Dot: the start.</p>\n' + cards + '\n');
    console.log('saved ' + g);
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
