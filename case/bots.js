// node case/bots.js 60 : do sharp eyes pay?
const E = require('./engine.js'); E.setCoast(require('./coast.json')); const N = +process.argv[2] || 60;
E.CASES.forEach(K => { const left = K.goals.filter(g => E.PEOPLE[K.who].to.includes(g)).filter(g => !(K.diffs || []).some(q => q.drop.includes(g)) && !(K.ships && K.ships.find(q => q[0] === K.ship)[2].includes(g))); if (left.join() !== K.truth) throw Error('case ' + K.id + ' leaves ' + left); });
const styles = {
  'sees everything':    {d:1, f:K => K.who, s:K => K.ship}, 'sees half':  {d:.5, f:(K, r) => r() < .6 ? K.who : K.picks[0][0], s:(K, r) => r() < .6 ? K.ship : K.ships[0][0]},
  'trusts the system':  {d:.5, f:K => K.picks[0][0], s:K => K.ships[0][0]}, 'taps anything': {d:.3, f:(K, r) => K.picks[Math.floor(r() * 3)][0], s:(K, r) => K.ships[Math.floor(r() * 3)][0]}, 'skips the evidence': {d:0, f:() => null, s:null}
};
for (const n in styles){ const q = styles[n]; let sum = 0, c = [0, 0, 0], ex = 0, clash = 0; const t = Date.now(); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++){ const S = E.newCase(k, 'b' + i), K = S.K, r = E.rng(i * 7 + k); if (K.ships){ if (q.s) E.pickShip(S, q.s(K, r)); } else K.diffs.forEach(x => { if (r() < q.d) E.mark(S, x.part); }); if (E.pickFace(S, q.f(K, r)) === null) clash++; const e = [(r() - .5) * 50, (r() - .5) * 50], R = E.launch(S, [S.best.p[0] + e[0], S.best.p[1] + e[1]]); sum += R.pts; c[k] += R.caught; }
  console.log(n.padEnd(20), 'score', String(Math.round(sum / N)).padStart(3) + '/300', E.rank(sum / N).padEnd(14), 'caught by case', c.map(x => Math.round(100 * x / N) + '%').join(' '), 'contradictions', clash, 'ms/case', Math.round((Date.now() - t) / N / 3)); }
