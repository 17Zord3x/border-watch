// node paths/bots.js 60 : is a good eye worth more than a lazy tap?
const E = require('./engine.js'); E.setCoast(require('./coast.json')); const N = +process.argv[2] || 60;
const bots = {
  'best spot':        S => S.best.p,
  'good eye':         (S, r) => [S.best.p[0] + (r() - .5) * 70, S.best.p[1] + (r() - .5) * 70],
  'on some path':     (S, r) => { const g = S.paths[Math.floor(r() * S.paths.length)].pts; return g[Math.floor(r() * g.length)]; },
  'on a destination': (S, r) => S.goals[Math.floor(r() * S.goals.length)].at,
  'at the port':      S => S.home,
  'middle of map':    S => [500, S.G.H / 2]
};
const games = []; let ms = 0, mx = 0;
for (let i = 0; i < N; i++){ const g = E.newGame('g' + i); games.push(g.order.map((rid, k) => { const t = Date.now(), S = E.newRound(g.seed, k, rid); const d = Date.now() - t; ms += d; mx = Math.max(mx, d); return S; })); }
console.log('build ms avg', Math.round(ms / N / 5), 'max', mx);
for (let k = 0; k < 5; k++){ const b = games.map(g => g[k].best.w).sort((a, b) => a - b); console.log('round', k + 1, 'best spot covers: min', b[0].toFixed(2), 'median', b[N >> 1].toFixed(2), 'max', b[N - 1].toFixed(2), 'fallbacks', b.filter(x => x <= .42 || x >= .86).length); }
for (const n in bots){ let tot = 0, c = 0, prom = 0; const ranks = {}; games.forEach((g, i) => { const r = E.rng(i + 5); let s = 0; g.forEach(S => { const q = E.drop(S, bots[n](S, r)); s += q.pts; c += q.caught; prom += q.hit.length / S.paths.length; }); tot += s; ranks[E.rank(s)] = (ranks[E.rank(s)] || 0) + 1; }); console.log(n.padEnd(18), 'score', String(Math.round(tot / N)).padStart(3) + '/500', 'caught', (100 * c / N / 5).toFixed(0) + '%', 'expected', (100 * prom / N / 5).toFixed(0) + '%', JSON.stringify(ranks)); }
const seen = {}; games.flat().forEach(S => { const k = S.port + '>' + S.goals.map(g => g.n).sort().join('+'); seen[k] = 1; }); console.log('different maps', Object.keys(seen).length, 'of', N * 5);
const land = games.flat().reduce((a, S) => a + S.paths.reduce((b, g) => b + g.pts.filter(p => !S.G.sea[E.cell(S.G, p)]).length, 0), 0); console.log('path points on land', land);
