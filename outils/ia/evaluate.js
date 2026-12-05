// A (1 siège) contre B (les autres) : taux de victoire par nombre de joueurs
const { fork } = require('child_process'), fs = require('fs');
const L = require('./load')();
const champ = JSON.parse(fs.readFileSync('champ.json')), DEF = L.AI.DEF;
const CFG = { dif: { lvl: 'difficile' }, nor: { lvl: 'normale' }, fac: { lvl: 'facile' }, old: { w: DEF, lvl: 'old' } };
const LVL = { old: { noise: 0.35, rnd: 0 }, normale: { noise: +process.env.NN || 1.0, rnd: +process.env.NR || 0 } };
const [a, b, N] = [process.argv[2], process.argv[3], +process.argv[4] || 300];
const ws = [fork(__dirname + '/evalw.js'), fork(__dirname + '/evalw.js')];
const games = []; let s = 777000 + Math.floor(Math.random() * 1e5) * 10; for (let k = 0; k < N; k++) { const n = 2 + (k % 3); games.push({ n, seat: Math.floor(k / 3) % n, seed: s++ }); }
Promise.all(ws.map((w, i) => new Promise(res => { w.once('message', res); w.send({ LVL, A: CFG[a], B: CFG[b], games: games.filter((_, j) => j % 2 === i) }); }))).then(r => {
  r = r.flat().filter(x => !x.err);
  const by = {}; for (const x of r) { by[x.n] = by[x.n] || { g: 0, w: 0, vpd: 0 }; by[x.n].g++; by[x.n].w += x.win; by[x.n].vpd += x.vpd; }
  console.log(`${a} contre ${b} :`, Object.entries(by).map(([n, o]) => `${n}j ${(100 * o.w / o.g).toFixed(0)}% (attendu ${(100 / n).toFixed(0)}%, écart PV ${(o.vpd / o.g).toFixed(1)})`).join(' | '));
  ws.forEach(w => w.kill());
});
