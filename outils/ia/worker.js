// exécute des lots de parties : un joueur "challenger", les autres "champion"
const L = require('./load')();
L.AI.noise = +process.env.NOISE || 0.15;
process.on('message', async job => {
  const out = [];
  for (const g of job.games) {
    const pl = []; for (let i = 0; i < g.n; i++) pl.push({ name: 'IA' + i, color: L.PCOLORS[i].c, ai: true });
    const G = L.Engine.newGame({ players: pl, seed: g.seed });
    G.players.forEach((p, i) => { if (!p.automa) p.aw = i === g.seat ? job.wc : job.wb; });
    const e = new L.Engine(G, {});
    try {
      const res = await e.run();
      const me = res.find(r => r.i === g.seat), opp = res.filter(r => r.i !== g.seat);
      out.push({ n: g.n, win: res[0].i === g.seat ? 1 : 0, vpd: me.vp - opp.reduce((a, r) => a + r.vp, 0) / opp.length, vp: me.vp });
    } catch (err) { out.push({ n: g.n, err: String(err).slice(0, 200) }); }
  }
  process.send(out);
});
