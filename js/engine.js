// ITHERIA — moteur de règles
'use strict';
const ROUND_PHASES = {
  1: ['actions', 'domination', 'loi', 'soutien', 'revenus'],
  2: ['actions', 'domination', 'loi', 'soutien', 'majorite', 'revenus', 'revolte'],
  3: ['actions', 'domination', 'soutien', 'majorite'],
};
const PHASE_NAME = { actions: 'Actions', domination: 'Domination', loi: 'Loi', soutien: 'Soutien', majorite: 'Majorité', revenus: 'Revenus & maintenance', revolte: 'Révolte !' };
const ROMAN = ['', 'I', 'II', 'III'];

function rngNext(G) { // mulberry32
  G._drew = 1;
  let t = (G.seed = (G.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
class UndoTurn extends Error { }
function shuffle(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rngNext(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function parseEff(s) { return (s || '').split(' ').filter(Boolean); }

class Engine {
  constructor(G, io) { this.G = G; this.io = io || null; this.sim = false; }

  // ===================== MISE EN PLACE =====================
  static newGame(opts) {
    const n = opts.players.length;
    const G = {
      seed: opts.seed || (Math.random() * 1e9) | 0, n, automa: n === 2, round: 1, phase: 'setup', turn: 0,
      log: [], players: [], occ: {}, spies: { SCI: [], ORF: [], INS: [] }, reserve: {},
      deck: [], discard: [], river: [], kpub: [], kpile: { 1: [], 2: [], 3: [] }, tiles: [], tiles3: [],
      lawDeck: {}, law: null, lawHist: [], maj2: [], maj3: [], secretPool: ['S01', 'S02', 'S03', 'S04'],
      first: 0, order: [], passed: [], over: false, playedBoosts: [], stats: {},
    };
    const bk = n === 4 ? '4' : '3';
    G.bk = bk;
    // joueurs
    opts.players.forEach((pl, i) => G.players.push(Engine.newPlayer(i, pl.name, pl.color, pl.ai, false)));
    if (G.automa) G.players.push(Engine.newPlayer(2, 'Automa', PCOLORS.find(c => !opts.players.some(p => p.color === c.c)).c, true, true));
    // assemblée
    G.asm = {};
    for (const r of ['SCI', 'ORF', 'INS']) G.asm[r] = BOARD.seats[bk][r].map(s => ({ c: s[2], o: null, x: s[0], y: s[1], a: s[3] || 0 }));
    // pioche faction + inventions
    G.deck = shuffle(G, Object.keys(C).filter(id => C[id].kind !== 'S'));
    // contrats
    for (const id in K) G.kpile[K[id].r].push(id);
    for (const r of [1, 2, 3]) shuffle(G, G.kpile[r]);
    // tuiles révolte
    const p4 = n === 4;
    G.tiles = Object.keys(RT).filter(id => !RT[id].r3 && (p4 || !RT[id].p4));
    G.tiles3 = Object.keys(RT).filter(id => RT[id].r3 && (p4 || !RT[id].p4));
    // lois
    for (const f of FACS) G.lawDeck[f] = shuffle(G, Object.keys(LAWS).filter(k => LAWS[k].fac === f));
    // majorités
    const m = shuffle(G, Object.keys(MAJ));
    G.maj2 = [m.pop(), m.pop()];
    const rest = m.filter(x => !MAJ[x].only2);
    G.maj3 = [rest.pop(), rest.pop(), rest.pop()];
    for (let i = 0; i < 4; i++) G.river.push(G.deck.pop());
    G.first = 0;
    return G;
  }
  static newPlayer(i, name, color, ai, automa) {
    return {
      i, name, color, ai: !!ai, automa: !!automa, gold: automa ? 0 : 16, ether: automa ? 0 : 1, robot: automa ? 0 : 1, rev: 0, inc: 0, vp: 0,
      inf: { INV: 0, SCI: 0, ORF: 0, INS: 0 }, hand: [], played: [], ktr: [null, null, null], slots: 2, kval: [], tiles: [],
      spMax: 2, spTemp: 0, em: 7, secLv: 0, fl: {}, once: {}, passed: false,
    };
  }

  // ===================== OUTILS =====================
  get P() { return this.G.players; }
  humans() { return this.P.filter(p => !p.automa); }
  opp(p) { return this.P.filter(q => q !== p); }
  rnd() { return rngNext(this.G); }
  log(msg, p) {
    if (this.sim) return;
    this.G.log.push({ r: this.G.round, m: msg, p: p ? p.i : -1 });
    if (this.io && this.io.onLog) this.io.onLog(msg, p);
  }
  pn(p) { return p.name; }
  law(id) { return this.G.law === id; }
  async ask(p, q) {
    if (this.sim || !this.io || (p.ai && !this.net)) return AI.decide(this, p, q);
    const v = await this.io.ask(p, q);
    if (v && v.__undo && this.canUndo(p)) throw new UndoTurn();
    return v;
  }
  // retour arrière : un joueur humain peut refaire son tour tant qu'il n'a rien pioché (information cachée)
  save() { if (!this.sim && this.io && this.io.onSave) this.io.onSave(this.G); }
  canUndo(p) { return !!(this.undoSnap && this.undoSnap.p === p.i && !this.G._drew && !this.sim); }
  undoDirty() { return !!(this.undoSnap && this.G.log.length !== this.undoSnap.logLen); }
  restoreSnap(snap) {
    const G = this.G, pls = G.players, s = structuredClone(snap), np = s.players;
    for (const k of Object.keys(G)) delete G[k];
    Object.assign(G, s); G.players = pls;
    pls.forEach((pl, i) => { for (const k of Object.keys(pl)) delete pl[k]; Object.assign(pl, np[i]); });
  }
  async choose(p, q) { // raccourci : si une seule option, pas de question
    if (!q.o.length) return null;
    if (q.o.length === 1 && !q.opt) return q.o[0].v;
    return this.ask(p, q);
  }
  spaces() { const G = this.G; const base = G.bk === '4' ? BOARD.sp4 : BOARD.sp3; if (G.round < 3) return base; const s = {}; for (const k in base) { const sp = base[k]; const fs = sp.dual || [sp.f]; if (fs.includes('INS') || fs.includes('ORF')) continue; s[k] = sp; } return Object.assign(s, BOARD.sp3r); }
  regions() { return this.G.round < 3 ? ['SCI', 'ORF', 'INS'] : ['L', 'R']; }
  regionOf(f) { if (this.G.round < 3) return f; return (f === 'INV' || f === 'INS') ? 'L' : 'R'; }
  regionName(r) { return { SCI: 'Scientistes', ORF: 'Orfèvres', INS: 'Insurgés', L: 'Invisibles / Insurgés', R: 'Scientistes / Orfèvres' }[r]; }
  seatsIn(p, r) { return (this.G.asm[r] || []).filter(s => s.o === p.i).length; }
  seatsTotal(p) { return this.regions().reduce((a, r) => a + this.seatsIn(p, r), 0); }
  spiesOn(p) { let n = 0; for (const z in this.G.spies) n += this.G.spies[z].filter(x => x === p.i).length; return n; }
  spiesAt(p, z) { return this.G.spies[z].filter(x => x === p.i).length; }
  spMax(p) { return p.spMax + p.spTemp; }
  cardsOf(p) { return p.played.map(id => C[id]); }
  badgeCount(p, b) { let n = 0; for (const c of this.cardsOf(p)) for (const x of c.badges) if (x === b) n++; return n; }
  hasJoker(p) { return p.played.includes('131'); }
  badgeCountJ(p, b) { return this.badgeCount(p, b) + (this.hasJoker(p) && b !== 'gear' ? 1 : 0); }
  facCards(p, f) { return this.cardsOf(p).filter(c => (c.facs || [c.fac]).includes(f)).length; }
  inventions(p) { return this.cardsOf(p).filter(c => c.kind !== 'F').length; }
  hasPower(p, pw) { return this.cardsOf(p).some(c => c.power === pw); }
  incomeVal(p) { return incomeValue(p.inc); }
  cardCost(p, c, disc) {
    let g = c.cost - (disc || 0);
    if (c.id === '209') g -= 4 * this.inventions(p);
    return { g: Math.max(0, g), e: c.ether || 0 };
  }

  // ===================== RESSOURCES / EFFETS =====================
  async gain(p, tok, ctx) {
    ctx = ctx || {};
    const G = this.G;
    let m;
    if ((m = tok.match(/^(inc|vp|gold|ether|robot|rev|draw|drawR)(\d+)$/))) {
      const k = +m[2], t = m[1];
      if (t === 'inc') return this.incUp(p, k);
      if (t === 'vp') { for (let i = 0; i < k; i++) { p.vp++; await this.fx('res', p, { r: 'vp', k: 1 }); } return; }
      if (t !== 'inc' && t !== 'drawR') await this.fx('res', p, { r: t, k });
      if (t === 'gold') { p.gold += k; return; }
      if (t === 'ether') { p.ether += k; return; }
      if (t === 'robot') { p.robot += k; return; }
      if (t === 'rev') { p.rev = Math.min(6, p.rev + k); return; }
      if (t === 'draw') { for (let i = 0; i < k; i++) this.drawDeck(p); return; }
      if (t === 'drawR') { for (let i = 0; i < k; i++) await this.drawRiver(p, i === 0 && ctx.refreshOpt); return; }
    }
    if (tok.startsWith('inf:')) { const f = tok.slice(4); return this.infAny(p, f); }
    if (tok.startsWith('seat:')) return this.placeSeat(p, tok.slice(5));
    if (tok === 'spy') return this.spyAction(p);
    if (tok === 'contract') return this.takePublicContract(p);
    if (tok === 'contractTop') { const id = this.drawKPile(); if (id) return this.placeContract(p, id); return; }
    if (tok === 'pick3contract') return this.pick3Contract(p);
    if (tok === 'validate') return this.validateFree(p, false);
    if (tok === 'search') return this.searchBadge(p);
    if (tok === 'searchInv') return this.searchInv(p);
    if (tok === 'refresh') return this.refreshRiver();
    if (tok === 'slotbonus') return this.slotBonusAny(p);
    if ((m = tok.match(/^revtile:(\d)$/))) return this.freeTile(p, +m[1]);
    if ((m = tok.match(/^playDisc(\d)$/))) return this.playFromHand(p, { any: true, disc: +m[1] });
    if (tok.includes('|')) {
      const parts = tok.split('|');
      const sp = this.anim && this.anim.zone === 'space' ? this.anim.space : null; // case du plateau : boutons = icônes recadrées de la case
      const v = await this.choose(p, { k: 'pick', t: 'Choisissez un effet', o: parts.map((x, i) => ({ l: effLabel(x), v: x, ci: i })), sp, n: parts.length });
      return this.gain(p, v, ctx);
    }
    if (tok.startsWith('sp:')) return SPECIALS[tok.slice(3)](this, p, ctx);
    console.warn('effet inconnu', tok);
  }
  async fx(type, p, d) { if (this.sim || !this.anim || !this.io || !this.io.onFx || p.automa) return; await this.io.onFx(type, p, d || {}, this.anim); }
  async applyEff(p, s, ctx) {
    const toks = parseEff(s), ri = toks.indexOf('refresh'), di = toks.findIndex(t => /^drawR\d$/.test(t));
    // « renouveler la rivière » suivi d'une pioche : le joueur prend une carte puis la rivière est renouvelée, ou la renouvelle d'abord
    if (ri >= 0 && di > ri) { toks.splice(ri, 1); ctx = Object.assign({}, ctx, { refreshOpt: 1 }); }
    for (const t of toks) { if (this.G.over) return; await this.gain(p, t, ctx); }
  }

  async incUp(p, k) {
    for (let i = 0; i < k; i++) {
      if (p.inc >= INC_MAX) break;
      p.inc++;
      await this.fx('inc', p, { k: 1 });
      const b = INC_BON[p.inc];
      if (b) await this.gain(p, b);
    }
  }
  async infAny(p, f) {
    if (f === 'ANY' || f === 'ANY3') {
      const fs = f === 'ANY' ? FACS : ['INS', 'SCI', 'ORF'];
      const opts = fs.filter(x => p.inf[x] < 11).map(x => ({ l: FAC_NAME[x] + ' (' + p.inf[x] + ')', v: x, f: x }));
      if (!opts.length) return;
      f = await this.choose(p, { k: 'inf', t: "Augmentez l'influence de votre choix", o: opts });
    }
    return this.infUp(p, f, 1);
  }
  async infUp(p, f, k) {
    if (p.automa) return;
    for (let i = 0; i < k; i++) {
      if (p.inf[f] >= 11) return;
      p.inf[f]++;
      await this.fx('inf', p, { f });
      const b = TRACK[f][p.inf[f]];
      if (!b) continue;
      if (!this.sim && this.io && this.io.onTrackBonus) await this.io.onTrackBonus(p, f, p.inf[f], b === 'PW' ? PW_TXT[f][PW_LV[f].indexOf(p.inf[f])] : effLabel(b));
      if (b === 'PW') await this.trackPower(p, f, PW_LV[f].indexOf(p.inf[f]));
      else await this.gain(p, b);
    }
  }
  async infDown(p, f) { if (p.inf[f] > 0) p.inf[f]--; }
  async trackPower(p, f, lv) {
    this.log(`${p.name} débloque : ${PW_TXT[f][lv]}`, p);
    if (f === 'INV') { p.spMax = lv ? 4 : 3; await this.placeSpy(p, true); }
    if (f === 'SCI') {
      if (lv === 0) {
        const pool = this.G.secretPool;
        if (!pool.length) return;
        const id = await this.choose(p, { k: 'secret', t: 'Choisissez une Invention secrète', o: pool.map(x => ({ l: C[x].name, v: x, img: 'img/c/' + x + 'a.webp' })) });
        pool.splice(pool.indexOf(id), 1); p.hand.push(id); p.secret = id; p.secLv = 1;
      } else {
        p.secLv = 2;
        if (p.secret && !this.sim && this.io && this.io.onFlip) await this.io.onFlip(p, p.secret);
        if (p.secret && p.played.includes(p.secret)) { this.log(`${p.name} retourne ${C[p.secret].name} (niveau 2)`, p); await this.applyEff(p, C[p.secret].flip); }
      }
    }
    if (f === 'ORF') { if (lv === 0) p.slots = 3; else { p.fl.orf8 = 1; await this.takePublicContract(p); } }
    if (f === 'INS') {
      if (lv === 0) p.fl.tiles4 = 1;
      else { p.fl.ins8 = 1; p.rev = Math.min(6, p.rev + 1); await this.buyTileOptional(p, 0, 'Achat immédiat (remise de 1)'); }
    }
  }

  // ---------- cartes ----------
  reshuffle() { const G = this.G; if (!G.deck.length && G.discard.length) { G.deck = shuffle(G, G.discard); G.discard = []; this.log('La défausse est mélangée pour former une nouvelle pioche.'); } }
  drawDeck(p) { this.G._drew = 1; this.reshuffle(); const id = this.G.deck.pop(); if (id) p.hand.push(id); return id; }
  refillRiver() { const G = this.G; while (G.river.length < 4) { this.reshuffle(); const id = G.deck.pop(); if (!id) break; G.river.push(id); } }
  async drawRiver(p, refreshOpt) {
    const G = this.G;
    const opts = G.river.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + id + '.webp' }));
    const top = this.law('SCI9') && G.deck.length ? G.deck[G.deck.length - 1] : null;
    opts.push(top ? { l: 'Pioche : ' + C[top].name + ' (visible)', v: '_deck', img: 'img/c/' + top + '.webp' } : { l: 'Pioche (face cachée)', v: '_deck', img: 'img/c/back.webp' });
    if (refreshOpt) opts.push({ l: 'Remplacer la rivière d\u2019abord', v: '_refresh' });
    const v = await this.choose(p, { k: 'river', t: refreshOpt ? 'Piochez une carte' : 'Piochez une carte (rivière ou pioche)', o: opts, refresh: !!refreshOpt });
    if (v === '_refresh') { await this.refreshRiver(); return this.drawRiver(p, false); }
    if (v === '_deck') this.drawDeck(p);
    else { G.river.splice(G.river.indexOf(v), 1); p.hand.push(v); }
    if (refreshOpt) await this.refreshRiver();
  }
  async refreshRiver() {
    const G = this.G;
    if (!this.sim && this.io && this.io.onRiverDiscard) await this.io.onRiverDiscard(G.river.slice());
    G.discard.push(...G.river); G.river = []; this.refillRiver(); this.log('La rivière est renouvelée.');
    if (!this.sim && this.io && this.io.refresh) this.io.refresh();
  }
  async searchBadge(p) {
    const bs = ['arme', 'pers', 'cons', 'gear', 'INV', 'SCI', 'ORF', 'INS'];
    const b = await this.choose(p, { k: 'badge', t: 'Choisissez un badge à chercher', o: bs.map(x => ({ l: BADGE_NAME[x], v: x, img: 'img/i/b_' + x + '.webp' })) });
    for (let i = 0; i < 200; i++) {
      this.G._drew = 1; this.reshuffle(); const id = this.G.deck.pop(); if (!id) return;
      if (C[id].badges.includes(b)) { p.hand.push(id); this.log(`${p.name} trouve ${C[id].name}.`, p); return; }
      this.G.discard.push(id);
    }
  }
  async searchInv(p) {
    const G = this.G;
    const opts = G.river.filter(id => C[id].kind === 'I').map(id => ({ l: C[id].name, v: id, img: 'img/c/' + id + '.webp' }));
    opts.push({ l: 'Première invention de la pioche', v: '_deck' });
    const v = await this.choose(p, { k: 'river', t: 'Prenez une Invention', o: opts });
    if (v !== '_deck') { G.river.splice(G.river.indexOf(v), 1); p.hand.push(v); return; }
    for (let i = 0; i < 200; i++) { G._drew = 1; this.reshuffle(); const id = G.deck.pop(); if (!id) return; if (C[id].kind === 'I') { p.hand.push(id); return; } G.discard.push(id); }
  }

  // ---------- conditions & paiement ----------
  condOK(p, c) {
    for (const q of c.cond) {
      if (q.b && this.badgeCountJ(p, q.b) < (q.n || 1)) return false;
      if (q.inf && p.inf[q.inf] < q.n) return false;
      if (q.spy && this.spiesAt(p, q.spy) < 1) return false;
      if (q.spies2 && Object.keys(this.G.spies).filter(z => this.spiesAt(p, z) > 0).length < 2) return false;
      if (q.seats && this.seatsTotal(p) < q.seats) return false;
    }
    return true;
  }
  // plans de paiement possibles : {g (or), r (robots sur l'or), re (robots sur l'éther), e (éther), d (cartes défaussées)}
  payPlans(p, gold, ether, isInv, excludeId) {
    const plans = [];
    const per = isInv ? 2 : 1;
    const handN = p.hand.filter(x => x !== excludeId).length;
    for (let re = 0; re <= ether; re++) {
      const eNeed = ether - re;
      if (eNeed > p.ether) continue;
      const robotsLeft = p.robot - 2 * re;
      if (robotsLeft < 0) continue;
      const maxR = Math.min(robotsLeft, Math.ceil(gold / per));
      for (let r = 0; r <= maxR; r++) {
        const gNeed = Math.max(0, gold - r * per);
        const d = Math.max(0, gNeed - p.gold);
        if (d > handN) continue;
        plans.push({ g: gNeed - d, r, re, e: eNeed, d, robots: r + 2 * re });
      }
    }
    return plans;
  }
  planLabel(pl) {
    const a = [];
    if (pl.g) a.push(pl.g + ' or'); if (pl.e) a.push(pl.e + ' éther'); if (pl.robots) a.push(pl.robots + ' robot' + (pl.robots > 1 ? 's' : ''));
    if (pl.d) a.push(pl.d + ' carte' + (pl.d > 1 ? 's' : '') + ' défaussée' + (pl.d > 1 ? 's' : ''));
    return a.length ? 'Payer ' + a.join(' + ') : 'Gratuit';
  }
  bestPlans(plans) { // garde quelques plans représentatifs
    if (plans.length <= 1) return plans;
    const key = pl => pl.g * 1 + pl.e * 4 + pl.robots * 1.6 + pl.d * 2.5;
    const s = plans.slice().sort((a, b) => key(a) - key(b));
    const out = []; const seen = new Set();
    const pick = pl => { const k = pl.g + ',' + pl.e + ',' + pl.robots + ',' + pl.d; if (!seen.has(k)) { seen.add(k); out.push(pl); } };
    pick(s[0]);
    const noRobot = plans.filter(x => !x.robots && !x.d).sort((a, b) => key(a) - key(b))[0]; if (noRobot) pick(noRobot);
    const maxRobot = plans.slice().sort((a, b) => b.robots - a.robots || a.d - b.d)[0]; pick(maxRobot);
    return out.slice(0, 4);
  }
  async executePay(p, pl, excludeId) {
    if (!this.sim && this.io && this.io.onPay && !p.automa) await this.io.onPay(p, pl);
    p.gold -= pl.g; p.ether -= pl.e; p.robot -= pl.robots;
    for (let i = 0; i < pl.d; i++) {
      const opts = p.hand.filter(x => x !== excludeId).map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) }));
      const id = await this.choose(p, { k: 'discard1', t: 'Défaussez une carte pour 1 or (' + (i + 1) + '/' + pl.d + ')', o: opts });
      p.hand.splice(p.hand.indexOf(id), 1); this.G.discard.push(id);
    }
  }
  canPlay(p, id, disc) {
    const c = C[id];
    if (c.kind === 'S' && p.inf.SCI < 3) return false;
    if (!this.condOK(p, c)) return false;
    const { g, e } = this.cardCost(p, c, disc);
    return this.payPlans(p, g, e, c.kind !== 'F', id).length > 0;
  }
  // cartes jouables après une action de faction f
  playableAfter(p, f, sp) {
    const L = this.G.law;
    return p.hand.filter(id => {
      const c = C[id];
      const fs = c.facs || [c.fac];
      const ok = fs.includes(f) || (sp && sp.pI && c.kind !== 'F') || (L === 'INS3' && fs.includes('INS')) || (L === 'ORF8' && f === 'ORF') || (L === 'SCI12' && c.kind !== 'F');
      return ok && this.canPlay(p, id, 0);
    });
  }
  async playFromHand(p, o) {
    const ids = p.hand.filter(id => this.canPlay(p, id, o.disc || 0));
    if (!ids.length) return;
    const opts = ids.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) }));
    const v = await this.ask(p, { k: 'card', t: `Jouez une carte (remise de ${o.disc} or)`, o: opts, opt: true, none: 'Ne pas jouer' });
    if (v) await this.playCard(p, v, o.disc || 0);
  }

  async playCard(p, id, disc) {
    const G = this.G, c = C[id];
    const { g, e } = this.cardCost(p, c, disc);
    const plans = this.bestPlans(this.payPlans(p, g, e, c.kind !== 'F', id));
    if (!plans.length) return false;
    let pl = plans[0];
    if (!p.ai && !this.sim && this.io) { pl = await this.ask(p, { k: 'payW', t: 'Paiement de ' + c.name, card: id, g, e, inv: c.kind !== 'F' }); if (!pl) return false; }
    else if (plans.length > 1) pl = await this.choose(p, { k: 'pay', t: 'Paiement de ' + c.name, o: plans.map(x => ({ l: this.planLabel(x), v: x })) });
    await this.executePay(p, pl, id);
    p.hand.splice(p.hand.indexOf(id), 1);
    p.played.push(id);
    const prevAnim = this.anim;
    if (!this.sim && this.io && this.io.onCardStart) { this.anim = { card: id, i: 0, zone: 'flash', p: p.i }; await this.io.onCardStart(p, id); }
    this.log(`${p.name} pose ${c.name}.`, p);
    if (this.io && this.io.onCardPlayed && !this.sim) this.io.onCardPlayed(p, id);
    // détecteur d'armes (tous les joueurs)
    if (c.badges.includes('arme')) for (const q of this.P) if (!q.automa && this.hasPower(q, 'detecteur') && !(q === p && id === '226' && false)) {
      const v = await this.choose(q, { k: 'pick', t: "Détecteur d'armes : choisissez", o: [{ l: '2 or', v: 'gold2' }, { l: '1 robot', v: 'robot1' }] });
      await this.gain(q, v);
    }
    // effets de pose
    const fs = c.facs || [c.fac];
    if (this.hasPower(p, 'imprimante') && c.cost >= 12) await this.infAny(p, fs.length > 1 ? 'ANY' : fs[0]);
    if (this.hasPower(p, 'ouvrier') && fs.includes('INS')) await this.gain(p, 'robot1');
    // effet flash
    if (c.kind === 'F') await this.applyEff(p, c.flash, { card: id });
    else {
      await this.applyEff(p, c.fr[G.round - 1], { card: id });
      if (c.kind === 'S' && p.inf.SCI >= 8) p.secLv = 2;
      if (this.hasPower(p, 'constructeurs')) await this.infUp(p, 'SCI', 1);
      if (this.hasPower(p, 'chaine')) this.drawDeck(p);
      if (this.hasPower(p, 'extracteur') && c.ether >= 2) await this.infAny(p, fs.length > 1 ? 'ANY' : fs[0]);
      if (this.hasPower(p, 'manifestant')) { await this.buyTileOptional(p, 1, 'Manifestant robotique : achat avec remise de 1'); if (p.secLv >= 2 && p.secret === 'S01') p.rev = Math.min(6, p.rev + 1); }
    }
    // boost
    if (c.boost) { if (this.anim) { this.anim.zone = 'boost'; this.anim.i = 0; } await this.offerBoost(p, c); }
    if (!this.sim && this.io && this.io.onCardEnd) await this.io.onCardEnd(p, id);
    this.anim = prevAnim;
    return true;
  }
  boostPlans(p, e) {
    const plans = [];
    if (p.ether >= e) plans.push({ e, r: 0 });
    if (this.hasPower(p, 'television')) for (let k = 1; k <= e; k++) if (p.ether >= e - k && p.robot >= 3 * k) plans.push({ e: e - k, r: 3 * k });
    if (this.law('SCI11')) { const r = e === 1 ? 2 : 4; if (p.robot >= r) plans.push({ e: 0, r }); }
    return plans;
  }
  async offerBoost(p, c) {
    const plans = this.boostPlans(p, c.boost.e);
    if (!plans.length) return;
    const opts = plans.map(pl => ({ l: 'Booster : ' + (pl.e ? pl.e + ' éther' : '') + (pl.e && pl.r ? ' + ' : '') + (pl.r ? pl.r + ' robots' : ''), v: pl }));
    const v = await this.ask(p, { k: 'boost', t: 'Activer le boost de ' + c.name + ' ?', o: opts, opt: true, none: 'Pas de boost', card: c.id });
    if (!v) return;
    if (!this.sim && this.io && this.io.onPay && !p.automa) await this.io.onPay(p, { g: 0, e: v.e, robots: v.r });
    p.ether -= v.e; p.robot -= v.r;
    this.G.playedBoosts.push(c.id);
    this.log(`${p.name} active le boost de ${c.name}.`, p);
    await this.applyEff(p, c.boost.eff, { card: c.id, boost: true });
  }

  // ---------- sièges ----------
  freeSlots(r, f) {
    const G = this.G;
    return (G.asm[r] || []).map((s, i) => ({ s, i })).filter(({ s }) => s.o === null && (f === '*' || this.slotAccepts(s, f)));
  }
  slotAccepts(s, f) { if (s.c === 'L') return f === 'INV' || f === 'INS'; if (s.c === 'R') return f === 'SCI' || f === 'ORF'; return s.c === f; }
  seatTargets(f) { // liste {r, f} possibles
    const out = [];
    const fs = f === 'ANY' ? FACS : [f];
    for (const ff of fs) {
      if (this.G.round < 3) {
        const rs = ff === 'INV' ? ['SCI', 'ORF', 'INS'] : [ff];
        for (const r of rs) if (this.freeSlots(r, ff).length) out.push({ r, f: ff });
      } else { const r = this.regionOf(ff); if (this.freeSlots(r, ff).length) out.push({ r, f: ff }); }
    }
    return out;
  }
  async placeSeat(p, f, opts) {
    opts = opts || {};
    let targets;
    if (this.law('ORF7') && !p.automa) {
      targets = [];
      for (const r of this.regions()) for (const { s } of this.freeSlots(r, '*')) {
        const fs = s.c === 'L' ? ['INV', 'INS'] : s.c === 'R' ? ['SCI', 'ORF'] : [s.c];
        for (const ff of fs) if (!targets.some(t => t.r === r && t.f === ff)) targets.push({ r, f: ff });
      }
    } else targets = this.seatTargets(f);
    if (opts.region) targets = targets.filter(t => t.r === opts.region);
    if (!targets.length) { this.log(`${p.name} ne peut pas poser de siège (plus de place).`, p); return null; }
    const t = await this.choose(p, { k: 'seat', t: 'Où posez-vous votre siège ?', o: targets.map(t => ({ l: (t.f === 'INV' && this.G.round < 3 ? 'Invisibles — région ' : FAC_NAME[t.f] + ' — région ') + this.regionName(t.r), v: t, f: t.f })) });
    const slot = this.freeSlots(t.r, this.law('ORF7') ? '*' : t.f)[0];
    if (!slot) return null;
    await this.fx('seat', p, { r: t.r });
    slot.s.o = p.i; slot.s.sf = t.f;
    this.log(`${p.name} pose un siège (${FAC_NAME[t.f]}, région ${this.regionName(t.r)}).`, p);
    if (!this.sim && this.io && this.io.onSeatDone) await this.io.onSeatDone(p); // le siège est posé et visible avant que l'influence monte
    if (!p.automa) {
      if (this.law('INV15')) await this.infAny(p, 'ANY'); else await this.infUp(p, t.f, 1);
      if ((t.r === 'INS' || t.r === 'L') && this.hasPower(p, 'ferres')) await this.incUp(p, 1);
      if ((t.r === 'INS' || t.r === 'L') && this.hasPower(p, 'prompteur')) p.rev = Math.min(6, p.rev + 1);
    }
    return t;
  }
  removeSeat(owner, r) {
    const s = this.G.asm[r].find(s => s.o === owner.i);
    if (s) { s.o = null; s.sf = null; return true; }
    return false;
  }
  async discardEnemySeats(p, n, diffRegions) {
    const used = [], usedR = [];
    for (let k = 0; k < n; k++) {
      const opts = [];
      for (const r of this.regions()) for (const q of this.opp(p)) {
        if (used.includes(q.i) || (diffRegions && usedR.includes(r))) continue;
        if (this.seatsIn(q, r)) opts.push({ l: `${q.name} — région ${this.regionName(r)}`, v: { q: q.i, r } });
      }
      if (!opts.length) return;
      const v = await this.choose(p, { k: 'enemySeat', t: 'Défaussez un siège adverse', o: opts });
      this.removeSeat(this.P[v.q], v.r); used.push(v.q); usedR.push(v.r);
      this.log(`${p.name} défausse un siège de ${this.P[v.q].name}.`, p);
    }
  }

  // ---------- espions ----------
  async spyAction(p) {
    if (this.law('INV16')) {
      const opts = [];
      if (this.spiesOn(p) < this.spMax(p)) opts.push({ l: 'Poser un espion', v: 'place' });
      const res = { INS: 'rev1', ORF: 'gold1', SCI: 'robot1' };
      for (const z in res) if (this.spiesAt(p, z)) opts.push({ l: 'Récupérer ' + effLabel(res[z]) + ' (espion ' + FAC_NAME[z] + ')', v: res[z] });
      if (!opts.length) return;
      const v = await this.choose(p, { k: 'pick', t: "Réseau d'infiltration", o: opts });
      if (v !== 'place') return this.gain(p, v);
    }
    return this.placeSpy(p, false);
  }
  async placeSpy(p, forceNew) {
    const G = this.G;
    const zones = ['SCI', 'ORF', 'INS'];
    if (this.spiesOn(p) < this.spMax(p) || forceNew) {
      const z = await this.choose(p, { k: 'spyZone', t: 'Où posez-vous votre espion ?', o: zones.map(z => ({ l: FAC_NAME[z] + ' (' + G.spies[z].length + ' espion' + (G.spies[z].length > 1 ? 's' : '') + ')', v: z, f: z })) });
      const wasEmpty = G.spies[z].length === 0;
      const enemies = G.spies[z].filter(x => x !== p.i).length;
      await this.fx('spy', p, { z });
      G.spies[z].push(p.i);
      this.log(`${p.name} pose un espion chez les ${FAC_NAME[z]}.`, p);
      if (p.automa) return;
      const nth = this.spiesOn(p);
      if (this.hasPower(p, 'drones')) p.gold += enemies;
      if (nth === 2 && this.hasPower(p, 'radio')) await this.infAny(p, 'ANY');
      if (nth === 2 && this.hasPower(p, 'logiciel')) await this.placeSeat(p, z);
      if (this.hasPower(p, 'espionRob') && (nth === 2 || (p.secLv >= 2 && nth >= 2 && nth <= 4))) await this.takePublicContract(p);
      await this.spyLanded(p, z, wasEmpty);
      return z;
    }
    if (this.law('INV16')) return;
    // déplacer un espion
    const from = zones.filter(z => this.spiesAt(p, z));
    const opts = [];
    for (const a of from) for (const b of zones) if (a !== b) opts.push({ l: `Déplacer un espion ${FAC_NAME[a]} → ${FAC_NAME[b]}`, v: [a, b] });
    if (!opts.length) return;
    const v = await this.choose(p, { k: 'spyMove', t: 'Tous vos espions sont posés : vous pouvez en déplacer un', o: opts, opt: true, none: 'Ne pas déplacer' });
    if (!v) return;
    if (!this.sim && this.io && this.io.onSpyMove) await this.io.onSpyMove(p.i, v[0], v[1]);
    const wasEmpty = G.spies[v[1]].length === 0;
    G.spies[v[0]].splice(G.spies[v[0]].indexOf(p.i), 1); G.spies[v[1]].push(p.i);
    this.log(`${p.name} déplace un espion vers les ${FAC_NAME[v[1]]}.`, p);
    await this.spyLanded(p, v[1], wasEmpty);
  }
  // loi « Cellules clandestines » : un espion posé (ou déplacé) sur une zone vide rapporte 1 révolte ; sur une zone occupée, on peut déplacer un espion adverse
  async spyLanded(p, z, wasEmpty, noMove) {
    if (!this.law('INS4') || p.automa) return;
    if (wasEmpty) { await this.gain(p, 'rev1'); this.log(`${p.name} gagne 1 révolte (Cellules clandestines).`, p); }
    else if (!noMove) await this.moveEnemySpy(p, z);
  }
  async moveEnemySpy(p, onlyFrom) {
    if (this.law('INV16')) return;
    const G = this.G, zones = ['SCI', 'ORF', 'INS'], opts = [];
    for (const a of zones) { if (onlyFrom && a !== onlyFrom) continue; for (const q of this.opp(p)) if (G.spies[a].includes(q.i)) for (const b of zones) if (b !== a) opts.push({ l: `Espion de ${q.name} : ${FAC_NAME[a]} → ${FAC_NAME[b]}`, v: [q.i, a, b] }); }
    if (!opts.length) return;
    const v = await this.choose(p, { k: 'moveEnemySpy', t: 'Vous pouvez déplacer un espion adverse', o: opts, opt: true, none: 'Ne pas déplacer' });
    if (!v) return;
    if (!this.sim && this.io && this.io.onSpyMove) await this.io.onSpyMove(v[0], v[1], v[2]);
    G.spies[v[1]].splice(G.spies[v[1]].indexOf(v[0]), 1); G.spies[v[2]].push(v[0]);
  }

  // ---------- contrats ----------
  drawKPile() { this.G._drew = 1; const pile = this.G.kpile[this.G.round]; return pile.pop() || null; }
  refillContracts() { const G = this.G, n = this.law('ORF5') ? 4 : 3; while (G.kpub.length < n) { const id = this.drawKPile(); if (!id) break; G.kpub.push(id); } }
  async takePublicContract(p) {
    await this.fx('contract', p, {});
    const G = this.G;
    if (!G.kpub.length) { const id = this.drawKPile(); if (id) G.kpub.push(id); }
    if (!G.kpub.length) return;
    if (this.law('ORF5') && !p.ktr.slice(0, p.slots).some(x => !x)) { this.log(`${p.name} n'a plus d'emplacement libre (Rigueur commerciale).`, p); return; }
    const id = await this.choose(p, { k: 'contract', t: 'Prenez un contrat public', o: G.kpub.map(id => ({ l: CONTRACT_TXT[id] + ' → ' + effLabel(K[id].g), v: id, img: 'img/t/' + id + '.webp' })) });
    if (!this.sim && this.io && this.io.onContract) await this.io.onContract(p, id);
    G.kpub.splice(G.kpub.indexOf(id), 1);
    await this.placeContract(p, id);
    if (this.hasPower(p, 'quantique')) { const id2 = this.drawKPile(); if (id2) await this.placeContract(p, id2); }
  }
  async placeContract(p, id) {
    const free = [];
    for (let i = 0; i < p.slots; i++) if (!p.ktr[i]) free.push(i);
    this.log(`${p.name} prend un contrat (${CONTRACT_TXT[id]}).`, p);
    if (!free.length) {
      if (this.law('ORF5')) return;
      const opts = p.ktr.slice(0, p.slots).map((k, i) => ({ l: 'Remplacer : ' + CONTRACT_TXT[k], v: i, img: 'img/t/' + k + '.webp' }));
      const i = await this.choose(p, { k: 'replaceK', t: 'Plus de place : quel contrat remplacer ?', o: opts });
      p.ktr[i] = id; return;
    }
    const i = await this.choose(p, { k: 'slot', t: 'Sur quel emplacement ?', o: free.map(i => ({ l: 'Emplacement ' + (i + 1) + ' : ' + this.slotLabel(p, i), v: i })) });
    p.ktr[i] = id;
    await this.slotBonus(p, i);
    if (this.hasPower(p, 'duplicateur')) await this.slotBonusAny(p, i);
  }
  slotLabel(p, i) { return i === 2 && p.fl.orf8 ? 'espion ou influence' : effLabel(SLOT_BONUS[i]); }
  async slotBonus(p, i) {
    if (i === 2 && p.fl.orf8) { const v = await this.choose(p, { k: 'pick', t: 'Bonus du 3ᵉ emplacement', o: [{ l: 'Espion', v: 'spy' }, { l: 'Influence au choix', v: 'inf:ANY' }] }); return this.gain(p, v); }
    return this.gain(p, SLOT_BONUS[i]);
  }
  async slotBonusAny(p, except) {
    const opts = []; for (let i = 0; i < p.slots; i++) if (i !== except) opts.push({ l: 'Bonus emplacement ' + (i + 1) + ' : ' + this.slotLabel(p, i), v: i });
    const i = await this.choose(p, { k: 'slotBonus', t: "Choisissez un bonus d'emplacement", o: opts });
    if (i != null) await this.slotBonus(p, i);
  }
  async pick3Contract(p) {
    const ids = []; for (let i = 0; i < 3; i++) { const id = this.drawKPile(); if (id) ids.push(id); }
    if (!ids.length) return;
    const id = await this.choose(p, { k: 'contract', t: 'Gardez un contrat', o: ids.map(id => ({ l: CONTRACT_TXT[id] + ' → ' + effLabel(K[id].g), v: id, img: 'img/t/' + id + '.webp' })) });
    for (const x of ids) if (x !== id) this.G.kpile[this.G.round].unshift(x);
    await this.placeContract(p, id);
  }
  seatsSameMax(p) { return Math.max(0, ...this.regions().map(r => this.seatsIn(p, r))); }
  condVal(p, q) { // valeur actuelle vs requise
    const G = this.G;
    switch (q.t) {
      case 'seatIn': return [this.seatsIn(p, this.regionOf(q.f)), 1];
      case 'seatOther': { const own = this.regionOf(q.f); return [this.regions().filter(r => r !== own).reduce((a, r) => a + this.seatsIn(p, r), 0), 1]; }
      case 'cost12': return [this.cardsOf(p).filter(c => c.cost >= 12).length, q.n];
      case 'facCards': return [this.facCards(p, q.f), q.n];
      case 'spies': return [this.spiesOn(p), q.n];
      case 'inf': return [p.inf[q.f], q.n];
      case 'diffFac': return [FACS.filter(f => this.facCards(p, f) > 0).length, q.n];
      case 'inv2e': return [this.cardsOf(p).filter(c => c.kind !== 'F' && c.ether >= 2).length, q.n];
      case 'seatsSame': return [this.seatsSameMax(p), q.n];
      case 'inventions': return [this.inventions(p), q.n];
      case 'condCards': return [this.cardsOf(p).filter(c => c.cond.length).length, q.n];
      case 'spyZoneSeat': { let best = 0; for (const z of ['SCI', 'ORF', 'INS']) { const r = this.regionOf(z); if (this.seatsIn(p, r) >= 1) best = Math.max(best, this.spiesAt(p, z)); } return [best, q.n]; }
      default: return [0, 1];
    }
  }
  payOK(p, q) {
    switch (q.t) {
      case 'pay': return p.gold >= (q.gold || 0) && p.ether >= (q.ether || 0) && p.robot >= (q.robot || 0);
      case 'paySpies': return this.spiesOn(p) >= q.n;
      case 'discPlayed': return this.discPlayedOpts(p, q.what).length >= q.n;
      case 'discBadges': return this.cardsOf(p).reduce((a, c) => a + c.badges.filter(b => ['arme', 'pers', 'cons'].includes(b)).length, 0) >= q.n;
      case 'discSeats': return this.seatsTotal(p) >= q.n;
      case 'discHand': return p.hand.length >= q.n;
    }
    return true;
  }
  contractOK(p, id, slack) {
    const k = K[id];
    if (k.r === 3) return k.q.every(q => this.payOK(p, q));
    const vals = k.q.map(q => this.condVal(p, q));
    const short = vals.map(([v, n]) => Math.max(0, n - v));
    const tot = short.reduce((a, b) => a + b, 0);
    if (!slack) return tot === 0;
    return tot <= 1;
  }
  discPlayedOpts(p, what) {
    return p.played.filter(id => { const c = C[id]; if (what === 'inv') return c.kind !== 'F'; if (what === 'cost12') return c.cost >= 12; if (what === 'cond') return c.cond.length > 0; return true; });
  }
  async discardPlayed(p, id) { p.played.splice(p.played.indexOf(id), 1); this.G.discard.push(id); }
  async payContract(p, q) {
    const G = this.G;
    switch (q.t) {
      case 'pay': p.gold -= q.gold || 0; p.ether -= q.ether || 0; p.robot -= q.robot || 0; return;
      case 'paySpies': for (let i = 0; i < q.n; i++) { const zs = ['SCI', 'ORF', 'INS'].filter(z => this.spiesAt(p, z)); const z = await this.choose(p, { k: 'spyRemove', t: 'Retirez un espion', o: zs.map(z => ({ l: FAC_NAME[z], v: z })) }); G.spies[z].splice(G.spies[z].indexOf(p.i), 1); } return;
      case 'discPlayed': for (let i = 0; i < q.n; i++) { const ids = this.discPlayedOpts(p, q.what); const id = await this.choose(p, { k: 'discPlayed', t: 'Défaussez une carte posée', o: ids.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })) }); await this.discardPlayed(p, id); } return;
      case 'discBadges': { let need = q.n; while (need > 0) { const ids = p.played.filter(id => C[id].badges.some(b => ['arme', 'pers', 'cons'].includes(b))); const id = await this.choose(p, { k: 'discPlayed', t: 'Défaussez une carte posée (badges)', o: ids.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })) }); need -= C[id].badges.filter(b => ['arme', 'pers', 'cons'].includes(b)).length; await this.discardPlayed(p, id); } return; }
      case 'discSeats': for (let i = 0; i < q.n; i++) { const rs = this.regions().filter(r => this.seatsIn(p, r)); const r = await this.choose(p, { k: 'seatRemove', t: 'Défaussez un de vos sièges', o: rs.map(r => ({ l: 'Région ' + this.regionName(r), v: r })) }); this.removeSeat(p, r); } return;
      case 'discHand': for (let i = 0; i < q.n; i++) { const id = await this.choose(p, { k: 'discard1', t: 'Défaussez une carte de votre main', o: p.hand.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })) }); p.hand.splice(p.hand.indexOf(id), 1); G.discard.push(id); } return;
    }
  }
  async validateContract(p, slot, free) {
    const id = p.ktr[slot]; const k = K[id];
    if (!free && k.r === 3) for (const q of k.q) await this.payContract(p, q);
    const vis = !this.sim && this.io && this.io.onKVal && !p.automa;
    const kel = vis ? await this.io.onKVal(p, id, slot) : null; // le contrat part de la zone joueur vers le centre de l'écran
    p.ktr[slot] = null; p.kval.push(id);
    this.log(`${p.name} valide un contrat (${CONTRACT_TXT[id]}).`, p);
    const prevAnim = this.anim; if (vis) this.anim = { zone: 'kv', i: 0, p: p.i, el: kel };
    await this.applyEff(p, k.g); // les gains partent du contrat vers la zone du joueur
    if (this.hasPower(p, 'autoclone')) p.robot++;
    if (this.hasPower(p, 'megadonnees')) p.gold++;
    this.anim = prevAnim;
    if (vis && this.io.onKValEnd) await this.io.onKValEnd(p, id, kel);
  }
  async validateFree(p, slackOnly) {
    const opts = [];
    for (let i = 0; i < p.slots; i++) { const id = p.ktr[i]; if (!id) continue; if (slackOnly && (K[id].r === 3 || !this.contractOK(p, id, true))) continue; opts.push({ l: CONTRACT_TXT[id] + ' → ' + effLabel(K[id].g), v: i, img: 'img/t/' + id + '.webp' }); }
    if (!opts.length) return;
    const i = await this.choose(p, { k: 'validate', t: 'Validez un contrat', o: opts });
    await this.validateContract(p, i, true);
  }

  // ---------- tuiles révolte ----------
  tileCost(p, id, extra) {
    const base = RT[id].cost; let c = base;
    if (p.fl.ins8 && base >= 3) c--;
    if (this.hasPower(p, 'hacker') && base >= 4) c--;
    c -= extra || 0;
    return Math.max(0, c);
  }
  tileAccess(p, id) { return RT[id].cost < 4 || p.fl.tiles4; }
  revoltBudget(p) {
    let b = p.rev;
    if (this.law('INS1')) b += p.robot;
    if (this.law('ORF6')) b += 2 * p.ktr.filter(Boolean).length;
    return b;
  }
  buyableTiles(p, extra) { return this.G.tiles.filter(id => this.tileAccess(p, id) && this.tileCost(p, id, extra) <= this.revoltBudget(p)); }
  async buyTile(p, id, extra) {
    let cost = this.tileCost(p, id, extra);
    const fromRev = Math.min(p.rev, cost); p.rev -= fromRev; cost -= fromRev;
    if (cost > 0 && this.law('INS1')) { const r = Math.min(p.robot, cost); p.robot -= r; cost -= r; }
    while (cost > 0 && this.law('ORF6')) {
      const opts = p.ktr.map((k, i) => k ? { l: 'Défausser ' + CONTRACT_TXT[k], v: i } : null).filter(Boolean);
      if (!opts.length) break;
      const i = await this.choose(p, { k: 'replaceK', t: 'Garantie bancaire : défaussez un contrat (= 2 révolte)', o: opts });
      p.ktr[i] = null; cost -= 2;
    }
    await this.gainTile(p, id, true);
  }
  async gainTile(p, id, bought) {
    const G = this.G;
    G.tiles.splice(G.tiles.indexOf(id), 1);
    p.tiles.push(id);
    this.log(`${p.name} prend une tuile Révolte (${effLabel(RT[id].eff)}).`, p);
    if (p.tiles.length === 3) p.ether++;
    if (bought && this.hasPower(p, 'pile') && RT[id].cost >= 3) p.ether++;
    const vis = !this.sim && this.io && this.io.onTile && !p.automa;
    const tel = vis ? await this.io.onTile(p, id) : null; // la tuile rejoint la zone du joueur…
    const prevAnim = this.anim; if (vis) this.anim = { zone: 'tile', i: 0, p: p.i, el: tel };
    await this.applyEff(p, RT[id].eff); // …puis ses gains en partent
    this.anim = prevAnim;
    if (vis && this.io.onTileEnd) await this.io.onTileEnd(p, id, tel);
  }
  async buyTileOptional(p, extra, txt) {
    const ids = this.buyableTiles(p, extra);
    if (!ids.length) return;
    const v = await this.ask(p, { k: 'tile', t: txt, o: ids.map(id => ({ l: effLabel(RT[id].eff) + ' (coût ' + this.tileCost(p, id, extra) + ')', v: id, img: 'img/t/' + id + '.webp' })), opt: true, none: 'Ne rien acheter' });
    if (v) await this.buyTile(p, v, extra);
  }
  async freeTile(p, max) {
    const ids = this.G.tiles.filter(id => RT[id].cost <= max);
    const id = await this.choose(p, { k: 'tile', t: 'Prenez une tuile Révolte (valeur ≤ ' + max + ')', o: ids.map(id => ({ l: effLabel(RT[id].eff), v: id, img: 'img/t/' + id + '.webp' })) });
    if (id) await this.gainTile(p, id, false);
  }

  // ===================== TOUR DE JEU =====================
  spaceFacs(sp) { return sp.dual || [sp.f]; }
  occupants(k) { return this.G.occ[k] || []; }
  // options d'emplacement pour un joueur : [{k, side, robots}]
  legalPlacements(p) {
    const out = [], sps = this.spaces(), G = this.G;
    for (const k in sps) {
      const sp = sps[k];
      if (p.em < sp.n) continue;
      if (sp.gold && p.gold < sp.gold) continue;
      const occ = this.occupants(k);
      const res = G.reserve[k];
      const sides = sp.dual || [sp.f];
      for (const side of sides) {
        if (sp.inf) { if (k === 'inv_inf' && occ.some(o => o.p === p.i)) continue; out.push({ k, side, robots: 0 }); continue; }
        const mine = occ.some(o => o.p === p.i) || (res != null && res === p.i && false);
        const blockedByRes = res != null && res !== p.i;
        const sideTaken = sp.dual ? occ.some(o => o.side === side) : occ.length > 0;
        if (!occ.length && !blockedByRes) { out.push({ k, side, robots: 0 }); continue; }
        if (mine) continue;
        if (sp.dual && this.hasPower(p, 'reparateur') && occ.length && !sideTaken && !blockedByRes) { out.push({ k, side, robots: 0 }); continue; }
        const rc = (this.law('INS2') && sides.includes('INS')) ? 1 : 3;
        if (p.robot >= rc) out.push({ k, side, robots: rc });
      }
    }
    return out;
  }
  async boardAction(p, mv) {
    const G = this.G, sp = this.spaces()[mv.k];
    p.robot -= mv.robots || 0;
    p.em -= sp.n;
    if (sp.gold) { if (!this.sim && this.io && this.io.onPay && !p.automa) await this.io.onPay(p, { g: sp.gold, e: 0, robots: 0 }); p.gold -= sp.gold; }
    if (!G.occ[mv.k]) G.occ[mv.k] = [];
    G.occ[mv.k].push({ p: p.i, n: sp.n, side: mv.side });
    const f = mv.side;
    this.log(`${p.name} place ${sp.n} émissaire${sp.n > 1 ? 's' : ''} chez les ${FAC_NAME[f]}${mv.robots ? ' (avec ' + mv.robots + ' robots)' : ''}.`, p);
    if (G.reserve[mv.k] === p.i) { p.gold++; delete G.reserve[mv.k]; }
    // animation de pose des émissaires, puis chaque effet s'anime l'un après l'autre
    const prevAnim = this.anim;
    if (!this.sim && this.io && this.io.onPlace) await this.io.onPlace(p, mv.k);
    if (!this.sim && this.io) this.anim = { zone: 'space', space: mv.k, i: 0, p: p.i };
    // pouvoirs à la pose d'émissaire
    if (this.law('INV13')) { const z = f === 'INV' ? null : f; if (z && this.spiesAt(p, z)) this.drawDeck(p); }
    if (this.hasPower(p, 'psycho')) await SPECIALS._psycho(this, p);
    // effets
    let eff = sp.e;
    if (sp.dual) await this.placeSeat(p, f);
    else await this.applyEff(p, eff);
    this.anim = prevAnim;
    // jouer une carte
    if (!p.automa) {
      const ids = this.playableAfter(p, f, sp);
      if (ids.length) {
        const v = await this.ask(p, { k: 'card', t: 'Jouer une carte ' + (sp.pI ? '(Invention de n’importe quelle couleur)' : FAC_NAME[f]) + ' ?', o: ids.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })), opt: true, none: 'Ne pas jouer de carte' });
        if (v) await this.playCard(p, v, 0);
      }
    }
  }
  personalOptions(p) {
    const out = [];
    for (const id of this.buyableTiles(p, 0)) out.push({ t: 'tile', id, l: 'Acheter la tuile ' + effLabel(RT[id].eff) + ' (' + this.tileCost(p, id, 0) + ' révolte)' });
    for (let i = 0; i < p.slots; i++) if (p.ktr[i] && this.contractOK(p, p.ktr[i], false)) out.push({ t: 'val', i, l: 'Valider : ' + CONTRACT_TXT[p.ktr[i]] });
    return out;
  }
  freeActions(p) {
    const out = [];
    if (this.hasPower(p, 'recycleur') && !p.once.recycleur && p.robot >= 2) out.push({ t: 'free', w: 'recycleur', l: 'Recycleur P12 : 2 robots → 1 influence' });
    if (this.hasPower(p, 'comptableRob') && !p.once.comptable) { const c = p.secLv >= 2 ? 2 : 3; if (p.hand.length + p.robot >= c && this.G.kpub.length) out.push({ t: 'free', w: 'comptable', l: 'Comptable robotique : ' + c + ' cartes/robots → 1 contrat' }); }
    if (this.law('SCI10') && !p.once.sci10 && p.hand.length) out.push({ t: 'free', w: 'sci10', l: 'Expérimentation permanente : défausser 1 carte pour piocher' });
    return out;
  }
  async doFree(p, w) {
    if (w === 'recycleur') { p.once.recycleur = 1; p.robot -= 2; await this.infAny(p, 'ANY'); }
    if (w === 'comptable') {
      p.once.comptable = 1; let c = p.secLv >= 2 ? 2 : 3;
      while (c > 0) {
        const opts = []; if (p.robot) opts.push({ l: 'Dépenser 1 robot', v: '_r' });
        for (const id of p.hand) opts.push({ l: 'Défausser ' + C[id].name, v: id, img: 'img/c/' + cardImg(id) });
        const v = await this.choose(p, { k: 'discard1', t: 'Comptable robotique (' + c + ' restant)', o: opts });
        if (v === '_r') p.robot--; else { p.hand.splice(p.hand.indexOf(v), 1); this.G.discard.push(v); }
        c--;
      }
      await this.takePublicContract(p);
    }
    if (w === 'sci10') {
      p.once.sci10 = 1;
      const id = await this.choose(p, { k: 'discard1', t: 'Défaussez une carte', o: p.hand.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })) });
      p.hand.splice(p.hand.indexOf(id), 1); this.G.discard.push(id);
      const invs = this.G.river.filter(x => C[x].kind === 'I');
      const opts = [{ l: 'Piocher au hasard', v: '_d' }].concat(invs.map(x => ({ l: C[x].name, v: x, img: 'img/c/' + x + '.webp' })));
      const v = await this.choose(p, { k: 'river', t: 'Expérimentation permanente', o: opts });
      if (v === '_d') this.drawDeck(p); else { this.G.river.splice(this.G.river.indexOf(v), 1); p.hand.push(v); }
    }
  }
  async playerTurn(p) {
    if (p.ai || this.sim || !this.io) return this.playerTurn2(p);
    if (this.net) { // en ligne : le retour arrière efface les coups du tour dans la base, puis chacun rejoue la partie
      this.G._drew = 0; this.undoSnap = { p: p.i, logLen: this.G.log.length, netIdx: null };
      await this.playerTurn2(p); this.undoSnap = null; return;
    }
    for (;;) {
      this.G._drew = 0; this.undoSnap = { p: p.i, G: structuredClone(this.G), logLen: this.G.log.length };
      try { await this.playerTurn2(p); this.undoSnap = null; return; }
      catch (err) {
        if (!(err instanceof UndoTurn)) throw err;
        this.restoreSnap(this.undoSnap.G); this.anim = null;
        this.log(`${p.name} reprend son tour.`, p);
        if (this.io.onUndo) await this.io.onUndo(p);
      }
    }
  }
  async playerTurn2(p) {
    p.once = {};
    for (let guard = 0; guard < 20; guard++) {
      const mv = await this.ask(p, { k: 'turn', t: 'À vous de jouer', p: p.i });
      if (!mv || mv.t === 'pass') { p.passed = true; this.log(`${p.name} passe.`, p); return; }
      if (mv.t === 'free') { await this.doFree(p, mv.w); continue; }
      if (mv.t === 'sell') { await this.sellCards(p, mv.ids || []); continue; }
      if (mv.t === 'board') { await this.boardAction(p, mv); return; }
      if (mv.t === 'pers') {
        await this.doPersonal(p, mv.a);
        const more = this.personalOptions(p);
        if (more.length) {
          const v = await this.ask(p, { k: 'pers2', t: 'Seconde action personnelle ?', o: more.map(a => ({ l: a.l, v: a, img: a.t === 'tile' ? 'img/t/' + a.id + '.webp' : 'img/t/' + p.ktr[a.i] + '.webp' })), opt: true, none: 'Terminer le tour' });
          if (v) await this.doPersonal(p, v);
        }
        return;
      }
    }
  }
  async sellCards(p, ids) { // défausser des cartes de sa main : 1 or chacune
    ids = ids.filter(id => p.hand.includes(id));
    if (!ids.length) return;
    if (!this.sim && this.io && this.io.onSell) await this.io.onSell(p, ids);
    for (const id of ids) { p.hand.splice(p.hand.indexOf(id), 1); this.G.discard.push(id); }
    p.gold += ids.length;
    this.log(`${p.name} défausse ${ids.length} carte${ids.length > 1 ? 's' : ''} pour ${ids.length} or.`, p);
    if (!this.sim && this.io && this.io.onSellEnd) await this.io.onSellEnd(p, ids);
  }
  async doPersonal(p, a) {
    if (a.t === 'tile') await this.buyTile(p, a.id, 0);
    if (a.t === 'val') await this.validateContract(p, a.i, false);
  }

  // ---------- AUTOMA ----------
  async automaTurn(a) {
    const G = this.G;
    if (!G.automaDeck || !G.automaDeck.length) G.automaDeck = shuffle(G, Object.keys(AUTOMA));
    const sps = this.spaces();
    for (let tries = 0; tries < 20; tries++) {
      if (!G.automaDeck.length) G.automaDeck = shuffle(G, Object.keys(AUTOMA));
      const cid = G.automaDeck.pop();
      const card = AUTOMA[cid];
      G.automaLast = cid;
      let k = G.round === 3 && card.sp3 ? card.sp3 : card.sp;
      if (!sps[k]) continue;
      let side = card.side || sps[k].f;
      let act = card.act;
      const free = kk => !this.occupants(kk).length && G.reserve[kk] == null;
      let target = null;
      if (free(k) && a.em >= sps[k].n) target = k;
      else {
        // autre case libre de la même faction avec le même nombre d'émissaires
        const alt = Object.keys(sps).find(kk => kk !== k && free(kk) && !sps[kk].inf && this.spaceFacs(sps[kk]).includes(card.f) && sps[kk].n === sps[k].n && a.em >= sps[kk].n);
        if (alt) { target = alt; act = ''; }
        else {
          const ones = Object.keys(sps).filter(kk => free(kk) && sps[kk].n === 1 && !sps[kk].inf).sort((x, y) => sps[y].bb[1] - sps[x].bb[1]);
          if (ones.length && a.em >= 1) { target = ones[0]; act = ''; side = sps[target].f; }
        }
      }
      if (!target) { if (a.em <= 0) break; continue; }
      const sp = sps[target];
      if (sp.dual && !card.side) side = sp.dual[0];
      a.em -= sp.n;
      if (!G.occ[target]) G.occ[target] = [];
      G.occ[target].push({ p: a.i, n: sp.n, side });
      this.log(`L'Automa place ${sp.n} émissaire${sp.n > 1 ? 's' : ''} chez les ${FAC_NAME[side]}.`, a);
      if (act) await this.automaAct(a, act);
      return;
    }
    a.passed = true; this.log("L'Automa passe.", a);
  }
  async automaAct(a, act) {
    const G = this.G;
    if (act.startsWith('seat:')) return this.placeSeat(a, act.slice(5));
    if (act === 'seatFirst' || act === 'seatFirstINV') {
      const order = G.round < 3 ? ['INS', 'ORF', 'SCI'] : ['L', 'R'];
      for (const r of order) {
        if (this.seatsIn(a, r)) continue;
        const f = act === 'seatFirstINV' ? 'INV' : (G.round < 3 ? r : (r === 'L' ? 'INS' : 'ORF'));
        if (this.freeSlots(r, f).length) { const s = this.freeSlots(r, f)[0].s; s.o = a.i; s.sf = f; this.log(`L'Automa pose un siège (région ${this.regionName(r)}).`, a); return; }
      }
      return;
    }
    if (act.startsWith('spy:')) { const z = act.slice(4); if (this.spiesOn(a) < 2) G.spies[z].push(a.i); else { for (const zz in G.spies) { const i = G.spies[zz].indexOf(a.i); if (i >= 0 && zz !== z) { G.spies[zz].splice(i, 1); G.spies[z].push(a.i); break; } } } this.log(`L'Automa place un espion chez les ${FAC_NAME[z]}.`, a); return; }
    if (act === 'refresh') return this.refreshRiver();
    if (act === 'discK1' || act === 'discK2') { const n = act === 'discK1' ? 1 : 2; for (let i = 0; i < n && G.kpub.length; i++) G.kpub.shift(); this.log(`L'Automa défausse ${n} contrat${n > 1 ? 's' : ''} public${n > 1 ? 's' : ''}.`, a); }
  }

  // ===================== PHASES =====================
  turnOrder() {
    const G = this.G;
    if (G.automa) { const h = [G.first, 1 - G.first]; const a = 2; if (G.round === 1) return [h[0], h[1], a]; if (G.round === 2) return [h[0], a, h[1]]; return [a, h[0], h[1]]; }
    const o = []; for (let i = 0; i < G.n; i++) o.push((G.first + i) % G.n); return o;
  }
  async phaseActions(from) {
    const G = this.G;
    if (from == null) { G.order = this.turnOrder(); for (const p of this.P) { p.passed = false; p.em = 7; } }
    let idx = from || 0, guard = 0;
    while (this.P.some(p => !p.passed) && guard++ < 1000) {
      const p = this.P[G.order[idx % G.order.length]];
      if (!p.passed) { G.rs.act = idx; this.save(); } // point de sauvegarde : début de chaque tour
      idx++;
      if (p.passed) continue;
      G.cur = p.i;
      if (this.io && this.io.onTurn && !this.sim) await this.io.onTurn(p);
      if (p.automa) { if (p.em <= 0) { p.passed = true; continue; } await this.automaTurn(p); }
      else await this.playerTurn(p);
      this.refillRiver(); this.refillContracts();
      if (this.io && this.io.refresh && !this.sim) this.io.refresh();
    }
    G.cur = null;
  }
  domPoints(q, f) {
    const G = this.G; let pts = 0, spies = 0;
    const sps = this.spaces();
    for (const k in G.occ) for (const o of G.occ[k]) if (o.p === q.i) { const sp = sps[k]; if (!sp) continue; const ff = sp.dual ? o.side : sp.f; if (ff === f) pts += o.n; }
    if (G.spies[f]) { spies = this.spiesAt(q, f); pts += spies; if (this.law('INV14') && spies >= 2) pts += Math.floor(spies / 2); }
    return { pts, spies };
  }
  domDetail(q, f) { // pour l'affichage : émissaires et espions comptés séparément
    const G = this.G, sps = this.spaces(); let em = 0;
    for (const k in G.occ) for (const o of G.occ[k]) if (o.p === q.i) { const sp = sps[k]; if (!sp) continue; if ((sp.dual ? o.side : sp.f) === f) em += o.n; }
    const d = this.domPoints(q, f); return { em, spies: d.spies, pts: d.pts };
  }
  rank(list) { // list [{p, v, tb}] -> [{p, rank}] ; égalité = même rang, rang suivant non sauté
    const s = list.filter(x => x.v > 0).sort((a, b) => b.v - a.v || (b.tb || 0) - (a.tb || 0));
    const out = []; let rank = 0, prev = null;
    for (const x of s) { const key = x.v + ':' + (x.tb || 0); if (key !== prev) { rank++; prev = key; } out.push({ p: x.p, rank }); }
    return out;
  }
  async phaseDomination() {
    const G = this.G;
    for (const f of FACS) {
      const list = this.P.map(q => { const d = this.domPoints(q, f); return { p: q, v: d.pts, tb: d.spies }; });
      const r = this.rank(list);
      const order = G.order.map(i => this.P[i]);
      const firsts = r.filter(x => x.rank === 1).map(x => x.p).sort((a, b) => order.indexOf(a) - order.indexOf(b));
      const seconds = r.filter(x => x.rank === 2).map(x => x.p);
      if (firsts.length) this.log(`Domination ${FAC_NAME[f]} : ${firsts.map(x => x.name).join(', ')} 1er${seconds.length ? ' ; ' + seconds.map(x => x.name).join(', ') + ' 2e' : ''}.`);
      const prevAnim = this.anim, vis = !this.sim && this.io && this.io.onDom;
      if (vis) { await this.io.onDom(f, list.map(x => ({ p: x.p, v: x.v, rank: (r.find(y => y.p === x.p) || {}).rank || 0 }))); this.anim = { zone: 'dom', f, i: 0 }; }
      for (const q of firsts) {
        if (q.automa) {
          if (f === 'INV') {
            if (G.round < 3) { let reg = null; for (let t = 0; t < 30 && !reg; t++) { if (!G.automaDeck || !G.automaDeck.length) G.automaDeck = shuffle(G, Object.keys(AUTOMA)); const c = AUTOMA[G.automaDeck.pop()]; if (c.f !== 'INV' && this.freeSlots(c.f, 'INV').length) reg = c.f; } if (reg) await this.placeSeat(q, 'INV', { region: reg }); }
            else await this.placeSeat(q, 'INV');
          } else await this.placeSeat(q, f);
          continue;
        }
        await this.placeSeat(q, f);
        if (G.round === 3) { q.vp += 1; await this.fx('res', q, { r: 'vp', k: 1 }); }
      }
      for (const q of seconds) if (!q.automa) await this.infUp(q, f, 1);
      if (vis) { this.anim = prevAnim; await this.io.onZoneEnd(); }
    }
  }
  async phaseLoi() {
    const G = this.G;
    const cnt = ['SCI', 'ORF', 'INS'].map(r => ({ r, n: G.asm[r].filter(s => s.o !== null).length }));
    const mx = Math.max(...cnt.map(x => x.n));
    const top = cnt.filter(x => x.n === mx);
    const f = top.length > 1 ? 'INV' : top[0].r;
    const id = G.lawDeck[f].pop();
    G.nextLaw = id; G.lawHist.push(id);
    this.log(`Nouvelle loi (${FAC_NAME[f]}) : « ${LAWS[id].name} » — active à la manche suivante.`);
    if (!this.sim && this.io && this.io.onLaw) await this.io.onLaw(id);
  }
  async phaseSoutien() {
    const G = this.G;
    const pts = G.round === 1 ? [1, 0] : G.round === 2 ? [2, 1] : [3, 1];
    const regs = G.round < 3 ? ['SCI', 'ORF', 'INS'] : ['L', 'R'];
    for (const r of regs) {
      const list = this.P.map(q => ({ p: q, v: this.seatsIn(q, r) }));
      const rk = this.rank(list);
      const prevAnim = this.anim, vis = !this.sim && this.io && this.io.onSupport;
      if (vis) { await this.io.onSupport(r, list.map(x => { const k = rk.find(y => y.p === x.p); return { p: x.p, v: x.v, rank: k ? k.rank : 0, pts: k ? (pts[k.rank - 1] || 0) : 0 }; })); this.anim = { zone: 'reg', r, i: 0 }; }
      for (const x of rk) {
        const v = pts[x.rank - 1] || 0;
        if (!v) continue;
        if (!x.p.automa) { x.p.vp += v; await this.fx('res', x.p, { r: 'vp', k: v }); }
        this.log(`Soutien ${this.regionName(r)} : ${x.p.name} ${x.rank}er/e → ${v} PV${x.p.automa ? ' (Automa : 0)' : ''}.`, x.p);
        const rem = Math.ceil(this.seatsIn(x.p, r) / 2);
        for (let i = 0; i < rem; i++) this.removeSeat(x.p, r);
      }
      if (vis) { this.anim = prevAnim; await this.io.onZoneEnd(); }
    }
  }
  majValue(q, m) {
    switch (m) {
      case 'M1': return this.inventions(q);
      case 'M2': return this.cardsOf(q).filter(c => c.cost >= 12).length;
      case 'M3': return this.badgeCountJ(q, 'cons');
      case 'M4': return this.badgeCount(q, 'arme') + this.badgeCount(q, 'pers') + (this.hasJoker(q) ? 1 : 0);
      case 'M5': return this.cardsOf(q).filter(c => c.cond.length).length;
      case 'M6': return q.inf.ORF; case 'M7': return q.inf.SCI; case 'M8': return q.inf.INV; case 'M9': return q.inf.INS;
      case 'M10': return this.badgeCount(q, 'ORF') + this.badgeCount(q, 'INS') + (this.hasJoker(q) ? 1 : 0);
      case 'M11': return this.badgeCount(q, 'SCI') + this.badgeCount(q, 'INV') + (this.hasJoker(q) ? 1 : 0);
      case 'M12': return q.inc;
      case 'M13': return Math.min(...FACS.map(f => q.inf[f]));
      case 'M14': return Math.max(...FACS.map(f => this.facCards(q, f)));
      case 'PERM': { const s = this.permSide(); const t = q.tiles.length, k = q.kval.length; return s === 'L' ? t : s === 'R' ? k : t + k; }
    }
    return 0;
  }
  permSide() { const G = this.G; if (G.round < 3) return 'X'; const l = G.asm.L.filter(s => s.o !== null).length, r = G.asm.R.filter(s => s.o !== null).length; return l > r ? 'L' : r > l ? 'R' : 'X'; }
  async phaseMajorite() {
    const G = this.G;
    const ms = G.round === 2 ? G.maj2 : G.maj3.concat(['PERM']);
    const hs = this.humans();
    for (const m of ms) {
      const list = hs.map(q => ({ p: q, v: this.majValue(q, m) }));
      const rk = this.rank(list);
      const prevAnim = this.anim, vis = !this.sim && this.io && this.io.onMaj;
      if (vis) { await this.io.onMaj(m); this.anim = { zone: 'maj', m, i: 0 }; }
      for (const x of rk) {
        let v = x.rank === 1 ? 3 : x.rank === 2 ? 1 : 0;
        if (G.automa) { const th = m === 'PERM' ? 5 : MAJ[m].t2[G.round === 2 ? 0 : 1]; if (this.majValue(x.p, m) < th) v = 0; }
        if (v) { this.log(`Majorité « ${m === 'PERM' ? 'tuile permanente' : MAJ[m].txt} » : ${x.p.name} +${v} PV.`, x.p); for (let i = 0; i < v; i++) { x.p.vp++; await this.fx('res', x.p, { r: 'vp', k: 1 }); } }
      }
      if (vis) this.anim = prevAnim;
    }
  }
  async phaseRevenus() {
    const G = this.G;
    if (this.law('ORF5')) for (const p of this.humans()) { const n = p.ktr.filter(Boolean).length; if (n) { p.vp -= n; this.log(`${p.name} perd ${n} PV (contrats non validés).`, p); } }
    for (const p of this.humans()) {
      const v = this.incomeVal(p); p.gold += v;
      this.log(`${p.name} perçoit ${v} or.`, p);
      if (this.hasPower(p, 'cape')) { const a = this.badgeCount(p, 'arme'); if (a) p.rev = Math.min(6, p.rev + (a >= 2 ? 2 : 1)); }
      if (this.hasPower(p, 'monnaie')) { const k = Math.floor(this.facCards(p, 'INV') / 2); for (let i = 0; i < k; i++) await this.infAny(p, 'ANY'); }
      if (this.hasPower(p, 'sentinels')) await this.searchBadge(p);
      if (this.hasPower(p, 'serveurs')) p.gold += this.facCards(p, 'ORF');
      if (this.hasPower(p, 'dupMonnaie')) { const a = this.badgeCount(p, 'pers'); if (a) p.gold += a >= 2 ? 4 : 2; }
      if (this.hasPower(p, 'ia')) p.gold += p.kval.length;
      if (this.hasPower(p, 'exo')) { const a = this.badgeCount(p, 'cons'); if (a) p.gold += a >= 2 ? 5 : 2; }
      if (this.hasPower(p, 'clone')) { const k = Math.floor(this.facCards(p, 'SCI') / 2); p.robot += k; for (let i = 0; i < k; i++) this.drawDeck(p); }
      if (this.hasPower(p, 'incubateur')) p.ether += Math.floor(this.facCards(p, 'INS') / 2);
      if (this.hasPower(p, 'retro')) { const k = Math.floor(p.tiles.length / 2); for (let i = 0; i < k; i++) this.drawDeck(p); }
    }
    // maintenance
    G.occ = {}; G.spies = { SCI: [], ORF: [], INS: [] }; G.reserve = {};
    for (const p of this.P) { p.spTemp = 0; }
    G.kpub = [];
    G.first = G.automa ? 1 - G.first : (G.first + 1) % G.n;
  }
  async phaseRevolte() {
    const G = this.G;
    this.log('Révolte ! Tous les sièges sont retirés, la cité change de visage.');
    const vis = !this.sim && this.io && this.io.onRevolt;
    if (vis) await this.io.onRevolt(); // flammes : les sièges disparaissent
    G.asm = { L: BOARD.seats.III.L.map(s => ({ c: 'L', o: null, x: s[0], y: s[1], a: s[3] || 0 })), R: BOARD.seats.III.R.map(s => ({ c: 'R', o: null, x: s[0], y: s[1], a: s[3] || 0 })) };
    G.tiles = G.tiles3.slice();
    G.revolted = true; // le plateau de révolte s'affiche dès maintenant
    if (vis && this.io.onRevoltEnd) await this.io.onRevoltEnd(); // fondu vers le nouveau plateau
  }

  async run() {
    const G = this.G;
    if (G.phase === 'setup') {
      this.refillContracts(); // contrats visibles dès le choix de la main de départ
      for (const p of this.humans()) {
        for (let i = 0; i < 8; i++) this.drawDeck(p);
        const keep = await this.ask(p, { k: 'keep4', t: 'Choisissez 4 cartes à garder', o: p.hand.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + id + '.webp' })), multi: 4 });
        const disc = p.hand.filter(id => !keep.includes(id));
        p.hand = keep.slice(); G.discard.push(...disc);
      }
      G.phase = 'start';
    }
    let rs = G.rs || null; // reprise d'une partie sauvegardée : on repart de la phase (et du tour) enregistrés
    for (; G.round <= 3; G.round++) {
      if (!rs) {
        if (G.nextLaw) { G.law = G.nextLaw; G.nextLaw = null; this.log(`Loi en vigueur : « ${LAWS[G.law].name} ».`); }
        this.refillContracts();
      }
      const phs = ROUND_PHASES[G.round];
      for (let pi = 0; pi < phs.length; pi++) {
        const ph = phs[pi];
        if (rs && pi < rs.pi) continue;
        const actFrom = rs && pi === rs.pi && ph === 'actions' && rs.act != null ? rs.act : null;
        rs = null;
        G.phase = ph; G.rs = { pi, act: null };
        if (actFrom == null) this.save();
        if (this.io && this.io.onPhase && !this.sim) await this.io.onPhase(ph);
        this.log(`— Manche ${ROMAN[G.round]} : phase ${PHASE_NAME[ph]} —`);
        const vp0 = this.P.map(q => q.vp);
        if (ph === 'actions') await this.phaseActions(actFrom);
        if (ph === 'domination') await this.phaseDomination();
        if (ph === 'loi') await this.phaseLoi();
        if (ph === 'soutien') await this.phaseSoutien();
        if (ph === 'majorite') await this.phaseMajorite();
        if (ph === 'revenus') await this.phaseRevenus();
        if (ph === 'revolte') await this.phaseRevolte();
        G.vpSrc = G.vpSrc || {}; this.P.forEach((q, i) => { const d = q.vp - vp0[i]; if (d) { const o = G.vpSrc[i] = G.vpSrc[i] || {}; o[ph] = (o[ph] || 0) + d; } });
        if (this.io && this.io.refresh && !this.sim) this.io.refresh();
      }
      if (G.round === 3) break;
      G.rs = null;
    }
    if (this.law('ORF5')) for (const p of this.humans()) { const n = p.ktr.filter(Boolean).length; p.vp -= n; }
    G.over = true; G.phase = 'fin';
    G.result = this.finalRanking();
    this.log('Fin de la partie !');
    if (this.io && this.io.onEnd && !this.sim) this.io.onEnd(G.result);
    return G.result;
  }
  finalRanking() {
    const side = this.permSide();
    const tb = q => side === 'L' ? q.tiles.length : side === 'R' ? q.kval.length : q.tiles.length + q.kval.length;
    return this.humans().slice().sort((a, b) => b.vp - a.vp || tb(b) - tb(a)).map(q => ({ i: q.i, name: q.name, vp: q.vp, tb: tb(q) }));
  }
}

