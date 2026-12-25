// Border Watch ops room: rules only, no drawing. Runs in the browser and in Node (bots.js).
// Units: kilometres on a flat map (x east, y south) and hours.
(function(root){
'use strict';
const W = 2150, H = 2109, C = 25, NX = Math.ceil(W / C), NY = Math.ceil(H / C);
const km = (lon, lat) => [(lon - 107) * 104.9, (29 - lat) * 111];
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hash = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- sea grid ----------
let LANDKM = [], sea = null, shore = null;
function setCoast(polys){
  LANDKM = polys.map(p => p.map(q => km(q[0], q[1])));
  const boxes = LANDKM.map(p => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]);
  sea = new Uint8Array(NX * NY); shore = new Uint8Array(NX * NY);
  const inside = (x, y) => LANDKM.some((p, k) => { const b = boxes[k]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; });
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) sea[j * NX + i] = inside((i + .5) * C, (j + .5) * C) ? 0 : 1;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++){ const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < NX && b < NY && !sea[b * NX + a]) shore[j * NX + i] = 1; }
}
const cellOf = p => Math.min(NY - 1, Math.max(0, Math.floor(p[1] / C))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(p[0] / C)));
const mid = c => [(c % NX + .5) * C, (Math.floor(c / NX) + .5) * C];
const isSea = p => p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H && !!sea[cellOf(p)];
function nearSea(p){ let b = 0, bd = 1e9; for (let c = 0; c < sea.length; c++) if (sea[c] && !shore[c]){ const d = D(mid(c), p); if (d < bd){ bd = d; b = c; } } return b; }
// smooth random "currents, traffic, taste" that make one captain choose another way than the next
function field(r, amp){ const n = 6, g = Array.from({length:(n + 1) * (n + 1)}, () => r()), f = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++){ const x = i / NX * n, y = j / NY * n, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    f[j * NX + i] = 1 + amp * ((g[b * (n + 1) + a] * (1 - s) + g[b * (n + 1) + a + 1] * s) * (1 - t) + (g[(b + 1) * (n + 1) + a] * (1 - s) + g[(b + 1) * (n + 1) + a + 1] * s) * t); }
  return f; }
