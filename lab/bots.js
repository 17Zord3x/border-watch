// node lab/bots.js : does playing on autopilot still win?
const E = require('./engine.js'), N = +process.argv[2] || 3000;
// structure checks
for (const [id, l] of Object.entries(E.LEADS)) for (const a of l.a){ for (const o of a.o) if (!E.LEADS[o]) throw Error(id + ' opens unknown ' + o); for (const k of a.k) if (!E.TOPIC[k]) throw Error(id + ' topic ' + k); }

const mustGo = S => { const p = E.fits(S, 'place'); return S.end - S.t - Math.max(...p.map(i => S.places[i].h)); };
const solved = S => E.fits(S, 'boat').length === 1 && E.fits(S, 'place').length === 1;
const rnd = E.rng(7), pick = a => a[Math.floor(rnd() * a.length)];
const bots = {
  'first card, careful':  S => [S.leads[0].id, 0],
  'first card, forceful': S => [S.leads[0].id, 1],
  'random':               S => [pick(S.leads).id, rnd() < .5 ? 0 : 1],
  'favourite: aircraft':  S => fav(S, ['air', 'phone', 'people', 'paper'], 0),
  'favourite: people':    S => fav(S, ['people', 'phone', 'air', 'paper'], 0),
  'favourite: records':   S => fav(S, ['paper', 'people', 'phone', 'air'], 0),
  'thinks':               think
};
function fav(S, order, i){ return [S.leads.slice().sort((a, b) => order.indexOf(E.LEADS[a.id].m) - order.indexOf(E.LEADS[b.id].m))[0].id, i]; }
function think(S){
  let best = null;
  for (const l of S.leads) for (const i of [0, 1]){
    const a = E.LEADS[l.id].a[i], pv = E.preview(S, l.id, i), left = {boat:E.fits(S, 'boat'), place:E.fits(S, 'place')}; let g = 0;
    for (const k of a.k){ const c = E.current(S, k); if (c && !c.unsure) continue; const of = E.TOPIC[k].of, set = (of === 'boat' ? S.boats : S.places), n = left[of].length; if (n < 2) continue;
      const by = {}; left[of].forEach(j => by[set[j][k]] = (by[set[j][k]] || 0) + 1); g += Math.log2(n) - Object.values(by).reduce((s, c) => s + c / n * Math.log2(c), 0); }
    if (E.LEADS[l.id].m === 'phone' && S.staged) g *= .1;
    let cost = a.h * .32 + pv.z * .035;
    if (pv.tips){ const k = E.METHOD[pv.tips].react, lost = of => Math.log2(6) - Math.log2(left[of].length); cost += k === 'move' ? lost('place') + (a.k.some(t => E.TOPIC[t].of === 'place') ? g : 0) : k === 'swap' ? lost('boat') + (a.k.some(t => E.TOPIC[t].of === 'boat') ? g : 0) : k === 'early' ? 1.4 : .4; }
    const v = g - cost; if (!best || v > best[0]) best = [v, l.id, i];
  }
  return [best[1], best[2]];
}
function play(seed, bot, exp){
  const S = E.newCase(seed, exp);
  while (!S.res){
    if (solved(S) || mustGo(S) < 2){ E.send(S, pick(E.fits(S, 'boat')), pick(E.fits(S, 'place'))); break; }
    const [id, i] = bot(S); E.take(S, id, i);
  }
  return S;
}
let solo = 0; for (let i = 0; i < N; i++){ const S = E.newCase('x' + i); if (S.leads.length !== 3) solo++; }
console.log('cases without 3 opening leads:', solo);
for (const n in bots){
  const k = {}; let st = 0, mv = 0, rx = 0, habit = [], paths = new Set(), five = 0;
  for (let i = 0; i < N; i++){
    const u = {}; habit.slice(-3).forEach(h => Object.entries(h).forEach(([m, c]) => u[m] = (u[m] || 0) + c));
    const S = play('s' + i, bots[n], Object.keys(u).sort((a, b) => u[b] - u[a])[0]); habit.push(S.used);
    k[S.res.kind] = (k[S.res.kind] || 0) + 1; st += S.res.stars; mv += S.done.length; rx += S.reacts.length; five += S.res.stars === 5; paths.add(S.done.join());
  }
  console.log(n.padEnd(22), 'win', (100 * (k.win || 0) / N).toFixed(0).padStart(3) + '%', ' 5★', (100 * five / N).toFixed(0).padStart(3) + '%', ' moves', (mv / N).toFixed(1), ' reactions', (rx / N).toFixed(1), ' different paths', paths.size + '/' + N, JSON.stringify(k));
}
