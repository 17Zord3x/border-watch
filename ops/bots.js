// node ops/bots.js 300 : does it pay to think about where to look?
const E = require('./engine.js'); E.setCoast(require('./coast.json')); const N = +process.argv[2] || 300;
const mk = s => E.rng(E.hash('b' + s));
const pts = (S, r, n) => Array.from({length:n}, () => { const g = S.ghosts[Math.floor(r() * S.ghosts.length)]; return E.gpos(g, S.t + 2 + r() * 14); });
const line = (p, a, L) => [[p[0] - Math.cos(a) * L / 2, p[1] - Math.sin(a) * L / 2], [p[0] + Math.cos(a) * L / 2, p[1] + Math.sin(a) * L / 2]];
const shape = (k, p, r) => k === 'line' ? line(p, r() * Math.PI, 280) : k === 'plane' ? line(p, r() * Math.PI, 900) : p;
const free = (S, k) => { const A = S.assets[k]; return k === 'drone' ? !A.to : k === 'sat' ? A.x == null : k === 'line' ? !A.a : S.t >= A.ready && !A.path; };
const best = (S, k, r, n) => { let b = null, bv = -1; for (const p of pts(S, r, n)){ const o = shape(k, p, r); let v = 0; E.preview(S, k, o).forEach(i => v += S.ghosts[i].w * (.6 + S.goals[S.ghosts[i].g].danger * .2)); if (v > bv){ bv = v; b = o; } } return b; };
const look = {
  'random spot':     (S, r) => { for (const k in S.assets) if (free(S, k)) E.order(S, k, shape(k, [r() * E.W, r() * E.H], r)); },
  'at the port':     (S, r) => { for (const k in S.assets) if (free(S, k)) E.order(S, k, shape(k, S.home, r)); },
  'likeliest goal':  (S, r) => { const s = E.shares(S), g = S.goals[s.indexOf(Math.max(...s))]; for (const k in S.assets) if (free(S, k)) E.order(S, k, shape(k, g.at, r)); },
  'on some route':   (S, r) => { for (const k in S.assets) if (free(S, k)) E.order(S, k, shape(k, pts(S, r, 1)[0], r)); },
  'thinks':          (S, r) => { for (const k in S.assets) if (free(S, k)) E.order(S, k, best(S, k, r, 40)); if (S.assets.drone.on && S.t - (S.mv || 0) > 5){ S.mv = S.t; E.order(S, 'drone', best(S, 'drone', r, 40)); } }
};
const spots = S => S.ahead.flatMap(g => [.15, .3, .45, .6, .75, .9].map(f => E.at(g.R, g.R.len * f)));
const act = {
  dumb: (S, r) => { const g = S.ahead[Math.floor(r() * S.ahead.length)]; E.commit(S, 0, E.at(g.R, g.R.len * .5)); },
  think:(S) => { const sh = E.shares(S), harmless = sh.reduce((a, x, i) => a + (S.goals[i].danger ? 0 : x), 0); if (harmless > .75) return E.hold(S); let b = null; for (const p of spots(S)) for (const u of S.block ? [S.block.u] : [0, 1, 2]){ const c = E.chance(S, u, p), v = c.p + (u === 1 ? .08 : u === 2 ? -.05 : 0); if (!b || v > b[0]) b = [v, u, p, c.p]; }
    if (S.block){ if (b[3] > E.chance(S, S.block.u, S.block.at).p + .06) E.commit(S, b[1], b[2]); return; }
    S.top = Math.max(S.top || 0, b[3]); if (b[3] > (S.goalP || .8) || b[3] < S.top - .15 || S.timeLeft - (S.t - S.found.t) < 5) E.commit(S, b[1], b[2]); }
};
const ROWS = [['random spot', 'dumb', .75], ['at the port', 'dumb', .75], ['likeliest goal', 'dumb', .75], ['on some route', 'dumb', .75], ['on some route', 'think', .95], ['thinks', 'dumb', .95], ['thinks', 'think', .95]].slice(+process.argv[3] || 0);
for (const [ln, an, eye] of ROWS){
  const k = {}, cal = [0, 0, 0]; let st = 0, f = 0, tl = 0, asks = 0, hrs = 0; const T0 = Date.now();
  for (let i = 0; i < N; i++){ const S = E.newCase('n' + i), r = mk(i); let g = 0, last = -9;
    while (!S.res && g++ < 2500){ if (S.asks.length){ asks++; const a = S.asks[0], right = a.who === 'truth'; E.answer(S, r() < eye ? right : !right); continue; }
      if (!S.found) look[ln](S, r); else if (!(S.block && (S.block.met || an === 'dumb')) && !S.watch && S.t - last >= 1){ last = S.t; act[an](S, r); } E.step(S); }
    const q = S.res ? S.res.k : 'stuck'; k[q] = (k[q] || 0) + 1; st += S.res ? S.res.stars : 0; if (S.block && S.goals[S.truth.g].danger){ cal[0]++; cal[1] += S.block.p; cal[2] += q === 'win'; } hrs += S.t; if (S.found){ f++; tl += S.timeLeft; } }
  const good = (k.win || 0) + (k.calm || 0);
  console.log((ln + ' + ' + an).padEnd(24), 'success', (100 * good / N).toFixed(0).padStart(3) + '%', 'found', (100 * f / N).toFixed(0).padStart(3) + '%', 'hours left', (tl / f || 0).toFixed(1), 'stars', (st / N).toFixed(1), 'checks', (asks / N).toFixed(1), 'length h', (hrs / N).toFixed(0), 'promised/real', (cal[1] / cal[0] || 0).toFixed(2) + '/' + (cal[2] / cal[0] || 0).toFixed(2), JSON.stringify(k), Math.round((Date.now() - T0) / N) + 'ms');
}
