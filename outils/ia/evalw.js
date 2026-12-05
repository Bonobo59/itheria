const L = require('./load')();
L.AI.noise = 0.35;
process.on('message', async job => {
  if (job.LVL) Object.assign(L.AI.LVL, job.LVL);
  const out = [];
  for (const g of job.games) {
    const pl = []; for (let i = 0; i < g.n; i++) pl.push({ name: 'IA' + i, color: L.PCOLORS[i].c, ai: true });
    const G = L.Engine.newGame({ players: pl, seed: g.seed });
    G.players.forEach((p, i) => { if (p.automa) return; const c = i === g.seat ? job.A : job.B; if (c.w) p.aw = c.w; p.lvl = c.lvl; });
    const e = new L.Engine(G, {});
    try { const res = await e.run(); const me = res.find(r => r.i === g.seat), opp = res.filter(r => r.i !== g.seat);
      out.push({ n: g.n, win: res[0].i === g.seat ? 1 : 0, vpd: me.vp - opp.reduce((a, r) => a + r.vp, 0) / opp.length, vp: me.vp }); } catch (err) { out.push({ err: 1 }); }
  }
  process.send(out);
});