function cardImg(id) { return id[0] === 'S' ? id + 'a.webp' : id + '.webp'; }
const EFF_LBL = { inc: 'revenu', vp: 'PV', gold: 'or', ether: 'éther', robot: 'robot', rev: 'révolte', draw: 'carte(s) de la pioche', drawR: 'carte(s) rivière/pioche' };
function effLabel(s) {
  return parseEff(s).map(t => {
    let m;
    if ((m = t.match(/^(inc|vp|gold|ether|robot|rev|draw|drawR)(\d+)$/))) return '+' + m[2] + ' ' + EFF_LBL[m[1]];
    if (t.startsWith('inf:')) { const f = t.slice(4); return '+1 influence ' + (f === 'ANY' ? 'au choix' : f === 'ANY3' ? '(Ins./Sci./Orf.)' : FAC_NAME[f]); }
    if (t.startsWith('seat:')) { const f = t.slice(5); return 'siège ' + (f === 'ANY' ? 'au choix' : FAC_NAME[f]); }
    if (t.includes('|')) return t.split('|').map(effLabel).join(' ou ');
    return { spy: 'espion', contract: 'contrat', contractTop: 'contrat de la pioche', validate: 'valider un contrat', search: 'chercher un badge', searchInv: 'prendre une invention', refresh: 'renouveler la rivière', pick3contract: '3 contrats, en garder 1', slotbonus: "bonus d'emplacement", playDisc2: 'jouer une carte avec -2 or' }[t] || t;
  }).join(', ');
}

