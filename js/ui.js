// ITHERIA — interface
'use strict';
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let E = null, G = null, ME = 0, SPEED = 700, pending = null, lastSpace = null;
const settings = { n: 3, color: PCOLORS[0].c, name: 'Rémi' };

// ---------- menu ----------
// ---------- sauvegarde locale de la partie contre l'IA (reprise même après avoir quitté l'application) ----------
const SAVE_KEY = 'itheria.save';
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 && s.G && !s.G.over ? s : null; } catch (e) { return null; } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
function resumeBox() {
  const el = $('#mResume'), s = loadSave(); if (!el) return;
  if (!s) { el.innerHTML = ''; return; }
  const me = s.G.players[s.me || 0], d = new Date(s.t);
  el.innerHTML = `<div class="rs"><div><b>Partie en cours</b> — manche ${ROMAN[s.G.round] || s.G.round}, ${s.G.players.filter(q => !q.automa).length} joueurs<br><small>${esc(me.name)} · ${me.vp} PV · sauvegardée le ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small></div><button class="go2" id="mRes">Reprendre</button><button class="del" id="mDel">Supprimer</button></div>`;
  $('#mRes').onclick = () => resumeGame(s);
  $('#mDel').onclick = () => { clearSave(); resumeBox(); };
}
function resumeGame(s) {
  G = s.G; ME = s.me || 0; if (s.speed) SPEED = s.speed;
  E = new Engine(G, io);
  $('#menu').hidden = true; $('#app').hidden = false;
  prevKeys = null; prevHand = null; pending = null;
  render();
  toast('Partie reprise au début du dernier tour joué.');
  E.run().catch(err => { console.error(err); setPrompt(`<div class="t">Erreur : ${esc(err.message)}</div>`); });
}
function initMenu() {
  const cw = $('#mCol');
  cw.innerHTML = PCOLORS.map((c, i) => `<button class="sw${i === 0 ? ' on' : ''}" data-c="${c.c}" title="${c.name}" style="background:${c.c}"></button>`).join('');
  cw.onclick = ev => { const b = ev.target.closest('.sw'); if (!b) return; settings.color = b.dataset.c; cw.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b)); };
  $('#mN').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; settings.n = +b.dataset.n; $('#mN').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#mSpd').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; SPEED = +b.dataset.s; $('#mSpd').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  try { const n = localStorage.getItem('itheria.name'); if (n) $('#mName').value = n; } catch (e) { }
  $('#mGo').onclick = () => start();
  resumeBox();
  $('#mTuto').onclick = () => start({ tuto: 1 });
  $('#mAid').onclick = () => $('#bAid').click();
  $('#mCards').onclick = catalog;
  $('#mRules').onclick = () => modal(`<h2>Les lois</h2><p class="note">Chaque faction a 4 lois. À la fin des manches I et II, la faction qui domine l'Assemblée fait voter une de ses lois, active pendant la manche suivante.</p><div class="lawgrid">${FACS.map(f => Object.keys(LAWS).filter(k => LAWS[k].fac === f).map(k => `<div class="lawc2"><img src="img/c/law_${k}.webp" data-zoom="img/c/law_${k}.webp" alt=""><div>${facLogo(f)}<b>${esc(LAWS[k].name)}</b><br><span class="note">${esc(LAWS[k].txt)}</span></div></div>`).join('')).join('')}</div>`);
}
try { initMenu(); } catch (e) { console.error(e); } // le menu d'abord : une erreur plus loin ne doit pas le bloquer
// catalogue des cartes, filtrable
function catalog() {
  let f = 'all';
  const F = [['all', 'Toutes'], ['INV', FAC_NAME.INV], ['SCI', FAC_NAME.SCI], ['ORF', FAC_NAME.ORF], ['INS', FAC_NAME.INS], ['F', 'Cartes Faction'], ['I', 'Inventions'], ['S', 'Inventions secrètes']];
  const m = modal('<div id="catBody"></div>');
  const draw = () => {
    const ids = Object.keys(C).filter(id => f === 'all' || C[id].kind === f || C[id].fac === f || (C[id].facs || []).includes(f));
    m.querySelector('#catBody').innerHTML = `<h2>Les cartes <small class="note">${ids.length}</small></h2><div class="catf">${F.map(([k, l]) => `<button class="${k === f ? 'on' : ''}" data-cf="${k}">${FACS.includes(k) ? facLogo(k) : ''}${l}</button>`).join('')}</div><div class="catgrid">${ids.map(id => `<img src="img/c/${cardImgId(id)}" data-zoom="img/c/${cardImgId(id)}" loading="lazy" alt="${esc(C[id].name)}" title="${esc(C[id].name)}">`).join('')}</div>`;
    m.querySelectorAll('[data-cf]').forEach(b => b.onclick = () => { f = b.dataset.cf; draw(); });
  };
  draw();
}
const AI_NAMES = ['Ghost', 'Sigfried', 'Viktor', 'Elsa', 'Igor', 'Vander'];
function start(opt) {
  opt = opt && opt.tuto ? opt : {};
  settings.name = ($('#mName').value || 'Vous').trim().slice(0, 16);
  try { localStorage.setItem('itheria.name', settings.name); } catch (e) { }
  const others = PCOLORS.filter(c => c.c !== settings.color);
  const names = AI_NAMES.slice().sort(() => Math.random() - 0.5);
  const players = [{ name: settings.name, color: settings.color, ai: false }];
  for (let i = 1; i < settings.n; i++) players.push({ name: names[i], color: others[i - 1].c, ai: true });
  if (opt.tuto) players.length = 3;
  G = Engine.newGame({ players, seed: opt.tuto ? 20261206 : undefined });
  G.players.forEach(q => { if (q.ai) q.lvl = 'difficile'; });
  G.first = opt.tuto ? 0 : Math.floor(Math.random() * settings.n);
  ME = 0;
  E = new Engine(G, io);
  $('#menu').hidden = true; $('#app').hidden = false;
  render();
  const go = () => E.run().catch(err => { console.error(err); setPrompt(`<div class="t">Erreur : ${esc(err.message)}</div>`); });
  if (opt.tuto) { TUTO = { seen: new Set() }; SPEED = 900; setPrompt('<div class="who">Tutoriel</div><div class="t">Découverte d\u2019Itheria</div>'); coach(TUTO_STEPS.intro).then(go); }
  else go();
}

// ---------- tutoriel : une vraie partie commentée, bulle par bulle ----------
let TUTO = null, lastTurnP = null;
const MYPL = () => `#side .pl[data-p="${ME}"]`;
const TUTO_STEPS = {
  intro: [
    { t: 'Bienvenue à Itheria', x: 'Tu diriges une famille qui veut devenir la plus influente de la cité. Le but : avoir le plus de <b>points de victoire (PV)</b> à la fin de la 3<sup>e</sup> manche.<br><br>Ce tutoriel est une vraie partie contre deux IA. Lis chaque bulle, puis joue : je commenterai chaque nouveauté au moment où elle arrive.' },
    { sel: '#board', t: 'Le plateau', x: 'Quatre factions se partagent la cité : les <b>Invisibles</b> (bleu), les <b>Scientistes</b> (vert), les <b>Orfèvres</b> (jaune) et les <b>Insurgés</b> (rouge). Chacune a ses cases d’action autour du plateau.<br><br>Au centre, l’<b>Assemblée</b> et ses sièges, qui rapportent des PV en fin de manche.' },
    { t: 'Le déroulement d’une manche', x: '1. <b>Actions</b> : à tour de rôle, chacun pose ses 7 émissaires sur les cases du plateau.<br>2. <b>Décomptes</b> : Domination, Loi, Soutien, puis Majorités (manches II et III) et Revenus.<br><br>La partie dure 3 manches. Je t’expliquerai chaque décompte quand il arrivera.' },
    { mob: 1, sel: '#mtabs', t: 'Sur téléphone', x: 'Le jeu est rangé en onglets. <b>Plateau</b> : le plateau, puis ta zone, ta main et les adversaires en faisant défiler. Puis <b>Rivière</b>, <b>Contrats</b>, <b>Tuiles</b> Révolte, <b>Joueurs</b> (les plateaux de chacun) et <b>Objectifs</b> (les majorités). Un onglet qui clignote contient quelque chose à toucher.<br><br>Pince l\u2019écran pour zoomer. Un appui long sur une carte l\u2019agrandit ; sur une case du plateau, il affiche son effet.' },
    { sel: '#majA', t: 'D’où viennent les PV ?', x: 'Surtout de deux sources :<br>• le <b>Soutien</b> : avoir le plus de sièges dans une région de l’Assemblée ;<br>• les <b>Majorités</b> : ces cartes, décomptées en fin de manches II et III (3 PV au 1<sup>er</sup>, 1 PV au 2<sup>e</sup>).<br><br>Survole une carte Majorité pour voir le classement actuel.' },
  ],
  keep4: [
    { sel: '#me', t: 'Ta main de départ', x: 'Tu reçois 8 cartes et tu en gardes 4.<br>• En haut à gauche : le <b>coût en or</b> (tu commences avec 16 or).<br>• En haut à droite : la <b>faction</b> de la carte.<br><br>Une carte ne se joue qu’après une action posée <b>chez sa faction</b>. Garde plutôt des cartes pas trop chères, de deux factions au plus. Survole une carte pour l’agrandir.' },
    { sel: '#kA', t: 'Les contrats publics', x: 'Ces contrats sont des objectifs. Tu pourras en prendre un avec une action, puis le valider quand tu remplis sa condition pour gagner sa récompense. Garde-les en tête en choisissant tes cartes.' },
    { t: 'À toi', x: 'Clique 4 cartes dans ta main, puis clique <b>Valider</b>.' },
  ],
  turn: [
    { sel: MYPL, t: 'Ta zone joueur', x: 'Première ligne : <b>or, éther, robots, révolte</b>. En dessous : émissaires restants, espions disponibles, cartes en main et tuiles Révolte prises.<br><br>En haut à droite : ton <b>revenu</b> (l’or reçu à chaque phase de Revenus) et tes <b>PV</b>.' },
    { sel: '#board', t: 'Poser des émissaires', x: 'Les cases qui brillent sont celles où tu peux jouer. Chacune demande 1 ou 2 émissaires et donne son effet : survole-la pour le lire.<br><br>Une case prise par un adversaire est bloquée, sauf en payant 3 robots. La case bleue « piocher une carte » est ouverte à tous.' },
    { t: 'Puis jouer une carte', x: 'Après une action sur le plateau, tu peux jouer <b>une</b> carte de ta main <b>de la faction de la case</b>, en payant son coût.<br><br>C’est le cœur du jeu : choisis tes cases selon les cartes que tu veux poser.' },
    { sel: '#board', t: 'La domination', x: 'Chaque émissaire compte pour la faction de sa case, chaque espion aussi. Les compteurs dans les coins du plateau montrent qui domine.<br><br>À la fin de la manche, dans chaque faction, le 1<sup>er</sup> pose un <b>siège</b> à l’Assemblée et le 2<sup>e</sup> gagne 1 influence.' },
    { sel: '#board', t: 'Les pistes d’influence', x: 'Autour du plateau, une piste par faction. Tu y montes en posant des sièges, grâce à certaines cases ou cartes. Des bonus jalonnent chaque piste, et les cases <b>3</b> et <b>8</b> débloquent un pouvoir : espions en plus (Invisibles), invention secrète (Scientistes), 3<sup>e</sup> contrat (Orfèvres), tuiles Révolte chères (Insurgés).' },
    { sel: '#tilesA', t: 'Les actions personnelles', x: 'Au lieu de poser des émissaires, tu peux faire jusqu’à deux <b>actions personnelles</b> : acheter une tuile Révolte (avec tes points de révolte) ou valider un contrat rempli. Clique directement la tuile ou le contrat quand il brille.' },
    { sel: '#prompt', t: 'Passer, vendre, annuler', x: 'Quand tu n’as plus rien d’utile à faire, clique <b>Passer</b> : tu ne joues plus de la manche.<br>« Vendre des cartes » rapporte 1 or par carte défaussée.<br>Tu t’es trompé ? « Refaire mon tour » annule tout ton tour.' },
    { t: 'À toi de jouer !', x: 'Commence par une case qui te permet ensuite de poser une de tes cartes. Les IA jouent après toi.' },
  ],
  card: [{ sel: '#me', t: 'Jouer une carte', x: 'Les cartes jouables brillent dans ta main. Clique-en une pour la poser (le coût est payé en or, ou avec des robots si besoin), ou choisis « Ne pas jouer de carte ».<br><br>L’effet <b>Flash</b> s’applique tout de suite et dépend de la manche. Les <b>badges</b> de la carte comptent pour les majorités.' }],
  boost: [{ t: 'Le boost', x: 'Certaines cartes ont un effet <b>Boost</b> en bas : paie l’éther indiqué pour l’ajouter. Clique la zone entourée de jaune sur la carte pour booster, ou refuse.' }],
  seat: [{ sel: '#board', t: 'Poser un siège', x: 'Clique une zone de l’Assemblée en surbrillance. Un siège donne +1 influence chez sa faction et compte pour le Soutien en fin de manche.<br><br>Les sièges Invisibles (bleus) peuvent aller dans n’importe quelle région.' }],
  spyZone: [{ sel: '#board', t: 'Poser un espion', x: 'Clique une zone d’espion en surbrillance (Scientistes, Orfèvres ou Insurgés). Un espion compte 1 point de domination chez cette faction <b>à chaque manche</b>, et départage les égalités.<br><br>Tu en as 2 ; la piste des Invisibles en débloque 2 de plus.' }],
  contract: [{ sel: '#kA', t: 'Prendre un contrat', x: 'Choisis un contrat public. Posé sur un emplacement libre de ton plateau, il te donne tout de suite le bonus de l’emplacement (2 or ou 1 révolte).<br><br>Quand tu remplis sa condition, valide-le avec une action personnelle pour gagner sa récompense.' }],
  tile: [{ sel: '#tilesA', t: 'Les tuiles Révolte', x: 'Une tuile se paie avec tes points de <b>révolte</b> (les poings rouges) et donne tout de suite son bonus. Ta 3<sup>e</sup> tuile rapporte aussi 1 éther. Les tuiles de 4 et plus demandent 3 d’influence chez les Insurgés.' }],
  payW: [{ t: 'Payer', x: 'Choisis comment payer. Les robots remplacent de l’or (1 robot = 1 or sur une carte Faction, 2 or sur une Invention) ou de l’éther (2 robots = 1 éther).' }],
  secret: [{ t: 'L’invention secrète', x: 'Ton influence Scientistes atteint 3 : choisis une invention secrète. Survole-les pour lire leur pouvoir permanent. À 8 d’influence, elle passe au niveau 2.' }],
  turn2: [{ sel: '#majA', t: 'Manche II', x: 'Les deux majorités de la <b>manche 2</b> seront décomptées à la fin de cette manche. Survole-les pour voir où tu en es, et vise-les avec tes cartes.' }],
  turn3: [{ sel: '#board', t: 'Dernière manche', x: 'L’Assemblée n’a plus que deux camps : Invisibles / Insurgés et Scientistes / Orfèvres. Les contrats deviennent des contrats de contrebande, à payer en ressources. Les majorités de la manche 3 et la tuile permanente seront décomptées à la fin : tout se joue maintenant !' }],
};
const TUTO_PHASE = {
  domination: [{ sel: '#board', t: 'Décompte : Domination', x: 'Pour chaque faction, on compte émissaires + espions.<br>• 1<sup>er</sup> : pose un siège chez cette faction (+1 PV en manche III).<br>• 2<sup>e</sup> : +1 influence.<br>En cas d’égalité, le joueur qui a le plus d’espions l’emporte.' }],
  loi: [{ t: 'Décompte : Loi', x: 'La région de l’Assemblée qui compte le plus de sièges fait voter une loi de sa faction (en cas d’égalité : une loi des Invisibles). Elle s’applique pendant toute la manche suivante : tu la retrouves en haut de l’écran.' }],
  soutien: [{ sel: '#board', t: 'Décompte : Soutien', x: 'Dans chaque région, le joueur qui a le plus de sièges marque des PV : 1 PV en manche I ; 2 PV et 1 PV au 2<sup>e</sup> en manche II ; 3 et 1 en manche III.<br><br>Ceux qui marquent retirent ensuite la moitié de leurs sièges dans la région (arrondie au-dessus).' }],
  majorite: [{ sel: '#majA', t: 'Décompte : Majorités', x: 'On compare les joueurs sur chaque carte Majorité de la manche : 3 PV au 1<sup>er</sup>, 1 PV au 2<sup>e</sup>. À la manche 3, la tuile permanente s’ajoute : tuiles Révolte ou contrats validés, selon le camp majoritaire de l’Assemblée.' }],
  revenus: [{ sel: MYPL, t: 'Revenus', x: 'Chacun touche l’or de son revenu et les bonus de ses cartes. Les émissaires et les espions reviennent, de nouveaux contrats arrivent, et la loi votée entre en vigueur.' }],
  revolte: [{ sel: '#board', t: 'Révolte !', x: 'La cité se soulève : tous les sièges sont retirés, le plateau change et de nouvelles tuiles Révolte arrivent. Place à la dernière manche.' }],
};
TUTO_STEPS.end = [{ t: 'Bravo !', x: 'Tu as joué une partie complète d’Itheria. Le tableau de fin montre d’où viennent les PV de chacun.<br><br>Pour la suite : lance une partie contre l’IA, ou joue avec tes amis en ligne. L’<b>Aide de jeu</b> reste disponible en haut de l’écran.', last: 'Terminer' }];
function tutoAsk(p, q) {
  let key = q.k;
  if (key === 'turn' && G.round >= 2) key = 'turn' + G.round;
  if (key === 'pay') key = 'payW';
  if (!TUTO_STEPS[key] || TUTO.seen.has(key)) return;
  TUTO.seen.add(key);
  setTimeout(() => { if (TUTO) coach(TUTO_STEPS[key]); }, 350);
}
async function tutoPhase(ph) {
  if (!TUTO_PHASE[ph] || TUTO.seen.has('ph:' + ph)) return;
  TUTO.seen.add('ph:' + ph);
  await coach(TUTO_PHASE[ph]);
}
let coachQ = Promise.resolve();
function coach(steps) { coachQ = coachQ.then(() => coachRun(steps)); return coachQ; }
async function coachRun(steps) {
  steps = steps.filter(s => !s.mob || MOB());
  for (let i = 0; i < steps.length; i++) { if (!TUTO) return; await coachBubble(steps[i], i, steps.length); }
  if (MOB() && pending) { mobLastK = null; mobAuto(); }
}
function coachBubble(st, i, n) {
  return new Promise(res => {
    const blk = document.createElement('div'); blk.className = 'cblk';
    const spot = document.createElement('div'); spot.className = 'cspot';
    const bub = document.createElement('div'); bub.className = 'cbub';
    const sel = typeof st.sel === 'function' ? st.sel() : st.sel, el = sel && document.querySelector(sel);
    if (el) mobShow(el);
    const tx = MOB() ? st.x.replace(/survole-la/gi, 'appui long dessus').replace(/Survole-les/g, 'Appuie longuement dessus').replace(/Survole/g, 'Appuie longuement sur') : st.x;
    bub.innerHTML = `<div class="ch"><span class="ctag">Tutoriel</span>${n > 1 ? `<span class="cn">${i + 1}/${n}</span>` : ''}</div><h3>${st.t}</h3><p>${tx}</p><div class="cb"><button class="cskip">Passer le tutoriel</button><button class="cnext">${st.last || (i + 1 < n ? 'Suivant' : 'Compris !')}</button></div>`;
    document.body.append(blk, spot, bub);
    const place = () => {
      const W = Math.min(380, innerWidth - 24); bub.style.width = W + 'px';
      const bh = bub.offsetHeight;
      if (!el) { spot.style.display = 'none'; blk.classList.add('dim'); bub.style.left = (innerWidth - W) / 2 + 'px'; bub.style.top = Math.max(12, (innerHeight - bh) / 2) + 'px'; return; }
      const r0 = el.getBoundingClientRect(), pad = 6;
      const r = { l: Math.max(4, r0.left - pad), t: Math.max(4, r0.top - pad), r: Math.min(innerWidth - 4, r0.right + pad), b: Math.min(innerHeight - 4, r0.bottom + pad) };
      Object.assign(spot.style, { display: 'block', left: r.l + 'px', top: r.t + 'px', width: (r.r - r.l) + 'px', height: (r.b - r.t) + 'px' });
      let x, y;
      if (innerWidth - r.r >= W + 16) { x = r.r + 12; y = r.t; }
      else if (r.l >= W + 16) { x = r.l - W - 12; y = r.t; }
      else if (innerHeight - r.b >= bh + 16) { x = r.l; y = r.b + 12; }
      else if (r.t >= bh + 16) { x = r.l; y = r.t - bh - 12; }
      else { x = (innerWidth - W) / 2; y = innerHeight - bh - 16; }
      bub.style.left = Math.max(12, Math.min(innerWidth - W - 12, x)) + 'px';
      bub.style.top = Math.max(12, Math.min(innerHeight - bh - 12, y)) + 'px';
    };
    if (el) { const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) el.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center' }); }
    place(); const onR = () => place(); addEventListener('resize', onR); addEventListener('scroll', onR, true);
    bub.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 250 });
    const close = () => { removeEventListener('resize', onR); removeEventListener('scroll', onR, true); blk.remove(); spot.remove(); bub.remove(); res(); };
    bub.querySelector('.cnext').onclick = close;
    bub.querySelector('.cskip').onclick = () => { TUTO = null; SPEED = 700; close(); };
  });
}


