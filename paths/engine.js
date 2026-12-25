// Border Watch "Fork": rules only, no drawing. Runs in the browser and in Node (bots.js).
// One map is 1000 units wide. One action: put one drone on the paths.
(function(root){
'use strict';
const W = 1000, C = 12.5, NX = 80;
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hash = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const REGIONS = {
  scs:{n:'South China Sea', box:[107.5, 10, 126.5, 27.5], ship:'warship', spr:'cutter', from:[['Yulin', 109.6, 18], ['Guangzhou', 113.8, 21.7], ['Da Nang', 108.6, 16.3], ['Manila', 120.4, 14.3]],
    to:[['Kaohsiung', 120, 22.4], ['Open Pacific', 125.4, 19.4], ['Scarborough Shoal', 117.6, 15.2], ['Reed Bank', 116.6, 11.4], ['Taiwan Strait', 119.7, 25.1]]},
  bal:{n:'Baltic Sea', box:[13.5, 53.8, 30.2, 61], ship:'spy trawler', spr:'trawler', from:[['St Petersburg', 29, 60], ['Kaliningrad', 19.6, 54.8], ['Riga', 23.9, 57.2]],
    to:[['Stockholm', 19.2, 59.1], ['Helsinki', 24.9, 59.9], ['Gotland', 18.1, 57.1], ['Bornholm', 14.7, 55.4], ['Tallinn cable', 24.4, 59.6], ['Klaipeda', 20.8, 55.7]]},
  aden:{n:'Gulf of Aden', box:[42, 8.5, 60, 21], ship:'pirate boat', spr:'gofast', from:[['Berbera', 45, 10.7], ['Bosaso', 49.2, 11.5], ['Eyl', 50.2, 8.9]],
    to:[['Socotra', 53.6, 12.1], ['Oman', 57.6, 18.6], ['Shipping lane', 51.6, 14], ['Mukalla', 49.2, 14.2], ['Djibouti', 43.5, 11.8], ['Indian Ocean', 58.6, 10.4]]},
  car:{n:'Caribbean Sea', box:[-88, 8, -67, 24.5], ship:'drug sub', spr:'semisub', from:[['Cartagena', -75.8, 10.7], ['Santa Marta', -74.4, 11.6], ['Colón', -79.9, 9.7]],
    to:[['Jamaica', -77.2, 17.5], ['Haiti', -73.6, 17.8], ['Honduras', -85.6, 16.3], ['Cancún', -86.4, 21], ['Bahamas', -74.6, 23.4], ['Puerto Rico', -67.6, 17.6]]},
  med:{n:'Mediterranean', box:[14, 30.5, 36.3, 42.5], ship:'dark cargo ship', spr:'cargo', from:[['Benghazi', 19.7, 32.3], ['Alexandria', 29.7, 31.5], ['Beirut', 35.2, 33.9]],
    to:[['Athens', 23.7, 37.6], ['Sicily', 15.7, 36.7], ['Antalya', 31, 36.5], ['Bari', 17.4, 41.2], ['Lesbos', 25.9, 39], ['Tobruk', 24.2, 32.4]]}
};
// what changes from round to round; the action never does
const ROUNDS = [
  {goals:2, n:36, R:64, time:0},
  {goals:3, n:48, R:64, time:20},
  {goals:3, n:48, R:64, time:20, red:true},
  {goals:4, n:56, R:60, time:15},
  {goals:4, n:56, R:56, time:15, red:true}
];

const geo = {}; let COAST = {};
const setCoast = c => { COAST = c; };
function region(id){
  if (geo[id]) return geo[id]; const [w, s, e, n] = REGIONS[id].box, kx = W / (e - w), ky = kx / Math.cos((s + n) / 2 * Math.PI / 180), H = (n - s) * ky, NY = Math.ceil(H / C), P = (lon, lat) => [(lon - w) * kx, (n - lat) * ky];
  const land = COAST[id].map(p => p.map(q => P(q[0], q[1]))), sea = new Uint8Array(NX * NY), shore = new Uint8Array(NX * NY);
  const box = land.map(p => p.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]));
  const onLand = (x, y) => { let c = false; for (let k = 0; k < land.length; k++){ const b = box[k]; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; const p = land[k]; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) sea[j * NX + i] = onLand((i + .5) * C, (j + .5) * C) ? 0 : 1;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++){ const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < NX && b < NY && !sea[b * NX + a]) shore[j * NX + i] = 1; }
  return geo[id] = {id, H, NY, P, land, sea, shore, onLand};
}
const mid = c => [(c % NX + .5) * C, (Math.floor(c / NX) + .5) * C];
const cell = (G, p) => Math.max(0, Math.min(G.NY - 1, Math.floor(p[1] / C))) * NX + Math.max(0, Math.min(NX - 1, Math.floor(p[0] / C)));
function near(G, p){ let b = 0, bd = 1e9; for (let c = 0; c < G.sea.length; c++) if (G.sea[c]){ const d = D(mid(c), p) + (G.shore[c] ? 6 : 0); if (d < bd){ bd = d; b = c; } } return b; }
function field(G, r, amp){ const n = 6, g = Array.from({length:49}, r), f = new Float32Array(NX * G.NY); for (let j = 0; j < G.NY; j++) for (let i = 0; i < NX; i++){ const x = i / NX * n, y = j / G.NY * n, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); f[j * NX + i] = 1 + amp * ((g[b * 7 + a] * (1 - s) + g[b * 7 + a + 1] * s) * (1 - t) + (g[b * 7 + 7 + a] * (1 - s) + g[b * 7 + 8 + a] * s) * t); } return f; }
function spread(G, src, f){
  const n = NX * G.NY, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), hc = [], hk = [];
  const push = (c, k) => { let i = hc.length; hc.push(c); hk.push(k); while (i){ const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hc[p], hc[i]] = [hc[i], hc[p]]; i = p; } };
  const pop = () => { const c = hc[0], k = hk[0], lc = hc.pop(), lk = hk.pop(); if (hc.length){ hc[0] = lc; hk[0] = lk; let i = 0; for (;;){ let m = i; const l = 2 * i + 1; if (l < hc.length && hk[l] < hk[m]) m = l; if (l + 1 < hc.length && hk[l + 1] < hk[m]) m = l + 1; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hc[m], hc[i]] = [hc[i], hc[m]]; i = m; } } return [c, k]; };
  dist[src] = 0; push(src, 0);
  while (hc.length){ const [c, k] = pop(); if (k > dist[c]) continue; const i = c % NX, j = (c - i) / NX; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++){ if (!u && !v) continue; const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= NX || b >= G.NY) continue; const q = b * NX + a; if (!G.sea[q] || (u && v && (!G.sea[j * NX + a] || !G.sea[b * NX + i]))) continue; const nk = k + C * (u && v ? 1.4142 : 1) * (f ? f[q] * (G.shore[q] ? 1.8 : 1) : 1); if (nk < dist[q]){ dist[q] = nk; prev[q] = c; push(q, nk); } } }
  return {dist, prev};
}
function route(G, T, dst){
  let c = dst; const raw = []; while (c >= 0){ raw.push(mid(c)); c = T.prev[c]; } raw.reverse();
  const free = (a, b) => { const n = Math.ceil(D(a, b) / 6); for (let i = 1; i < n; i++) if (!G.sea[cell(G, [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])]) return false; return true; };
  let p = [raw[0]], i = 0; while (i < raw.length - 1){ let j = Math.min(raw.length - 1, i + 6); while (j > i + 1 && !free(raw[i], raw[j])) j--; p.push(raw[j]); i = j; }
  for (let k = 0; k < 2; k++){ const q = [p[0]]; for (let m = 0; m < p.length - 1; m++){ const a = p[m], b = p[m + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); p = q; }
  const cum = [0]; for (let k = 1; k < p.length; k++) cum.push(cum[k - 1] + D(p[k - 1], p[k])); return {p, cum, len:cum[cum.length - 1]};
}
function at(R, s){ if (s <= 0) return R.p[0]; if (s >= R.len) return R.p[R.p.length - 1]; let a = 0, b = R.cum.length - 1; while (b - a > 1){ const m = (a + b) >> 1; R.cum[m] <= s ? a = m : b = m; } const f = (s - R.cum[a]) / (R.cum[b] - R.cum[a] || 1); return [R.p[a][0] + (R.p[b][0] - R.p[a][0]) * f, R.p[a][1] + (R.p[b][1] - R.p[a][1]) * f]; }

const cover = (S, p) => { const hit = []; let w = 0; S.paths.forEach((g, i) => { for (const q of g.pts) if (D(q, p) < S.R){ hit.push(i); w += g.w; break; } }); return {hit, w:w / S.total}; };
function best(S){
  let b = null; const seen = new Set(), go = (p) => { const w = cover(S, p).w; if (!b || w > b.w + 1e-9) b = {p, w}; };
  S.paths.forEach(g => g.pts.forEach(q => { const k = Math.round(q[0] / 20) + ',' + Math.round(q[1] / 20); if (!seen.has(k)){ seen.add(k); go([Math.round(q[0] / 20) * 20, Math.round(q[1] / 20) * 20]); } }));
  for (const st of [12, 6]){ const c = b.p; for (let x = -2; x < 3; x++) for (let y = -2; y < 3; y++) go([c[0] + x * st, c[1] + y * st]); } return b;
}
// one round. The ship really takes one of the paths you see, so covering 60% of them means a 60% chance.
function newRound(seed, i, rid){
  const K = ROUNDS[i], G = region(rid), RG = REGIONS[rid];
  for (let tries = 0; ; tries++){
    const r = rng(hash(seed + '|' + i + '|' + tries)), a = RG.from[Math.floor(r() * RG.from.length)], pa = G.P(a[1], a[2]), src = near(G, pa), flat = spread(G, src), home = mid(src);
    const goals = shuffle(r, RG.to).map(g => ({n:g[0], cell:near(G, G.P(g[1], g[2]))})).filter(g => flat.dist[g.cell] > 300 && isFinite(flat.dist[g.cell])).slice(0, K.goals); goals.forEach(g => g.at = mid(g.cell));
    if (tries < 60 && (goals.length < K.goals || goals.some((g, x) => goals.some((q, y) => y > x && D(g.at, q.at) < 150)))) continue;
    const near0 = Math.min(...goals.map(g => flat.dist[g.cell])), late = near0 * (.3 + r() * .15), share = goals.map(() => .6 + r() * .8), sum = share.reduce((x, y) => x + y), red = K.red ? Math.floor(r() * goals.length) : -1, trees = Array.from({length:14}, () => spread(G, src, field(G, r, 2.2))), paths = [];
    goals.forEach((g, gi) => { const n = Math.max(6, Math.round(K.n * share[gi] / sum)); for (let k = 0; k < n; k++){ const R = route(G, trees[(k + gi * 5) % 14], g.cell), off = (r() - .5) * 10, oy = (r() - .5) * 10; R.p = R.p.map((q, m) => { const f = Math.min(1, m / 4, (R.p.length - 1 - m) / 4), z = [q[0] + off * f, q[1] + oy * f]; return G.sea[cell(G, z)] ? z : q; }); const pts = []; for (let s = 0; s <= R.len; s += 8){ const q = at(R, s); if (flat.dist[cell(G, q)] >= late) pts.push(q); } paths.push({g:gi, R, pts, w:gi === red ? 2 : 1}); } });
    const S = {i, seed, rid, G, port:a[0], home, goals, red, paths, late, flat, R:K.R, time:K.time, total:paths.reduce((x, g) => x + g.w, 0), truth:Math.floor(r() * paths.length), ship:RG.ship, spr:RG.spr, region:RG.n};
    S.best = best(S); if (tries > 60 || (S.best.w > .42 && S.best.w < .86)) return S;
  }
}
const newGame = seed => ({seed, order:shuffle(rng(hash('order' + seed)), Object.keys(REGIONS))});
// 50 points for the spot, 50 for catching the ship
function drop(S, p){
  const c = p ? cover(S, p) : {hit:[], w:0}, caught = c.hit.includes(S.truth), spot = Math.round(50 * Math.min(1, c.w / S.best.w)), T = S.paths[S.truth].R; let stop = T.len;
  if (caught) for (let s = 0; s <= T.len; s += 4){ const q = at(T, s); if (S.flat.dist[cell(S.G, q)] >= S.late && D(q, p) < S.R){ stop = s; break; } }
  return S.res = {p, hit:c.hit, w:c.w, caught, spot, pts:spot + (caught ? 50 : 0), stop};
}
const RANKS = [[0, 'Cadet'], [150, 'Watch Officer'], [230, 'Analyst'], [310, 'Inspector'], [390, 'Commodore'], [460, 'Admiral']];
const rank = n => RANKS.filter(r => n >= r[0]).pop()[1];
const api = {W, C, NX, D, hash, rng, REGIONS, ROUNDS, RANKS, setCoast, region, newGame, newRound, cover, drop, at, rank, cell};
if (typeof module !== 'undefined') module.exports = api; else root.Fork = api;
})(this);
