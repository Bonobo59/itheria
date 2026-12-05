// ITHERIA — IA (heuristiques + simulation à un coup)
'use strict';
const AI = {
  noise: 0.35,
  W: { gold: 0.2, ether: 0.95, robot: 0.4, rev: 0.42, card: 0.5, vp: 1 },

  phasesLeft(e) { return e.G.round === 1 ? 2 : e.G.round === 2 ? 1 : 0; },
  // valeur rapide d'un jeton d'effet
  tokValue(e, p, t) {
    let m; const W = AI.W, R = e.G.round;
    if ((m = t.match(/^(inc|vp|gold|ether|robot|rev|draw|drawR)(\d+)$/))) {
      const k = +m[2];
      switch (m[1]) {
        case 'inc': return k * (0.12 + 0.32 * AI.phasesLeft(e)) + (e.G.maj3.includes('M12') ? 0.15 * k : 0);
        case 'vp': return k; case 'gold': return k * W.gold; case 'ether': return k * W.ether; case 'robot': return k * W.robot;
        case 'rev': return Math.min(k, 6 - p.rev) * W.rev; case 'draw': return k * (R === 3 ? 0.35 : W.card); case 'drawR': return k * (R === 3 ? 0.45 : 0.7);
      }
    }
    if (t.startsWith('inf:')) return 0.95;
    if (t.startsWith('seat:')) return R === 1 ? 1.7 : R === 2 ? 2.1 : 2.4;
    if (t === 'spy') return e.G.phase === 'actions' ? 0.9 : 0.5;
    if (t === 'contract' || t === 'contractTop') return R === 3 ? 0.6 : 0.9;
    if (t === 'pick3contract') return 1.1;
    if (t === 'validate') return 1.6;
    if (t === 'search' || t === 'searchInv') return 0.8;
    if (t === 'refresh') return 0.1;
    if (t === 'slotbonus') return 0.6;
    if (t.startsWith('revtile')) return 1.2;
    if (t.startsWith('playDisc')) return 0.8;
    if (t.includes('|')) return Math.max(...t.split('|').map(x => AI.tokValue(e, p, x)));
    if (t.startsWith('sp:')) return 1.2;
    return 0.3;
  },
  effValue(e, p, s) { return parseEff(s).reduce((a, t) => a + AI.tokValue(e, p, t), 0); },
  cardValue(e, p, id) {
    const c = C[id]; const R = e.G.round;
    let v = 0;
    if (c.kind === 'F') { v += AI.effValue(e, p, c.flash); if (c.boost) v += 0.5 * Math.max(0, AI.effValue(e, p, c.boost.eff) - c.boost.e * 1.1); }
    else { v += AI.effValue(e, p, c.fr[R - 1]); v += (3 - R) * 1.1 + 0.8; }
    v += c.badges.filter(b => ['arme', 'pers', 'cons'].includes(b)).length * 0.35;
    const cost = c.cost * AI.W.gold + (c.ether || 0) * AI.W.ether;
    return v - cost * 0.55 + 0.6;
  },
  // ---------- évaluation d'état ----------
  value(e, p) {
    const G = e.G, R = G.round, W = AI.W, act = G.phase === 'actions';
    let v = p.vp + p.gold * W.gold + p.ether * W.ether + p.robot * W.robot + p.rev * W.rev;
    v += Math.min(p.hand.length, 6) * (R === 3 ? 0.15 : 0.35);
    for (const f of FACS) { v += p.inf[f] * 0.45; if (p.inf[f] === 0) v -= 0.2; }
    v += incomeValue(p.inc) * 0.3 * AI.phasesLeft(e) + p.inc * 0.03;
    v += e.inventions(p) * 0.7 * (3 - R + (act ? 1 : 0)) * 0.5;
    v += p.played.length * 0.55;
    for (const k of p.ktr) if (k) v += e.contractOK(p, k, false) ? 1.3 : 0.4;
    v += p.kval.length * 0.35 + p.tiles.length * 0.35;
    if (act) v += p.em * 0.95;
    // domination projetée
    if (act || G.phase === 'setup') {
      for (const f of FACS) {
        const list = e.P.map(q => { const d = e.domPoints(q, f); return { p: q, v: d.pts, tb: d.spies }; });
        const rk = e.rank(list); const me = rk.find(x => x.p === p);
        if (me) v += me.rank === 1 ? (R === 3 ? 3.2 : 2.2) / Math.max(1, rk.filter(x => x.rank === 1).length * 0.7) : me.rank === 2 ? 0.8 : 0;
      }
    }
    // soutien projeté
    const pts = R === 1 ? [1, 0] : R === 2 ? [2, 1] : [3, 1];
    for (const r of e.regions()) {
      const rk = e.rank(e.P.map(q => ({ p: q, v: e.seatsIn(q, r) })));
      const me = rk.find(x => x.p === p);
      if (me) v += (pts[me.rank - 1] || 0) * 0.85;
      v += e.seatsIn(p, r) * (R < 2 ? 0.35 : 0.15);
    }
    // majorités à venir
    const ms = R <= 2 ? G.maj2.concat(G.maj3) : G.maj3.concat(['PERM']);
    for (const m of ms) {
      const w = (R === 3 || (R === 2 && G.maj2.includes(m))) ? 0.75 : 0.3;
      const rk = e.rank(e.humans().map(q => ({ p: q, v: e.majValue(q, m) })));
      const me = rk.find(x => x.p === p);
      if (me) v += (me.rank === 1 ? 3 : me.rank === 2 ? 1 : 0) * w;
    }
    if (G.over) v = p.vp * 10;
    return v;
  },
  score(e, p) { // valeur relative
    const mine = AI.value(e, p);
    const opps = e.humans().filter(q => q !== p).map(q => AI.value(e, q));
    return mine - 0.25 * (opps.length ? Math.max(...opps) : 0);
  },
  clone(e) {
    const G = e.G; const log = G.log; G.log = [];
    const G2 = structuredClone(G); G.log = log;
    const e2 = new Engine(G2, null); e2.sim = true; return e2;
  },
  async simulate(e, p, fn) {
    const e2 = AI.clone(e); const p2 = e2.P[p.i];
    try { await fn(e2, p2); } catch (err) { console.warn('sim', err); return -999; }
    return AI.score(e2, p2);
  },

  // ---------- décisions ----------
  async decide(e, p, q) {
    const f = AI.H[q.k];
    if (f) return f(e, p, q);
    return AI.byEffect(e, p, q);
  },
  byEffect(e, p, q) {
    if (!q.o.length) return null;
    let best = null, bv = -1e9;
    for (const o of q.o) {
      let v = typeof o.v === 'string' && /[a-z]/.test(o.v) ? AI.effValue(e, p, o.v) : 0;
      v += Math.random() * 0.2;
      if (v > bv) { bv = v; best = o.v; }
    }
    return best;
  },
  H: {
    async turn(e, p) { return AI.chooseMove(e, p); },
    keep4(e, p, q) { return q.o.map(o => o.v).sort((a, b) => AI.cardValue(e, p, b) - AI.cardValue(e, p, a)).slice(0, q.multi); },
    async card(e, p, q) {
      if (e.sim) {
        let best = null, bv = 0.4;
        for (const o of q.o) { const v = AI.cardValue(e, p, o.v); if (v > bv) { bv = v; best = o.v; } }
        return best;
      }
      let best = null;
      let bv = await AI.simulate(e, p, async () => { });
      for (const o of q.o) {
        const v = await AI.simulate(e, p, async (e2, p2) => { await e2.playCard(p2, o.v, q.disc || 0); }) + Math.random() * 0.1;
        if (v > bv + 0.05) { bv = v; best = o.v; }
      }
      return best;
    },
    payW(e, p, q) { const plans = e.bestPlans(e.payPlans(p, q.g, q.e, q.inv, q.card)); return AI.H.pay(e, p, { o: plans.map(v => ({ v })) }); },
    pay(e, p, q) {
      const key = pl => pl.g * AI.W.gold + pl.e * AI.W.ether + pl.robots * AI.W.robot + pl.d * 0.6;
      return q.o.map(o => o.v).sort((a, b) => key(a) - key(b))[0];
    },
    boost(e, p, q) {
      const c = C[q.card]; const val = AI.effValue(e, p, c.boost.eff);
      const opt = q.o.map(o => o.v).sort((a, b) => (a.e * AI.W.ether + a.r * AI.W.robot) - (b.e * AI.W.ether + b.r * AI.W.robot))[0];
      const cost = opt.e * AI.W.ether * 0.85 + opt.r * AI.W.robot;
      return val > cost ? opt : null;
    },
    inf(e, p, q) {
      let best = null, bv = -1e9;
      for (const o of q.o) {
        const f = o.v; const nxt = TRACK[f][p.inf[f] + 1];
        let v = 0;
        if (nxt === 'PW') v += 2.2; else if (nxt) v += AI.effValue(e, p, nxt);
        const nn = TRACK[f][p.inf[f] + 2]; if (nn === 'PW') v += 0.8;
        v += (4 - Math.min(4, p.inf[f])) * 0.12;
        if (e.G.maj2.includes('M' + (6 + ['ORF', 'SCI', 'INV', 'INS'].indexOf(f))) && e.G.round <= 2) v += 0.4;
        v += Math.random() * 0.3;
        if (v > bv) { bv = v; best = f; }
      }
      return best;
    },
    seat(e, p, q) {
      let best = null, bv = -1e9;
      for (const o of q.o) {
        const t = o.v; const r = t.r;
        const mine = e.seatsIn(p, r); const others = Math.max(0, ...e.opp(p).map(x => e.seatsIn(x, r)));
        let v = 0;
        if (mine + 1 > others) v += 1.5; else if (mine + 1 === others) v += 1.0; else v += 0.4;
        if (mine > others + 1) v -= 0.6;
        const nxt = TRACK[t.f] && TRACK[t.f][p.inf[t.f] + 1]; if (nxt === 'PW') v += 1.2; else if (nxt) v += AI.effValue(e, p, nxt) * 0.6;
        v += Math.random() * 0.3;
        if (v > bv) { bv = v; best = t; }
      }
      return best;
    },
    spyZone(e, p, q) {
      let best = null, bv = -1e9;
      for (const o of q.o) {
        const z = o.v;
        const mine = e.domPoints(p, z).pts; const others = Math.max(0, ...e.opp(p).map(x => e.domPoints(x, z).pts));
        let v = (mine + 1 > others ? 1.4 : mine + 1 === others ? 1.0 : 0.3) + Math.random() * 0.3;
        if (mine > others + 1) v -= 0.8;
        if (v > bv) { bv = v; best = z; }
      }
      return best;
    },
    spyMove(e, p, q) {
      let best = null, bv = -1e9;
      for (const o of q.o) {
        const [a, b] = o.v;
        const ga = e.domPoints(p, b).pts + 1 - Math.max(0, ...e.opp(p).map(x => e.domPoints(x, b).pts));
        const la = e.domPoints(p, a).pts - 1 - Math.max(0, ...e.opp(p).map(x => e.domPoints(x, a).pts));
        const v = (ga >= 0 ? 1 : 0) + (la >= 0 ? 0.5 : -0.5) + Math.random() * 0.2;
        if (v > bv) { bv = v; best = o.v; }
      }
      return best;
    },
    river(e, p, q) {
      let best = '_deck', bv = 1.0;
      for (const o of q.o) { if (o.v === '_deck' || o.v === '_d') continue; const v = AI.cardValue(e, p, o.v); if (v > bv) { bv = v; best = o.v; } }
      if (!q.o.some(o => o.v === best)) best = q.o[q.o.length - 1].v;
      return best;
    },
    contract(e, p, q) {
      let best = null, bv = -1e9;
      for (const o of q.o) {
        const k = K[o.v]; let v = AI.effValue(e, p, k.g);
        if (k.r < 3) { const sh = k.q.map(x => { const [a, n] = e.condVal(p, x); return Math.max(0, n - a); }).reduce((a, b) => a + b, 0); v -= sh * 0.7; }
        else v -= k.q.every(x => e.payOK(p, x)) ? 0 : 1.2;
        v += Math.random() * 0.2;
        if (v > bv) { bv = v; best = o.v; }
      }
      return best;
    },
    slot(e, p, q) { return AI.byEffect(e, p, { o: q.o.map(o => ({ v: o.v, l: o.l })) }) ?? q.o[0].v; },
    replaceK(e, p, q) {
      let best = q.o[0].v, bv = 1e9;
      for (const o of q.o) { const id = p.ktr[o.v]; if (!id) return o.v; const v = e.contractOK(p, id, false) ? 5 : AI.effValue(e, p, K[id].g); if (v < bv) { bv = v; best = o.v; } }
      return best;
    },
    badge(e, p, q) {
      const need = {};
      for (const id of p.hand) for (const c of C[id].cond) if (c.b) need[c.b] = (need[c.b] || 0) + 1;
      let best = 'gear', bv = -1;
      for (const o of q.o) { const v = (need[o.v] || 0) + (o.v === 'gear' ? 0.8 : 0) + Math.random() * 0.5; if (v > bv) { bv = v; best = o.v; } }
      return best;
    },
    tile(e, p, q) {
      let best = null, bv = q.opt ? 0.2 : -1e9;
      for (const o of q.o) { const t = RT[o.v]; const v = AI.effValue(e, p, t.eff) - (q.opt ? e.tileCost(p, o.v, 0) * AI.W.rev : 0) + 0.3 + Math.random() * 0.2; if (v > bv) { bv = v; best = o.v; } }
      return best;
    },
    discard1(e, p, q) {
      if (q.o.some(o => o.v === '_r') && p.robot > 2) return '_r';
      return q.o.filter(o => o.v !== '_r').map(o => o.v).sort((a, b) => AI.cardValue(e, p, a) - AI.cardValue(e, p, b))[0] ?? q.o[0].v;
    },
    discardX(e, p, q) { return q.o.map(o => o.v).filter(id => AI.cardValue(e, p, id) < 0).slice(0, 3); },
    pers2(e, p, q) {
      let best = null, bv = 0.3;
      for (const o of q.o) { const a = o.v; const v = a.t === 'tile' ? AI.effValue(e, p, RT[a.id].eff) - e.tileCost(p, a.id, 0) * AI.W.rev * 0.6 + 0.4 : AI.effValue(e, p, K[p.ktr[a.i]].g) + 0.5; if (v > bv) { bv = v; best = a; } }
      return best;
    },
    validate(e, p, q) { let best = q.o[0].v, bv = -1e9; for (const o of q.o) { const v = AI.effValue(e, p, K[p.ktr[o.v]].g); if (v > bv) { bv = v; best = o.v; } } return best; },
    enemySeat(e, p, q) {
      let best = q.o[0].v, bv = -1e9;
      for (const o of q.o) { const qq = e.P[o.v.q != null ? o.v.q : o.v[0]]; const v = qq.automa ? 0.5 : qq.vp + Math.random(); if (v > bv) { bv = v; best = o.v; } }
      return best;
    },
    secret(e, p, q) { return q.o[Math.floor(Math.random() * q.o.length)].v; },
    yn(e, p, q) { return q.o[0].v; },
    reserve(e, p, q) { return q.o[Math.floor(Math.random() * q.o.length)].v; },
    pick(e, p, q) { if (q.opt) { const v = AI.byEffect(e, p, q); return Math.random() < 0.7 ? v : null; } return AI.byEffect(e, p, q) ?? q.o[0].v; },
  },

  // ---------- choix du coup ----------
  async chooseMove(e, p) {
    const cands = [];
    const seen = new Set();
    for (const mv of e.legalPlacements(p)) {
      const key = mv.k + mv.side + mv.robots;
      if (seen.has(key)) continue; seen.add(key);
      cands.push({ t: 'board', k: mv.k, side: mv.side, robots: mv.robots });
    }
    for (const a of e.personalOptions(p)) cands.push({ t: 'pers', a });
    for (const fa of e.freeActions(p)) if (fa.w !== 'sci10') cands.push(fa);
    if (e.sim) { // dans une simulation : heuristique simple
      return cands.find(c => c.t === 'board') || { t: 'pass' };
    }
    let best = { t: 'pass' };
    let bv = await AI.simulate(e, p, async (e2, p2) => { p2.passed = true; p2.em = 0; });
    for (const mv of cands) {
      const v = await AI.simulate(e, p, async (e2, p2) => {
        if (mv.t === 'board') await e2.boardAction(p2, mv);
        else if (mv.t === 'pers') { await e2.doPersonal(p2, mv.a); const more = e2.personalOptions(p2); if (more.length) { const x = AI.H.pers2(e2, p2, { o: more.map(a => ({ v: a })) }); if (x) await e2.doPersonal(p2, x); } }
        else if (mv.t === 'free') await e2.doFree(p2, mv.w);
      }) + (Math.random() - 0.5) * ({ facile: 1.8, difficile: 0.08 }[p.lvl] ?? AI.noise);
      if (v > bv) { bv = v; best = mv; }
    }
    return best;
  },
};
if (typeof module !== 'undefined') module.exports = { AI };