// ---------- io pour le moteur ----------
const localAsk = (p, q) => new Promise(res => { pending = { p, q, res }; render(); showPrompt(); });
const FAST = () => !!(window.NETG && window.NETG.catchup);
const io = {
  ask(p, q) {
    const r = window.NETG && window.netAsk ? window.netAsk(p, q, localAsk) : localAsk(p, q);
    if (TUTO && p.i === ME) tutoAsk(p, q);
    return r;
  },
  onLog(msg, p) { ticker.unshift(msg); ticker.length = 4; if (!pending) renderTicker(); },
  async onTurn(p) {
    render(); if (FAST()) return;
    if (MOB() && p.i !== ME && lastTurnP === ME) { if (mobTab !== 'board') mobSetTab('board', true); window.scrollTo({ top: 0, behavior: 'smooth' }); } // les IA reprennent la main
    lastTurnP = p.i; if (p.ai || p.automa) { setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">réfléchit…</div><div class="ticker" id="tick"></div>`); renderTicker(); await sleep(SPEED); } },
  async onPhase(ph) { render(); if (FAST()) return; setPrompt(`<div class="who">Manche ${ROMAN[G.round]} — ${PHASE_NAME[ph]}</div><div class="ticker" id="tick"></div>`); renderTicker(); await sleep(Math.min(900, SPEED + 200)); if (TUTO) await tutoPhase(ph); },
  refresh() { render(); },
  onCardPlayed() { },
  onEnd(res) { if (!window.NETG && !TUTO) clearSave(); render(); endModal(res); if (TUTO) setTimeout(() => coach(TUTO_STEPS.end), 600); },
  onSave(g) { if (window.NETG || TUTO) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, t: Date.now(), me: ME, speed: SPEED, G: g })); } catch (e) { } },
};
const ticker = [];
function renderTicker() { const t = $('#tick'); if (t) t.innerHTML = ticker.map(m => `<div>${esc(m)}</div>`).join(''); }
function setPrompt(h) {
  const el = $('#prompt');
  // boutons utilitaires : refaire son tour, voir les majorités cachées par la carte jouée
  let ex = '';
  if (pending && pending.p.i === ME && E && E.canUndo && E.canUndo(pending.p) && (E.undoDirty() || pending.q.k !== 'turn') && (!window.NETG || (window.NETAPI && window.NETAPI.canUndo()))) ex += `<button class="tbtn tb-undo" id="oUndo" title="Annuler tout ce que vous avez fait pendant ce tour">↶ Refaire mon tour</button>`;
  if (pending && stage.style.display === 'block') ex += `<button class="tbtn tb-back" id="oStage">${stage.style.visibility === 'hidden' ? 'Revoir la carte' : 'Voir les majorités'}</button>`;
  if (ex) h += `<div class="pxtra">${ex}</div>`;
  el.innerHTML = h;
  const u = el.querySelector('#oUndo'); if (u) u.onclick = () => { if (window.NETG) window.NETAPI.undo(); else resolve({ __undo: 1 }); };
  const sb = el.querySelector('#oStage'); if (sb) sb.onclick = () => { const hid = stage.style.visibility !== 'hidden'; stage.style.visibility = hid ? 'hidden' : 'visible'; sb.textContent = hid ? 'Revoir la carte' : 'Voir les majorités'; };
  requestAnimationFrame(fitStage);
  const w = el.querySelector(':scope>.who'), t = el.querySelector(':scope>.t');
  if (w || t) { const d = document.createElement('div'); d.className = 'inner'; el.insertBefore(d, el.firstChild); if (w) d.appendChild(w); if (t) d.appendChild(t); }
  if (G && G.phase === 'actions') {
    const inner = el.querySelector(':scope>.inner') || el.insertBefore(Object.assign(document.createElement('div'), { className: 'inner' }), el.firstChild);
    const e = document.createElement('div'); e.className = 'emleft'; e.title = 'Émissaires restants (vous, puis vos adversaires)';
    e.innerHTML = [G.players[ME], ...G.players.filter(q => q.i !== ME)].filter(Boolean).map(q => `<span class="eo${q.passed ? ' ps' : ''}${q.i === ME ? ' me' : ''}" title="${esc(q.name)}${q.passed ? ' a passé' : ''}"><img src="${mimg('em1', q.color)}" alt="">${q.em}${q.passed ? ' <small>passé</small>' : ''}</span>`).join('');
    inner.appendChild(e);
  }
}
new ResizeObserver(() => document.documentElement.style.setProperty('--ph', $('#prompt').offsetHeight + 'px')).observe($('#prompt'));
function resolve(v) {
  spySrc = null; const p = pending; pending = null; clearLegal();
  // téléphone : après avoir pris un contrat, une tuile ou une carte de la rivière, retour au plateau
  if (MOB() && (mobTab === 'contracts' || mobTab === 'river') && ['contract', 'tile', 'river', 'turn'].includes(p.q.k) && v !== '_refresh') { mobSetTab('board', true); window.scrollTo({ top: 0, behavior: 'auto' }); } setPrompt(`<div class="who" style="color:${p.p.color}">${esc(p.p.name)}</div><div class="t">…</div><div class="ticker" id="tick"></div>`); renderTicker(); p.res(v); render(); }

// ---------- prompt ----------
const facLogo = f => FACS.includes(f) ? `<img class="flogo" src="img/i/b_${f}.webp" alt="${FAC_NAME[f]}">` : f === 'L' ? facLogo('INV') + facLogo('INS') : f === 'R' ? facLogo('SCI') + facLogo('ORF') : '';
// texte d'un choix : chaque nom de faction est précédé de son logo
const labHtml = (l, skipLogo) => { let h = esc(l); if (!skipLogo) for (const f of FACS) h = h.split(FAC_NAME[f]).join(facLogo(f) + FAC_NAME[f]); return h; };
function optHtml(o, i) {
  const named = FACS.some(f => String(o.l).includes(FAC_NAME[f]));
  const lab = (named ? '' : (o.f ? facLogo(o.f) : '')) + labHtml(o.l);
  if (o.img) return `<button class="opt img" data-i="${i}" title="${esc(o.l)}"><img class="oi" src="${o.img}" alt="" data-zoom="${o.img}"><span class="ol">${lab}</span></button>`;
  return `<button class="opt" data-i="${i}">${lab}</button>`;
}
function showPrompt() {
  if (!pending) return;
  const { p, q } = pending;
  if (q.k === 'turn') return showTurn(p);
  if (q.k === 'card') return showCardChoice(p, q);
  if (q.k === 'keep4') return showKeep(p, q);
  if (q.k === 'pers2') {
    const vo = q.o.map((o, i) => [o, i]).filter(([o]) => o.v.t !== 'tile');
    setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} Cliquez une tuile Révolte en surbrillance ou un contrat à valider.</div><div class="opts">${vo.map(([o, i]) => optHtml(o, i)).join('')}<button class="opt none" id="oNone">${esc(q.none)}</button></div>`);
    $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => resolve(q.o[+b.dataset.i].v));
    $('#oNone').onclick = () => resolve(null); render(); return;
  }
  if (q.k === 'seat') return showSeat(p, q);
  if (q.k === 'pick' && q.sp && E.spaces()[q.sp]) { // choix sur une case double : un bouton = l'icône recadrée du plateau
    const sp = E.spaces()[q.sp], [x, y, w, hh] = sp.bb, img = 'img/b/board' + (G.bk === '4' ? '4' : '3') + (G.round >= 3 || G.revolted ? '_r3' : '') + (MOB() ? '_m' : '') + '.webp';
    const W = 74, sz = hh * 0.9, cxs = q.n === 2 ? [0.55, 0.86] : q.o.map((o, i) => 0.45 + (i + 0.5) * 0.5 / q.o.length);
    const crop = i => boardCrop(img, x + w * cxs[i], y + hh / 2, sz, W);
    setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)}</div><div class="opts">${q.o.map((o, i) => `<button class="opt cropb" data-i="${i}" title="${esc(o.l)}"><span class="crp" style="${crop(i)}"></span><small>${esc(o.l)}</small></button>`).join('')}</div>`);
    $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => resolve(q.o[+b.dataset.i].v));
    return;
  }
  if (q.k === 'slot') return showSlot(p, q);
  if (q.k === 'river') return showAssetPick(p, q, q.refresh ? 'une carte de la rivière ou la pioche (elle sera renouvelée après), ou « Remplacer ? » à gauche de la rivière' : 'une carte de la rivière ou la pioche');
  if (q.k === 'tile') return showAssetPick(p, q, 'une tuile Révolte');
  if (q.k === 'contract' && q.o.every(o => G.kpub.includes(o.v))) return showAssetPick(p, q, 'un contrat');
  if (q.k === 'payW') return showPay(p, q);
  if (q.k === 'boost' && stage.style.display === 'block') return showBoost(p, q);
  if ((q.k === 'spyMove' || q.k === 'moveEnemySpy') && p.i === ME) {
    setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} — cliquez un espion qui brille sur le plateau, puis sa zone d\u2019arrivée.</div><div class="opts">${q.opt ? `<button class="opt none" id="oNone">${esc(q.none || 'Ne pas déplacer')}</button>` : ''}</div>`);
    if (q.opt) $('#oNone').onclick = () => resolve(null);
    render(); return;
  }
  let h = `<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)}${q.k === 'spyZone' ? ' Cliquez une zone en surbrillance sur le plateau.' : (q.k === 'spyMove' || q.k === 'moveEnemySpy') ? ' — cliquez un espion qui brille sur le plateau, puis sa zone d\u2019arrivée.' : ''}</div>`;
  if (q.multi) {
    h += `<div class="opts">${q.o.map(optHtml).join('')}</div><div class="opts" style="margin-top:8px"><button class="opt" id="mOk"></button></div>`;
    setPrompt(h);
    const sel = new Set();
    const upd = () => { const need = q.multi > 0 ? q.multi : null; const b = $('#mOk'); b.textContent = need ? `Valider (${sel.size}/${need})` : `Valider (${sel.size} sélectionnée${sel.size > 1 ? 's' : ''})`; b.disabled = need && sel.size !== need; };
    $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (sel.has(i)) sel.delete(i); else { if (q.multi > 0 && sel.size >= q.multi) return; sel.add(i); } b.classList.toggle('sel', sel.has(i)); upd(); });
    $('#mOk').onclick = () => { if (q.multi > 0 && sel.size !== q.multi) return; resolve([...sel].map(i => q.o[i].v)); };
    upd(); return;
  }
  h += `<div class="opts">${q.o.map(optHtml).join('')}${q.opt ? `<button class="opt none" id="oNone">${esc(q.none || 'Passer')}</button>` : ''}</div>`;
  if (q.card) h += `<div class="cards" style="margin-top:8px"><img src="img/c/${cardImgId(q.card)}" data-zoom="img/c/${cardImgId(q.card)}" alt=""></div>`;
  setPrompt(h);
  $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => resolve(q.o[+b.dataset.i].v));
  if (q.opt) $('#oNone').onclick = () => resolve(null);
}

function showCardChoice(p, q) {
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} — cliquez une carte en surbrillance dans votre main.</div><div class="opts"><button class="opt none" id="oNone">${esc(q.none || 'Ne pas jouer')}</button></div>`);
  $('#oNone').onclick = () => resolve(null);
  render();
}
function showPay(p, q) {
  const per = q.inv ? 2 : 1;
  const handN = p.hand.filter(x => x !== q.card).length;
  const rMax = Math.ceil(q.g / per);
  let r = 0, re = 0; // robots pour l'or, conversions 2 robots = 1 éther
  const draw = () => {
    const used = r + 2 * re;
    const gNeed = Math.max(0, q.g - r * per), eNeed = q.e - re;
    const d = Math.max(0, gNeed - p.gold);
    const ok = eNeed <= p.ether && used <= p.robot && d <= handN;
    const canR = r < rMax && used + 1 <= p.robot, canE = re < q.e && used + 2 <= p.robot;
    let h = `<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Paiement de « ${esc(C[q.card].name)} »</div>`;
    h += `<div class="payw"><span class="line tot">Coût : ${IC.gold}<b>${gNeed}</b>${q.e ? ` ${IC.ether}<b>${eNeed}</b>` : ''}${used ? ` ${IC.robot}<b>${used}</b>` : ''}${used ? ` <span class="strike">(${q.g} or${q.e ? ', ' + q.e + ' éther' : ''})</span>` : ''}</span></div>`;
    h += `<div class="payw"><span class="line">${IC.robot} ${q.inv ? '1 robot = −2 or' : 'Robots'} <button class="stp" id="rM" ${r > 0 ? '' : 'disabled'}>−</button><b>${r}</b><button class="stp" id="rP" ${canR ? '' : 'disabled'}>+</button></span>`;
    if (q.inv && q.e) h += `<span class="line">${IC.robot}${IC.robot} 2 robots = 1 ${IC.ether} <button class="stp" id="eM" ${re > 0 ? '' : 'disabled'}>−</button><b>${re}</b><button class="stp" id="eP" ${canE ? '' : 'disabled'}>+</button></span>`;
    h += `</div>`;
    if (d) h += `<div class="note">Il manque ${d} or : ${d} carte${d > 1 ? 's' : ''} de votre main ser${d > 1 ? 'ont' : 'a'} défaussée${d > 1 ? 's' : ''} (1 or chacune).</div>`;
    if (eNeed > p.ether) h += `<div class="note">Il manque ${eNeed - p.ether} éther${q.inv ? ' : convertissez des robots (2 robots = 1 éther)' : ''}.</div>`;
    h += `<div class="opts"><button class="opt" id="pOk" ${ok ? '' : 'disabled'}>Valider le paiement</button><button class="opt none" id="pNo">Annuler</button></div>`;
    setPrompt(h);
    $('#rM').onclick = () => { r = Math.max(0, r - 1); draw(); };
    $('#rP').onclick = () => { if (canR) r++; draw(); };
    if ($('#eM')) { $('#eM').onclick = () => { re = Math.max(0, re - 1); draw(); }; $('#eP').onclick = () => { if (canE) re++; draw(); }; }
    $('#pOk').onclick = () => { if (!ok) return; resolve({ g: gNeed - d, r, re, e: eNeed, d, robots: used }); };
    $('#pNo').onclick = () => resolve(null);
  };
  draw();
}
// invention secrète : face B (retournée) quand son propriétaire a atteint le niveau 2 (influence Scientistes)
function cardImgId(id, q) { if (id[0] !== 'S') return id + '.webp'; if (!q && G) q = G.players.find(x => x.secret === id || (x.played || []).includes(id)); return id + (q && q.secLv >= 2 ? 'b' : 'a') + '.webp'; }

