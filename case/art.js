// Pixel portraits and ships, drawn from a short description. Runs in the browser and in Node.
(function(root){
'use strict';
const hex = s => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const grid = (w, h, c) => ({w, h, d:Array.from({length:w * h}, () => c), p(x, y, q, a = 1){ x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; this.d[y * w + x] = a === 1 ? q : mix(this.d[y * w + x] || [0, 0, 0], q, a); }, r(x, y, a, b, q, al = 1){ for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) this.p(x + i, y + j, q, al); }});
const SKIN = ['#8a5a3c', '#e0b08a', '#bd8258'].map(hex), HAIR = ['#1c1a20', '#5a3a24', '#c9a050', '#9a9ca4'].map(hex), K = hex('#12161d'), W = hex('#eef0ea');
const FW = 32, FH = 40, CX = 15.5;
// f = marks that stay, l = things that change
function face(f, l, bg = '#3a5072'){
  const g = grid(FW, FH, hex(bg)), sk = SKIN[f.skin], sd = mix(sk, K, .28), hi = mix(sk, W, .22), hr = HAIR[l.hc || 0], w = f.w, L = Math.round(CX - w + .5), R = Math.round(CX + w - .5), row = (y, h, c) => g.r(Math.round(CX - h + .5), y, h * 2, 1, c), out = K;
  // clothes and neck
  const cl = hex(l.suit ? '#2a2f3c' : ['#7a3f38', '#3f6b58', '#4b5a86'][f.w % 3]); for (let y = 34; y < 40; y++) row(y, Math.min(16, 9 + (y - 34) * 2), cl); if (l.suit){ for (let i = 0; i < 5; i++) g.r(15 - (4 - i), 34 + i, (4 - i) * 2 + 2, 1, W); g.r(15, 35, 2, 5, hex('#a03a3a')); } g.r(11, 30, 10, 5, sd);
  // head
  const wide = y => y < 7 ? w - 4 : y < 8 ? w - 2 : y < 10 ? w - 1 : y < 25 ? w : y < 28 ? w - (f.jaw > 1 ? 0 : 1) : y < 30 ? w - (f.jaw > 1 ? 1 : 3) : y < 32 ? w - (f.jaw > 1 ? 3 : 5) : w - (f.jaw > 1 ? 5 : 7);
  for (let y = 5; y < 34; y++){ const h = Math.max(2, wide(y)); row(y, h + 1, out); } for (let y = 6; y < 33; y++){ const h = Math.max(2, wide(y)); row(y, h, sk); g.p(CX + h - .5, y, sd); g.p(CX + h - 1.5, y, sd, .5); }
  // ears
  [['L', L - 2], ['R', R + 1]].forEach(([s, x]) => { g.r(x - (s === 'L' ? 1 : 0), 16, 3, 8, out); g.r(x, 17, 2, 6, sk); g.p(s === 'L' ? x + 1 : x, 19, sd); g.p(s === 'L' ? x + 1 : x, 20, sd); if (f.notch === s){ g.r(s === 'L' ? x - 1 : x, 15, 3, 4, hex(bg)); g.r(s === 'L' ? x : x, 19, 2, 1, out); } });
  // eyes and brows: L is the left side of the picture
  const el = Math.round(CX - f.eye - 1.5), er = Math.round(CX + f.eye - 1.5); [el, er].forEach((x, i) => { g.r(x - 1, 17, 5, 3, sd, .45); g.r(x, 18, 4, 2, W); g.r(x + 1, 18, 2, 2, hex('#2c3c4c')); g.r(x - 1, 17, 5, 1, K, .7); const by = 14, bh = f.brow; g.r(x - 1, by, 6, bh, mix(hr, K, .35)); if (f.gap === (i ? 'R' : 'L')) { g.r(x + 1, by - 1, 1, bh + 2, hi); g.r(x + 2, by - 1, 1, bh + 2, sk); } });
  // nose and mouth
  const nx = Math.round(CX - f.nose / 2); g.r(nx + (f.crook ? 1 : 0), 18, f.nose, 3, hi, .7); g.r(nx - (f.crook ? 1 : 0), 21, f.nose, 3, hi, .7); g.r(nx + f.nose, 19, 1, 5, sd); if (f.crook){ g.r(nx + f.nose - 1, 21, 1, 3, sd); g.r(nx - 1, 20, 1, 1, sd); } g.r(nx - 1, 24, f.nose + 2, 1, mix(sk, K, .5));
  const mx = Math.round(CX - f.mouth / 2 + .5); const beard = l.beard, bc = mix(hr, sk, .12);
  if (beard === 'full'){ for (let y = 22; y < 34; y++){ const h = Math.max(2, wide(Math.min(32, y))); row(y, y < 25 ? h : h, bc); if (y < 26) row(y, y < 24 ? h - 2 : h - 3, sk); } g.r(nx - 1, 24, f.nose + 2, 1, mix(sk, K, .5)); g.r(nx + f.nose, 22, 1, 2, sd); }
  if (beard === 'stubble') for (let y = 24; y < 33; y++){ const h = Math.max(2, wide(y)); for (let x = -h; x < h; x++) if ((x + y) % 2 === 0 && (y > 25 || Math.abs(x) > 5)) g.p(CX + x + .5, y, hr, .4); }
  if (beard === 'goatee'){ g.r(11, 26, 10, 1, bc); g.r(11, 26, 2, 6, bc); g.r(19, 26, 2, 6, bc); g.r(12, 30, 8, 3, bc); } if (beard === 'mustache'){ g.r(10, 25, 12, 2, bc); g.p(9, 26, bc); g.p(22, 26, bc); }
  g.r(mx, 28, f.mouth, 1, hex('#5e2a28')); g.r(mx + 1, 29, f.mouth - 2, 1, mix(sk, hex('#b04a48'), .5));
  // hair
  const top = (a, b) => { for (let y = a; y < b; y++) row(y, Math.max(2, wide(Math.max(5, y))) + 1, hr); }; if (l.hair === 'short'){ g.r(L + 3, 4, w * 2 - 6, 2, hr); top(5, 10); g.r(L - 1, 9, 2, 7, hr); g.r(R, 9, 2, 7, hr); } if (l.hair === 'buzz'){ for (let y = 5; y < 10; y++){ const h = wide(y); for (let x = -h; x < h; x++) g.p(CX + x + .5, y, hr, .55); } } if (l.hair === 'side'){ g.r(L + 2, 3, w * 2 - 4, 2, hr); top(5, 9); for (let x = 0; x < w * 2; x++) g.r(L + x, 8, 1, 1 + Math.round(4 * (1 - x / (w * 2))), hr); g.r(L - 1, 9, 2, 8, hr); g.r(R, 9, 2, 8, hr); } if (l.hair === 'curl'){ for (let x = L - 1; x <= R + 1; x += 3){ g.r(x, 3 + (x % 2), 3, 7, hr); g.p(x, 3 + (x % 2), hex(bg)); g.p(x + 1, 6, mix(hr, W, .2)); } g.r(L - 2, 7, 3, 9, hr); g.r(R, 7, 3, 9, hr); } if (l.hair === 'bald'){ g.r(L + 5, 7, 5, 1, hi); g.r(L + 4, 8, 3, 1, hi); }
  if (l.cap){ const cc = hex('#33566e'); for (let y = 2; y < 11; y++) row(y, y < 4 ? w - 3 + (y - 2) * 2 : w + 1, cc); row(1, w - 3, out); g.r(L - 3, 11, w * 2 + 6, 2, mix(cc, K, .4)); g.r(14, 5, 4, 3, W); }
  if (l.shades){ [el, er].forEach(x => { g.r(x - 2, 16, 8, 5, K); g.r(x - 1, 17, 2, 1, hex('#5d6877')); }); g.r(el, 16, er - el, 1, K); g.r(L - 1, 17, el - L, 1, K); g.r(er + 5, 17, R - er - 4, 1, K); } if (l.glasses) [el, er].forEach(x => { for (let i = -2; i < 6; i++){ g.p(x + i, 16, K); g.p(x + i, 21, K); } for (let j = 16; j < 22; j++){ g.p(x - 2, j, K); g.p(x + 5, j, K); } });
  // marks last, so nothing hides them
  if (f.scar){ const x = f.scar === 'L' ? L + 2 : R - 2, s = f.scar === 'L' ? 1 : -1, c = mix(sk, W, .62), dk = mix(sk, hex('#7a2020'), .6); for (let i = 0; i < 7; i++){ g.p(x + s * Math.floor(i / 2), 20 + i, c); g.p(x + s * Math.floor(i / 2) + 1, 20 + i, dk); } }
  if (f.mole){ g.r(f.mole[0], f.mole[1], 2, 2, hex('#2a1512')); } return g;
}
// where to draw the circle around a mark
function spot(f, k){ const L = CX - f.w, R = CX + f.w, s = f.eye; return {scar:[f.scar === 'L' ? L + 4 : R - 3, 23, 5], notch:[f.notch === 'L' ? L - 1 : R + 1, 18, 5], mole:f.mole && [f.mole[0] + .5, f.mole[1] + .5, 3.5], gap:[f.gap === 'L' ? CX - s : CX + s + .5, 14.5, 4.5], nose:[CX, 21, 4.5]}[k]; }
// a cheap camera at night
function camera(g, seed = 1){ let s = seed * 9301 + 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = grid(g.w, g.h, null); for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++){ const c = g.d[y * g.w + x], q = g.d[y * g.w + Math.min(g.w - 1, x + 1)], m = c.map((v, i) => v * .82 + q[i] * .18), l = Math.min(255, (m[0] * .4 + m[1] * .4 + m[2] * .2) * 1.25 - 26 + (r() - .5) * 20) * (y % 2 ? .9 : 1); o.d[y * g.w + x] = [l * .72, l * .96, l * .82]; } return o; }

