// Border Watch lab: rules only, no drawing. Runs in the browser and in Node (tests/bots).
(function(root){
'use strict';
const hash = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const HOURS = 17, NERVE = 30, MAXLEADS = 4, STRIKES = 3;
const PORTS = ['Buenaventura', 'Bahía Solano', 'Guapi'];
const TOPIC = {
  hull:{of:'boat', n:'Hull colour', vals:['blue', 'white', 'red'], say:v => `The boat has a ${v} hull.`},
  port:{of:'boat', n:'Home port', vals:PORTS, say:v => `The boat sails from ${v}.`},
  eng: {of:'boat', n:'Engines', vals:[1, 2, 3], say:v => `The boat has ${['', 'one engine', 'two engines', 'three engines'][v]}.`},
  crew:{of:'boat', n:'Crew size', vals:[2, 3, 4], say:v => `There are ${v} people on the boat.`},
  ns:  {of:'place', n:'North or south', vals:['north', 'south'], say:v => `The meeting is ${v} of the 5.5° line.`},
  isl: {of:'place', n:'Island or open sea', vals:['island', 'open sea'], say:v => v === 'island' ? 'They meet beside an island.' : 'They meet on open sea, no land in sight.'},
  dist:{of:'place', n:'Near or far', vals:['near', 'far'], say:v => v === 'near' ? 'The meeting is close to the coast.' : 'The meeting is far from the coast.'}
};
const METHOD = {
  air:   {n:'Aircraft', react:'move',  fear:'move the meeting'},
  phone: {n:'Phones',   react:'ditch', fear:'drop their phones and stage a call'},
  people:{n:'People',   react:'swap',  fear:'move the load to another boat'},
  paper: {n:'Records',  react:'early', fear:'meet 4 hours early'}
};
const REACT = {
  move: {t:'They moved the meeting', d:'Someone saw your aircraft. The meeting is now at a different place. What you knew about the place is out of date.'},
  ditch:{t:'They dropped their phones', d:'They know you are listening. Open phone leads are gone, and the next call you hear may be staged for you.'},
  swap: {t:'They switched boats', d:'Somebody talked. The load is now on a different boat. What you knew about the boat is out of date.'},
  early:{t:'They are going early', d:'A clerk warned them that someone was asking. The meeting is now 4 hours sooner.'}
};
const PLACES = [
  {id:'coiba',   n:'Coiba Island',   at:[-82.05, 7.02], ns:'north', isl:'island',   dist:'near'},
  {id:'rey',     n:'Isla del Rey',   at:[-78.75, 7.98], ns:'north', isl:'island',   dist:'near'},
  {id:'malpelo', n:'Malpelo Island', at:[-81.6, 3.82],  ns:'south', isl:'island',   dist:'far'},
  {id:'gorgona', n:'Gorgona Island', at:[-78.42, 3.0],  ns:'south', isl:'island',   dist:'near'},
  {id:'kilo',    n:'Point Kilo',     at:[-80.9, 5.95],  ns:'north', isl:'open sea', dist:'far'},
  {id:'echo',    n:'Point Echo',     at:[-78.1, 6.55],  ns:'north', isl:'open sea', dist:'near'},
  {id:'tango',   n:'Point Tango',    at:[-82.6, 4.75],  ns:'south', isl:'open sea', dist:'far'},
  {id:'sierra',  n:'Point Sierra',   at:[-77.95, 4.25], ns:'south', isl:'open sea', dist:'near'}
];
const NAMES = ['La Golondrina', 'Doña Marta', 'El Pelícano', 'Santa Rita', 'Río Claro', 'La Paciencia', 'Tres Hermanos', 'El Forastero', 'Virgen del Mar', 'La Tormenta', 'Don Anselmo', 'Buen Viento'];
const CUTTER = [-80.1, 4.95];
const travel = p => Math.max(2, Math.round(Math.hypot((p.at[0] - CUTTER[0]) * 0.996, p.at[1] - CUTTER[1]) * 1.6));

// A lead: m = method, w = the situation, two ways to handle it (first is careful, second is forceful).
// Each way: l label, h hours, z noise, k topics it reveals, r what happens, o leads it opens.
const LEADS = {
  burner:{open:1, m:'phone', t:'A known phone wakes up', w:'A phone last used in an old smuggling case is switched on again near the docks.', a:[
    {l:'Just listen', h:3, z:5, k:['port'], r:'Two men argue about a mooring fee. You can hear the harbour behind them.', o:['nickname', 'satphone']},
    {l:'Call it and pose as a buyer', h:1, z:17, k:['port', 'eng'], r:'He is suspicious, but he wants to brag about how fast the boat is.', o:['buyer']}]},
  fuel:{open:1, m:'paper', t:'4,000 litres, paid in cash', w:'One customer emptied a fuel station by the river last night.', a:[
    {l:'Copy the receipts', h:2, z:4, k:['eng'], r:'The oil on the bill only fits one kind of engine setup.', o:['jetty', 'driver']},
    {l:'Question the station owner', h:1, z:15, k:['eng', 'port'], r:'He talks fast, then makes a phone call as you leave.', o:['driver']}]},
  dockhand:{open:1, m:'people', t:'A dockhand wants to talk', w:'He loaded something heavy last night. He will not meet you near the docks.', a:[
    {l:'Meet him in the church', h:2, z:6, k:['hull'], r:'He whispers, and keeps looking at the door.', o:['cousin', 'paint']},
    {l:'Bring him to the station', h:1, z:18, k:['hull', 'port'], r:'He tells you everything. Half the harbour saw him get in your car.', o:['notebook']}]},
  buoy:{open:1, m:'air', t:'A buoy where nobody fishes', w:'A fishing buoy is sending a radio signal from empty water.', a:[
    {l:'Watch it from high up', h:3, z:6, k:['ns'], r:'It drifts, and a boat comes to put it back in place.', o:['buoy2', 'wake']},
    {l:'Fly down and pick it up', h:1, z:18, k:['ns', 'dist'], r:'The position log is still in its memory.', o:['serial']}]},
  diver:{open:1, m:'people', t:'A dive captain saw something', w:'A tour captain took strange photos this week and does not know who to tell.', a:[
    {l:'Look through his photos', h:2, z:5, k:['isl'], r:'Behind the smiling tourists there is a boat with no name on it.', o:['wake', 'cousin']},
    {l:'Ask him to go back and look', h:2, z:15, k:['isl', 'hull'], r:'He goes closer than you asked him to.', o:['buoy2']}]},
  football:{open:1, m:'phone', t:'Football scores that are wrong', w:'Every evening a man reads football scores on the radio. The teams do not exist.', a:[
    {l:'Compare with older nights', h:3, z:3, k:['dist'], r:'The goals are numbers. The numbers are a distance.', o:['voice', 'satphone']},
    {l:'Answer with a score of your own', h:1, z:17, k:['dist', 'isl'], r:'A pause. Then he corrects your score.', o:['voice']}]},

  nickname:{m:'people', t:'Who is “the Baker”?', w:'The name keeps coming up. A retired customs officer smiles when he hears it.', a:[
    {l:'Share a bench and a coffee', h:2, z:6, k:['crew'], r:'He remembers how the Baker likes to work, and with how many.', o:['bakery', 'cousin']},
    {l:'Pay him for all he knows', h:1, z:16, k:['crew', 'dist'], r:'He counts the money twice. So does the waiter.', o:['bakery']}]},
  satphone:{m:'phone', t:'One call every hour', w:'A satellite phone at sea gets a call every hour, always for nine seconds.', a:[
    {l:'Map the calls', h:3, z:5, k:['ns'], r:'Nine seconds is short, but there are many of them.', o:['wake']},
    {l:'Force the operator to trace it', h:1, z:18, k:['ns', 'isl'], r:'You get the trace. The phone goes dead a minute later.', o:['serial']}]},
  buyer:{m:'phone', t:'He thinks you are a buyer', w:'The man calls back. He wants to know if you are serious.', a:[
    {l:'Let him do the talking', h:2, z:6, k:['isl'], r:'He complains about the last trip, and about the birds.', o:['sample']},
    {l:'Demand to know where', h:1, z:18, k:['isl', 'dist'], r:'He tells you, and you hear him start to wonder why you asked.', o:['sample']}]},
  sample:{m:'people', t:'A man with a sample', w:'He is sending someone to meet you at a bus stop.', a:[
    {l:'Photograph him, let him go', h:2, z:6, k:['crew'], r:'He walks back to a boat. You count the people waiting.', o:['driver', 'paint']},
    {l:'Arrest him', h:1, z:20, k:['crew', 'eng'], r:'He gives up the boat before you reach the car.', o:['notebook']}]},
  bakery:{m:'paper', t:'A bakery that buys no flour', w:'It has had no flour delivered for a year, but it pays a lot of bills.', a:[
    {l:'Go through its bank account', h:3, z:3, k:['hull'], r:'Among the bills: forty litres of boat paint.', o:['paint', 'insurance']},
    {l:'Search the office', h:1, z:16, k:['hull', 'port'], r:'There is a boat photo on the wall, and a harbour pass in the drawer.', o:['notebook']}]},
  jetty:{m:'air', t:'The hidden jetty', w:'The fuel went up a river, to a jetty that is on no map.', a:[
    {l:'Send a small drone at dusk', h:2, z:7, k:['hull'], r:'One boat, tied up under the trees.', o:['cover']},
    {l:'Fly over it low', h:1, z:19, k:['hull', 'crew'], r:'Everyone looks up. You can count the faces.', o:['cover']}]},
  cover:{m:'air', t:'Something under a sheet', w:'A long shape at the jetty is covered with a green sheet.', a:[
    {l:'Stay high and wait for wind', h:3, z:6, k:['eng'], r:'The wind lifts one corner. That is enough.', o:['driver']},
    {l:'Go in close', h:1, z:18, k:['eng', 'port'], r:'The downwash blows the sheet into the river.', o:['paint']}]},
  driver:{m:'people', t:'The driver drinks alone', w:'The man who drove the fuel truck is in a bar, and he looks worried.', a:[
    {l:'Sit down next to him', h:2, z:6, k:['crew'], r:'“I only drove,” he says. Then he tells you who else was there.', o:['cousin']},
    {l:'Show him your badge', h:1, z:17, k:['crew', 'hull'], r:'The bar goes quiet. He answers every question.', o:['notebook']}]},
  cousin:{m:'people', t:'The cousin got a job', w:'His cousin was hired last night for “one trip, good money”.', a:[
    {l:'Have him send a friendly text', h:2, z:6, k:['isl'], r:'The cousin answers with a photo of the view he expects.', o:['satphone', 'voice']},
    {l:'Have him call right now', h:1, z:17, k:['isl', 'crew'], r:'The cousin talks. Somebody next to him is listening.', o:['satphone']}]},
  paint:{m:'paper', t:'A rush job at the paint shop', w:'A boat was repainted in one night. The painter was told to forget it.', a:[
    {l:'Photograph the order book', h:2, z:3, k:['hull'], r:'The colour is written down in pencil.', o:['insurance']},
    {l:'Take the order book', h:1, z:14, k:['hull', 'eng'], r:'Colour, size, engine mounts. All on one page.', o:['insurance']}]},
  insurance:{m:'paper', t:'Insured for far too much', w:'Last week an old boat was insured for five times what it is worth.', a:[
    {l:'Request the file quietly', h:3, z:2, k:['port'], r:'The address on the form is a harbour office.', o:['notebook']},
    {l:'Call the broker', h:1, z:14, k:['port', 'crew'], r:'He reads you the whole file, then asks for your name again.', o:['notebook']}]},
  notebook:{m:'paper', t:'A torn page of numbers', w:'The numbers could be a position, but half the page is missing.', a:[
    {l:'Work it out by hand', h:3, z:2, k:['dist'], r:'It takes hours, but only one reading makes sense.', o:['buoy2']},
    {l:'Send it to every office', h:1, z:15, k:['dist', 'ns'], r:'Somebody in Panama solves it in ten minutes. Many people have now seen it.', o:['serial']}]},
  buoy2:{m:'air', t:'A second buoy wakes up', w:'Another buoy answers the first one. Two points make a line.', a:[
    {l:'Follow the line from high up', h:2, z:7, k:['dist'], r:'The line ends in one kind of water only.', o:['wake']},
    {l:'Fly the line low', h:1, z:18, k:['dist', 'isl'], r:'You see where it ends. A fishing boat sees you.', o:['serial']}]},
  serial:{m:'paper', t:'The serial number', w:'The equipment was sold by a small shop in Panama City.', a:[
    {l:'Check the shop’s import papers', h:2, z:3, k:['isl'], r:'The same customer also bought charts. Only certain charts.', o:['insurance']},
    {l:'Phone the shop', h:1, z:14, k:['isl', 'port'], r:'The owner remembers him well. Maybe too well.', o:['bakery']}]},
  wake:{m:'air', t:'A wake that just stops', w:'A satellite photo shows a boat’s trail that ends in the middle of the sea.', a:[
    {l:'Wait for the next satellite', h:3, z:0, k:['dist'], r:'The next photo shows the same spot, and a second trail.', o:['satphone']},
    {l:'Send the patrol plane', h:1, z:20, k:['dist', 'ns'], r:'The crew sees oil on the water, and a boat turning away.', o:['cover']}]},
  voice:{m:'people', t:'The voice on the radio', w:'The man reading the scores used to be a sports reporter.', a:[
    {l:'Follow him home', h:3, z:6, k:['port'], r:'He stops at a harbour to collect an envelope.', o:['bakery', 'nickname']},
    {l:'Knock on his door', h:1, z:18, k:['port', 'ns'], r:'He is almost relieved. The neighbours are not.', o:['notebook']}]}
};

const current = (S, topic) => S.facts.find(f => f.topic === topic && !f.old);
const roll = (S, key) => hash(S.seed + '|' + key) / 4294967296;
const truth = (S, topic) => TOPIC[topic].of === 'boat' ? S.boats[S.carrier][topic] : S.places[S.place][topic];

function newCase(seed, expects){
  const r = rng(hash('case' + seed));
  const names = shuffle(r, NAMES).slice(0, 6), cols = {};
  // every value appears twice, so no single fact names the boat; reject sets where two boats are identical in 3+ traits
  let boats;
  for (let g = 0; g < 200; g++){
    for (const k of ['hull', 'port', 'eng', 'crew']) cols[k] = shuffle(r, TOPIC[k].vals.concat(TOPIC[k].vals));
    boats = names.map((n, i) => ({n, hull:cols.hull[i], port:cols.port[i], eng:cols.eng[i], crew:cols.crew[i], dx:r(), dy:r()}));
    if (boats.every((b, i) => boats.every((c, j) => j <= i || ['hull', 'port', 'eng', 'crew'].filter(k => b[k] === c[k]).length <= 2))) break;
  }
  const twin = r() < 0.5 ? 'coiba' : 'rey';
  const places = shuffle(r, PLACES.filter(p => p.id !== twin)).slice(0, 6).sort((a, b) => b.at[1] - a.at[1]).map(p => ({...p, h:travel(p)}));
  const ms = Object.keys(METHOD);
  const S = {seed, t:0, end:HOURS, nerves:0, boats, places, carrier:Math.floor(r() * 6), place:Math.floor(r() * 6),
    facts:[], leads:[], done:[], reacts:[], noise:{}, used:{}, staged:false, expects:expects || ms[Math.floor(r() * 4)], res:null, log:[]};
  S.opens = shuffle(r, Object.keys(LEADS).filter(k => LEADS[k].open));
  // the first three leads always use three different methods
  for (const id of S.opens) if (S.leads.length < 3 && !S.leads.some(l => LEADS[l.id].m === LEADS[id].m)) addLead(S, id);
  return S;
}
function addLead(S, id){
  if (S.done.includes(id) || S.leads.some(l => l.id === id) || (S.dead || []).includes(id)) return false;
  S.leads.push({id, cold:S.t + 5 + Math.floor(roll(S, 'cold' + id) * 4)}); return true;
}
// risk differs a little from case to case, so no lead is always the right one
const noiseOf = (S, id, i) => { const z = LEADS[id].a[i].z; return z && Math.max(1, z + Math.floor(roll(S, 'z' + id + i) * (i ? 9 : 5)) - (i ? 4 : 2)) * (S.expects === LEADS[id].m ? 2 : 1); };
// which reaction would this choice cause, if any?
function preview(S, id, i){
  const a = LEADS[id].a[i], z = noiseOf(S, id, i), after = Math.max(0, S.nerves - a.h) + z;
  if (after < NERVE) return {z, after, tips:null};
  const n = {...S.noise}; n[LEADS[id].m] = (n[LEADS[id].m] || 0) + z;
  return {z, after, tips:Object.keys(n).sort((x, y) => n[y] - n[x] || (x === LEADS[id].m ? -1 : 1))[0]};
}
function react(S, m){
  const k = METHOD[m].react, i = S.reacts.length, out = {k, m, t:S.t};
  const other = (n, cur, key) => (cur + 1 + Math.floor(roll(S, key + i) * (n - 1))) % n;
  const stale = of => S.facts.forEach(f => { if (TOPIC[f.topic].of === of) f.old = true; });
  if (k === 'move'){ S.place = other(6, S.place, 'mv'); stale('place'); }
  if (k === 'swap'){ S.carrier = other(6, S.carrier, 'sw'); stale('boat'); }
  if (k === 'early') S.end -= 4;
  if (k === 'ditch'){ S.leads = S.leads.filter(l => { if (LEADS[l.id].m !== 'phone') return true; (S.dead = S.dead || []).push(l.id); return false; }); S.staged = true; }
  S.reacts.push(out); S.nerves = 0; S.noise = {}; return out;
}
function take(S, id, i){
  if (S.res || !S.leads.some(l => l.id === id)) return null;
  const L = LEADS[id], a = L.a[i], pv = preview(S, id, i), out = {id, i, facts:[], opened:[], cold:[], react:null, from:S.t};
  S.t += a.h; S.leads = S.leads.filter(l => l.id !== id); S.done.push(id); S.used[L.m] = (S.used[L.m] || 0) + 1;
  a.k.forEach(topic => {
    let val = truth(S, topic), unsure = false;
    if (L.m === 'phone' && S.staged){ unsure = true; if (roll(S, 'lie' + id + topic) < 0.6){ const o = TOPIC[topic].vals.filter(v => v !== val); val = o[Math.floor(roll(S, 'lv' + id + topic) * o.length)]; } }
    const had = current(S, topic);
    if (had && !had.unsure){ out.facts.push({topic, val:had.val, dup:true}); return; }
    if (had && unsure){ out.facts.push({topic, val:had.val, dup:true}); return; }
    if (had) S.facts = S.facts.filter(f => f !== had);
    const f = {topic, val, unsure, by:id, t:S.t, old:false}; S.facts.push(f); out.facts.push(f);
  });
  if (L.m === 'phone') S.staged = false;
  S.noise[L.m] = (S.noise[L.m] || 0) + pv.z; S.nerves = pv.after;
  if (S.nerves >= NERVE) out.react = react(S, pv.tips);
  S.leads = S.leads.filter(l => l.cold > S.t || (out.cold.push(l.id), false)); S.dead = (S.dead || []).concat(out.cold);
  a.o.forEach(o => { if (S.leads.length < MAXLEADS && addLead(S, o)) out.opened.push(o); });
  // never run dry: fresh tips come in, those about things you still do not know first
  const rest = S.opens.concat(Object.keys(LEADS).filter(k => !LEADS[k].open)).filter(k => !S.done.includes(k) && !S.dead.includes(k) && !S.leads.some(l => l.id === k));
  rest.sort((x, y) => LEADS[y].a[1].k.filter(k => !current(S, k)).length - LEADS[x].a[1].k.filter(k => !current(S, k)).length);
  while (S.leads.length < 3 && rest.length){ const o = rest.shift(); if (addLead(S, o)) out.opened.push(o); }
  S.log.push(out);
  if (S.reacts.length >= STRIKES) finish(S, 'off');
  else if (S.t >= S.end) finish(S, 'gone');
  return out;
}
function finish(S, kind, b, p){
  let stars = {win:3, tail:2, slip:2, miss:1, late:1, gone:1, off:1}[kind]; const why = [];
  if (kind === 'win'){
    if (S.reacts.length <= 1){ stars++; why.push('You kept them calm.'); } else why.push('They reacted ' + S.reacts.length + ' times. Keep it to one for another star.');
    if (S.end - S.t - S.places[p].h >= 3){ stars++; why.push('The cutter was there with time to spare.'); } else why.push('Arrive 3 hours early for another star.');
  }
  S.res = {kind, b, p, stars, why};
}
function send(S, b, p){
  if (S.res) return S.res;
  const okB = b === S.carrier, okP = p === S.place;
  finish(S, S.t + S.places[p].h > S.end ? 'late' : okB && okP ? 'win' : okB ? 'tail' : okP ? 'slip' : 'miss', b, p);
  return S.res;
}
// what the up-to-date facts allow (used by bots and the debrief, never shown during play)
const fits = (S, of) => (of === 'boat' ? S.boats : S.places).map((x, i) => i).filter(i => S.facts.every(f => f.old || f.unsure || TOPIC[f.topic].of !== of || (of === 'boat' ? S.boats : S.places)[i][f.topic] === f.val));

const api = {HOURS, NERVE, STRIKES, TOPIC, METHOD, REACT, PLACES, LEADS, CUTTER, hash, rng, newCase, take, send, preview, fits, current};
if (typeof module !== 'undefined') module.exports = api; else root.Lab = api;
})(this);