function showKeep(p, q) {
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Main de départ : cliquez 4 cartes à garder dans « Votre main », puis validez.</div>`);
  keepSel = new Set(); render();
}
let keepSel = null;
const SLOT_Y = [65, 290, 515];
function showSlot(p, q) {
  const bg = `img/b/pb_${p.color.slice(1)}.webp`;
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)}</div><div class="opts">${q.o.map((o, i) => `<button class="opt slotb" data-i="${i}" title="${esc(o.l)}"><span class="slotc" style="background-image:url(${bg});background-position:${335 / (1100 - 162) * 100}% ${SLOT_Y[o.v] / (789 - 200) * 100}%"></span></button>`).join('')}</div>`);
  $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => resolve(q.o[+b.dataset.i].v));
}
function showSeat(p, q) {
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} Cliquez une zone de l'Assemblée en surbrillance.</div>`);
  renderBoard();
}

// ---------- éléments autour du plateau ----------
let prevRiv = null, prevKp = null;
function appearNew() {
  if (!G || FAST() || RM()) { prevRiv = G && G.river.slice(); prevKp = G && G.kpub.slice(); return; }
  const anim = (sel, prev, cur, back) => {
    if (!prev) return;
    let n = 0;
    for (const id of cur) if (!prev.includes(id)) {
      const el = document.querySelector(sel(id)); if (!el) continue;
      el.animate([{ transform: 'rotateY(90deg) scale(.6)', opacity: 0 }, { transform: 'rotateY(0) scale(1.08)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: n * 130, easing: 'ease-out', fill: 'backwards' });
      n++;
    }
  };
  anim(id => `#riverA img[data-river="${id}"]`, prevRiv, G.river);
  anim(id => `#kA img[data-k="${id}"]`, prevKp, G.kpub);
  prevRiv = G.river.slice(); prevKp = G.kpub.slice();
}
// défausse de la rivière : les cartes partent une à une vers la défausse
io.onRiverDiscard = async (ids) => {
  if (FAST() || RM() || !ids.length) return;
  const tgt = document.querySelector('#riverA h4 small') || $('#riverA'), t = tgt.getBoundingClientRect();
  const fl = ids.map((id, i) => new Promise(res => setTimeout(() => {
    const el = document.querySelector(`#riverA img[data-river="${id}"]`); if (!el) return res();
    const a = el.getBoundingClientRect(), c = document.createElement('img'); c.className = 'flycard'; c.src = el.src;
    Object.assign(c.style, { left: a.left + scrollX + 'px', top: a.top + scrollY + 'px', width: a.width + 'px' }); document.body.appendChild(c); el.style.visibility = 'hidden';
    c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${t.left - a.left - a.width * .3}px,${t.top - a.top - a.height * .3}px) rotate(${12 - i * 8}deg) scale(.35)`, opacity: .2 }], { duration: 380, easing: 'ease-in' }).finished.then(() => { c.remove(); res(); });
  }, i * 110)));
  await Promise.all(fl);
  prevRiv = []; // les nouvelles cartes apparaîtront une à une
};
function pickSet() {
  if (!pending) return { k: null, vals: new Set() };
  const q = pending.q;
  if (q.k === 'pers2') return { k: 'turnTile', vals: new Set(q.o.filter(o => o.v.t === 'tile').map(o => o.v.id)) };
  if (q.k === 'turn') return { k: 'turnTile', vals: new Set(E.personalOptions(pending.p).filter(a => a.t === 'tile').map(a => a.id)) };
  if (q.k === 'river' || q.k === 'tile' || (q.k === 'contract' && q.o.every(o => G.kpub.includes(o.v)))) return { k: q.k, vals: new Set(q.o.map(o => o.v)) };
  return { k: null, vals: new Set() };
}
function renderAssets(me) {
  const ps = pickSet();
  const cls = (k, v) => ps.k && (ps.k === k || (k === 'tile' && ps.k === 'turnTile')) && ps.vals.has(v) ? 'pick' : '';
  const mfig = (m, r) => `<figure><img src="img/c/${m}.webp" data-zoom="img/c/${m}.webp" data-maj="${m}" data-mr="${r}" alt="">${MOB() ? majRank(m) : ''}</figure>`;
  $('#majA').innerHTML = `<h4>Majorités</h4><div class="mbox"><h5>Manche 2</h5><div class="agrid g2">${G.maj2.map(m => mfig(m, 2)).join('')}</div></div><div class="mbox"><h5>Manche 3</h5><div class="agrid g2">${G.maj3.map(m => mfig(m, 3)).join('')}${mfig('PERM', 3)}</div></div>`;
  $('#tilesA').innerHTML = `<h4>Tuiles Révolte <small>${G.tiles.length}</small></h4><div class="agrid g3">${G.tiles.map(id => `<img src="img/t/${id}.webp" data-zoom="img/t/${id}.webp" data-tile="${id}" class="${cls('tile', id)}${E.tileAccess(me, id) ? '' : ' off'}" alt="">`).join('')}</div>`;
  const deckPick = ps.k === 'river' && pending.q.o.some(o => o.v[0] === '_');
  const rfOpt = pending && pending.q.k === 'river' && pending.q.refresh && pending.p.i === ME;
  $('#riverA').innerHTML = `<h4>Rivière <small>défausse ${G.discard.length}</small></h4><div class="rgrid">${rfOpt ? '<button class="rfb" id="rfB" title="Remplacer les 4 cartes de la rivière, puis choisir parmi les nouvelles"><img src="img/i/refresh.webp" alt=""><span>Remplacer ?</span></button>' : ''}<div class="deckc">${G.law === 'SCI9' && G.deck.length ? `<img src="img/c/${G.deck[G.deck.length - 1]}.webp" data-zoom="img/c/${G.deck[G.deck.length - 1]}.webp" data-deck="1" class="${deckPick ? 'pick' : ''} open" alt="Pioche" title="Recherche ouverte : la carte du dessus de la pioche est visible">` : `<img src="img/c/back.webp" data-deck="1" class="${deckPick ? 'pick' : ''}" alt="Pioche" title="Pioche">`}</div>${G.river.map((id, i) => `<div class="rc" style="grid-row:${Math.floor(i / 2) + 1};grid-column:${i % 2 + 2}"><img src="img/c/${id}.webp" data-zoom="img/c/${id}.webp" data-river="${id}" class="${cls('river', id)}" alt="${esc(C[id].name)}"></div>`).join('')}</div>`;
  if (rfOpt) $('#rfB').onclick = () => resolve('_refresh');
  $('#kA').innerHTML = `<h4>Contrats <small>pioche ${G.kpile[G.round].length}</small></h4><div class="agrid g3">${G.kpub.map(id => `<img src="img/t/${id}.webp" data-zoom="img/t/${id}.webp" data-k="${id}" class="${cls('contract', id)}" title="${esc(CONTRACT_TXT[id])}" alt="">`).join('')}</div>`;
}
document.addEventListener('click', ev => {
  if (!pending) return;
  const el = ev.target.closest('#boardWrap .pick'); if (!el) return;
  const q = pending.q;
  if (q.k === 'pers2' && el.dataset.tile) { const o = q.o.find(o => o.v.t === 'tile' && o.v.id === el.dataset.tile); if (o) resolve(o.v); return; }
  if (q.k === 'turn' && el.dataset.tile) { const a = E.personalOptions(pending.p).find(a => a.t === 'tile' && a.id === el.dataset.tile); if (a) resolve({ t: 'pers', a }); return; }
  if (el.dataset.deck) { const o = q.o.find(o => String(o.v)[0] === '_'); if (o) resolve(o.v); return; }
  const v = el.dataset.river || el.dataset.tile || el.dataset.k;
  if (v && q.o.some(o => o.v === v)) resolve(v);
});
function showAssetPick(p, q, where) {
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} — cliquez ${where} en surbrillance autour du plateau.</div>${q.opt ? `<div class="opts"><button class="opt none" id="oNone">${esc(q.none || 'Passer')}</button></div>` : ''}`);
  if (q.opt) $('#oNone').onclick = () => resolve(null);
  render();
}
let legalMap = {};
function clearLegal() { legalMap = {}; document.querySelectorAll('.pill.legal,.pill.robot').forEach(x => x.classList.remove('legal', 'robot')); }
let sellSel = null;
// déplacement d'espion : on clique l'espion, puis la zone d'arrivée
let spySrc = null;
const spyOptFrom = v => v.length === 3 ? { pi: v[0], z: v[1], to: v[2] } : { pi: pending.p.i, z: v[0], to: v[1] };
function spyMoveSrcs() { if (!pending || !['spyMove', 'moveEnemySpy'].includes(pending.q.k) || pending.p.i !== ME) return null; return pending.q.o.map(o => spyOptFrom(o.v)); }
// contrat réalisé cliquable pour le valider (action personnelle)
function valPick(q, i) {
  if (!pending || q.i !== ME || pending.p.i !== ME) return false;
  if (pending.q.k === 'turn') return E.personalOptions(q).some(a => a.t === 'val' && a.i === i);
  if (pending.q.k === 'pers2') return pending.q.o.some(o => o.v.t === 'val' && o.v.i === i);
  return false;
}
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-kv].pick'); if (!el || !pending) return;
  ev.stopPropagation();
  const i = +el.dataset.kv, q = pending.q;
  if (q.k === 'turn') { const a = E.personalOptions(pending.p).find(a => a.t === 'val' && a.i === i); if (a) resolve({ t: 'pers', a }); }
  else if (q.k === 'pers2') { const o = q.o.find(o => o.v.t === 'val' && o.v.i === i); if (o) resolve(o.v); }
}, true);
function showTurn(p) {
  sellSel = null;
  const pl = E.legalPlacements(p);
  legalMap = {};
  for (const m of pl) { (legalMap[m.k] = legalMap[m.k] || []).push(m); }
  const pers = E.personalOptions(p), free = E.freeActions(p);
  let h = `<div class="who" style="color:${p.color}">À vous, ${esc(p.name)}</div><div class="t">${p.em ? (pers.length ? 'Posez un émissaire ou faites une action personnelle.' : 'Posez un émissaire.') : (pers.length ? 'Faites une action personnelle ou passez.' : 'Plus d\u2019émissaire : passez.')}</div>`;
  h += `<div class="opts tbar">`;
  if (p.hand.length) h += `<button class="tbtn tb-sell" id="oSell">Vendre des cartes <small>1 or / carte</small></button>`;
  free.forEach((a, i) => { h += `<button class="tbtn tb-free" data-f="${i}">${esc(a.l)}</button>`; });
  h += `<button class="tbtn tb-pass" id="oPass">Passer <small>fin de manche pour vous</small></button></div><div class="ticker" id="tick"></div>`;
  setPrompt(h); renderTicker();
  if ($('#oSell')) $('#oSell').onclick = () => { sellSel = new Set(); showSell(p); };
  $('#prompt').querySelectorAll('[data-f]').forEach(b => b.onclick = () => resolve(free[+b.dataset.f]));
  $('#oPass').onclick = () => { if (p.em > 0 && !confirmBox('Passer ? Vous ne jouerez plus de la manche.')) return; resolve({ t: 'pass' }); };
  renderBoard();
}
function showPers(p, pers) {
  let h = `<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Actions personnelles : validez un contrat ou achetez une tuile Révolte (jusqu'à deux actions).</div><div class="opts">`;
  pers.forEach((a, i) => { const img = a.t === 'tile' ? 'img/t/' + a.id + '.webp' : 'img/t/' + p.ktr[a.i] + '.webp'; h += `<button class="opt img" data-p="${i}"><img src="${img}" alt="" data-zoom="${img}">${esc(a.l)}</button>`; });
  h += `<button class="tbtn tb-back" id="oBack">Retour</button></div>`;
  setPrompt(h);
  $('#prompt').querySelectorAll('[data-p]').forEach(b => b.onclick = () => resolve({ t: 'pers', a: pers[+b.dataset.p] }));
  $('#oBack').onclick = () => showTurn(p);
}
function showSell(p) {
  const n = sellSel.size;
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Vendre des cartes : cliquez dans « Votre main » les cartes à défausser (1 or chacune), puis validez.</div><div class="opts tbar"><button class="tbtn tb-sell" id="sOk" ${n ? '' : 'disabled'}>${n ? `Vendre ${n} carte${n > 1 ? 's' : ''} : +${n} or` : 'Aucune carte choisie'}</button><button class="tbtn tb-back" id="sNo">Annuler</button></div>`);
  $('#sOk').onclick = () => { if (!sellSel.size) return; const hand = G.players[ME].hand, ids = [...sellSel].map(i => hand[i]); sellSel = null; resolve({ t: 'sell', ids }); };
  $('#sNo').onclick = () => { sellSel = null; render(); showTurn(p); };
  render();
}
io.onSell = async (p, ids) => {
  if (FAST() || RM()) return;
  const dst = document.querySelector('#riverA h4 small') || $('#riverA');
  const d = dst.getBoundingClientRect(), from = [];
  const imgs = p.i === ME ? [...document.querySelectorAll('#hand img[data-id]')] : [];
  const used = new Set();
  const flights = ids.map((id, k) => {
    const el = imgs.find((e, j) => e.dataset.id === id && !used.has(j) && used.add(j));
    const src = el || document.querySelector(`#side .pl[data-p="${p.i}"] .av`); if (!src) return null;
    const r = src.getBoundingClientRect(); from.push([r.left + r.width / 2, r.top + r.height / 2]);
    const c = document.createElement('img'); c.className = 'flycard'; c.src = 'img/c/' + cardImgId(id);
    Object.assign(c.style, { left: r.left + scrollX + 'px', top: r.top + scrollY + 'px', width: (el ? r.width : 60) + 'px' }); document.body.appendChild(c);
    if (el) el.style.visibility = 'hidden';
    return c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d.left - r.left}px,${d.top - r.top - 40}px) rotate(${12 - k * 6}deg) scale(.3)`, opacity: .2 }], { duration: 700, delay: k * 120, easing: 'ease-in', fill: 'forwards' }).finished.then(() => c.remove());
  });
  await Promise.all(flights.filter(Boolean));
  const tgt = document.querySelector(`#side .pl[data-p="${p.i}"] [data-r="gold"]`);
  from.forEach((o, k) => setTimeout(() => flyIcon(RES_ICON('gold'), o, tgt, 38), k * 140));
  if (tgt) { const t = tgt.getBoundingClientRect(); setTimeout(() => floatText(t.left + t.width / 2, t.top, '+' + ids.length + ' or', '#ffe08a'), 700); }
  await sleep(950 + ids.length * 140);
};
io.onSellEnd = async () => { if (!FAST()) render(); };
function confirmBox(msg) { return window.__confirmed === msg ? true : (window.__confirmed = msg, setTimeout(() => { if (window.__confirmed === msg) window.__confirmed = null; }, 2500), toast(msg + ' — cliquez de nouveau pour confirmer.'), false); }
function toast(m) { const t = $('#tip'); t.hidden = false; t.textContent = m; t.style.left = '50%'; t.style.top = '64px'; t.style.transform = 'translateX(-50%)'; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; t.style.transform = ''; }, 2600); }

// ---------- plateau ----------
const S = BOARD.size;
const spyArea = () => BOARD.spyArea[(G.bk === '4' ? '4' : '3') + (G.round >= 3 ? 'r' : '')];
// jetons cylindriques (influence / revenu / PV) : SVG inline, aucune image à charger
{ const sh = (h, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.substr(i, 2), 16) * f).toString(16).padStart(2, '0')).join('');
  const svg = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"><path d="M8 84 V138 A92 74 0 0 0 192 138 V84 Z" fill="${sh(c, .55)}" stroke="#000" stroke-width="7" stroke-linejoin="round"/><ellipse cx="100" cy="84" rx="92" ry="74" fill="${c}" stroke="#000" stroke-width="7"/><ellipse cx="100" cy="84" rx="87" ry="69" fill="none" stroke="${sh(c, .6)}" stroke-width="5"/></svg>`;
  const st = document.createElement('style');
  st.textContent = ':root{' + PCOLORS.map(o => `--t${o.c.slice(1)}:url("data:image/svg+xml;base64,${btoa(svg(o.c))}")`).join(';') + '}';
  document.head.appendChild(st); }