const SW = 112, SH = 48, HULLC = {blue:'#3d6ea8', white:'#d9ddd6', green:'#3f7a58', red:'#a8443a'}, FUN = {red:'#c4473a', blue:'#3d6ea8', white:'#e9ede6'};
const GL = {A:[7,5,7,5,5],E:[7,4,6,4,7],L:[4,4,4,4,7],M:[5,7,7,5,5],O:[7,5,5,5,7],P:[7,5,7,4,4],R:[7,5,6,5,5],S:[7,4,7,1,7],T:[7,2,2,2,2],U:[5,5,5,5,7]};
function ship(o, photo){
  const sky = hex(photo ? '#5b6f86' : '#d8cfae'), sea = hex(photo ? '#1d3a52' : '#c3b88f'), g = grid(SW, SH, sky), wl = 41, deck = 26 + (o.low || 0) , hc = hex(HULLC[o.hull]), dk = mix(hc, K, .35), P = {}; const zone = (k, x, y, w, h) => P[k] = [x, y, w, h];
  if (photo){ for (let i = 0; i < 26; i++) g.r((i * 37) % SW, 3 + (i * 11) % 16, 9, 1, mix(sky, W, .12)); } else { for (let x = 0; x < SW; x += 8) g.r(x, 0, 1, SH, mix(sky, K, .08)); for (let y = 4; y < SH; y += 8) g.r(0, y, SW, 1, mix(sky, K, .08)); }
  // hull with a pointed bow on the right
  for (let y = deck; y < wl + 3; y++){ const t = y - deck, x0 = 6 + Math.floor(t / 4), x1 = 106 - Math.floor(t * .7); g.r(x0 - 1, y, x1 - x0 + 2, 1, K); g.r(x0, y, x1 - x0, 1, t === 0 ? mix(hc, W, .4) : t > 9 ? dk : hc); } const red = hex('#8e3b35'); for (let y = deck + 12; y < wl + 3; y++){ const t = y - deck; g.r(6 + Math.floor(t / 4), y, 106 - Math.floor(t * .7) - 6 - Math.floor(t / 4), 1, red); } g.r(98, deck - 3, 9, 3, hc); g.r(98, deck - 4, 10, 1, K);
  const aft = o.bridge === 'aft', bx = aft ? 10 : 74;
  // round windows, bridge, funnel, mast
  for (let i = 0; i < o.ports; i++){ g.r(50 + i * 7, deck + 7, 3, 3, K); g.p(51 + i * 7, deck + 8, hex('#ffe066')); } zone('ports', 46, deck + 4, 46, 9); g.r(bx - 1, deck - 13, 22, 13, K); g.r(bx, deck - 12, 20, 12, W); g.r(bx, deck - 5, 20, 1, hex('#8f9aa8')); for (let i = 0; i < o.win; i++) g.r(bx + 2 + i * 5, deck - 10, 3, 3, hex('#2f5f78')); for (let i = 0; i < 4; i++) g.r(bx + 2 + i * 5, deck - 3, 2, 2, hex('#5d6877'));
  const fx = aft ? bx + 6 : bx + 5; g.r(fx - 1, deck - 21, 10, 8, K); g.r(fx, deck - 20, 8, 8, hex(FUN[o.funnel])); g.r(fx, deck - 20, 8, 2, K); if (o.star){ g.r(fx + 3, deck - 18, 2, 5, W); g.r(fx + 1, deck - 17, 6, 2, W); } else if (photo && o.funnel === 'blue') g.r(fx + 1, deck - 18, 6, 5, mix(hex(FUN.blue), W, .25)); zone('star', fx - 2, deck - 22, 12, 10); const m = aft ? bx + 17 : bx + 16; g.r(m, deck - 13 - o.mast, 1, o.mast, K); g.r(m - 2, deck - 11 - o.mast, 5, 1, K);
  // things on deck
  (o.cranes || []).forEach(x => { g.r(x, deck - 14, 2, 14, hex('#e98f3a')); g.r(x + 2, deck - 14, 14, 1, hex('#e98f3a')); g.r(x + 14, deck - 13, 1, 6, K); g.r(x - 1, deck - 1, 4, 1, K); }); const bxs = aft ? [36, 43] : [14, 21, 28]; bxs.forEach((x, i) => { g.r(x - 1, deck - 6, 8, 6, K); g.r(x, deck - 5, 6, 5, hex(['#a8443a', '#6d7b45', '#3d6ea8'][i])); }); if (!aft){ g.r(38, deck - 4, 9, 4, hex('#6d5a3a')); }
  if (o.tank){ g.r(73, deck - 8, 19, 8, K); g.r(74, deck - 7, 17, 6, hex('#c9cfc6')); g.r(74, deck - 7, 17, 1, W); g.r(79, deck - 7, 1, 6, hex('#5d6877')); g.r(85, deck - 7, 1, 6, hex('#5d6877')); zone('tank', 71, deck - 10, 23, 11); }
  if (o.dinghy){ g.r(52, deck - 5, 17, 4, K); g.r(53, deck - 4, 15, 2, hex('#e98f3a')); g.r(66, deck - 6, 3, 2, hex('#e98f3a')); g.r(55, deck - 1, 2, 1, K); g.r(63, deck - 1, 2, 1, K); zone('dinghy', 50, deck - 8, 21, 9); }
  // name on the bow, water in front
  const ink = o.hull === 'white' ? K : W; [...o.name].slice(0, 8).forEach((c, i) => { const q = GL[c]; for (let y = 0; q && y < 5; y++) for (let x = 0; x < 3; x++) if (q[y] >> (2 - x) & 1) g.p(12 + i * 4 + x, deck + 2 + y, ink); }); 
  g.r(0, wl, SW, SH - wl, sea); for (let i = 0; i < 30; i++) g.r((i * 29) % SW, wl + (i * 5) % 7, 6, 1, mix(sea, photo ? W : K, .16)); for (let x = 8; x < 98; x += 5) g.r(x, wl, 3, 1, mix(sea, W, photo ? .5 : .2)); zone('low', 6, deck + 11, 96, wl - deck - 8); g.parts = P; return g;
}
const api = {face, spot, camera, ship, FW, FH, SW, SH, hex}; if (typeof module !== 'undefined') module.exports = api; else root.Art = api;
})(this);