// ===================== EFFETS SPÉCIAUX =====================
const SPECIALS = {
  async monopole(e, p) { for (const r of e.regions()) if (e.seatsIn(p, r)) await e.infAny(p, 'ANY'); },
  async bribe(e, p) { await e.validateFree(p, true); },
  async mostINS(e, p) { await mostBadge(e, p, 'INS'); }, async mostORF(e, p) { await mostBadge(e, p, 'ORF'); },
  async mostSCI(e, p) { await mostBadge(e, p, 'SCI'); }, async mostINV(e, p) { await mostBadge(e, p, 'INV'); },
  async copyTile34(e, p) { await copyTile(e, p, [3, 4]); }, async copyTile3(e, p) { await copyTile(e, p, [3]); },
  async peuple(e, p) {
    for (const f of FACS) { const n = e.domPoints(p, f).pts - (e.G.spies[f] ? e.spiesAt(p, f) : 0); if (n >= 3) await e.infUp(p, f, 2); else if (n >= 2) await e.infUp(p, f, 1); }
  },
  async incPerCons(e, p) { await e.incUp(p, e.badgeCount(p, 'cons')); },
  async revPerMoreTiles(e, p) { p.rev = Math.min(6, p.rev + e.opp(p).filter(q => !q.automa && q.tiles.length > p.tiles.length).length); },
  async brigade(e, p) { if (p.inf.INS < 1) return; await e.infDown(p, 'INS'); await e.infUp(p, 'ORF', 2); },
  async copyInvFlash1(e, p) {
    const ids = p.played.filter(id => C[id].kind !== 'F');
    const id = await e.choose(p, { k: 'pick', t: 'Copiez le flash (manche I) d’une de vos inventions', o: ids.map(id => ({ l: C[id].name + ' : ' + effLabel(C[id].fr[0]), v: id, img: 'img/c/' + cardImg(id) })) });
    if (id) await e.applyEff(p, C[id].fr[0]);
  },
  async copyBoostOwn(e, p, ctx) { await copyBoost(e, p, p.played.filter(id => C[id].boost && id !== ctx.card)); },
  async copyBoost2(e, p, ctx) { await copyBoost(e, p, uniq(e.G.playedBoosts.filter(id => C[id].boost.e === 2 && id !== ctx.card))); },
  async copyBoost1(e, p, ctx) { await copyBoost(e, p, uniq(e.G.playedBoosts.filter(id => C[id].boost.e === 1 && id !== ctx.card))); },
  async vander(e, p) { const a = e.badgeCount(p, 'arme'); if (a) p.ether += a >= 2 ? 2 : 1; },
  async leastTilesContract(e, p) { const m = Math.min(...e.humans().map(q => q.tiles.length)); if (p.tiles.length === m) await e.takePublicContract(p); },
  async comptable(e, p) {
    const ids = e.G.tiles.filter(id => RT[id].cost <= 2).slice();
    if (!ids.length) return;
    const pick = []; for (let i = 0; i < 2 && ids.length; i++) { const id = await e.choose(p, { k: 'tile', t: 'Comptable familial : prenez une tuile (≤ 2)', o: ids.filter(x => !pick.includes(x)).map(id => ({ l: effLabel(RT[id].eff), v: id, img: 'img/t/' + id + '.webp' })) }); if (!id) break; pick.push(id); ids.splice(ids.indexOf(id), 1); }
    const keep = await e.choose(p, { k: 'tile', t: 'Résolvez-en une (l’autre est retirée du jeu)', o: pick.map(id => ({ l: effLabel(RT[id].eff), v: id, img: 'img/t/' + id + '.webp' })) });
    for (const id of pick) if (id !== keep) e.G.tiles.splice(e.G.tiles.indexOf(id), 1);
    await e.gainTile(p, keep, false);
  },
  async reco(e, p) {
    const f = await e.choose(p, { k: 'spyZone', t: 'Reconnaissance : choisissez une faction', o: ['SCI', 'ORF', 'INS'].map(z => ({ l: FAC_NAME[z], v: z, f: z })) });
    await e.infUp(p, f, 1);
    const wasEmpty = e.G.spies[f].length === 0;
    if (e.spiesOn(p) < e.spMax(p)) { e.G.spies[f].push(p.i); } else if (!e.law('INV16')) { const from = ['SCI', 'ORF', 'INS'].find(z => z !== f && e.spiesAt(p, z)); if (from) { e.G.spies[from].splice(e.G.spies[from].indexOf(p.i), 1); e.G.spies[f].push(p.i); } }
    if (e.G.spies[f].includes(p.i)) await e.spyLanded(p, f, wasEmpty, true);
    await e.moveEnemySpy(p, f);
  },
  async recruteurs(e, p) { const a = e.badgeCount(p, 'pers'); if (a) await e.incUp(p, a >= 2 ? 4 : 2); },
  async financer(e, p) { if (p.inf.ORF < 1) return; await e.infDown(p, 'ORF'); await e.infUp(p, 'INS', 2); },
  async propArmee(e, p) { const a = e.badgeCount(p, 'arme'); if (a) await e.discardEnemySeats(p, a >= 2 ? 2 : 1, false); },
  async revPerAheadIncome(e, p) { p.rev = Math.min(6, p.rev + e.opp(p).filter(q => !q.automa && q.inc > p.inc).length); },
  async concurrence(e, p) {
    const t = await e.placeSeat(p, 'ANY'); if (!t) return;
    const opts = [];
    for (const q of e.opp(p)) if (e.seatsIn(q, t.r)) for (const r2 of e.regions()) if (r2 !== t.r && e.freeSlots(r2, '*').length) opts.push({ l: `Siège de ${q.name} → région ${e.regionName(r2)}`, v: [q.i, r2] });
    if (!opts.length) return;
    const v = await e.choose(p, { k: 'enemySeatMove', t: 'Déplacez un siège adverse de cette région', o: opts });
    e.removeSeat(e.P[v[0]], t.r); const s = e.freeSlots(v[1], '*')[0].s; s.o = v[0];
  },
  async mercenaires(e, p) { p.spTemp = Math.max(0, 4 - p.spMax); await e.spyAction(p); await e.spyAction(p); },
  async infORFouINV(e, p) { const f = await e.choose(p, { k: 'inf', t: 'Influence', o: [{ l: 'Orfèvres', v: 'ORF', f: 'ORF' }, { l: 'Invisibles', v: 'INV', f: 'INV' }] }); await e.infUp(p, f, 1); },
  async incPerInv(e, p) { await e.incUp(p, 2 * e.inventions(p)); },
  async volerPlans(e, p) { for (const q of e.opp(p)) if (!q.automa && q.inc > p.inc && q.hand.length) { const i = Math.floor(e.rnd() * q.hand.length); p.hand.push(q.hand.splice(i, 1)[0]); e.log(`${p.name} vole une carte à ${q.name}.`, p); } },
  async travailMeca(e, p) {
    const a = e.badgeCount(p, 'cons'); if (!a) return;
    if (a >= 2) { const v = await e.choose(p, { k: 'pick', t: 'Travail mécanique', o: [{ l: '+1 influence Scientistes + 1 robot', v: 'inf:SCI robot1' }, { l: '1 carte + 1 robot', v: 'drawR1 robot1' }] }); await e.applyEff(p, v); }
    else await e.applyEff(p, 'drawR1 robot1');
  },
  async labos(e, p) { const ids = await e.ask(p, { k: 'discardX', t: 'Défaussez autant de cartes que vous voulez (vous en piocherez autant + 1)', o: p.hand.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })), multi: -1 }); for (const id of ids || []) { p.hand.splice(p.hand.indexOf(id), 1); e.G.discard.push(id); } for (let i = 0; i < (ids || []).length + 1; i++) e.drawDeck(p); },
  async parcExpo(e, p) { const m = Math.min(...e.humans().map(q => q.inc)); if (p.inc === m) p.robot += 3; },
  async robotPerAheadIncome(e, p) { p.robot += e.opp(p).filter(q => !q.automa && q.inc > p.inc).length; },
  async equipes(e, p) { if (e.badgeCount(p, 'cons')) await e.infUp(p, 'SCI', 1); if (e.badgeCount(p, 'pers')) await e.infUp(p, 'INV', 1); if (e.badgeCount(p, 'arme')) await e.infUp(p, 'INS', 1); },
  async reprendre(e, p) {
    const sps = e.spaces();
    const ks = Object.keys(e.G.occ).filter(k => e.G.occ[k].some(o => o.p === p.i && (sps[k].dual ? o.side : sps[k].f) === 'SCI'));
    if (!ks.length) return;
    const k = await e.choose(p, { k: 'pick', t: 'Reprenez un émissaire chez les Scientistes', o: ks.map(k => ({ l: effLabel(sps[k].e || 'seat:SCI'), v: k })) });
    const o = e.G.occ[k].find(o => o.p === p.i);
    o.n--; p.em++; if (o.n <= 0) e.G.occ[k].splice(e.G.occ[k].indexOf(o), 1);
  },
  async revPerSci(e, p) { p.rev = Math.min(6, p.rev + Math.min(4, e.badgeCount(p, 'SCI'))); },
  async envergure(e, p) { const a = e.badgeCount(p, 'cons'); if (a) await e.infUp(p, 'SCI', a >= 2 ? 2 : 1); },
  async metro(e, p) {
    const opts = [];
    for (const z of ['SCI', 'ORF', 'INS']) if (e.spiesAt(p, z)) { const r = e.regionOf(z); for (const q of e.opp(p)) if (e.seatsIn(q, r)) opts.push({ l: `Siège de ${q.name} — région ${e.regionName(r)}`, v: [q.i, r] }); }
    const v = await e.choose(p, { k: 'enemySeat', t: 'Défaussez un siège adverse', o: uniqBy(opts, o => o.v.join()) });
    if (v) e.removeSeat(e.P[v[0]], v[1]);
  },
  async expo(e, p) {
    const ids = p.hand.filter(id => C[id].kind === 'I');
    const id = await e.choose(p, { k: 'pick', t: 'Défaussez une invention de votre main pour son flash', o: ids.map(id => ({ l: C[id].name + ' : ' + effLabel(C[id].fr[e.G.round - 1]), v: id, img: 'img/c/' + id + '.webp' })) });
    if (!id) return; p.hand.splice(p.hand.indexOf(id), 1); e.G.discard.push(id); await e.applyEff(p, C[id].fr[e.G.round - 1]);
  },
  async memorial(e, p) {
    const ids = p.played.filter(id => C[id].kind !== 'F'); const used = [];
    for (let k = 0; k < 2; k++) {
      const opts = []; for (const id of ids) if (!used.includes(id)) for (const r of [0, 1]) opts.push({ l: C[id].name + ' (manche ' + ROMAN[r + 1] + ') : ' + effLabel(C[id].fr[r]), v: [id, r] });
      const v = await e.choose(p, { k: 'pick', t: 'Mémorial : flash d’une de vos inventions', o: opts }); if (!v) return; used.push(v[0]); await e.applyEff(p, C[v[0]].fr[v[1]]);
    }
  },
  async culte(e, p) {
    const t = await e.placeSeat(p, 'ANY'); if (!t) return;
    const others = e.regions().filter(r => r !== t.r && e.seatsIn(p, r));
    if (!others.length || !e.freeSlots(t.r, '*').length) return;
    const r = await e.choose(p, { k: 'pick', t: 'Déplacez un de vos sièges vers cette région', o: others.map(r => ({ l: 'Depuis ' + e.regionName(r), v: r })).concat([]) , opt: true, none: 'Ne pas déplacer' });
    if (!r) return; e.removeSeat(p, r); const s = e.freeSlots(t.r, '*')[0].s; s.o = p.i;
  },
  async menace(e, p) { for (const z of ['SCI', 'ORF', 'INS']) if (e.spiesAt(p, z)) await e.infUp(p, z, 1); },
  async volEther(e, p) { const n = e.spiesOn(p); if (n >= 1) await e.drawRiver(p); if (n >= 2) p.gold += 2; if (n >= 3) p.ether += 1; },
  async drawPerSpy(e, p) { for (let i = 0; i < e.spiesOn(p); i++) e.drawDeck(p); },
  async usine(e, p) {
    const regs = ['SCI', 'ORF', 'INS'].filter(z => e.spiesAt(p, z) >= 2).map(z => e.regionOf(z));
    if (!regs.length) return;
    const r = await e.choose(p, { k: 'pick', t: 'Région du siège', o: uniq(regs).map(r => ({ l: e.regionName(r), v: r })) });
    await e.placeSeat(p, 'ANY', { region: r });
  },
  async guichets(e, p) { const ids = await e.ask(p, { k: 'discardX', t: 'Défaussez X cartes, piochez X cartes (rivière ou pioche)', o: p.hand.map(id => ({ l: C[id].name, v: id, img: 'img/c/' + cardImg(id) })), multi: -1 }); for (const id of ids || []) { p.hand.splice(p.hand.indexOf(id), 1); e.G.discard.push(id); } for (let i = 0; i < (ids || []).length; i++) await e.drawRiver(p); },
  async reserve(e, p) {
    const sps = e.spaces();
    const ks = Object.keys(sps).filter(k => !sps[k].inf && !e.occupants(k).length && e.G.reserve[k] == null);
    const k = await e.choose(p, { k: 'reserve', t: 'Réservez une case Action (1 or dessus)', o: ks.map(k => ({ l: FAC_NAME[sps[k].f || sps[k].dual[0]] + ' : ' + (sps[k].e ? effLabel(sps[k].e) : 'siège'), v: k })) });
    if (k) e.G.reserve[k] = p.i;
  },
  async elsa(e, p) { await e.discardEnemySeats(p, 2, true); },
  async disruption(e, p) { const a = e.badgeCount(p, 'pers'); if (a >= 3) await e.discardEnemySeats(p, 2, false); else if (a >= 1) await e.discardEnemySeats(p, 1, false); },
  async moveEnemySpy(e, p) { await e.moveEnemySpy(p); },
  async twoDiffInf(e, p) { const f1 = await e.choose(p, { k: 'inf', t: 'Première influence', o: FACS.map(f => ({ l: FAC_NAME[f], v: f, f })) }); await e.infUp(p, f1, 1); const f2 = await e.choose(p, { k: 'inf', t: 'Seconde influence (autre faction)', o: FACS.filter(f => f !== f1).map(f => ({ l: FAC_NAME[f], v: f, f })) }); await e.infUp(p, f2, 1); },
  async agentDouble(e, p) {
    const opts = []; for (const z of ['SCI', 'ORF', 'INS']) for (const q of e.opp(p)) if (e.G.spies[z].includes(q.i)) opts.push({ l: `${FAC_NAME[z]} — voler 2 or à ${q.name}`, v: [z, q.i] });
    const v = await e.choose(p, { k: 'pick', t: 'Agent double', o: opts }); if (!v) return;
    const before = e.spiesAt(p, v[0]);
    if (e.spiesOn(p) < e.spMax(p)) e.G.spies[v[0]].push(p.i);
    else if (!e.law('INV16')) { const from = ['SCI', 'ORF', 'INS'].find(z => z !== v[0] && e.spiesAt(p, z)); if (from) { e.G.spies[from].splice(e.G.spies[from].indexOf(p.i), 1); e.G.spies[v[0]].push(p.i); } }
    if (e.spiesAt(p, v[0]) > before) await e.spyLanded(p, v[0], false);
    const q = e.P[v[1]]; const g = Math.min(2, q.gold); q.gold -= g; p.gold += g;
  },
  async _psycho(e, p) {
    const lv2 = p.secLv >= 2;
    const opts = [];
    if (!e.law('INV16')) { if (lv2) opts.push({ l: 'Déplacer gratuitement un espion', v: 'move' }); else if (p.gold >= 1 && e.spiesOn(p)) opts.push({ l: 'Payer 1 or pour déplacer un espion', v: 'move1' }); }
    if (lv2 && p.gold >= 2 && e.spiesOn(p) < e.spMax(p)) opts.push({ l: 'Payer 2 or pour poser un espion', v: 'place' });
    if (!opts.length) return;
    const v = await e.ask(p, { k: 'pick', t: 'Psycho hacking', o: opts, opt: true, none: 'Non' });
    if (!v) return;
    if (v === 'place') { p.gold -= 2; await e.placeSpy(p, false); return; }
    if (v === 'move1') p.gold -= 1;
    const zones = ['SCI', 'ORF', 'INS'], mo = [];
    for (const a of zones) if (e.spiesAt(p, a)) for (const b of zones) if (b !== a) mo.push({ l: `${FAC_NAME[a]} → ${FAC_NAME[b]}`, v: [a, b] });
    const m = await e.choose(p, { k: 'spyMove', t: 'Déplacez un espion', o: mo, opt: true, none: 'Ne pas déplacer' }); if (!m) return;
    if (!e.sim && e.io && e.io.onSpyMove) await e.io.onSpyMove(p.i, m[0], m[1]);
    const wasEmpty = e.G.spies[m[1]].length === 0;
    e.G.spies[m[0]].splice(e.G.spies[m[0]].indexOf(p.i), 1); e.G.spies[m[1]].push(p.i);
    await e.spyLanded(p, m[1], wasEmpty);
  },
};
async function mostBadge(e, p, b) { const mine = e.badgeCount(p, b); if (e.opp(p).every(q => q.automa || e.badgeCount(q, b) <= mine)) await e.placeSeat(p, b); }
async function copyTile(e, p, vals) {
  const ids = e.G.tiles.filter(id => vals.includes(RT[id].cost));
  const id = await e.choose(p, { k: 'tile', t: 'Copiez l’effet d’une tuile Révolte', o: ids.map(id => ({ l: effLabel(RT[id].eff), v: id, img: 'img/t/' + id + '.webp' })) });
  if (id) await e.applyEff(p, RT[id].eff);
}
async function copyBoost(e, p, ids) {
  const id = await e.choose(p, { k: 'pick', t: 'Copiez un boost', o: ids.map(id => ({ l: C[id].name + ' : ' + effLabel(C[id].boost.eff), v: id, img: 'img/c/' + cardImg(id) })) });
  if (id) await e.applyEff(p, C[id].boost.eff, { card: id, boost: true });
}
function uniq(a) { return [...new Set(a)]; }
function uniqBy(a, f) { const s = new Set(); return a.filter(x => { const k = f(x); if (s.has(k)) return false; s.add(k); return true; }); }

if (typeof module !== 'undefined') module.exports = { Engine };