const OFF = () => (G && G.bk === '4') ? BOARD.off4 : BOARD.off;
const px = (x) => ((x - OFF()[0]) / S * 100) + '%';
const py = (y) => ((y - OFF()[1]) / S * 100) + '%';
function polar(raw, r) { const a = (90 + raw * 0.05) * Math.PI / 180; return [OFF()[0] + S / 2 + r * Math.cos(a), OFF()[1] + S / 2 + r * Math.sin(a)]; }
const MEE = c => `<svg viewBox="0 0 40 50" class="mee-s"><path d="M20 2a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM8 22h24c5 0 7 4 6 8l-4 6v12H6V36l-4-6c-1-4 1-8 6-8z" fill="${c}" stroke="#120a12" stroke-width="2.5"/></svg>`;
const SPY = c => `<svg viewBox="0 0 40 50"><path d="M20 2c4 0 6 6 9 16l9 26c1 3-1 5-4 5H6c-3 0-5-2-4-5l9-26C14 8 16 2 20 2z" fill="${c}" stroke="#120a12" stroke-width="3"/><circle cx="20" cy="22" r="4" fill="#120a12"/></svg>`;
const mimg = (k, c) => `img/m/${k}_${c.slice(1)}.webp`;
function renderBoard() {
  if (!G) return;
  const b = $('#board');
  const img = 'img/b/board' + (G.bk === '4' ? '4' : '3') + (G.round >= 3 || G.revolted ? '_r3' : '') + (MOB() ? '_m' : '') + '.webp';
  b.style.backgroundImage = `url(${img})`;
  const sps = E.spaces();
  let h = zoneHL ? `<svg class="zhl" viewBox="0 0 1200 1200">${zoneHL}</svg>` : ''; // zone décomptée : sous les pions
  const myTurn = pending && pending.q.k === 'turn';
  for (const k in sps) {
    const sp = sps[k], [x, y, w, hh] = sp.bb;
    const lm = myTurn && legalMap[k];
    const cls = lm ? 'legal' : '';
    const rob = lm && !lm.some(m => !m.robots) ? lm[0].robots : 0;
    if (rob) h += `<div class="rbad" style="left:${px(x + (sp.pI ? w + 34 : w))};top:${py(y)}">−${rob}<img src="img/i/robot.webp" alt="robots"></div>`;
    h += `<div class="pill ${cls}${lastSpace === k ? ' last' : ''}" data-k="${k}" style="left:${px(x)};top:${py(y)};width:${(sp.pI ? w + 34 : w) / S * 100}%;height:${hh / S * 100}%"></div>`;
    const occ = G.occ[k] || [];
    let i = 0;
    for (const o of occ) {
      const pl = G.players[o.p];
      for (let j = 0; j < o.n; j++) {
        const tot = occ.reduce((a, b) => a + b.n, 0); let cx = x + w * (tot > 1 ? 0.03 + i * 0.13 : 0.13), cy = y + hh * 0.62;
        if (sp.dual) { cx = o.side === sp.dual[0] ? x + w * 0.175 + j * w * 0.05 : x + w * 0.835 + j * w * 0.05; cy = y + hh * 0.5; }
        if (sp.inf) cx = x + w * 0.12 + (i % 8) * w * 0.1;
        h += `<img class="mee" data-key="e:${k}:${o.p}:${occ.indexOf(o)}:${j}" data-p="${o.p}" data-b="-62%" src="${mimg((i % 2) ? 'em2' : 'em1', pl.color)}" style="left:${px(cx)};top:${py(cy)}" alt="">`;
        i++;
      }
    }
    if (G.reserve[k] != null) h += `<div class="coin" style="left:${px(x + w * 0.5)};top:${py(y)}" title="Réservée par ${esc(G.players[G.reserve[k]].name)}"></div>`;
  }
  // espions
  const SA = spyArea(), ch0 = {};
  for (const z of ['SCI', 'ORF', 'INS']) {
    const A = SA[z], seenS = {};
    G.spies[z].forEach((pi, j) => { seenS[pi] = (seenS[pi] || 0) + 1; const n = A.slots.length, sl = A.slots[j % n], k = Math.floor(j / n), cx = sl[0] + k * 14, cy = sl[1] - k * 12; const mv = spyMoveSrcs(); const pk = mv && mv.some(o => o.pi === pi && o.z === z); const ch = spySrc && spySrc.pi === pi && spySrc.z === z && !ch0[z + pi] && (ch0[z + pi] = 1);
      h += `<img class="spy${pk ? ' pickable' : ''}${ch ? ' chosen' : ''}" data-key="s:${z}:${pi}:${seenS[pi]}" data-p="${pi}" data-sz="${z}" data-b="-50%" src="${mimg('spy', G.players[pi].color)}" style="left:${px(cx)};top:${py(cy)}" alt="">`; });
  }
  // zones espions cliquables quand il faut en choisir une
  const zoneOpts = !pending ? null : pending.q.k === 'spyZone' ? pending.q.o.map((o, i) => ({ i, z: o.v })) : spySrc && spyMoveSrcs() ? pending.q.o.map((o, i) => ({ i, o })).filter(x => spyOptFrom(x.o.v).pi === spySrc.pi && spyOptFrom(x.o.v).z === spySrc.z).map(x => ({ i: x.i, z: spyOptFrom(x.o.v).to })) : null;
  if (zoneOpts) {
    const [ox, oy] = OFF();
    h += `<svg class="szsvg" viewBox="${ox} ${oy} ${S} ${S}">${zoneOpts.map(({ i, z }) => { const A = SA[z]; if (!A) return ''; const pts = []; for (let j = 0; j < A.poly.length; j += 2) pts.push(A.poly[j] + ',' + A.poly[j + 1]); return `<polygon class="szp" data-szi="${i}" points="${pts.join(' ')}"/>`; }).join('')}</svg>`;
  }
  // sièges
  for (const r in G.asm) G.asm[r].forEach((s, si) => { if (s.o !== null) h += `<img class="seatm" data-key="t:${G.round > 2 ? 3 : 1}:${r}:${si}:${s.o}" data-p="${s.o}" data-b="-50%" data-rot="${s.a || 0}" src="${mimg('seat', G.players[s.o].color)}" style="left:${px(s.x)};top:${py(s.y)};transform:translate(-50%,-50%) rotate(${s.a || 0}deg)" title="${esc(G.players[s.o].name)}" alt="">`; });
  // pistes
  const hs = G.players.filter(q => !q.automa);
  // un jeton seul est centré sur sa case ; plusieurs jetons sur la même case forment une pile
  const pile = keyOf => { const m = {}; hs.forEach(q => { const k = keyOf(q); (m[k] = m[k] || []).push(q.i); }); return q => { const a = m[keyOf(q)]; const k = a.indexOf(q.i), n = a.length; return n === 2 ? [(k - 0.5) * 30, 0] : n > 1 ? [0, ((n - 1) / 2 - k) * 17] : [0, 0]; }; };
  const pInf = {}; FACS.forEach(f => pInf[f] = pile(q => q.inf[f]));
  const pInc = pile(q => q.inc), pVp = pile(q => q.vp);
  hs.forEach(q => {
    for (const f of FACS) { const [x, y] = polar(BOARD.infX[f][q.inf[f]], 1062), [ox, oy] = pInf[f](q); h += `<div class="tok inf" data-mk="inf:${q.i}:${f}" style="left:${px(x + ox)};top:${py(y + oy)};--c:${q.color};--t:var(--t${q.color.slice(1)})" title="${esc(q.name)} : influence ${FAC_NAME[f]} ${q.inf[f]}"><span>${q.inf[f]}</span></div>`; }
    { const [x, y] = polar(7200 - (2320 + q.inc * 117), 1168), [ox, oy] = pInc(q); h += `<div class="tok incm" data-mk="inc:${q.i}" data-v="${incomeValue(q.inc)}" data-s="${q.inc}" style="left:${px(x + ox)};top:${py(y + oy)};--c:${q.color};--t:var(--t${q.color.slice(1)})" title="${esc(q.name)} : revenu ${incomeValue(q.inc)}"></div>`; }
    { let xp = (420 + (q.vp - 5) * 118.9) % 7200; if (xp < 0) xp += 7200; const [x, y] = polar(7200 - xp, 1238), [ox, oy] = pVp(q); h += `<div class="tok vpm" data-mk="vp:${q.i}" data-v="${q.vp}" data-s="${q.vp}" style="left:${px(x + ox)};top:${py(y + oy)};--c:${q.color};--t:var(--t${q.color.slice(1)})" title="${esc(q.name)} : ${q.vp} PV"><span>${q.vp}</span></div>`; }
  });
  // zones de l'Assemblée cliquables pour poser un siège
  if (pending && pending.q.k === 'seat') {
    const regs = [...new Set(pending.q.o.map(o => o.v.r))];
    for (const r of regs) {
      const sl = G.asm[r]; const xs = sl.map(s => s.x), ys = sl.map(s => s.y);
      const x0 = Math.min(...xs) - 30, x1 = Math.max(...xs) + 30, y0 = Math.min(...ys) - (r === 'ORF' ? 95 : 110), y1 = Math.max(...ys) + 30; // vers le haut : le logo de faction reste dans la zone
      h += `<div class="reg" data-r="${r}" style="left:${px(x0)};top:${py(y0)};width:${(x1 - x0) / S * 100}%;height:${(y1 - y0) / S * 100}%"></div>`;
    }
  }
  // dominations en direct, dans les 4 coins vides autour du plateau rond
  h += domCorners();
  // loi
  const lawId = G.law || G.nextLaw;
  if (lawId) h += `<img class="lawc" src="img/c/law_${lawId}.webp" data-zoom="img/c/law_${lawId}.webp" style="left:${px(1397)};top:${py(1532)};${G.law ? '' : 'opacity:.8'}" alt="Loi">`;
  const prevMk = {}; b.querySelectorAll('[data-mk]').forEach(el => prevMk[el.dataset.mk] = { l: el.style.left, t: el.style.top, v: el.dataset.v, s: el.dataset.s });
  const tpl = document.createElement('div'); tpl.innerHTML = h;
  const idOf = (n, i) => n.dataset.key || n.dataset.mk || (n.dataset.k && 'p:' + n.dataset.k) || (n.dataset.r && 'r:' + n.dataset.r) || (n.getAttribute('class') || '').split(' ')[0] + ':' + i;
  const old = new Map(); [...b.children].forEach((e, i) => old.set(e.dataset.id || idOf(e, i), e));
  [...tpl.children].forEach((n, i) => {
    const id = idOf(n, i); n.dataset.id = id;
    const o = old.get(id);
    if (o && o.tagName === n.tagName) {
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
      for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;
      old.delete(id);
    } else b.appendChild(n);
  });
  old.forEach(e => e.remove());
  const zh = b.querySelector(':scope>.zhl'); if (zh && b.firstChild !== zh) b.insertBefore(zh, b.firstChild); // surbrillance toujours sous les pions
  animateNew(b);
  animateMarkers(b, prevMk);
  animateDom(b);
}