function spread(src, f){ // Dijkstra from one cell to everywhere
  const n = NX * NY, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), hc = [], hk = [];
  const push = (c, k) => { let i = hc.length; hc.push(c); hk.push(k); while (i){ const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hc[p], hc[i]] = [hc[i], hc[p]]; i = p; } };
  const pop = () => { const c = hc[0], k = hk[0], lc = hc.pop(), lk = hk.pop(); if (hc.length){ hc[0] = lc; hk[0] = lk; let i = 0; for (;;){ let m = i; const l = 2 * i + 1; if (l < hc.length && hk[l] < hk[m]) m = l; if (l + 1 < hc.length && hk[l + 1] < hk[m]) m = l + 1; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hc[m], hc[i]] = [hc[i], hc[m]]; i = m; } } return [c, k]; };
  dist[src] = 0; push(src, 0);
  while (hc.length){ const [c, k] = pop(); if (k > dist[c]) continue; const i = c % NX, j = (c - i) / NX;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++){ if (!u && !v) continue; const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; const q = b * NX + a; if (!sea[q]) continue; if (u && v && (!sea[j * NX + a] || !sea[b * NX + i])) continue;
      const nk = k + C * (u && v ? 1.4142 : 1) * f[q] * (shore[q] ? 2.2 : 1); if (nk < dist[q]){ dist[q] = nk; prev[q] = c; push(q, nk); } } }
  return {dist, prev};
}
const clear = (a, b) => { const n = Math.ceil(D(a, b) / 12); for (let i = 1; i < n; i++){ const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; if (!isSea(p)) return false; } return true; };
function route(tree, dst, from){
  let c = dst; const raw = []; while (c >= 0){ raw.push(mid(c)); c = tree.prev[c]; } raw.reverse(); if (from) raw[0] = from;
  let p = [raw[0]], i = 0; while (i < raw.length - 1){ let j = Math.min(raw.length - 1, i + 7); while (j > i + 1 && !clear(raw[i], raw[j])) j--; p.push(raw[j]); i = j; }
  for (let k = 0; k < 2; k++){ const q = [p[0]]; for (let m = 0; m < p.length - 1; m++){ const a = p[m], b = p[m + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); p = q; }
  const cum = [0]; for (let k = 1; k < p.length; k++) cum.push(cum[k - 1] + D(p[k - 1], p[k])); return {p, cum, len:cum[cum.length - 1]};
}
function at(R, s){ if (s <= 0) return R.p[0]; if (s >= R.len) return R.p[R.p.length - 1]; let a = 0, b = R.cum.length - 1; while (b - a > 1){ const m = (a + b) >> 1; R.cum[m] <= s ? a = m : b = m; } const f = (s - R.cum[a]) / (R.cum[b] - R.cum[a] || 1); return [R.p[a][0] + (R.p[b][0] - R.p[a][0]) * f, R.p[a][1] + (R.p[b][1] - R.p[a][1]) * f]; }

// ---------- content ----------
const PORTS = [{n:'Yulin', at:km(109.6, 18.0)}, {n:'Zhanjiang', at:km(110.9, 20.9)}, {n:'Guangzhou', at:km(113.8, 21.8)}];
// danger 0 = harmless, 3 = worst
const GOALS = [
  {id:'kao',  n:'Kaohsiung port',     why:'Block Taiwan’s main port', at:km(120.0, 22.4),  danger:3, w:1},
  {id:'ex',   n:'Allied exercise',    why:'Disrupt the exercise',     at:km(123.6, 20.4),  danger:3, w:1},
  {id:'str',  n:'Penghu islands',     why:'Pressure the islands',     at:km(119.1, 23.7),  danger:2, w:.8},
  {id:'sca',  n:'Scarborough Shoal',  why:'Push out the fishermen',   at:km(118.0, 15.2),  danger:2, w:1},
  {id:'reed', n:'Reed Bank',          why:'Stop the supply boats',    at:km(116.6, 11.4),  danger:2, w:.8},
  {id:'par',  n:'Training area',      why:'Just training',            at:km(113.4, 16.2),  danger:0, w:.8}
];
const BASES = {drone:km(126.4, 26.2), plane:km(120.6, 15.6)};
const ASSET = {
  drone:{n:'Drone',        how:'Tap where it should watch',  R:95, v:260},
  sat:  {n:'Satellite',    how:'Slide the strip',            half:95, tilt:.2, every:7},
  line: {n:'Sonar buoys',  how:'Draw a line across a route', max:280, lay:2},
  plane:{n:'Patrol plane', how:'Draw its path',              R:60, v:600, max:1000, rest:8}
};
const UNITS = [
  {k:'ddg', n:'US destroyer',      at:km(123.2, 22.6), v:52,  s:.95, risk:2},
  {k:'cg',  n:'Coast guard ship',  at:km(120.0, 18.9), v:42,  s:.85, risk:1},
  {k:'jet', n:'Fighter flyover',   at:km(126.4, 26.2), v:800, s:.65, risk:3}
];
const BLOCK = 105, NF = 22, DT = .1;

function newCase(seed){
  const r = rng(hash('ops' + seed)), port = PORTS[Math.floor(r() * PORTS.length)], src = nearSea(port.at), home = mid(src);
  let goals; do goals = shuffle(r, GOALS).slice(0, 4); while (!goals.some(g => g.danger === 3) || goals.filter(g => ['kao', 'str'].includes(g.id)).length > 1);
  const pw = goals.map(g => g.w * (.4 + r())), sum = pw.reduce((a, b) => a + b); goals = goals.map((g, i) => ({...g, prior:pw[i] / sum, cell:nearSea(g.at)})); goals.forEach(g => g.at = mid(g.cell));
  const dark = 7 + Math.floor(r() * 5), ghosts = [];
  for (let k = 0; k < NF; k++){ const T = spread(src, field(r, 1.5)); goals.forEach((g, gi) => { const R = route(T, g.cell); for (let q = 0; q < 2; q++) ghosts.push({g:gi, R, v:26 + r() * 10, dep:-dark * r(), w:g.prior / NF / 2}); }); }
  let u = r(), gi = 0; while (gi < 3 && (u -= goals[gi].prior) > 0) gi++;
  const T = spread(src, field(r, 1.5)), truth = {g:gi, R:route(T, goals[gi].cell), v:26 + r() * 10, dep:-dark * r()};
  const base = spread(src, new Float32Array(NX * NY).fill(1)), detour = goals.map(g => base.dist[g.cell]);
  // other ships: some switch their transponder off, and those have to be checked by eye
  const civ = [], kinds = ['tanker', 'box', 'ferry', 'cutter', 'fishing']; const open = []; for (let c = 0; c < sea.length; c++) if (sea[c] && !shore[c]) open.push(c);
  for (let k = 0; k < 5; k++){ const T2 = spread(open[Math.floor(r() * open.length)], field(r, 1)); for (let q = 0; q < 4; q++){ let c = open[Math.floor(r() * open.length)]; if (!isFinite(T2.dist[c])) c = src; const R = route(T2, c); if (R.len > 200) civ.push({id:'c' + civ.length, R, v:14 + r() * 12, s0:r() * R.len, kind:kinds[Math.floor(r() * 5)], dark:q < 2, known:false}); } }
  const clouds = Array.from({length:4 + Math.floor(r() * 3)}, () => ({x:300 + r() * 1700, y:300 + r() * 1700, a:130 + r() * 170, b:90 + r() * 100, vx:4 + r() * 10}));
  const extra = shuffle(r, ['sat', 'line', 'plane']).slice(0, 2), assets = {drone:{k:'drone', pos:BASES.drone.slice(), to:null, on:false}};
  extra.forEach(k => assets[k] = k === 'sat' ? {k, next:3 + Math.floor(r() * 3), x:null} : k === 'line' ? {k, a:null, b:null, live:null} : {k, path:null, start:null, ready:0});
  return {seed, r0:hash('roll' + seed), t:0, port, home, dark, goals, ghosts, truth, detour, civ, clouds, assets, asks:[], found:null, ahead:null, block:null, watch:false, res:null, wrong:0, log:[], berth:Math.floor(r() * 5), hideTill:-1};
}
const gpos = (g, t) => at(g.R, g.v * (t - g.dep));
const tpos = (S, t = S.t) => at(S.truth.R, S.truth.s0 != null ? S.truth.s0 + S.truth.v * (t - S.truth.t0) : S.truth.v * (t - S.truth.dep));
const cpos = (c, t) => { const s = (c.s0 + c.v * t) % (2 * c.R.len); return at(c.R, s > c.R.len ? 2 * c.R.len - s : s); };
const cloudy = (S, p, t) => S.clouds.some(c => { const dx = (p[0] - c.x - c.vx * t) / c.a, dy = (p[1] - c.y) / c.b; return dx * dx + dy * dy < 1; });
const strip = (x, p) => Math.abs(p[0] - x - ASSET.sat.tilt * (p[1] - H / 2)) < ASSET.sat.half;
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const cross = (a, b, p, q) => side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
const cap = (a, b, m) => { const d = D(a, b); return d <= m ? b : [a[0] + (b[0] - a[0]) * m / d, a[1] + (b[1] - a[1]) * m / d]; };
function planeAt(A, t){ if (!A.path || t < A.start) return null; const d = (t - A.start) * ASSET.plane.v, L = D(A.path[0], A.path[1]); return d > L ? null : [A.path[0][0] + (A.path[1][0] - A.path[0][0]) * d / (L || 1), A.path[0][1] + (A.path[1][1] - A.path[0][1]) * d / (L || 1)]; }
const eta = (from, to, v) => D(from, to) / v;

// give an order. p = [x,y] or, for lines and paths, [[x,y],[x,y]]
function order(S, k, p){
  const A = S.assets[k]; if (!A || S.found || S.res) return false;
  if (k === 'drone'){ A.to = p; A.on = false; }
  if (k === 'sat') A.x = p[0] - ASSET.sat.tilt * (p[1] - H / 2);
  if (k === 'line'){ A.a = p[0]; A.b = cap(p[0], p[1], ASSET.line.max); A.live = S.t + ASSET.line.lay; }
  if (k === 'plane'){ if (S.t < A.ready) return false; const b = cap(p[0], p[1], ASSET.plane.max); A.path = [p[0], b]; A.start = S.t + eta(BASES.plane, p[0], ASSET.plane.v); A.ready = A.start + D(p[0], b) / ASSET.plane.v + ASSET.plane.rest; }
  S.log.push({t:S.t, k}); return true;
}
// which of the simulated ships would this order catch?
function preview(S, k, p, span = 12){
  const hit = new Set(), A = S.assets[k], G = S.ghosts;
  if (k === 'drone'){ const t0 = S.t + eta(A.pos, p, ASSET.drone.v); G.forEach((g, i) => { if (g.w > 1e-6) for (let t = t0; t < t0 + span; t += .5) if (D(gpos(g, t), p) < ASSET.drone.R){ hit.add(i); break; } }); }
  if (k === 'sat'){ const x = p[0] - ASSET.sat.tilt * (p[1] - H / 2); G.forEach((g, i) => { const q = gpos(g, A.next); if (g.w > 1e-6 && A.next > g.dep && strip(x, q) && !cloudy(S, q, A.next)) hit.add(i); }); }
  if (k === 'line'){ const b = cap(p[0], p[1], ASSET.line.max), t0 = S.t + ASSET.line.lay; G.forEach((g, i) => { if (g.w <= 1e-6) return; let q = gpos(g, t0); for (let t = t0 + .5; t < t0 + span + 6; t += .5){ const n = gpos(g, t); if (cross(p[0], b, q, n)){ hit.add(i); break; } q = n; } }); }
  if (k === 'plane'){ const b = cap(p[0], p[1], ASSET.plane.max), F = {path:[p[0], b], start:S.t + eta(BASES.plane, p[0], ASSET.plane.v)}; const e = F.start + D(p[0], b) / ASSET.plane.v; G.forEach((g, i) => { if (g.w > 1e-6) for (let t = F.start; t <= e; t += .08){ const q = planeAt(F, t); if (q && D(gpos(g, t), q) < ASSET.plane.R){ hit.add(i); break; } } }); }
  return hit;
}
const shares = S => { const w = S.goals.map(() => 0); (S.ahead || S.ghosts).forEach(g => w[g.g] += g.w); const s = w.reduce((a, b) => a + b) || 1; return w.map(x => x / s); };
function normalise(S){ const s = S.ghosts.reduce((a, g) => a + g.w, 0); if (s < 1e-9) S.ghosts.forEach(g => g.w = S.goals[g.g].prior / NF / 2); else S.ghosts.forEach(g => g.w /= s); }

function step(S){
  if (S.res || S.asks.length) return; const t0 = S.t, t = S.t = +(S.t + DT).toFixed(2), T = tpos(S, t), was = tpos(S, t0), out = S.truth.dep < t;
  if (!S.found){
    const A = S.assets; let seen = null, how = null;
    if (A.drone.to && !A.drone.on){ const d = D(A.drone.pos, A.drone.to), m = ASSET.drone.v * DT; if (d <= m){ A.drone.pos = A.drone.to.slice(); A.drone.on = true; S.say = ['drone', 'Drone on station.']; } else A.drone.pos = [A.drone.pos[0] + (A.drone.to[0] - A.drone.pos[0]) * m / d, A.drone.pos[1] + (A.drone.to[1] - A.drone.pos[1]) * m / d]; }
    const eyes = []; if (A.drone.on) eyes.push(['drone', p => D(p, A.drone.pos) < ASSET.drone.R]);
    if (A.plane){ const q = planeAt(A.plane, t); if (q) eyes.push(['plane', p => D(p, q) < ASSET.plane.R]); else if (A.plane.path && t > A.plane.start) A.plane.path = null; }
    if (A.sat && t >= A.sat.next){ const x = A.sat.x; if (x != null){ eyes.push(['sat', p => strip(x, p) && !cloudy(S, p, t)]); S.flash = {x, t}; S.say = ['sat', 'Satellite pass complete.']; } A.sat.next += ASSET.sat.every; A.sat.x = null; }
    eyes.forEach(([k, f]) => {
      if (out && t > S.hideTill && f(T)) S.asks.push({who:'truth', kind:'destroyer', by:k, at:T});
      S.civ.forEach(c => { if (c.dark && !c.known){ const p = cpos(c, t); if (f(p)){ c.known = true; S.asks.push({who:c.id, kind:c.kind, by:k, at:p}); } } });
      S.ghosts.forEach(g => { if (g.dep < t && g.w > 1e-6 && f(gpos(g, t))) g.w *= k === 'drone' ? .55 : .08; });
    });
    if (A.line && A.line.a && t >= A.line.live){ if (out && cross(A.line.a, A.line.b, was, T)) seen = 'line'; S.ghosts.forEach(g => { if (g.w > 1e-6 && cross(A.line.a, A.line.b, gpos(g, t0), gpos(g, t))) g.w *= .05; }); }
    // the same ship can be seen by two sensors at once: ask only once
    if (S.asks.filter(a => a.who === 'truth').length > 1) S.asks = S.asks.filter((a, i) => a.who !== 'truth' || i === S.asks.findIndex(b => b.who === 'truth'));
    normalise(S);
    if (seen){ S.asks = []; found(S, seen); }
  } else {
    if (Math.floor(t) !== Math.floor(t0)) look(S);
    const B = S.block; if (B && t >= B.on && D(T, B.at) < BLOCK && !B.met){ B.met = true; const g = S.goals[S.truth.g], ok = rng(S.r0 + B.u)() < UNITS[B.u].s; if (!g.danger) return finish(S, 'over'); if (ok) return finish(S, 'win'); S.say = ['ops', 'It did not turn back.']; }
  }
  if (S.truth.R.len <= (S.truth.s0 != null ? S.truth.s0 + S.truth.v * (t - S.truth.t0) : S.truth.v * (t - S.truth.dep))){ const h = !S.goals[S.truth.g].danger; finish(S, S.found ? (h ? 'calm' : 'through') : (h ? 'lostok' : 'lost')); }
}
function found(S, by){
  S.found = {t:S.t, by, at:tpos(S)}; S.say = ['ops', 'We have it.'];
  if (by === 'plane'){ const s = S.truth.v * (S.t - S.truth.dep); S.truth.s0 = s; S.truth.t0 = S.t; S.truth.v *= 1.2; S.found.seen = true; }
  S.timeLeft = (S.truth.R.len - (S.truth.s0 != null ? S.truth.s0 : S.truth.v * (S.t - S.truth.dep))) / S.truth.v; look(S);
}
// run the simulation again from where the ship is now; every hour of its track says more about where it is going
function look(S){
  const p = tpos(S), src = isSea(p) ? cellOf(p) : nearSea(p), r = rng(S.r0 + Math.floor(S.t)), flat = spread(src, new Float32Array(NX * NY).fill(1)), done = S.found.base == null ? 0 : 1;
  const back = done ? 0 : flat.dist[cellOf(S.home)]; if (!done){ S.found.base = S.goals.map((g, i) => Math.exp(-Math.max(0, back + flat.dist[g.cell] - S.detour[i]) / 70) * Math.max(.02, S.goals[i].prior)); S.found.d0 = S.goals.map(g => flat.dist[g.cell]); S.found.run = 0; S.found.last = p; }
  S.found.run += D(S.found.last, p); S.found.last = p;
  const like = S.goals.map((g, i) => S.found.base[i] * Math.exp(-Math.max(0, S.found.run + flat.dist[g.cell] - S.found.d0[i]) / 45)), s = like.reduce((a, b) => a + b); S.ahead = [];
  for (let k = 0; k < 7; k++){ const T = spread(src, field(r, 1.5)); S.goals.forEach((g, i) => { if (isFinite(T.dist[g.cell])) S.ahead.push({g:i, R:route(T, g.cell, p), w:like[i] / s / 7}); }); }
}
function answer(S, yes){
  const a = S.asks.shift(); if (!a) return null;
  if (a.who === 'truth'){ if (yes){ S.asks = []; found(S, a.by); return 'right'; } S.hideTill = S.t + 5; return 'missed'; }
  if (!yes) return 'ok';
  S.wrong++; S.asks = []; for (let i = 0; i < 30 && !S.res; i++){ step(S); S.asks = S.asks.filter(x => x.who === 'truth'); if (S.asks.length) break; } return 'wrong';
}
// how likely is it that this unit, at this place, turns the ship around?
function chance(S, u, p){
  const U = UNITS[u], arr = eta(unitPos(S, u), p, U.v), v = S.truth.v; let w = 0; const hit = new Set();
  S.ahead.forEach((g, i) => { for (let s = 0; s <= g.R.len; s += 20) if (s / v >= arr && D(at(g.R, s), p) < BLOCK){ w += g.w; hit.add(i); break; } });
  return {eta:arr, p:w * U.s, hit};
}
// where a unit is now: at its base, or on the way to where you sent it
function unitPos(S, u){ const B = S.block; if (!B || B.u !== u) return UNITS[u].at; const f = Math.min(1, (S.t - B.t0) / Math.max(.01, B.on - B.t0)); return [B.from[0] + (B.at[0] - B.from[0]) * f, B.from[1] + (B.at[1] - B.from[1]) * f]; }
// one unit only, but it can be redirected until the ships meet, or called back
function commit(S, u, p){ if (!S.found || S.res || (S.block && (S.block.met || S.block.u !== u))) return false; const from = unitPos(S, u), c = chance(S, u, p); S.block = {u, at:p, from, t0:S.t, on:S.t + c.eta, p:c.p}; S.watch = false; return true; }
function hold(S){ if (S.found && !(S.block && S.block.met)){ S.block = null; S.watch = true; } }
function finish(S, k){
  const why = []; let st = {win:3, calm:4, over:2, through:2, lost:1, lostok:2}[k];
  if (k === 'win'){ if (UNITS[S.block.u].risk <= 1) { st++; why.push('Low risk: nobody felt threatened.'); } else why.push('A calmer unit would earn another star.'); }
  if (k === 'win' || k === 'calm'){ if (S.timeLeft >= 9){ st++; why.push('Found early, with hours to spare.'); } else why.push('Find it earlier for another star.'); }
  S.res = {k, stars:Math.min(5, st), why};
}
const api = {W, H, DT, BLOCK, ASSET, UNITS, BASES, GOALS, PORTS, km, D, rng, hash, setCoast, land:() => LANDKM, isSea, newCase, step, order, preview, shares, answer, chance, commit, unitPos, hold, gpos, tpos, cpos, planeAt, at, cap, eta, cloudy};
if (typeof module !== 'undefined') module.exports = api; else root.Ops = api;
})(this);
