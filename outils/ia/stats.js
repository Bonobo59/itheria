// Mesure du niveau des IA : N parties par nombre de joueurs, statistiques détaillées
const L = require('./load')();
const { Engine } = L;
const N = +process.argv[2] || 150;
const S = {};
const wrap = (name, fn) => { const o = Engine.prototype[name]; Engine.prototype[name] = async function (...a) { if (this.sim) return o.apply(this, a); return fn.call(this, o, a); }; };
let cur = null; // stats de la partie en cours
const vpSnap = e => e.P.map(p => p.vp);
for (const ph of ['phaseDomination', 'phaseSoutien', 'phaseMajorite', 'phaseRevenus', 'phaseActions']) wrap(ph, async function (o, a) { const b = vpSnap(this); const r = await o.apply(this, a); this.P.forEach((p, i) => { cur.src[ph][i] = (cur.src[ph][i] || 0) + p.vp - b[i]; }); return r; });
const cnt = (k) => function (o, a) { const p = a[0]; cur.beh[k][p.i] = (cur.beh[k][p.i] || 0) + 1; return o.apply(this, a); };
wrap('buyTile', cnt('tuiles')); wrap('validateContract', cnt('contratsValidés')); wrap('placeSpy', cnt('espions')); wrap('playCard', cnt('cartesJouées')); wrap('sellCards', cnt('ventes'));
wrap('boardAction', async function (o, a) { const [p, mv] = a; cur.beh.poses[p.i] = (cur.beh.poses[p.i] || 0) + 1; if (mv.robots) cur.beh.robots[p.i] = (cur.beh.robots[p.i] || 0) + 1; return o.apply(this, a); });
wrap('playerTurn', async function (o, a) { const p = a[0]; const r = await o.apply(this, a); if (p.passed && p.em > 0) { cur.beh.passeAvecEmissaires[p.i] = (cur.beh.passeAvecEmissaires[p.i] || 0) + 1; cur.beh.emissairesPerdus[p.i] = (cur.beh.emissairesPerdus[p.i] || 0) + p.em; } return r; });
(async () => {
  const t0 = Date.now();
  for (const n of [2, 3, 4]) {
    const st = S[n] = { games: 0, win: Array(n).fill(0), vp: Array(n).fill(0), src: {}, beh: {}, margin: 0, errs: 0 };
    for (let g = 0; g < N; g++) {
      const pl = []; for (let i = 0; i < n; i++) pl.push({ name: 'IA' + i, color: L.PCOLORS[i].c, ai: true });
      const G = Engine.newGame({ players: pl, seed: 100000 * n + g * 7919 + 13 }); G.players.forEach(p => p.lvl = 'difficile');
      cur = { src: { phaseDomination: [], phaseSoutien: [], phaseMajorite: [], phaseRevenus: [], phaseActions: [] }, beh: { tuiles: [], contratsValidés: [], espions: [], cartesJouées: [], ventes: [], poses: [], robots: [], passeAvecEmissaires: [], emissairesPerdus: [] } };
      const e = new Engine(G, {});
      let res; try { res = await e.run(); } catch (err) { st.errs++; continue; }
      st.games++; st.win[res[0].i]++; res.forEach(r => st.vp[r.i] += r.vp); st.margin += res[0].vp - res[1].vp;
      for (const k in cur.src) { st.src[k] = st.src[k] || 0; e.humans().forEach(p => st.src[k] += cur.src[k][p.i] || 0); }
      for (const k in cur.beh) { st.beh[k] = st.beh[k] || 0; e.humans().forEach(p => st.beh[k] += cur.beh[k][p.i] || 0); }
      st.endGold = (st.endGold || 0) + e.humans().reduce((a, p) => a + p.gold, 0);
      st.endHand = (st.endHand || 0) + e.humans().reduce((a, p) => a + p.hand.length, 0);
    }
  }
  const out = {};
  for (const n in S) {
    const st = S[n], g = st.games, h = n == 2 ? 2 : +n, ph = g * h;
    out[n] = {
      parties: g, erreurs: st.errs,
      victoiresParPlace: st.win.map(w => (100 * w / g).toFixed(1) + '%'),
      pvMoyensParPlace: st.vp.map(v => (v / g).toFixed(1)),
      écartMoyen1er2e: (st.margin / g).toFixed(1),
      sourcesPVparJoueur: Object.fromEntries(Object.entries(st.src).map(([k, v]) => [k.replace('phase', ''), (v / ph).toFixed(1)])),
      comportementParJoueur: Object.fromEntries(Object.entries(st.beh).map(([k, v]) => [k, (v / ph).toFixed(2)])),
      orRestantFin: (st.endGold / ph).toFixed(1), cartesEnMainFin: (st.endHand / ph).toFixed(1),
    };
  }
  console.log(JSON.stringify(out, null, 1));
  console.error('durée', ((Date.now() - t0) / 1000).toFixed(0) + 's');
})();