const RM = () => FAST() || matchMedia('(prefers-reduced-motion: reduce)').matches;
function floatText(x, y, txt, col) {
  const d = document.createElement('div'); d.className = 'flt'; d.textContent = txt; d.style.left = x + scrollX + 'px'; d.style.top = y + scrollY + 'px'; if (col) d.style.color = col;
  document.body.appendChild(d); setTimeout(() => d.remove(), 1400);
}
function animateMarkers(b, prev) {
  if (RM()) return;
  b.querySelectorAll('[data-mk]').forEach(el => {
    const o = prev[el.dataset.mk]; if (!o) return;
    if (o.l !== el.style.left || o.t !== el.style.top) {
      el.animate([{ transform: 'translate(-50%,-38%) scale(1)' }, { transform: 'translate(-50%,-38%) scale(1.9)', offset: .35 }, { transform: 'translate(-50%,-38%) scale(1)' }], { duration: 1000, easing: 'ease-in-out' });
      const [kind, pi, f] = el.dataset.mk.split(':');
      if (kind === 'inf') { const r = el.getBoundingClientRect(); floatText(r.left + r.width / 2, r.top - 4, '+1 influence ' + FAC_NAME[f], FAC_COL[f]); }
      el.animate([{ filter: 'drop-shadow(0 3px 3px rgba(0,0,0,.7))' }, { filter: 'drop-shadow(0 0 8px rgba(255,230,150,1)) drop-shadow(0 0 14px rgba(255,230,150,.8))' }, { filter: 'drop-shadow(0 3px 3px rgba(0,0,0,.7))' }], { duration: 1100 });
    }
    if (o.s != null && el.dataset.s != null && +el.dataset.s > +o.s) {
      const r = el.getBoundingClientRect(); const isVp = el.dataset.mk.startsWith('vp');
      setTimeout(() => floatText(r.left + r.width / 2, r.top - 6, '+' + (el.dataset.s - o.s) + (isVp ? ' PV' : ' revenu'), isVp ? '#ffe08a' : '#ffd27a'), 500);
      if (isVp) { const s = document.querySelector(`#side .pl[data-p="${el.dataset.mk.split(':')[1]}"] .vpb`); if (s) s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 700 }); }
    }
  });
}
// ---------- animation de carte jouée ----------
const fxSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fxSvg.id = 'fx'; document.body.appendChild(fxSvg);
const stage = document.createElement('div'); stage.id = 'stage'; stage.innerHTML = '<img alt=""><div class="bz"></div>'; document.body.appendChild(stage);
const spd = () => Math.max(0.35, Math.min(1.4, SPEED / 700));
function stageRect() {
  if (MOB()) { // sous le plateau (onglet Plateau), par-dessus ta main
    const top = $('#top').getBoundingClientRect().bottom + 6, land = innerWidth > innerHeight;
    const pr = $('#prompt').getBoundingClientRect(), right = land ? pr.left : innerWidth;
    const w = Math.min(right * .72, 300, land ? (innerHeight - top - 8) / 1.4 : 999) * 0.6; // 40 % plus petite que la taille de base
    const bb = mobTab === 'board' && !land ? $('#board').getBoundingClientRect() : null;
    const y = bb && bb.width ? Math.max(top, bb.bottom + 6) : top;
    return { x: (right - w) / 2, y, w };
  }
  const m = $('#majA').getBoundingClientRect(), top = $('#top').getBoundingClientRect().bottom + 4;
  const y0 = Math.max(top, m.top), h = Math.max(120, Math.min(m.bottom, innerHeight - 4) - y0);
  const w = Math.min(m.width, h / 1.4);
  return { x: m.left + (m.width - w) / 2, y: y0, w };
}
// la carte jouée ne doit jamais passer sous le bandeau flottant : on la descend (et on la réduit si besoin)
function fitStage() {
  if (stage.style.display !== 'block') return;
  if (MOB()) { // au téléphone : la carte garde sa taille ; on fait défiler la page pour la voir en entier
    const tb = $('#top').getBoundingClientRect().bottom + 6, r = _gbcr.call(stage), lim = Math.min(innerHeight, $('#prompt').getBoundingClientRect().top) - 6;
    if (stage.offsetTop - scrollY < tb) stage.style.top = (tb + scrollY) + 'px';
    return;
  }
  const tb = $('#top').getBoundingClientRect().bottom + 6, maxH = innerHeight - tb - 6;
  let w = stage.offsetWidth, h = stage.offsetHeight, left = stage.offsetLeft;
  if (!w || !h) return;
  if (h > maxH && maxH > 120) { const w2 = maxH * w / h; left += (w - w2) / 2; w = w2; stage.style.width = w + 'px'; stage.style.left = left + 'px'; }
  if (stage.offsetTop - scrollY < tb) stage.style.top = (tb + scrollY) + 'px';
}
io.onCardStart = async (p, id) => {
  if (FAST()) return;
  if (!pending) setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">joue « ${esc(C[id].name)} »</div>`);
  render();
  if (MOB()) { if (mobTab !== 'board') mobSetTab('board', true); window.scrollTo({ top: 0, behavior: 'auto' }); } // téléphone : le haut du plateau, pour voir tous les bonus de la carte
  const r = stageRect(), img = stage.querySelector('img');
  img.src = 'img/c/' + cardImgId(id); img.dataset.zoom = img.src;
  Object.assign(stage.style, { left: r.x + scrollX + 'px', top: r.y + scrollY + 'px', width: r.w + 'px', display: 'block', visibility: 'visible' });
  stage.querySelector('.bz').className = 'bz';
  const src = (p.i === ME ? $('#hand') : null) || document.querySelector(`#side .pl[data-p="${p.i}"] .av`);
  if (src && !RM()) {
    const s = src.getBoundingClientRect();
    await stage.animate([{ transform: `translate(${s.left - r.x}px,${s.top - r.y}px) scale(.25)`, opacity: .3 }, { transform: 'translate(0,0) scale(1)', opacity: 1 }], { duration: 650 * spd(), easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
  }
  await sleep(250 * spd());
};
io.onCardEnd = async (p) => {
  if (FAST()) { stage.style.display = 'none'; return; }
  render();
  await sleep(350 * spd());
  const r = stage.getBoundingClientRect();
  const dst = !MOB() && document.querySelector(`#tabs .tb`) && p.i === ME ? $('#tabs .tb') : document.querySelector(`#side .pl[data-p="${p.i}"]`);
  if (dst && !RM()) { const d = dst.getBoundingClientRect(); await stage.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d.left + d.width / 2 - r.left - r.width / 2}px,${d.top + 20 - r.top - r.height / 2}px) scale(.12)`, opacity: 0 }], { duration: 600 * spd(), easing: 'ease-in' }).finished; }
  stage.style.display = 'none'; stage.style.visibility = 'visible';
};
io.onUndo = async (p) => {
  stage.style.display = 'none'; stage.style.visibility = 'visible'; ovz.style.display = 'none';
  document.querySelectorAll('.flyi,.flycard,.flyc,.halo,.flt').forEach(x => x.remove());
  prevKeys = null; prevHand = null;
  toast('Tour annulé : vous pouvez rejouer.');
  render();
};
io.onContract = async (p, id) => {
  if (FAST() || RM()) return;
  const src = document.querySelector(`#kA img[data-k="${id}"]`) || $('#kA');
  const dst = document.querySelector(`#side .pl[data-p="${p.i}"] .kts`) || document.querySelector(`#side .pl[data-p="${p.i}"]`);
  if (!src || !dst) return;
  const a = src.getBoundingClientRect(), b = dst.getBoundingClientRect();
  const c = document.createElement('img'); c.className = 'flycard'; c.src = `img/t/${id}.webp`;
  Object.assign(c.style, { left: a.left + scrollX + 'px', top: a.top + scrollY + 'px', width: a.width + 'px' }); document.body.appendChild(c);
  src.style.visibility = 'hidden';
  await c.animate([{ transform: 'none' }, { transform: `translate(${(a.width) * -.1}px,-30px) scale(1.25)`, offset: .25 }, { transform: `translate(${b.left + 20 - a.left}px,${b.top + 10 - a.top}px) scale(${96 / a.width})` }], { duration: 900 * spd(), easing: 'ease-in-out' }).finished;
  c.remove();
};
// recadrage d'un morceau du plateau (style CSS) : centre (cx, cy) et taille sz en unités du plateau, affiché en W px
function boardCrop(img, cx, cy, sz, W) { const k = W / sz; return `width:${W}px;height:${W}px;background-image:url(${img});background-size:${S * k}px ${S * k}px;background-position:${-(cx - sz / 2 - OFF()[0]) * k}px ${-(cy - sz / 2 - OFF()[1]) * k}px`; }
// bonus d'une piste d'influence : la case du bonus, recadrée du plateau, s'affiche dans le bandeau
io.onTrackBonus = async (p, f, pos, label) => {
  if (FAST()) return;
  const img = 'img/b/board' + (G.bk === '4' ? '4' : '3') + (G.round >= 3 || G.revolted ? '_r3' : '') + (MOB() ? '_m' : '') + '.webp';
  const [x, y] = polar(BOARD.infX[f][pos], 1062);
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="tbon"><span class="crp" style="${boardCrop(img, x, y, 140, 78)}"></span><div>${facLogo(f)}<b>Bonus de la piste ${esc(FAC_NAME[f])}</b> (case ${pos})<br>${esc(label)}</div></div>`);
  const b = $('#board').getBoundingClientRect();
  if (b.width && !RM()) { const hx = b.left + (x - OFF()[0]) / S * b.width, hy = b.top + (y - OFF()[1]) / S * b.height; const d = document.createElement('div'); d.className = 'halo'; Object.assign(d.style, { left: hx + scrollX + 'px', top: hy + scrollY + 'px' }); document.body.appendChild(d); setTimeout(() => d.remove(), 900); }
  await sleep((p.i === ME ? 1300 : 900) * spd());
};
// ---------- Révolte (fin de manche II) : flammes, les sièges brûlent, puis le nouveau plateau apparaît en fondu ----------
let rvFx = null;
io.onRevolt = async () => {
  if (FAST()) return;
  if (MOB()) { if (mobTab !== 'board') mobSetTab('board', true); window.scrollTo({ top: 0, behavior: 'auto' }); }
  const b = $('#board'); if (!b) return;
  const wrap = document.createElement('div'); wrap.className = 'rvfx';
  const cv = document.createElement('canvas'), title = document.createElement('div'); title.className = 'rvt'; title.textContent = 'Révolte !';
  wrap.append(cv, title); b.appendChild(wrap);
  const R = b.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(R.width * dpr), H = Math.round(R.height * dpr);
  cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  // particules de flammes qui montent du bas et des sièges
  const seats = [...b.querySelectorAll('.seatm')].map(s => { const r = s.getBoundingClientRect(); return [(r.left + r.width / 2 - R.left) * dpr, (r.top + r.height / 2 - R.top) * dpr]; });
  const parts = [];
  const spawn = (x, y, big) => parts.push({ x, y, vx: (Math.random() - .5) * 0.6 * dpr, vy: -(1.2 + Math.random() * 2.2) * dpr, life: 0, max: 40 + Math.random() * 40, r: (big ? 14 : 8) * (0.6 + Math.random()) * dpr * (W / 900 / dpr + .4) });
  let t0 = performance.now(), intensity = 1, stop = false;
  rvFx = { stop: () => { stop = true; }, setI: v => { intensity = v; }, wrap };
  const frame = now => {
    if (stop) return;
    const el = now - t0;
    const cap = MOB() ? 160 : 340, n = parts.length > cap ? 0 : Math.round((el < 600 ? el / 600 : 1) * (MOB() ? 13 : 26) * intensity); // limite pour rester fluide
    for (let i = 0; i < n; i++) {
      if (seats.length && Math.random() < .45) { const s = seats[(Math.random() * seats.length) | 0]; spawn(s[0] + (Math.random() - .5) * 20 * dpr, s[1], false); }
      else { const x = W * (.06 + Math.random() * .88), half = Math.sqrt(Math.max(0, (W / 2) ** 2 - (x - W / 2) ** 2)), yb = H / 2 + half, yt = Math.max(H / 3, H / 2 - half); spawn(x, yb - Math.pow(Math.random(), 1.6) * (yb - yt), true); } // seulement les deux tiers du bas
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = `rgba(120,20,10,${0.28 * Math.min(1, el / 500) * intensity})`; ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life++; p.x += p.vx + Math.sin((p.life + i) * .15) * .4 * dpr; p.y += p.vy; p.vy *= .995;
      const k = p.life / p.max; if (k >= 1) { parts.splice(i, 1); continue; }
      const rad = p.r * 1.7 * (1 - k * .55), g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, `rgba(255,${(235 - k * 150) | 0},${(140 - k * 130) | 0},${.5 * (1 - k)})`); g.addColorStop(.45, `rgba(255,${(110 - k * 70) | 0},15,${.28 * (1 - k)})`); g.addColorStop(1, 'rgba(110,15,0,0)');
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(.62, 1.75); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); ctx.restore(); // langue de flamme étirée vers le haut
    }
    // le tiers du haut ne brûle pas : on efface ce qui y monte, avec un bord adouci
    ctx.globalCompositeOperation = 'destination-out';
    const fg = ctx.createLinearGradient(0, H * .24, 0, H * .38); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H * .38);
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  title.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.08)', offset: .35 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .8 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.15)' }], { duration: 3200 * spd(), fill: 'forwards' });
  await sleep(700 * spd());
  // les sièges brûlent un à un
  const ss = [...b.querySelectorAll('.seatm')].sort(() => Math.random() - .5);
  await Promise.all(ss.map((s, i) => new Promise(res => setTimeout(() => s.animate([{ filter: 'none', opacity: 1, transform: s.style.transform || 'none' }, { filter: 'brightness(2.2) sepia(1) saturate(4) hue-rotate(-20deg)', opacity: 1, offset: .4 }, { filter: 'brightness(.3)', opacity: 0, transform: (s.style.transform || '') + ' translateY(-30%) scale(.6)' }], { duration: 650 * spd(), fill: 'forwards' }).finished.then(res), i * Math.min(60, 1600 / Math.max(1, ss.length)) * spd()))));
  await sleep(600 * spd());
};
io.onRevoltEnd = async () => {
  if (!rvFx) { render(); return; }
  const b = $('#board'), fx = rvFx; rvFx = null;
  const img = 'img/b/board' + (G.bk === '4' ? '4' : '3') + '_r3' + (MOB() ? '_m' : '') + '.webp';
  const nb = document.createElement('img'); nb.className = 'rvnew'; nb.src = img; nb.alt = '';
  await new Promise(r => { if (nb.complete) r(); else { nb.onload = r; nb.onerror = r; setTimeout(r, 2500); } });
  b.insertBefore(nb, b.firstChild); // sous les pions, au-dessus de l'ancien plateau
  const steps = 30, dur = 2200 * spd();
  nb.animate([{ opacity: 0, filter: 'brightness(1.6) sepia(.6)' }, { opacity: 1, filter: 'none' }], { duration: dur, easing: 'ease-in-out', fill: 'forwards' });
  for (let i = 0; i <= steps; i++) { fx.setI(1 - i / steps); await sleep(dur / steps); } // les flammes s'éteignent pendant le fondu
  fx.stop();
  await fx.wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished; fx.wrap.remove();
  render(); nb.remove();
};

// validation d'un contrat / tuile Révolte : chacun a sa propre image volante (deux animations imbriquées ne se gênent plus)
const mkFly = () => { const el = document.createElement('img'); el.className = 'flycard'; el.alt = ''; el.style.display = 'none'; document.body.appendChild(el); return el; };
function kvSrc(p, slot) {
  if (MOB()) return document.querySelector(`#side .pl[data-p="${p.i}"] [data-kv="${slot}"]`) || document.querySelector(`#side .pl[data-p="${p.i}"]`);
  return document.querySelector(`#tabs .tb[data-p="${p.i}"] [data-kv="${slot}"] img`) || document.querySelector(`#side .pl[data-p="${p.i}"]`);
}
io.onKVal = async (p, id, slot) => {
  if (FAST()) return null;
  const kvEl = mkFly(), src = kvSrc(p, slot), w = Math.min(230, innerWidth * 0.3), h = w * 200 / 162;
  const tx = innerWidth / 2 - w / 2, ty = Math.max(70, innerHeight / 2 - h / 2);
  kvEl.classList.add('kvst'); kvEl.src = `img/t/${id}.webp`; Object.assign(kvEl.style, { display: 'block', position: 'fixed', left: tx + 'px', top: ty + 'px', width: w + 'px' });
  if (src && !RM()) {
    const a = src.getBoundingClientRect(); src.style.visibility = 'hidden';
    await kvEl.animate([{ transform: `translate(${a.left - tx}px,${a.top - ty}px) scale(${a.width / w})` }, { transform: 'translate(0,0) scale(1.08)', offset: .8 }, { transform: 'none' }], { duration: 750 * spd(), easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
  }
  floatText(innerWidth / 2, ty - 6, 'Contrat validé !', '#ffe08a');
  await sleep(350 * spd());
  return kvEl;
};
io.onKValEnd = async (p, id, kvEl) => {
  if (!kvEl) return;
  if (FAST()) { kvEl.remove(); return; }
  render(); await sleep(250 * spd());
  const dst = (!MOB() && document.querySelector(`#tabs .tb[data-p="${p.i}"]`)) || document.querySelector(`#side .pl[data-p="${p.i}"]`);
  if (dst && !RM()) { const r = kvEl.getBoundingClientRect(), d = dst.getBoundingClientRect(); await kvEl.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d.left + d.width / 2 - r.left - r.width / 2}px,${d.top + 30 - r.top - r.height / 2}px) scale(.15)`, opacity: 0 }], { duration: 550 * spd(), easing: 'ease-in' }).finished; }
  kvEl.remove();
};
io.onTile = async (p, id) => {
  if (FAST()) return null;
  const src = document.querySelector(`#tilesA img[data-tile="${id}"]`), pl = document.querySelector(`#side .pl[data-p="${p.i}"]`);
  if (!pl) return null;
  const tlEl = mkFly();
  const d = pl.getBoundingClientRect(), w = 78, tx = d.left + d.width / 2 - w / 2, ty = Math.min(innerHeight - w * 1.4 - 8, Math.max(70, d.top + d.height / 2 - w * .7));
  tlEl.src = `img/t/${id}.webp`; Object.assign(tlEl.style, { display: 'block', position: 'fixed', left: tx + 'px', top: ty + 'px', width: w + 'px' });
  if (src && !RM()) {
    const a = src.getBoundingClientRect(); src.style.visibility = 'hidden';
    await tlEl.animate([{ transform: `translate(${a.left - tx}px,${a.top - ty}px) scale(${a.width / w})` }, { transform: 'translate(0,0) scale(1.15)', offset: .8 }, { transform: 'none' }], { duration: 700 * spd(), easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
  }
  await sleep(200 * spd());
  return tlEl;
};
io.onTileEnd = async (p, id, tlEl) => {
  if (!tlEl) return;
  if (!FAST() && !RM()) await tlEl.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.5)' }], { duration: 300 }).finished;
  tlEl.remove(); render();
};
// paiement : l'or (puis l'éther et les robots) part un par un de la réserve du joueur vers la carte
function flyTo(html, from, to, size) {
  const d = document.createElement('div'); d.className = 'flyi'; d.innerHTML = html; d.style.left = from[0] + scrollX + 'px'; d.style.top = from[1] + scrollY + 'px'; d.style.width = (size || 36) + 'px';
  document.body.appendChild(d);
  const dx = to[0] - from[0], dy = to[1] - from[1];
  return d.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: .2 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: .9 }], { duration: 700 * spd(), easing: 'ease-in-out' }).finished.then(() => d.remove());
}
function chipAdd(el, d) { const t = [...el.childNodes].reverse().find(n => n.nodeType === 3 && /\d/.test(n.textContent)); if (t) t.textContent = Math.max(0, parseInt(t.textContent, 10) + d); }
io.onSeatDone = async () => { if (FAST()) return; render(); await sleep(450 * spd()); };
io.onPay = async (p, pl) => {
  if (FAST() || RM()) return;
  const bb = $('#board').getBoundingClientRect(), to = [bb.left + bb.width / 2, bb.top + Math.min(bb.height, innerHeight - bb.top) / 2];
  const items = [];
  for (let i = 0; i < Math.min(pl.g, 12); i++) items.push(['gold', IC.gold]);
  for (let i = 0; i < Math.min(pl.e, 6); i++) items.push(['ether', IC.ether]);
  for (let i = 0; i < Math.min(pl.robots, 6); i++) items.push(['robot', IC.robot]);
  if (!items.length) return;
  const fl = items.map(([k, ic], i) => new Promise(res => setTimeout(() => {
    const el = document.querySelector(`#side .pl[data-p="${p.i}"] [data-r="${k}"]`); if (!el) return res();
    chipAdd(el, -1); // le compteur baisse au moment où la ressource part
    const b = el.getBoundingClientRect(); flyTo(ic, [b.left + b.width / 2, b.top + b.height / 2], to).then(res);
  }, i * 140 * spd())));
  await Promise.all(fl);
};
io.onMaj = async (m) => {
  if (FAST()) return;
  render();
  const el = document.querySelector(`#majA img[data-maj="${m}"]`);
  if (el && !RM()) el.animate([{ transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,210,74,0)' }, { transform: 'scale(1.25)', boxShadow: '0 0 0 4px #ffd24a, 0 0 24px 8px rgba(255,210,74,.8)', offset: .4 }, { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,210,74,0)' }], { duration: 800 * spd() });
  await sleep(380 * spd());
};
io.onFlip = async (p, id) => {
  if (FAST() || RM()) return;
  const im = document.createElement('img'); im.className = 'lawfly'; im.src = `img/c/${id}a.webp`; document.body.appendChild(im);
  const w = Math.min(320, innerWidth * 0.3);
  Object.assign(im.style, { width: w + 'px', left: (innerWidth - w) / 2 + 'px', top: '16vh' });
  await im.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 450 }).finished;
  await sleep(500);
  await im.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 350, fill: 'forwards' }).finished;
  im.src = `img/c/${id}b.webp`;
  await im.animate([{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }], { duration: 350, fill: 'forwards' }).finished;
  floatText(innerWidth / 2, innerHeight * 0.14, `${C[id].name} se retourne !`, '#ffe08a');
  await sleep(1500);
  await im.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished; im.remove(); render();
};
io.onSpyMove = async (pi, a, b) => {
  if (FAST() || RM()) return;
  const els = [...document.querySelectorAll(`#board img.spy[data-p="${pi}"][data-sz="${a}"]`)], el = els[els.length - 1];
  if (!el) return;
  const bx = spyArea()[b].box, [tx, ty] = boardPt(bx[0] + bx[2] / 2, bx[1] + bx[3] / 2), r = el.getBoundingClientRect();
  const dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
  el.style.zIndex = 30;
  await el.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - 50}px)) scale(1.5)` }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }], { duration: 900 * spd(), easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => { });
};
io.onPlace = async (p, k) => {
  if (FAST()) return;
  render();
  if (RM()) return;
  await sleep(1350 * spd());
};
function fxOrigin(anim) {
  if (anim.zone === 'maj') { const el = document.querySelector(`#majA img[data-maj="${anim.m}"]`); if (el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } }
  if (anim.zone === 'dom') { const pts = DOM_POLY[anim.f], b = $('#board').getBoundingClientRect(); return [b.left + pts.reduce((a, q) => a + q[0], 0) / pts.length / 1200 * b.width, b.top + pts.reduce((a, q) => a + q[1], 0) / pts.length / 1200 * b.height]; }
  if (anim.zone === 'reg') { const [x0, y0, x1, y1] = regBox(anim.r), b = $('#board').getBoundingClientRect(); return [b.left + (x0 + x1) / 2400 * b.width, b.top + (y0 + y1) / 2400 * b.height]; }
  if ((anim.zone === 'tile' || anim.zone === 'kv') && anim.el) { const r = anim.el.getBoundingClientRect(); if (r.width) return [r.left + r.width / 2, r.top + r.height * (anim.zone === 'kv' ? .62 : .55)]; }
  if (anim.zone === 'space') { const sp = E.spaces()[anim.space]; if (sp && sp.bb) return boardPt(sp.bb[0] + sp.bb[2] / 2, sp.bb[1] + sp.bb[3] / 2); }
  const si = stage.querySelector('img'), c = C[anim.card];
  if (!si || !c || stage.style.display !== 'block') { const b = $('#board').getBoundingClientRect(); return [b.left + b.width / 2, b.top + Math.min(b.height, innerHeight - b.top) / 2]; } // repli : centre du plateau
  const r = si.getBoundingClientRect();
  let fx, fy;
  if (anim.zone === 'boost') { fx = .55 + (anim.i % 3) * .14; fy = .9; }
  else if (c.kind === 'F') { fx = .3 + (anim.i % 4) * .16; fy = .74; }
  else { fx = [.17, .5, .83][G.round - 1]; fy = .9; }
  return [r.left + r.width * fx, r.top + r.height * fy];
}
function boardPt(x, y) { const b = $('#board').getBoundingClientRect(); return [b.left + (x - OFF()[0]) / S * b.width, b.top + (y - OFF()[1]) / S * b.height]; }
function fxTarget(type, p, d) {
  const el = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  if (type === 'inf') return el(`[data-mk="inf:${p.i}:${d.f}"]`);
  if (type === 'inc') return el(`[data-mk="inc:${p.i}"]`);
  if (type === 'res' && d.r === 'vp') return el(`[data-mk="vp:${p.i}"]`);
  if (type === 'res') return el(`#side .pl[data-p="${p.i}"] [data-r="${d.r}"]`);
  if (type === 'spy') { const b = spyArea()[d.z].box; return boardPt(b[0] + b[2] / 2, b[1] + b[3] / 2); }
  if (type === 'seat') { const sl = G.asm[d.r]; const xs = sl.map(s => s.x), ys = sl.map(s => s.y); return boardPt((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2); }
  if (type === 'contract') return el('#kA');
  return null;
}
function flyIcon(html, from, toEl, size, dur) {
  if (!toEl) return;
  const t = toEl.getBoundingClientRect();
  const d = document.createElement('div'); d.className = 'flyi'; d.innerHTML = html; d.style.left = from[0] + scrollX + 'px'; d.style.top = from[1] + scrollY + 'px'; d.style.width = (size || 40) + 'px';
  document.body.appendChild(d);
  const dx = t.left + t.width / 2 - from[0], dy = t.top + t.height / 2 - from[1];
  d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 1, offset: .2 }, { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .5 - 60}px)) scale(1.2)`, offset: .6 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)`, opacity: 1 }], { duration: (dur || 850) * spd(), easing: 'ease-in-out' }).finished.then(() => {
    d.remove(); toEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)', filter: 'drop-shadow(0 0 8px #ffd24a)' }, { transform: 'scale(1)' }], { duration: 500 });
  });
}
const RES_ICON = r => ({ gold: IC.gold, ether: IC.ether, robot: IC.robot, rev: IC.rev, vp: IC.vp, draw: IC.card })[r];
io.onFx = async (type, p, d, anim) => {
  if (FAST()) return;
  render();
  if (RM()) return;
  const o = fxOrigin(anim); anim.i++;
  if (anim.zone === 'maj' && type === 'res' && d.r === 'vp') { // majorités : les PV partent vite, l'un après l'autre (tchak tchak tchak)
    const tgt = document.querySelector(`#side .pl[data-p="${p.i}"] .vpb`) || document.querySelector(`[data-mk="vp:${p.i}"]`);
    flyIcon(IC.vp, o, tgt, 36, 620);
    await sleep(280 * spd());
    return;
  }
  const halo = document.createElement('div'); halo.className = 'halo'; halo.style.left = o[0] + scrollX + 'px'; halo.style.top = o[1] + scrollY + 'px'; document.body.appendChild(halo); setTimeout(() => halo.remove(), 1200);
  if (type === 'res' && RES_ICON(d.r)) {
    const tgt = d.r === 'vp' ? (anim.zone !== 'maj' && document.querySelector(`[data-mk="vp:${p.i}"]`)) || document.querySelector(`#side .pl[data-p="${p.i}"] .vpb`) : document.querySelector(`#side .pl[data-p="${p.i}"] [data-r="${d.r}"]`);
    const n = Math.min(d.k || 1, 4);
    for (let i = 0; i < n; i++) { setTimeout(() => flyIcon(RES_ICON(d.r), o, tgt, 38), i * 140); }
    if (d.r === 'rev') { const t = tgt && tgt.getBoundingClientRect(); if (t) setTimeout(() => floatText(t.left + t.width / 2, t.top, '+' + d.k + ' révolte', '#ff8a7a'), 700 * spd()); }
    await sleep((1150 + n * 140) * spd());
    return;
  }
  await sleep((type === 'seat' ? 1400 : 1150) * spd());
};
function showBoost(p, q) {
  const bz = stage.querySelector('.bz');
  bz.className = 'bz on';
  const first = q.o[0].v;
  bz.onclick = () => { bz.className = 'bz'; resolve(first); };
  setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${esc(q.t)} Cliquez la zone de boost entourée de jaune sur la carte (${esc(q.o[0].l.replace('Booster : ', ''))}).</div><div class="opts">${q.o.slice(MOB() ? 0 : 1).map((o, i) => `<button class="opt" data-i="${i + (MOB() ? 0 : 1)}">${esc(o.l)}</button>`).join('')}<button class="opt none" id="oNone">${esc(q.none)}</button></div>`);
  $('#prompt').querySelectorAll('.opt[data-i]').forEach(b => b.onclick = () => { bz.className = 'bz'; resolve(q.o[+b.dataset.i].v); });
  $('#oNone').onclick = () => { bz.className = 'bz'; resolve(null); };
}
let prevKeys = null, prevHand = null; const arriving = {};
function animateNew(b) {
  const els = [...b.querySelectorAll('[data-key]')];
  const keys = new Set(els.map(e => e.dataset.key));
  if (prevKeys && !RM()) {
    for (const el of els) {
      if (prevKeys.has(el.dataset.key)) continue;
      const src = document.querySelector(`#side .pl[data-p="${el.dataset.p}"] .av`) || document.querySelector(`#side .pl[data-p="${el.dataset.p}"]`);
      const r1 = el.getBoundingClientRect(); let dx = 0, dy = -120;
      if (src) { const r0 = src.getBoundingClientRect(); dx = (r0.left + r0.width / 2) - (r1.left + r1.width / 2); dy = (r0.top + r0.height / 2) - (r1.top + r1.height / 2); }
      const base = `translate(-50%,${el.dataset.b})${el.dataset.rot ? ` rotate(${el.dataset.rot}deg)` : ''}`;
      el.animate([
        { transform: `translate(${dx}px,${dy}px) ${base} scale(1.8)`, opacity: 0.2 },
        { transform: `translate(${dx * 0.35}px,${dy * 0.35 - 60}px) ${base} scale(1.5)`, opacity: 1, offset: 0.6 },
        { transform: `${base} scale(1)`, opacity: 1 }
      ], { duration: 850, easing: 'cubic-bezier(.25,.8,.3,1)' }).finished.then(() => { const r = el.getBoundingClientRect(); const ha = document.createElement('div'); ha.className = 'halo end'; ha.style.left = (r.left + r.width / 2 + scrollX) + 'px'; ha.style.top = (r.top + r.height / 2 + scrollY) + 'px'; document.body.appendChild(ha); setTimeout(() => ha.remove(), 1000); el.animate([{ transform: `${base} scale(1.35)` }, { transform: `${base} scale(.9)` }, { transform: `${base} scale(1)` }], { duration: 380 }); }).catch(() => { });
    }
  }
  prevKeys = keys;
}
$('#board').addEventListener('click', ev => {
  const sz = ev.target.closest('[data-szi]');
  if (sz && pending && (pending.q.k === 'spyZone' || spySrc)) { spySrc = null; return resolve(pending.q.o[+sz.dataset.szi].v); }
  const spyEl = ev.target.closest('.spy.pickable');
  if (spyEl && pending) { spySrc = { pi: +spyEl.dataset.p, z: spyEl.dataset.sz }; renderBoard(); return; }
  const rg = ev.target.closest('.reg');
  if (rg && pending && pending.q.k === 'seat') {
    const opts = pending.q.o.filter(o => o.v.r === rg.dataset.r);
    if (opts.length === 1) return resolve(opts[0].v);
    const q = pending.q, p = pending.p;
    setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Quel siège dans la région ${esc(E.regionName(rg.dataset.r))} ?</div><div class="opts">${opts.map((o, i) => `<button class="opt" data-j="${i}">${facLogo(o.f)}Siège ${esc(FAC_NAME[o.f])}</button>`).join('')}<button class="opt none" id="oBack">Retour</button></div>`);
    $('#prompt').querySelectorAll('[data-j]').forEach(b => b.onclick = () => resolve(opts[+b.dataset.j].v));
    $('#oBack').onclick = () => showSeat(p, q);
    return;
  }
  const el = ev.target.closest('.pill'); if (!el || !pending || pending.q.k !== 'turn') return;
  const k = el.dataset.k, ms = legalMap[k]; if (!ms) return;
  const sp = E.spaces()[k];
  let cand = ms;
  if (MOB() && sp.dual && new Set(ms.map(m => m.side)).size > 1) { // case double au doigt : on choisit le côté
    const p = pending.p, sides = [...new Set(ms.map(m => m.side))];
    setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">${pillDesc(k)}</div><div class="opts">${sides.map(s => `<button class="opt" data-ms="${s}">${facLogo(s)}Côté ${esc(FAC_NAME[s])}</button>`).join('')}<button class="opt none" id="oBack">Annuler</button></div>`);
    $('#prompt').querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { const c = ms.filter(m => m.side === b.dataset.ms), m = c.find(m => !m.robots) || c[0]; lastSpace = k; resolve({ t: 'board', k: m.k, side: m.side, robots: m.robots }); });
    $('#oBack').onclick = () => showTurn(p);
    return;
  }
  if (MOB()) { const m = ms.find(m => !m.robots) || ms[0]; lastSpace = k; return resolve({ t: 'board', k: m.k, side: m.side, robots: m.robots }); }
  if (sp.dual) { const r = el.getBoundingClientRect(); const side = (ev.clientX - r.left) < r.width / 2 ? sp.dual[0] : sp.dual[1]; const m2 = ms.filter(m => m.side === side); if (!m2.length) { toast(`Ce côté (${FAC_NAME[side]}) n'est pas disponible.`); return; } cand = m2; }
  const m = cand.find(m => !m.robots) || cand[0];
  lastSpace = k;
  resolve({ t: 'board', k: m.k, side: m.side, robots: m.robots });
});
function pillDesc(k) {
  const sp = E.spaces()[k];
  const fs = sp.dual ? sp.dual.map(f => FAC_NAME[f]).join(' / ') : FAC_NAME[sp.f];
  const n = (sp.inf ? '1 émissaire (sans limite)' : sp.n + ' émissaire' + (sp.n > 1 ? 's' : '')) + (sp.gold ? ' + ' + sp.gold + ' or' : '');
  const e = sp.dual ? 'siège de la faction choisie' : effLabel(sp.e);
  return `<b>${fs}</b> — ${n}<br>${esc(e)}${sp.pI ? '<br>+ jouer une Invention de n’importe quelle couleur' : ''}`;
}
$('#board').addEventListener('mousemove', ev => {
  const el = ev.target.closest('.pill'); const t = $('#tip');
  if (!el) { if (!toast.h) t.hidden = true; return; }
  t.hidden = false; t.style.transform = ''; t.innerHTML = pillDesc(el.dataset.k);
  t.style.left = (ev.clientX + 16) + 'px'; t.style.top = (ev.clientY + 12) + 'px';
});
$('#board').addEventListener('mouseleave', () => { $('#tip').hidden = true; });

