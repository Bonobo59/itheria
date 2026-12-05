// entraînement des poids de l'IA par auto-jeu : (1+1)-ES contre le champion
const { fork } = require('child_process'), fs = require('fs');
const L = require('./load')();
const NW = 2, BUDGET = (+process.argv[2] || 60) * 60000, t0 = Date.now();
const workers = Array.from({ length: NW }, () => fork(__dirname + '/worker.js'));
let champ = fs.existsSync('champ.json') ? JSON.parse(fs.readFileSync('champ.json')) : { ...L.AI.DEF };
const KEYS = Object.keys(L.AI.DEF);
let sigma = 0.25, seedBase = (Date.now() % 1e6) * 100, gen = 0, accepted = 0;
const log = m => { const s = `[${((Date.now() - t0) / 60000).toFixed(1)} min] ${m}`; console.log(s); fs.appendFileSync('train.log', s + '\n'); };
function runBatch(wc, wb, games) {
  const parts = Array.from({ length: NW }, (_, i) => games.filter((_, j) => j % NW === i));
  return Promise.all(parts.map((gs, i) => new Promise(res => { workers[i].once('message', res); workers[i].send({ wc, wb, games: gs }); }))).then(a => a.flat());
}
function makeGames(N) { const gs = []; for (let k = 0; k < N; k++) { const n = 2 + (k % 3); gs.push({ n, seat: Math.floor(k / 3) % n, seed: seedBase++ }); } return gs; }
function metric(rs) { const ok = rs.filter(r => !r.err); const v = ok.map(r => (r.win - 1 / r.n) + 0.02 * r.vpd); const m = v.reduce((a, b) => a + b, 0) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); return { m, se: sd / Math.sqrt(v.length), wr: ok.reduce((a, r) => a + r.win - 1 / r.n, 0) / ok.length, errs: rs.length - ok.length }; }
function mutate(w) {
  const c = { ...w }; const k = 3 + Math.floor(Math.random() * 6);
  for (let i = 0; i < k; i++) { const key = KEYS[Math.floor(Math.random() * KEYS.length)]; if (key === 'sellMin') c[key] = +(c[key] + (Math.random() - 0.5) * 1.2).toFixed(3); else c[key] = +(c[key] * Math.exp(sigma * (Math.random() * 2 - 1) * 1.6)).toFixed(4); }
  return c;
}
(async () => {
  log(`début (budget ${BUDGET / 60000} min)`);
  while (Date.now() - t0 < BUDGET) {
    gen++;
    const cand = mutate(champ);
    const r1 = metric(await runBatch(cand, champ, makeGames(180)));
    if (r1.errs) log(`erreurs ${r1.errs}`);
    if (r1.m > 0.02 && r1.m > 1.5 * r1.se) {
      const r2 = metric(await runBatch(cand, champ, makeGames(360)));
      const m = (r1.m * 180 + r2.m * 360) / 540;
      log(`gen ${gen} candidat prometteur m=${r1.m.toFixed(3)} → confirmation m=${r2.m.toFixed(3)} (win+${(r2.wr * 100).toFixed(1)}pts)`);
      if (r2.m > 0.01 && m > 0.02) { champ = cand; accepted++; fs.writeFileSync('champ.json', JSON.stringify(champ, null, 1)); log(`>>> NOUVEAU CHAMPION #${accepted} : ${JSON.stringify(Object.fromEntries(KEYS.filter(k => champ[k] !== L.AI.DEF[k]).map(k => [k, champ[k]])))}`); sigma = Math.min(0.4, sigma * 1.1); }
    } else if (gen % 10 === 0) { sigma = Math.max(0.08, sigma * 0.95); log(`gen ${gen} (m=${r1.m.toFixed(3)}) sigma=${sigma.toFixed(3)} champions=${accepted}`); }
  }
  log(`fin : ${gen} générations, ${accepted} champions`);
  workers.forEach(w => w.kill());
})();
