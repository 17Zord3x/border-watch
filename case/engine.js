// Border Watch "The Network": rules only, no drawing. Runs in the browser and in Node (bots.js).
// Three connected cases. What the player notices decides which paths stay on the map.
(function(root){
'use strict';
const W = 1000, C = 12.5, NX = 80;
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const hash = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const REGIONS = {
  car:{n:'Caribbean Sea', box:[-88, 8, -67, 24.5], ship:'drug sub', spr:'semisub', from:[['Cartagena', -75.8, 10.7], ['Santa Marta', -74.4, 11.6], ['Colon', -79.9, 9.7]],
    to:[['Jamaica', -77.2, 17.5], ['Haiti', -73.6, 17.8], ['Honduras', -85.6, 16.3], ['Cancun', -86.4, 21], ['Bahamas', -74.6, 23.4], ['Puerto Rico', -67.6, 17.6]]}
};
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

const cover = (S, p) => { const hit = []; let w = 0; S.paths.forEach((g, i) => { if (g.w > 0) for (const q of g.pts) if (D(q, p) < S.R){ hit.push(i); w += g.w; break; } }); return {hit, w:w / S.total}; };
function best(S){
  let b = null; const seen = new Set(), go = (p) => { const w = cover(S, p).w; if (!b || w > b.w + 1e-9) b = {p, w}; };
  S.paths.forEach(g => g.w > 0 && g.pts.forEach(q => { const k = Math.round(q[0] / 20) + ',' + Math.round(q[1] / 20); if (!seen.has(k)){ seen.add(k); go([Math.round(q[0] / 20) * 20, Math.round(q[1] / 20) * 20]); } }));
  for (const st of [12, 6]){ const c = b.p; for (let x = -2; x < 3; x++) for (let y = -2; y < 3; y++) go([c[0] + x * st, c[1] + y * st]); } return b;
}
// ---------- the story ----------
// fixed = marks a person cannot change; look = hair, beard, glasses: easy to change
const PEOPLE = {
  mora:  {n:'Rafael Mora',  job:'Captain',        to:['Honduras', 'Jamaica'], fixed:{skin:2, w:10, jaw:2, eye:4, nose:2, brow:2, mouth:7, scar:'R'}, look:{hair:'short', hc:0}},
  ortega:{n:'Luis Ortega',  job:'Fisherman',      to:['Cancun', 'Haiti'],     fixed:{skin:2, w:10, jaw:2, eye:4, nose:2, brow:2, mouth:7, scar:'L'}, look:{hair:'short', hc:0, beard:'full'}},
  rojas: {n:'Ivan Rojas',   job:'Truck driver',   to:['Puerto Rico', 'Cancun'], fixed:{skin:2, w:9, jaw:1, eye:3, nose:1, brow:2, mouth:6}, look:{hair:'short', hc:0, beard:'full'}},
  vega:  {n:'Tomas Vega',   job:'Captain',        to:['Haiti', 'Cancun'],     fixed:{skin:1, w:10, jaw:1, eye:4, nose:1, brow:1, mouth:6, notch:'L', mole:[21, 25]}, look:{hair:'side', hc:3}},
  salas: {n:'Bruno Salas',  job:'Diver',          to:['Bahamas', 'Jamaica'],  fixed:{skin:1, w:10, jaw:1, eye:4, nose:1, brow:1, mouth:6, notch:'L', mole:[9, 25]}, look:{hair:'curl', hc:1, beard:'stubble', shades:true}},
  blanco:{n:'Hugo Blanco',  job:'Mechanic',       to:['Puerto Rico', 'Bahamas'], fixed:{skin:1, w:10, jaw:1, eye:4, nose:3, brow:1, mouth:6, mole:[21, 25]}, look:{hair:'curl', hc:1, beard:'stubble'}},
  conta: {n:'The Accountant', job:'Pays everyone', to:['Bahamas', 'Jamaica'], fixed:{skin:1, w:9, jaw:2, eye:4, nose:2, crook:true, brow:2, gap:'L', mouth:8, mole:[21, 23]}, look:{hair:'side', hc:0, beard:'mustache', glasses:true, suit:true}},
  pardo: {n:'Emil Pardo',   job:'Barber',         to:['Haiti', 'Honduras'],   fixed:{skin:1, w:9, jaw:2, eye:4, nose:2, brow:2, mouth:8, mole:[21, 23]}, look:{hair:'bald', hc:0, beard:'goatee'}},
  nieto: {n:'Oscar Nieto',  job:'Pilot',          to:['Cancun', 'Jamaica'],   fixed:{skin:1, w:9, jaw:2, eye:4, nose:2, brow:2, gap:'R', mouth:8, mole:[10, 23]}, look:{hair:'buzz', hc:0, beard:'goatee'}},
  leal:  {n:'Marco Leal',   job:'Cook',           to:['Haiti', 'Jamaica'],    fixed:{skin:2, w:11, jaw:1, eye:3, nose:3, crook:true, brow:1, mouth:7}, look:{hair:'bald', hc:0}}
};
const S1 = {hull:'blue', name:'ESTRELLA', bridge:'aft', win:3, ports:5, cranes:[52], funnel:'red', mast:9, low:0}, S2 = {hull:'white', name:'PALOMA', bridge:'fore', win:4, ports:6, cranes:[], funnel:'blue', star:true, mast:12, low:1};
const SHIPS = {
  estrella:{n:'Estrella', rec:S1, seen:{...S1, tank:true, low:3}},
  paloma:  {n:'Paloma',   rec:S2, seen:{...S2, star:false, dinghy:true, ports:5}},
  aurora:  {n:'Aurora',   rec:{hull:'green', name:'AURORA', bridge:'aft', win:3, ports:4, cranes:[52], funnel:'white', mast:9, low:1, tank:true}}
};
const CASES = [
  {id:1, t:'The dark ship', port:'Cartagena', goals:['Jamaica', 'Haiti', 'Honduras', 'Cancun', 'Puerto Rico'], truth:'Honduras', ship:'estrella',
    diffs:[{part:'tank', say:'Extra fuel tank', means:'It is going far', drop:['Jamaica', 'Haiti']}, {part:'low', say:'It sits deep in the water', means:'Too heavy to sail east', drop:['Puerto Rico']}],
    who:'mora', cam:{hair:'short', hc:0, beard:'full', cap:true}, picks:[['ortega', 81], ['mora', 64], ['rojas', 58]], place:'Harbour camera, 02:10',
    tells:[['scar', 'The scar is on this cheek']], fooled:'The system was fooled by the beard. Beards change, scars do not.', found:'1.8 tonnes of cocaine in the fuel tank'},
  {id:2, t:'Dark glasses', port:'Santa Marta', goals:['Jamaica', 'Haiti', 'Cancun', 'Bahamas', 'Puerto Rico'], truth:'Haiti', ship:'paloma',
    diffs:[{part:'dinghy', say:'A beach boat on deck', means:'It will not use a big harbour', drop:['Cancun', 'Puerto Rico']}, {part:'star', say:'The blue star is painted over', means:'It is hiding from a Jamaican company', drop:['Jamaica']}, {part:'ports', say:'One round window is missing', means:'There is a hidden room inside', drop:[]}],
    who:'vega', cam:{hair:'curl', hc:1, beard:'stubble', shades:true}, picks:[['salas', 78], ['blanco', 71], ['vega', 49]], place:'Harbour camera, 23:40', extra:'conta',
    tells:[['notch', 'A piece of this ear is missing'], ['mole', 'The mole is on this side']], fooled:'The first match had the mole on the wrong side. The second had a whole ear.', found:'Cash and 40 false passports in the hidden room'},
  {id:3, t:'A new name', port:'Colon', goals:['Jamaica', 'Haiti', 'Honduras', 'Bahamas', 'Cancun'], truth:'Bahamas', ship:'estrella', paint:{hull:'green', name:'AURORA', funnel:'white', tank:true, low:1},
    ships:[['aurora', 88, ['Bahamas', 'Cancun']], ['paloma', 41, ['Bahamas', 'Haiti']], ['estrella', 37, ['Honduras', 'Jamaica']]],
    who:'conta', cam:{hair:'bald', hc:0, beard:'goatee'}, clear:true, alias:'Daniel Cruz', picks:[['pardo', 84], ['nieto', 66], ['leal', 52]], place:'Passport of the passenger',
    tells:[['gap', 'The same gap in this eyebrow'], ['nose', 'The same broken nose'], ['mole', 'The same mole under this eye']], fooled:'He was not in the system. He was on your board.', found:'The Accountant, and a book with every payment'}
];
function newCase(n, seed){
  const K = CASES[n], G = region('car'), RG = REGIONS.car, a = RG.from.find(q => q[0] === K.port), src = near(G, G.P(a[1], a[2])), flat = spread(G, src), r = rng(hash(seed + '|' + n)), home = mid(src);
  const goals = K.goals.map(t => { const q = RG.to.find(x => x[0] === t), c = near(G, G.P(q[1], q[2])); return {n:t, cell:c, at:mid(c)}; }), late = Math.min(...goals.map(g => flat.dist[g.cell])) * .5, trees = Array.from({length:12}, () => spread(G, src, field(G, r, 1.5))), paths = [];
  goals.forEach((g, gi) => { for (let k = 0; k < 13; k++){ const R = route(G, trees[(k + gi * 5) % 12], g.cell), ox = (r() - .5) * 12, oy = (r() - .5) * 12; R.p = R.p.map((q, m) => { const f = Math.min(1, m / 4, (R.p.length - 1 - m) / 4), z = [q[0] + ox * f, q[1] + oy * f]; return G.sea[cell(G, z)] ? z : q; }); const pts = []; for (let s = 0; s <= R.len; s += 8){ const q = at(R, s); if (flat.dist[cell(G, q)] >= late) pts.push(q); } paths.push({g:gi, R, pts, w:1}); } });
  const own = paths.map((p, i) => i).filter(i => goals[paths[i].g].n === K.truth);
  const S = {n, K, seed, G, port:K.port, home, goals, paths, late, flat, R:40, truth:own[Math.floor(r() * own.length)], total:paths.length, found:[], wrong:0, shipPick:null, facePick:null, res:null, region:RG.n}; S.best = best(S); return S;
}
// remove every path to these places; if that leaves nothing, the evidence contradicts itself and the map stays as it was
function drop1(S, names){ const gone = []; const hit = g => names.includes(S.goals[g.g].n); if (S.paths.every(g => !g.w || hit(g))) return null; S.paths.forEach((g, i) => { if (g.w && hit(g)){ g.w = 0; gone.push(i); } }); S.total = S.paths.reduce((a, g) => a + g.w, 0); S.best = best(S); return gone; }
function mark(S, part){ const D1 = S.K.diffs.find(x => x.part === part); if (!D1){ S.wrong++; return null; } if (S.found.includes(part)) return {again:true}; S.found.push(part); return {d:D1, gone:drop1(S, D1.drop) || []}; }
function pickShip(S, id){ S.shipPick = id; return drop1(S, S.K.ships.find(q => q[0] === id)[2]); }
function pickFace(S, id){ S.facePick = id || 'none'; if (!id) return []; const to = PEOPLE[id].to; return drop1(S, S.K.goals.filter(g => !to.includes(g))); }
// 30 for the ship, 30 for the face, 40 for the catch
function launch(S, p){
  const c = p ? cover(S, p) : {hit:[], w:0}, caught = c.hit.includes(S.truth), T = S.paths[S.truth], K = S.K; let stop = T.R.len;
  if (caught) for (let s = 0; s <= T.R.len; s += 4){ const q = at(T.R, s); if (S.flat.dist[cell(S.G, q)] >= S.late && D(q, p) < S.R){ stop = s; break; } }
  const ship = K.ships ? (S.shipPick === K.ship ? 30 : 0) : Math.max(0, Math.round(30 * S.found.length / K.diffs.length) - 5 * S.wrong), face = S.facePick === K.who ? 30 : 0, drone = caught ? 40 : T.w ? Math.round(20 * Math.min(1, c.w / S.best.w)) : 0;
  return S.res = {p, hit:c.hit, w:c.w, caught, stop, ship, face, drone, pts:ship + face + drone};
}
const RANKS = [[0, 'Cadet'], [90, 'Watch Officer'], [150, 'Analyst'], [200, 'Inspector'], [245, 'Commodore'], [280, 'Admiral']], rank = n => RANKS.filter(r => n >= r[0]).pop()[1];
const api = {W, C, NX, D, hash, rng, setCoast, region, cover, best, at, cell, PEOPLE, SHIPS, CASES, newCase, mark, pickShip, pickFace, launch, rank};
if (typeof module !== 'undefined') module.exports = api; else root.Net = api;
})(this);