// ---------- panneaux ----------
function render() {
  if (!G) return;
  $('#hPhase').textContent = `Manche ${ROMAN[G.round]} — ${PHASE_NAME[G.phase] || ''}`;
  $('#hLaw').textContent = G.law ? `Loi : ${LAWS[G.law].name}` : (G.nextLaw ? `Prochaine loi : ${LAWS[G.nextLaw].name}` : 'Aucune loi en vigueur');
  renderBoard();
  // joueurs
  $('#mypl').innerHTML = playerCard(G.players[ME]);
  $('#players').innerHTML = G.players.filter(q => q.i !== ME).map(q => playerCard(q)).join('');
  // main du joueur
  const me = G.players[ME];
  const choosing = pending && pending.q.k === 'card';
  const playable = choosing ? new Set(pending.q.o.map(o => o.v)) : new Set();
  if (pending && pending.q.k === 'keep4' && keepSel) {
    const q = pending.q;
    $('#me').innerHTML = `${MOB() ? `<div class="keepmaj">${$('#majA').innerHTML}</div>` : ''}<h3>Votre main <small>main de départ : gardez 4 cartes</small></h3><div class="cards keep" id="hand">${q.o.map(o => `<div class="kc"><img src="${o.img}" data-zoom="${o.img}" data-k="${o.v}" class="${keepSel.has(o.v) ? 'sel' : ''}" alt="${esc(o.l)}">${keepSel.size === 4 && [...keepSel][3] === o.v ? '<button class="kok" id="kOk">Valider ?</button>' : ''}</div>`).join('')}</div><div class="keepbar"><span class="kcnt">${keepSel.size}/4 cartes choisies</span></div>`;
    $('#hand').onclick = ev => { const im = ev.target.closest('img[data-k]'); if (!im) return; const v = im.dataset.k; if (keepSel.has(v)) keepSel.delete(v); else if (keepSel.size < 4) keepSel.add(v); render(); };
    if ($('#kOk')) $('#kOk').onclick = () => { if (keepSel.size !== 4) return; const v = [...keepSel]; keepSel = null; resolve(v); if (MOB()) { mobSetTab('board', true); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  } else {
  const srcRect = {}; document.querySelectorAll('#riverA img[data-river]').forEach(e => srcRect[e.dataset.river] = e.getBoundingClientRect());
  const deckEl = document.querySelector('#riverA img[data-deck]'), deckRect = deckEl && deckEl.getBoundingClientRect();
  const newIds = []; if (prevHand) { const pool = prevHand.slice(); for (const id of me.hand) { const k = pool.indexOf(id); if (k >= 0) pool.splice(k, 1); else newIds.push(id); } }
  prevHand = me.hand.slice();
  for (const id of newIds) arriving[id] = Date.now() + 800;
  const selling = sellSel && pending && pending.q.k === 'turn';
  $('#me').innerHTML = `<h3>Votre main <small>${selling ? 'choisissez les cartes à vendre' : me.hand.length + ' carte' + (me.hand.length > 1 ? 's' : '')}</small></h3><div class="cards${choosing ? ' choosing' : ''}${selling ? ' keep sell' : ''}" id="hand">${me.hand.map((id, hi) => `<img src="img/c/${cardImgId(id)}" data-zoom="img/c/${cardImgId(id)}" data-id="${id}" data-hi="${hi}" class="${choosing && playable.has(id) ? 'play' : ''}${selling && sellSel.has(hi) ? ' sel' : ''}" style="${arriving[id] > Date.now() ? 'opacity:0' : ''}" alt="${esc(C[id].name)}">`).join('') || '<span class="note">Aucune carte</span>'}</div>`;
  if (selling) $('#hand').onclick = ev => { const im = ev.target.closest('img[data-hi]'); if (!im) return; const i = +im.dataset.hi; if (sellSel.has(i)) sellSel.delete(i); else sellSel.add(i); showSell(pending.p); };
  if (!RM()) for (const id of newIds) {
    const to = document.querySelector(`#hand img[data-id="${id}"]`); const fr = srcRect[id] || deckRect; if (!to || !fr) continue;
    const t = to.getBoundingClientRect(); const cl = document.createElement('img'); cl.src = srcRect[id] ? 'img/c/' + cardImgId(id) : 'img/c/back.webp'; cl.className = 'flyc';
    Object.assign(cl.style, { left: fr.left + scrollX + 'px', top: fr.top + scrollY + 'px', width: fr.width + 'px' }); document.body.appendChild(cl);
    cl.animate([{ transform: 'none' }, { transform: `translate(${(t.left - fr.left) * .5}px,${(t.top - fr.top) * .5 - 50}px) scale(${(t.width / fr.width + 1) / 2 * 1.15})`, offset: .5 }, { transform: `translate(${t.left - fr.left}px,${t.top - fr.top}px) scale(${t.width / fr.width})` }], { duration: 750, easing: 'ease-in-out' }).finished.then(() => { cl.remove(); const x = document.querySelector(`#hand img[data-id="${id}"]`); if (x) x.style.opacity = ''; });
  }
  }
  // plateaux des joueurs sous la carte
  const order = [me].concat(G.players.filter(q => q !== me && !q.automa));
  if (!MOB() || mobTab === 'players') $('#tabs').innerHTML = order.map(q => `<div class="tb" data-p="${q.i}" style="--pc:${q.color}"><h3>${esc(q.name)}${q === me ? ' (vous)' : ''}</h3>${tableau(q)}</div>`).join('');
  renderAssets(me); appearNew(); mobAuto(); mobBadges();
  if (pending && pending.q.k !== 'turn') { /* garder le prompt */ }
}

// ---------- icônes ----------
const IC = {
  gold: '<img src="img/i/gold.webp" alt="or" title="Or">', ether: '<img src="img/i/ether.webp" alt="éther" title="Éther">',
  robot: '<img src="img/i/robot.webp" alt="robots" title="Robots">', rev: '<img src="img/i/revolt.webp" alt="révolte" title="Révolte">',
  vp: '<img class="ivp" src="img/i/vp.webp" alt="PV" title="Points de victoire">',
  inc: '<svg viewBox="0 0 40 40" title="Revenu"><ellipse cx="22" cy="13" rx="11" ry="4.5" fill="#e9c15b" stroke="#3a2a10" stroke-width="1.6"/><path d="M11 13v9c0 2.5 5 4.5 11 4.5s11-2 11-4.5v-9" fill="#d6a83e" stroke="#3a2a10" stroke-width="1.6"/><path d="M11 17.5c0 2.5 5 4.5 11 4.5s11-2 11-4.5" fill="none" stroke="#3a2a10" stroke-width="1.4"/><path d="M3 30c4-3 9-4 14-2l8 1c2 0 2 3 0 3h-7m-15 4c6-2 12 0 18 0 4 0 9-4 13-8" fill="none" stroke="#e8dcc8" stroke-width="2.4" stroke-linecap="round"/></svg>',
  card: '<img class="icard" src="img/c/back.webp" alt="cartes" title="Cartes">',
  ktr: '<svg viewBox="0 0 34 40"><path d="M4 6l22-3v34H4z" fill="#111" stroke="#e8dcc8" stroke-width="1.6"/><path d="M15 13l3 7-3 9-3-9z" fill="#e8dcc8"/><circle cx="27" cy="31" r="6" fill="#e9c15b" stroke="#3a2a10"/><path d="M24 31l2 2 4-4" stroke="#3a2a10" stroke-width="1.8" fill="none"/></svg>',
};
// inventions jouées : seulement le bandeau du pouvoir (haut de la carte ; milieu pour les secrètes)
function invRow(q) {
  const inv = q.played.filter(id => C[id] && (C[id].kind === 'I' || C[id].kind === 'S'));
  if (!inv.length) return '';
  return `<div class="ktt">Inventions jouées</div><div class="kts">${inv.map(id => `<span class="ivc${C[id].kind === 'S' ? ' sec' + (q.secLv >= 2 ? ' b' : '') : ''}" data-zoom="img/c/${cardImgId(id, q)}" title="${esc(C[id].name)}" style="background-image:url(img/c/${cardImgId(id, q)})"></span>`).join('')}</div>`;
}
function playerCard(q) {
  const cur = G.cur === q.i ? ' cur' : '';
  if (q.automa) return `<div class="pl${cur}" data-p="${q.i}" style="--pc:${q.color}"><div class="plh"><img class="av" src="${mimg('em1', q.color)}" alt=""><div class="nm">Automa<small>Joueur fantôme (règle à 2)</small></div></div><div class="chips"><span class="chip"><img src="${mimg('em1', q.color)}" alt="">${q.em}</span><span class="chip"><img src="${mimg('seat', q.color)}" alt="">${E.seatsTotal(q)}</span><span class="chip"><img src="${mimg('spy', q.color)}" alt="">${E.spiesOn(q)}</span></div></div>`;
  const st = q.passed && G.phase === 'actions' ? 'a passé' : (G.cur === q.i ? 'joue…' : '');
  return `<div class="pl${cur}" data-p="${q.i}" style="--pc:${q.color}">
  <div class="plh"><img class="av" src="${mimg('em1', q.color)}" alt=""><div class="nm">${esc(q.name)}${q.i === ME ? ' <span style="font-size:14px;color:var(--mute)">(vous)</span>' : ''}<small>${st || '&nbsp;'}</small></div><span class="chip inch" data-r="inc" title="Revenu">${IC.inc}${incomeValue(q.inc)}</span><div class="vpb" data-r="vp" title="Points de victoire">${IC.vp}${q.vp}</div></div>
  <div class="chips"><span class="chip" data-r="gold" title="Or">${IC.gold}${q.gold}</span><span class="chip" data-r="ether" title="Éther">${IC.ether}${q.ether}</span><span class="chip" data-r="robot" title="Robots">${IC.robot}${q.robot}</span><span class="chip" data-r="rev" title="Révolte">${IC.rev}${q.rev}</span></div>
  <div class="chips"><span class="chip" title="Émissaires restants"><img src="${mimg('em1', q.color)}" alt="">${q.em}</span><span class="chip" title="Espions disponibles (pas encore posés)"><img src="${mimg('spy', q.color)}" alt="">${Math.max(0, E.spMax(q) - E.spiesOn(q))}</span><span class="chip" data-r="draw" title="Cartes en main">${IC.card}${q.hand.length}</span><span class="chip" data-r="tiles" title="Tuiles Révolte prises"><img class="tli" src="img/i/tilei.webp" alt="">${q.tiles.length}</span></div>
  <div class="badges">${[['INV', 'SCI', 'ORF', 'INS'], ['arme', 'pers', 'cons', 'gear']].map(grp => `<span class="bgrp">${grp.map(b => { const n = E.badgeCount(q, b); return `<span class="${n ? '' : 'none'}" title="${BADGE_NAME[b]}"><img src="img/i/b_${b}.webp" alt="${BADGE_NAME[b]}">${n ? n : ''}</span>`; }).join('')}</span>`).join('')}</div><div class="ktt">Contrat</div><div class="kts">${q.ktr.slice(0, q.slots).map((id, ki) => !id ? `<span class="ktc empty" title="Emplacement libre : ${esc(E.slotLabel(q, ki))} en posant un contrat"><img src="img/i/${ki === 2 ? 'ks2_' + q.color.slice(1) : 'ks' + ki}.webp" alt=""></span>` : `<span class="ktc${valPick(q, ki) ? ' pick' : ''}" data-kv="${ki}" data-zoom="img/t/${id}.webp" title="${esc(CONTRACT_TXT[id])}" style="background-image:url(img/t/${id}.webp)"></span>`).join('')}<span class="kvn" title="Contrats validés"><img src="img/i/kval.webp" alt="">${q.kval.length}</span></div>${invRow(q)}</div>`;
}
const REV_POS = [[945, 645], [915, 590], [945, 540], [915, 490], [945, 440], [915, 385], [945, 335]];
function tableau(q) {
  const P = (x, y, w, hh) => `left:${x / 11}%;top:${y / 7.89}%;width:${w / 11}%;height:${hh / 7.89}%`;
  let h = `<div class="tbrow"><div class="pboard" style="background-image:url(img/b/pb_${q.color.slice(1)}.webp)">`;
  // éther + or (case du haut), robots (case du dessous)
  const toks = (img, n, max) => Array.from({ length: Math.min(n, max) }, () => `<img class="tk" src="img/i/${img}.webp" alt="">`).join('');
  h += `<div class="pz" style="${P(108, 50, 210, 150)}">${toks('ether', q.ether, 4)}${toks('gold', Math.min(4, Math.ceil(q.gold / 5)), 4)}<span class="cnt">${q.ether} éther · ${q.gold} or</span></div>`;
  h += `<div class="pz" style="${P(108, 232, 210, 150)}">${toks('robot', q.robot, 8)}<span class="cnt">${q.robot} robot${q.robot > 1 ? 's' : ''}</span></div>`;
  // contrats
  [65, 290, 515].forEach((y, i) => {
    const k = q.ktr[i];
    if (i >= q.slots) return;
    h += k ? `<div class="pz k${E.contractOK(q, k, false) ? ' ok' : ''}${valPick(q, i) ? ' pick' : ''}" data-kv="${i}" style="${P(335, y, 162, 200)}"><img src="img/t/${k}.webp" data-zoom="img/t/${k}.webp" alt=""></div>` : '';
  });
  // tuiles révolte (3 emplacements, au-delà empilées sur le 3e)
  q.tiles.forEach((id, i) => { const slot = Math.min(i, 2), y = [50, 268, 488][slot] + (i > 2 ? (i - 2) * 14 : 0); h += `<div class="pz t" style="${P(602 + (i > 2 ? (i - 2) * 8 : 0), y, 168, 200)}"><img src="img/t/${id}.webp" data-zoom="img/t/${id}.webp" alt=""></div>`; });
  // espions disponibles
  const avail = Math.max(0, E.spMax(q) - E.spiesOn(q));
  // emplacements (repère 1100 × 789) : les deux trous en pyramide du plateau joueur (3e et 4e espions par-dessus, légèrement décalés)
  const SPY_SLOT = [[869, 88.5], [984, 88.5], [877, 82], [992, 82]];
  for (let i = 0; i < avail; i++) { const s = SPY_SLOT[Math.min(i, 3)]; h += `<img class="spa" src="${mimg('spy', q.color)}" style="left:${s[0] / 11}%;top:${s[1] / 7.89}%;z-index:${2 + i}" alt="">`; }
  // marqueur révolte
  const rp = REV_POS[q.rev] || REV_POS[0];
  h += `<img class="revm" src="${mimg('revolt', q.color)}" style="left:${rp[0] / 11}%;top:${rp[1] / 7.89}%" alt="Révolte ${q.rev}">`;
  h += `</div>`;
  // cartes posées
  const fcards = q.played.filter(id => C[id].kind === 'F'), inv = q.played.filter(id => C[id].kind !== 'F');
  h += `<div>`;
  h += `<div class="sub" style="margin-top:0">Cartes posées <small style="font-family:'Josefin Sans';color:var(--mute)">${fcards.length} faction · ${inv.length} invention${inv.length > 1 ? 's' : ''}</small></div><div class="tab">`;
  for (const f of FACS) { const cs = fcards.filter(id => C[id].fac === f); if (cs.length) h += `<div class="casc">${cs.map(id => `<img src="img/c/${id}.webp" data-zoom="img/c/${id}.webp" alt="${esc(C[id].name)}">`).join('')}</div>`; }
  if (!fcards.length) h += '<span class="note">Aucune carte faction</span>';
  h += `</div><div class="invrow">${inv.map(id => `<img src="img/c/${cardImgId(id, q)}" data-zoom="img/c/${cardImgId(id, q)}" alt="${esc(C[id].name)}">`).join('')}</div></div></div>`;
  return h;
}
function nextHint(p, f) {
  for (let l = p.inf[f] + 1; l <= 11; l++) { const b = TRACK[f][l]; if (b) return `<br><span style="color:var(--mute)">${l} : ${b === 'PW' ? PW_TXT[f][PW_LV[f].indexOf(l)] : esc(effLabel(b))}</span>`; }
  return '';
}



const DOM_CORNER = { INV: 'tl', SCI: 'tr', INS: 'bl', ORF: 'br' };
function domCorners() {
  const R = 0.497, M = 0.008, HD = 0.034, RH = 0.039;
  let h = '';
  for (const f of FACS) {
    const c = DOM_CORNER[f], top = c[0] === 't', left = c[1] === 'l';
    const rows = G.players.map(q => ({ q, ...E.domDetail(q, f) })).filter(x => x.pts > 0).sort((a, b) => b.pts - a.pts || b.spies - a.spies);
    const yOf = i => top ? M + HD + i * RH : 1 - M - HD - (rows.length - i) * RH; // haut de la ligne (1re place toujours en haut)
    const hx = left ? `left:${M * 100}%` : `right:${M * 100}%`;
    h += `<div class="domh ${c}" data-dh="${f}" style="${hx};top:${(top ? M : 1 - M - HD) * 100}%;height:${HD * 100}%" title="Domination ${FAC_NAME[f]} (en direct)"><img src="img/i/b_${f}.webp" alt=""><span>Domination</span></div>`;
    rows.forEach((x, i) => {
      const y = yOf(i), yIn = top ? y + RH : y; // bord le plus proche du centre
      const dy = 0.5 - yIn, wmax = R - Math.sqrt(Math.max(0, R * R - dy * dy)) - M; // largeur libre jusqu'à l'arc
      const n = x.em + x.spies, step = Math.max(0.25, Math.min(0.95, (wmax * 100 - 5.2 - 2.9) / Math.max(1, n - 1)));
      let ic = '';
      for (let j = 0; j < x.em; j++) ic += `<img src="${mimg('em1', x.q.color)}" style="left:${j * step}cqw" alt="">`;
      for (let j = 0; j < x.spies; j++) ic += `<img class="sp" src="${mimg('spy', x.q.color)}" style="left:${(x.em + j) * step}cqw" alt="">`;
      h += `<div class="domr ${c}" data-dk="${f}:${x.q.i}" style="${hx};top:${y * 100}%;height:${RH * 100}%;width:${wmax * 100}%" title="${esc(x.q.automa ? 'Automa' : x.q.name)} : force ${x.pts} (${x.em} émissaire${x.em > 1 ? 's' : ''}, ${x.spies} espion${x.spies > 1 ? 's' : ''})"><b style="color:${x.q.color}">${x.pts}</b>${domGain && domGain.f === f && domGain.g[x.q.i] ? `<i class="dgain">${domGain.g[x.q.i]}</i>` : ''}<span class="stk" style="width:${(n - 1) * step + 2.9}cqw">${ic}</span></div>`;
    });
  }
  return h;
}
let prevDom = {}, domGain = null, zoneHL = null;
function animateDom(b) {
  const cur = {};
  b.querySelectorAll('.domr').forEach(el => { cur[el.dataset.dk] = el.style.top; const o = prevDom[el.dataset.dk];
    if (RM()) return;
    if (o === undefined) el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 450 });
    else if (o !== el.style.top) { const d = (parseFloat(o) - parseFloat(el.style.top)) / 100 * b.offsetHeight; el.animate([{ transform: `translateY(${d}px)`, background: 'rgba(241,212,140,.45)' }, { transform: 'none', background: 'transparent' }], { duration: 700, easing: 'cubic-bezier(.3,.8,.3,1)' }); }
  });
  prevDom = cur;
}

// ---------- fin de manche : zones entourées, une par une ----------
const DOM_POLY = (() => {
  const C = 600, R = 486, arc = (a0, a1) => { const out = [], n = 28; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; out.push([C + R * Math.cos(a), C + R * Math.sin(a)]); } return out; };
  return {
    INV: [...arc(-90, -177.7), [330, 582], [385, 425], [505, 418], [510, 375], [600, 372]],
    SCI: [...arc(-90, -1.7), [880, 585], [810, 418], [700, 415], [690, 372], [600, 372]],
    INS: [...arc(90, 178.6), [330, 592], [385, 612], [385, 780], [530, 780], [530, 912], [545, 925], [545, 1060], [600, 1060]],
    ORF: [...arc(90, -0.9), [880, 592], [815, 612], [815, 780], [670, 780], [670, 912], [655, 925], [655, 1060], [600, 1060]],
  };
})();
const ovz = document.createElement('div'); ovz.id = 'ovz'; document.body.appendChild(ovz);
function zoneShow(shapeSvg, cx, cy, title, rows, above) {
  const b = $('#board').getBoundingClientRect();
  Object.assign(ovz.style, { left: b.left + scrollX + 'px', top: b.top + scrollY + 'px', width: b.width + 'px', height: b.height + 'px', display: 'block' });
  zoneHL = shapeSvg; renderBoard();
  ovz.innerHTML = `${title ? `<div class="ovp${above ? ' above' : ''}" style="left:${cx / 12}%;top:${cy / 12}%"><h4>${title}</h4><table>${rows}</table></div>` : ''}`;
  const zs = document.querySelector('#board .zhl'); if (zs) zs.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  if (title) ovz.querySelector('.ovp').animate([{ opacity: 0, transform: `translate(-50%,${above ? '-100%' : '-50%'}) scale(.6)` }, { opacity: 1, transform: `translate(-50%,${above ? '-100%' : '-50%'}) scale(1)` }], { duration: 450, delay: 350, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
}
const rowHtml = (p, v, extra) => `<tr><td><span class="fdot" style="background:${p.color}"></span>${esc(p.automa ? 'Automa' : p.name)}</td><td class="v">${v}</td><td class="pt">${extra || ''}</td></tr>`;
io.onDom = async (f, list) => {
  if (FAST()) return;
  render();
  const pts = DOM_POLY[f], cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  domGain = { f, g: {} }; list.forEach(x => { if (x.rank === 1) domGain.g[x.p.i] = G.round === 3 ? '+siège +1 PV' : '+siège'; else if (x.rank === 2) domGain.g[x.p.i] = '+1 influence'; });
  render();
  zoneShow(`<polygon class="ovs" points="${pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}"/>`, cx, cy, null, '');
  await sleep(2600 * spd());
};
function regBox(r) { const sl = G.asm[r], o = OFF(), k = 1200 / S; const xs = sl.map(s => (s.x - o[0]) * k), ys = sl.map(s => (s.y - o[1]) * k); return [Math.min(...xs) - 22, Math.min(...ys) - 22, Math.max(...xs) + 22, Math.max(...ys) + 22]; }
io.onSupport = async (r, list) => {
  if (FAST()) return;
  render();
  const [x0, y0, x1, y1] = regBox(r);
  const rows = list.filter(x => x.v > 0).sort((a, b) => b.v - a.v).map(x => rowHtml(x.p, x.v + ' siège' + (x.v > 1 ? 's' : ''), x.pts ? '+' + x.pts + ' PV' : '')).join('') || '<tr><td>Aucun siège</td></tr>';
  zoneShow(`<rect class="ovs" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="16"/>`, (x0 + x1) / 2, y0 - 12, `Soutien ${esc(E.regionName(r))}`, rows, true);
  await sleep(2400 * spd());
};
io.onZoneEnd = async () => {
  domGain = null;
  if (FAST()) { zoneHL = null; ovz.style.display = 'none'; return; }
  render(); await sleep(500 * spd());
  zoneHL = null; render();
  await ovz.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350 }).finished.catch(() => { });
  ovz.style.display = 'none'; ovz.innerHTML = '';
};
io.onLaw = async (id) => {
  if (FAST()) return;
  render();
  const im = document.createElement('img'); im.className = 'lawfly'; im.src = `img/c/law_${id}.webp`; document.body.appendChild(im);
  const w = Math.min(420, innerWidth * 0.36);
  Object.assign(im.style, { width: w + 'px', left: (innerWidth - w) / 2 + 'px', top: '18vh' });
  await im.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished;
  await sleep(2000);
  const t = document.querySelector('#board .lawc'), a = im.getBoundingClientRect();
  if (t && !RM()) { const r = t.getBoundingClientRect(); await im.animate([{ transform: 'none' }, { transform: `translate(${r.left + r.width / 2 - a.left - a.width / 2}px,${r.top + r.height / 2 - a.top - a.height / 2}px) scale(${r.width / a.width})` }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).finished; }
  im.remove(); render();
};

// ---------- zoom des cartes ----------
let zoomT = null, zoomEl = null;
const SECRET_TXT = {
  S01: ['Chaque fois que vous posez une Invention (celle-ci comprise), vous pouvez acheter une tuile Révolte avec une réduction de 1.', 'Chaque fois que vous posez une Invention, vous pouvez acheter une tuile Révolte avec une réduction de 1, puis vous gagnez 1 révolte.'],
  S02: ['Quand vous posez (sans le déplacer) votre 2e espion, et seulement le 2e, prenez un contrat.', 'Quand vous posez (sans les déplacer) vos 2e, 3e et 4e espions, prenez un contrat à chaque fois.'],
  S03: ['Quand vous posez un émissaire, vous pouvez payer 1 or pour déplacer un de vos espions (de n\u2019importe où).', 'Quand vous posez un émissaire, vous pouvez payer 2 or pour poser un espion où vous voulez, ou déplacer gratuitement un de vos espions.'],
  S04: ['Une fois par tour : défaussez ou dépensez 3 éléments au total (cartes de votre main et/ou robots) pour prendre un contrat.', 'Une fois par tour : même effet pour seulement 2 éléments (cartes de votre main et/ou robots).'],
};
function hideZoom() { zoomEl = null; clearTimeout(zoomT); $('#zoom').style.display = 'none'; $('#zinfo').style.display = 'none'; $('#zoom2').style.display = 'none'; }
document.addEventListener('mouseover', ev => {
  if (MOB()) return; // au doigt : appui long
  const im = ev.target.closest('[data-zoom]');
  if (im === zoomEl) return;
  hideZoom(); zoomEl = im;
  if (!im) return;
  zoomT = setTimeout(() => { if (zoomEl === im && document.body.contains(im)) zoomShow(im, false); }, im.closest('#prompt') ? 500 : 750);
});
function zoomShow(im, mob) {
  const z = $('#zoom');
  z.src = im.dataset.zoom; z.style.display = 'block';
  const sm = /\/(S0\d)([ab])\.webp/.exec(im.dataset.zoom), z2 = $('#zoom2');
  let big = /\/(t)\//.test(z.src) ? 220 : 300;
  let x, y;
  if (mob) {
    big = Math.min(sm ? (innerWidth - 30) / 2 : innerWidth * (/\/(t)\//.test(z.src) ? .6 : .78), 340);
    x = (innerWidth - (sm ? big * 2 + 10 : big)) / 2; y = 52;
  } else {
    const r = im.getBoundingClientRect();
    x = r.left - big - 14; if (x < 8) x = r.right + 14;
    if (x + big > innerWidth - 8) x = Math.max(8, innerWidth - big - 8);
    y = Math.min(window.innerHeight - big * 1.45, Math.max(8, r.top - 40));
  }
  z.style.width = big + 'px'; z.style.left = x + 'px'; z.style.top = y + 'px';
  if (sm) { // recto / verso côte à côte
    z2.src = `img/c/${sm[1]}${sm[2] === 'a' ? 'b' : 'a'}.webp`; z2.style.width = big + 'px'; z2.style.display = 'block';
    let x2 = x + big + 10; if (x2 + big > innerWidth - 8) { x2 = x; z.style.left = (x - big - 10) + 'px'; }
    z2.style.left = x2 + 'px'; z2.style.top = y + 'px';
  }
  if (sm && SECRET_TXT[sm[1]]) { // descriptif écrit du pouvoir permanent
    const zi = $('#zinfo'), st = SECRET_TXT[sm[1]];
    zi.innerHTML = `<h4>${esc(C[sm[1]].name)} — pouvoir permanent</h4><p class="case"><b>Niveau 1</b> (face A) : ${esc(st[0])}</p><p class="case"><b>Niveau 2</b> (face B, influence Scientistes à 8) : ${esc(st[1])}</p>`;
    const l = Math.min(parseFloat(z.style.left), parseFloat(z2.style.left)), wd = big * 2 + 10;
    zi.style.width = wd + 'px'; zi.style.left = l + 'px'; zi.style.display = 'block';
    let top = parseFloat(z.style.top) + z.getBoundingClientRect().height + 8; if (!z.getBoundingClientRect().height) top = parseFloat(z.style.top) + big * 1.4 + 8;
    if (top + zi.offsetHeight > innerHeight - 8) top = Math.max(8, parseFloat(z.style.top) - zi.offsetHeight - 8);
    zi.style.top = top + 'px';
  }
  if (im.dataset.maj) majInfo(im.dataset.maj, +im.dataset.mr, x, big, z);
}
function majTable(hs, valf) {
  const list = hs.map(q => ({ q, p: q, v: valf(q) })).sort((a, b) => b.v - a.v);
  const rk = new Map(E.rank(list).map(x => [x.p, x.rank]));
  return list.map(o => { const rank = rk.get(o.q) || '–'; const pts = rank === 1 ? 3 : rank === 2 ? 1 : 0; return `<tr><td class="rk">${rank}</td><td><span class="fdot" style="background:${o.q.color}"></span>${esc(o.q.name)}${o.q.i === ME ? ' <small>(vous)</small>' : ''}</td><td class="v">${o.v}</td><td class="pt">${pts ? '+' + pts + ' PV' : ''}</td></tr>`; }).join('');
}
// classement compact sous une majorité (téléphone) : le premier en haut, nom à sa couleur + valeur
function majRank(m) {
  const hs = G.players.filter(q => !q.automa);
  const val = q => m === 'PERM' ? ({ L: q.tiles.length, R: q.kval.length, X: q.tiles.length + q.kval.length })[E.permSide()] : E.majValue(q, m);
  const list = hs.map(q => ({ q, v: val(q) })).sort((a, b) => b.v - a.v);
  return `<div class="mrk">${list.map(o => `<div style="color:${o.q.color}"><span>${esc(o.q.name)}</span><b>${o.v}</b></div>`).join('')}</div>`;
}
function majInfo(m, rd, x, big, z) {
  const zi = $('#zinfo'), hs = G.players.filter(q => !q.automa);
  if (m === 'PERM') { // les deux cas possibles selon le camp majoritaire de l'Assemblée en manche III
    const side = E.permSide(), cur = s => side === s ? ' <small class="curc">(cas actuel)</small>' : '';
    zi.innerHTML = `<h4>Tuile permanente</h4><p class="when">Décomptée en fin de manche III · 1er : 3 PV · 2e : 1 PV${G.automa ? ' · à 2 joueurs : au moins 5' : ''}</p>
      <p class="case">${facLogo('L')} Plus de sièges à gauche (Invisibles / Insurgés) : <b>tuiles Révolte</b>${cur('L')}</p><table>${majTable(hs, q => q.tiles.length)}</table>
      <p class="case">${facLogo('R')} Plus de sièges à droite (Scientistes / Orfèvres) : <b>contrats validés</b>${cur('R')}</p><table>${majTable(hs, q => q.kval.length)}</table>
      ${side === 'X' ? '<p class="note">Aucun camp majoritaire pour l\u2019instant : en cas d\u2019égalité, tuiles + contrats sont additionnés.</p>' : ''}`;
    zi.style.width = Math.max(big, 300) + 'px'; zi.style.left = x + 'px'; zi.style.display = 'block';
    const zr = z.getBoundingClientRect(); let top = (zr.height ? zr.bottom : parseFloat(z.style.top) + big * 0.7) + 8;
    if (top + zi.offsetHeight > innerHeight - 8) top = Math.max(8, parseFloat(z.style.top) - zi.offsetHeight - 8);
    zi.style.top = top + 'px'; return;
  }
  const list = hs.map(q => ({ q, p: q, v: E.majValue(q, m) })).sort((a, b) => b.v - a.v);
  const rk = new Map(E.rank(list).map(x => [x.p, x.rank]));
  const rows = list.map(o => { const rank = rk.get(o.q) || '–'; const pts = rank === 1 ? 3 : rank === 2 ? 1 : 0; return `<tr><td class="rk">${rank}</td><td><span class="fdot" style="background:${o.q.color}"></span>${esc(o.q.name)}${o.q.i === ME ? ' <small>(vous)</small>' : ''}</td><td class="v">${o.v}</td><td class="pt">${pts ? '+' + pts + ' PV' : ''}</td></tr>`; }).join('');
  const M = m === 'PERM' ? { txt: 'Tuile permanente : ' + ({ L: 'tuiles Révolte possédées (camp Invisibles / Insurgés majoritaire)', R: 'contrats validés (camp Scientistes / Orfèvres majoritaire)', X: 'tuiles Révolte + contrats validés (selon le camp majoritaire de l\u2019Assemblée en manche III)' })[E.permSide()], t2: [5, 5] } : MAJ[m];
  const th = G.automa && M.t2 ? `<p class="th">À 2 joueurs : il faut au moins ${M.t2[rd === 2 ? 0 : 1]} pour marquer.</p>` : '';
  zi.innerHTML = `<h4>${esc(M.txt)}</h4><p class="when">Décomptée en fin de manche ${rd === 2 ? 'II' : 'III'} · 1er : 3 PV · 2e : 1 PV</p><table>${rows}</table>${th}<p class="note">Classement actuel. Égalité : même rang ; à 0, on ne marque rien.</p>`;
  zi.style.width = big + 'px'; zi.style.left = x + 'px'; zi.style.display = 'block';
  const zr = z.getBoundingClientRect(); let top = (zr.height ? zr.bottom : parseFloat(z.style.top) + big * 0.7) + 8;
  if (top + zi.offsetHeight > innerHeight - 8) top = Math.max(8, parseFloat(z.style.top) - zi.offsetHeight - 8);
  zi.style.top = top + 'px';
}
// ---------- fenêtres ----------
function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="in"><button class="x">Fermer</button>${html}</div>`; m.onclick = ev => { if (ev.target === m || ev.target.classList.contains('x')) m.remove(); }; document.body.appendChild(m); return m; }
$('#bAid').onclick = () => modal(`<h2>Aide de jeu</h2><p><a class="pdfb" href="docs/ITHERIA_aide_de_jeu.pdf" target="_blank" rel="noopener" download>Télécharger l\u2019aide de jeu (PDF)</a></p><div class="aid"><img src="img/b/aid1.webp" alt=""><img src="img/b/aid2.webp" alt=""></div><h3>Pistes d'influence</h3><p>${FACS.map(f => `<b style="color:${FAC_COL[f]}">${FAC_NAME[f]}</b> : ${PW_LV[f][0]} → ${PW_TXT[f][0]} · ${PW_LV[f][1]} → ${PW_TXT[f][1]}`).join('<br>')}</p>`);
$('#bLog').onclick = () => { let cur = 0; modal(`<h2>Journal</h2><div class="log">${G.log.map(l => { const hd = l.r !== cur ? `<div class="h">Manche ${ROMAN[l.r]}</div>` : ''; cur = l.r; return hd + `<div>${esc(l.m)}</div>`; }).join('')}</div>`); };
$('#bMenu').onclick = () => { const m = modal(`<h2>Menu</h2><p>Quitter la partie en cours ?${window.NETG || TUTO ? '' : ' Elle est sauvegardée : tu pourras la reprendre depuis le menu, même après avoir fermé l\u2019application.'}</p><div class="mrow"><button class="big" id="quit">Retour au menu principal</button><button class="big alt" id="mAid2">Aide de jeu</button><a class="big alt pdfb" href="docs/ITHERIA_aide_de_jeu.pdf" target="_blank" rel="noopener" download>Aide de jeu (PDF)</a></div>`); m.querySelector('#mAid2').onclick = () => { m.remove(); $('#bAid').click(); }; m.querySelector('#quit').onclick = () => { if (window.NETG && window.NETAPI) { m.remove(); window.NETAPI.quit(); window.NETAPI.netStart(); } else location.reload(); }; };
$('#side').addEventListener('click', ev => {
  if (ev.target.closest('.pick')) return;
  const el = ev.target.closest('.pls .pl'); if (!el) return; const q = G.players[+el.dataset.p]; if (q.automa) return;
  modal(`<h2 style="color:${q.color}">${esc(q.name)} — ${q.vp} PV</h2><div style="width:min(760px,86vw)">${playerCard(q)}${tableau(q)}</div>`);
});
function endModal(res) {
  const me = res.findIndex(r => r.i === ME);
  const src = i => (G.vpSrc && G.vpSrc[i]) || {};
  const rows = [
    ['Points de victoire', q => `<b>${q.vp}</b>`],
    ['PV pendant les actions (cartes, contrats, pistes)', q => src(q.i).actions || 0],
    ['PV de domination', q => src(q.i).domination || 0],
    ['PV de soutien (sièges)', q => src(q.i).soutien || 0],
    ['PV de majorités', q => src(q.i).majorite || 0],
    ['Autres PV (revenus, révolte, loi)', q => q.vp - ['actions', 'domination', 'soutien', 'majorite'].reduce((a, k) => a + (src(q.i)[k] || 0), 0)],
    ['Sièges à l’Assemblée', q => E.seatsTotal(q)],
    ['Espions posés', q => E.spiesOn(q)],
    ['Influence Invisibles / Scientistes / Orfèvres / Insurgés', q => FACS.map(f => q.inf[f]).join(' / ')],
    ['Revenu (or par manche)', q => incomeValue(q.inc)],
    ['Cartes jouées', q => q.played.length],
    ['dont Inventions', q => E.inventions(q)],
    ['Contrats validés', q => q.kval.length],
    ['Tuiles Révolte', q => q.tiles.length],
    ['Or / Éther / Robots restants', q => `${q.gold} / ${q.ether} / ${q.robot}`],
    ['Cartes en main', q => q.hand.length],
  ];
  const ps = res.map(r => G.players[r.i]);
  const tbl = `<table class="endt"><thead><tr><th></th>${ps.map((q, k) => `<th style="color:${q.color}">${k + 1}. ${esc(q.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td>${l}</td>${ps.map(q => `<td>${f(q)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  modal(`<h2>${me === 0 ? 'Victoire ! Votre famille dirige Itheria.' : 'Fin de partie'}</h2>${tbl}<p class="note">Départage : ${res.map(r => esc(r.name) + ' ' + r.tb).join(' · ')}</p><button class="big" onclick="location.reload()">Nouvelle partie</button>`);
  setPrompt(`<div class="who">Partie terminée</div><div class="t">${esc(res[0].name)} l'emporte avec ${res[0].vp} PV.</div>`);
}
document.addEventListener('click', ev => {
  const im = ev.target.closest('#hand img.play'); if (!im || !pending || pending.q.k !== 'card') return;
  resolve(im.dataset.id);
});
function startNet(players, seed, mySeat, levels) {
  G = Engine.newGame({ players, seed });
  G.players.forEach(q => { if (q.ai) q.lvl = 'difficile'; });
  G.first = seed % players.length;
  ME = Math.max(0, mySeat); prevKeys = null; prevHand = null; pending = null; ticker.length = 0;
  E = new Engine(G, io); E.net = true;
  $('#menu').hidden = true; $('#lobby').hidden = true; $('#app').hidden = false;
  render();
  return E;
}
function abortPending() { if (pending) { pending = null; } }

// ================= interface téléphone =================
const MQ = matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 520px)');
const MOB = () => document.body.classList.contains('mob');
let mobTab = 'board', mobLastK = null;
function mobApply() { document.body.classList.toggle('mob', MQ.matches); if (MQ.matches) mobSetTab(mobTab, true); else delete document.body.dataset.mt; }
function mobSetTab(t, quiet) {
  mobTab = t; document.body.dataset.mt = t;
  document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('on', b.dataset.mt === t));
  if (!quiet) { window.scrollTo(0, 0); hideZoom(); }
  if (t === 'players' && G) render(); // les plateaux des joueurs ne sont dessinés que dans cet onglet (téléphone)
}
// panneau qui contient un élément (pour afficher le bon onglet, ou viser son bouton quand il est caché)
function mobPanelOf(el) {
  if (!el || !el.closest) return null;
  if (el.closest('#board,#me,#side')) return 'board';
  if (el.closest('#tabs')) return 'players';
  if (el.closest('#riverA')) return 'river';
  if (el.closest('#kA')) return 'contracts';
  if (el.closest('#tilesA')) return 'contracts';
  if (el.closest('#majA')) return 'goals';
  return null;
}
function mobShow(el) { const t = mobPanelOf(el); if (MOB() && t && t !== mobTab) mobSetTab(t); }
// un élément caché (autre onglet) : les animations visent le bouton de son onglet
const _gbcr = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () {
  const r = _gbcr.call(this);
  if (r.width || r.height || !document.body.classList.contains('mob') || this.id === 'mtabs') return r;
  const t = mobPanelOf(this), b = t && document.querySelector(`#mtabs button[data-mt="${t}"]`);
  return b ? _gbcr.call(b) : r;
};
// onglet ouvert automatiquement quand le jeu attend un choix à un endroit précis
const MOB_AUTO = { keep4: 'board', card: 'board', discard1: 'board', discardX: 'board', river: 'river', tile: 'contracts', seat: 'board', spyZone: 'board', spyMove: 'board', moveEnemySpy: 'board', enemySeat: 'board', enemySeatMove: 'board', seatRemove: 'board', spyRemove: 'board', validate: 'board', slot: 'board' };
const MOB_SCROLL = { turn: '#board', keep4: '#me', card: '#me', discard1: '#me', discardX: '#me', validate: '#mypl', slot: '#mypl' };
function mobAuto() {
  if (!MOB() || !pending || pending.p.i !== ME) { mobLastK = null; return; }
  const q = pending.q, key = q.k + ':' + G.round + ':' + (G.log ? G.log.length : 0);
  if (key === mobLastK) return; mobLastK = key;
  let t = MOB_AUTO[q.k];
  if (q.k === 'contract' && q.o.every(o => G.kpub.includes(o.v))) t = 'contracts';
  if (q.k === 'turn') t = 'board';
  if (t && t !== mobTab) { mobSetTab(t, true); window.scrollTo(0, 0); }
  const sc = MOB_SCROLL[q.k] && document.querySelector(MOB_SCROLL[q.k]);
  if (sc) requestAnimationFrame(() => sc.scrollIntoView({ block: 'start', behavior: 'smooth' }));
}
// pastilles : un onglet brille quand on peut y cliquer quelque chose
function mobBadges() {
  if (!MOB() || !G) return;
  const me = G.players[ME];
  const pi = $('#mtPl'); if (pi) pi.src = mimg('em1', me.color);
  const hot = {
    board: '#board .pill.legal, #board .reg, #board [data-szi], #board .spy.pickable, #hand img.play, .ktc.pick',
    river: '#riverA .pick, #rfB',
    contracts: '#kA .pick, #tilesA .pick',
  };
  for (const t in hot) { const b = document.querySelector(`#mtabs button[data-mt="${t}"]`); if (b) b.classList.toggle('hot', !!(pending && pending.p.i === ME && t !== mobTab && document.querySelector(hot[t]))); }
}
$('#mtabs').onclick = ev => { const b = ev.target.closest('button[data-mt]'); if (b) mobSetTab(b.dataset.mt); };
// appui long : zoom sur une carte, une tuile, un contrat, une majorité ; ou description d'une case du plateau
let lpT = null, lpDone = false;
document.addEventListener('touchstart', ev => {
  if (!MOB()) return;
  if ($('#zoom').style.display === 'block' && !ev.target.closest('#zinfo')) { hideZoom(); lpDone = true; return; }
  lpDone = false; clearTimeout(lpT);
  if (ev.touches.length !== 1) return;
  const im = ev.target.closest('[data-zoom]'), pill = ev.target.closest('#board .pill');
  if (!im && !pill) return;
  lpT = setTimeout(() => { lpDone = true; if (im) zoomShow(im, true); else toast(pillDesc(pill.dataset.k).replace(/<br>/g, ' — ').replace(/<[^>]+>/g, '')); }, 430);
}, { passive: true });
document.addEventListener('touchmove', () => clearTimeout(lpT), { passive: true });
document.addEventListener('touchend', () => clearTimeout(lpT), { passive: true });
document.addEventListener('click', ev => { if (MOB() && lpDone) { lpDone = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener('contextmenu', ev => { if (MOB() && !ev.target.closest('input,textarea')) { ev.preventDefault(); ev.stopPropagation(); } }, true);
document.addEventListener('dragstart', ev => { if (MOB() && ev.target.tagName === 'IMG') ev.preventDefault(); });
MQ.addEventListener ? MQ.addEventListener('change', mobApply) : MQ.addListener(mobApply);
mobApply();
window.ITH = { io, get E() { return E; }, get G() { return G; }, get ME() { return ME; }, setPrompt, render, renderTicker, startNet, abortPending, get SPEED() { return SPEED; } };
}
