// ITHERIA — jeu en ligne : lobby (Firebase Realtime Database, projet de Zheroes, espace « it/ »)
// Une partie = it/g/<gid>/meta (places, graine) + it/g/<gid>/mv/<n> (chaque réponse, dans l'ordre).
// Le moteur est déterministe : chaque appareil rejoue la partie à partir de la graine et des réponses.
'use strict';
{
const FBCONF = { apiKey: "AIzaSyB2MKyQkvOwhnKE0fBkyk6aPWtK4kTN5aY", authDomain: "zheroes-f291e.firebaseapp.com", databaseURL: "https://zheroes-f291e-default-rtdb.europe-west1.firebasedatabase.app", projectId: "zheroes-f291e", storageBucket: "zheroes-f291e.firebasestorage.app", messagingSenderId: "1060538999398", appId: "1:1060538999398:web:75d5c7566621cfde57c3a7" };
const NR = 'it', FBFAKE = /fbfake/.test(location.hash);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad6 = n => String(n).padStart(6, '0');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function fbDB() {
  if (typeof firebase === 'undefined') throw new Error('sdk');
  if (!firebase.apps.length) firebase.initializeApp(FBCONF);
  const db = firebase.database(), ready = firebase.auth().signInAnonymously().then(c => c.user.uid);
  return {
    ready,
    set: (p, v) => db.ref(p).set(v).catch(fbErr), update: (p, o) => db.ref(p).update(o).catch(fbErr), remove: p => db.ref(p).remove().catch(fbErr), push: (p, v) => db.ref(p).push(v).catch(fbErr),
    on(p, cb, lim) { let q = db.ref(p); if (lim) q = q.orderByKey().limitToLast(lim); const h = s => cb(s.val()); q.on('value', h, fbErr); return () => q.off('value', h); },
    onDisc(p) { try { db.ref(p).onDisconnect().remove(); } catch (e) { } },
    claim(p, v) { return db.ref(p).transaction(x => x ? undefined : v).then(r => r.committed).catch(e => { fbErr(e); return false; }); },
    get: p => db.ref(p).once('value').then(x => x.val()),
    tx: (p, fn) => db.ref(p).transaction(fn).then(r => r.snapshot.val()).catch(e => { fbErr(e); return null; })
  };
}
function fbErr(e) { console.error('Firebase', e); NET.err = 'Firebase refuse l’accès (' + ((e && (e.code || e.message)) || e) + '). Il faut ajouter le bloc « it » dans les règles de la base.'; lobbyRender(); }
function fakeDB() { // tests hors ligne : base partagée entre onglets (localStorage)
  const KP = 'itfake|', uid = 'u' + Math.random().toString(36).slice(2, 9), subs = [], discs = [];
  const keys = () => { const a = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(KP)) a.push(k); } return a; };
  const get = (o, p) => p.split('/').reduce((x, k) => x == null ? x : x[k], o);
  const put = (o, p, v) => { const ks = p.split('/'); let x = o; for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null || typeof x[ks[i]] !== 'object') x[ks[i]] = {}; x = x[ks[i]]; } const l = ks[ks.length - 1]; if (v == null) delete x[l]; else x[l] = JSON.parse(JSON.stringify(v)); };
  const read = () => { const tr = {}; keys().sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).forEach(k => { try { put(tr, k.slice(KP.length), JSON.parse(localStorage.getItem(k))); } catch (e) { } }); return tr; };
  const explode = p => { const parts = p.split('/'); for (let i = 1; i < parts.length; i++) { const a = parts.slice(0, i).join('/'), raw = localStorage.getItem(KP + a); if (raw == null) continue; let o; try { o = JSON.parse(raw); } catch (e) { o = null; } if (o && typeof o === 'object') for (const c in o) if (o[c] != null && localStorage.getItem(KP + a + '/' + c) == null) localStorage.setItem(KP + a + '/' + c, JSON.stringify(o[c])); localStorage.removeItem(KP + a); } };
  const setP = (p, v) => { explode(p); const pre = KP + p; if (v != null) localStorage.setItem(pre, JSON.stringify(v)); keys().filter(k => (v == null && k === pre) || k.startsWith(pre + '/')).forEach(k => localStorage.removeItem(k)); };
  const notify = () => { const tr = read(); subs.forEach(s => { let v = get(tr, s.p); if (v && s.lim) { const o = {}; Object.keys(v).sort().slice(-s.lim).forEach(k => o[k] = v[k]); v = o; } const js = JSON.stringify(v == null ? null : v); if (js !== s.last) { s.last = js; setTimeout(() => s.cb(JSON.parse(js)), 0); } }); };
  addEventListener('storage', e => { if (!e.key || e.key.startsWith(KP)) notify(); });
  addEventListener('beforeunload', () => discs.forEach(p => setP(p, null)));
  let n = 0;
  return {
    ready: Promise.resolve(uid),
    set: (p, v) => { setP(p, v); notify(); return Promise.resolve(); },
    update: (p, o) => { for (const k in o) setP(p + '/' + k, o[k]); notify(); return Promise.resolve(); },
    remove: p => { setP(p, null); notify(); return Promise.resolve(); },
    push: (p, v) => { setP(p + '/' + (Date.now().toString(36) + (n++).toString(36).padStart(3, '0') + uid.slice(1, 4)), v); notify(); return Promise.resolve(); },
    on(p, cb, lim) { const s = { p, cb, lim, last: undefined }; subs.push(s); notify(); return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }; },
    onDisc(p) { discs.push(p); },
    claim(p, v) { if (get(read(), p)) return Promise.resolve(false); setP(p, v); notify(); return Promise.resolve(true); },
    get: p => Promise.resolve(JSON.parse(JSON.stringify(get(read(), p) ?? null))),
    tx(p, fn) { const tr = read(); const v = fn(JSON.parse(JSON.stringify(get(tr, p) ?? null))); if (v !== undefined) { setP(p, v); notify(); } return Promise.resolve(v === undefined ? get(tr, p) : v); }
  };
}

const NET = { on: false, db: null, uid: null, err: '', players: {}, chat: {}, open: {}, mine: {}, unsub: [], mineSubs: {}, view: null, peek: null };
window.NETG = null;
const store = () => FBFAKE ? sessionStorage : localStorage;
function myPid() { try { const st = store(); let p = st.getItem('it_pid'); if (!p) { p = 'p' + Math.random().toString(36).slice(2, 12); st.setItem('it_pid', p); } return p; } catch (e) { return 'p-anon'; } }
function myName() { const x = $('#lName'); const v = x && x.value.trim(); if (v) { try { store().setItem('it_name', v.slice(0, 16)); } catch (e) { } return v.slice(0, 16); } try { return store().getItem('it_name') || localStorage.getItem('itheria.name') || ''; } catch (e) { return ''; } }
function myGames() { try { return JSON.parse(store().getItem('it_games') || '[]'); } catch (e) { return []; } }
function setMyGames(a) { try { store().setItem('it_games', JSON.stringify(a.slice(-30))); } catch (e) { } }
function addMine(g) { const a = myGames().filter(x => x !== g); a.push(g); setMyGames(a); watchMine(); }
function delMine(g) { setMyGames(myGames().filter(x => x !== g)); if (NET.mineSubs[g]) { NET.mineSubs[g](); delete NET.mineSubs[g]; } delete NET.mine[g]; lobbyRender(); }
const GP = g => `${NR}/g/${g}`;
function toast(t) { let el = $('#ltoast'); if (!el) { el = document.createElement('div'); el.id = 'ltoast'; document.body.appendChild(el); } el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3400); }
const LV = ['', 'facile', 'normale', 'difficile'];

// ---------- connexion et lobby ----------
function netStart() {
  showLobby();
  if (NET.on) return;
  try { NET.db = FBFAKE ? fakeDB() : fbDB(); } catch (e) { NET.err = 'Connexion impossible au lobby (bibliothèque Firebase absente).'; lobbyRender(); return; }
  NET.on = true; NET.err = '';
  NET.db.ready.then(uid => {
    NET.uid = uid; presence('lobby');
    NET.unsub.push(NET.db.on(`${NR}/players`, v => { NET.players = v || {}; lobbyRender(); }));
    NET.unsub.push(NET.db.on(`${NR}/chat`, v => { NET.chat = v || {}; lobbyRender(); }, 40));
    NET.unsub.push(NET.db.on(`${NR}/open`, v => { NET.open = v || {}; lobbyRender(); }));
    watchMine(); lobbyRender();
    const m = location.hash.match(/t=([a-z0-9]+)/); if (m) { NET.view = m[1]; peekTable(m[1]); }
  }).catch(e => { NET.err = 'Connexion refusée par Firebase (' + (e && e.code || e) + '). Active la connexion anonyme dans Firebase Authentication.'; lobbyRender(); });
}
function presence(status) { if (!NET.uid) return; const p = `${NR}/players/${NET.uid}`; NET.db.set(p, { name: myName() || 'Joueur', status, ts: Date.now() }); NET.db.onDisc(p); }
function watchMine() {
  if (!NET.db || !NET.uid) return;
  for (const g of myGames()) if (!NET.mineSubs[g]) NET.mineSubs[g] = NET.db.on(GP(g) + '/meta', m => {
    if (!m) { delMine(g); return; }
    const was = NET.mine[g]; NET.mine[g] = m; lobbyRender();
    if (was && was.status === 'open' && m.status === 'play' && NET.view === g && !NETG) openGame(g);
    if (myTurnIn(m) && !(NETG && NETG.gid === g) && !(was && myTurnIn(was))) notifyTurn(m);
  });
}
async function peekTable(g) { const m = await NET.db.get(GP(g) + '/meta'); if (!m) return toast('Table introuvable.'); NET.peek = m; lobbyRender(); }
const seatOf = (m, pid = myPid()) => (m.seats || []).indexOf(pid);
const seatName = (m, i) => m.seats[i] === 'ai' ? 'IA' : m.seats[i] ? (m.names[i] || 'Joueur') : 'Place libre';
const myTurnIn = m => m.status === 'play' && m.turn === seatOf(m);
function notifyTurn(m) {
  toast(`À toi de jouer : partie de ${m.names[0] || 'ITHERIA'}`);
  if (document.hidden) document.title = '✋ À toi — ITHERIA';
  try { if (window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('ITHERIA', { body: 'C’est à toi de jouer.', icon: 'icon-192.png' }); } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = 'ITHERIA — module de jeu'; });

function newGid() { return Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); }
function createTable(nb) {
  if (!myName()) return toast('Choisis d’abord un pseudo.');
  const me = myPid(), gid = newGid(), at = Date.now(), seed = Math.floor(Math.random() * 1e9) + 1;
  const seats = Array(nb).fill(''), names = Array(nb).fill(''), levels = Array(nb).fill('');
  seats[0] = me; names[0] = myName();
  const meta = { gid, nb, seats, names, levels, host: me, status: 'open', at, upd: at, seed, turn: -1 };
  NET.db.set(GP(gid) + '/meta', meta).then(() => {
    NET.db.set(`${NR}/open/${gid}`, { gid, name: myName(), nb, n: 1, at });
    addMine(gid); NET.view = gid; toast('Table créée. Partage le lien ou attends qu’un joueur la rejoigne.'); lobbyRender();
  });
}
async function joinTable(gid) {
  if (!myName()) return toast('Choisis d’abord un pseudo.');
  const me = myPid(), name = myName();
  const v = await NET.db.tx(GP(gid) + '/meta', m => {
    if (m == null) return m; if (m.status !== 'open' || m.seats.includes(me)) return;
    const i = m.seats.indexOf(''); if (i < 0) return;
    m.seats[i] = me; m.names[i] = name; m.upd = Date.now(); return m;
  });
  if (!v || !v.seats || !v.seats.includes(me)) return toast('Cette table n’est plus disponible.');
  addMine(gid); NET.view = gid; NET.peek = null;
  NET.db.update(`${NR}/open/${gid}`, { n: v.seats.filter(Boolean).length });
  toast('Tu es inscrit. La partie démarre quand l’hôte la lance.'); lobbyRender();
}
async function setSeatAI(gid, i) {
  await NET.db.tx(GP(gid) + '/meta', m => {
    if (!m || m.status !== 'open' || m.host !== myPid()) return;
    if (m.seats[i] && m.seats[i] !== 'ai') return;
    const on = m.seats[i] !== 'ai'; // une IA (toujours en niveau difficile) ou une place libre
    m.seats[i] = on ? 'ai' : ''; m.levels[i] = on ? 'difficile' : ''; m.names[i] = on ? 'IA' : ''; return m;
  });
}
async function launchTable(gid) {
  const v = await NET.db.tx(GP(gid) + '/meta', m => {
    if (!m || m.status !== 'open' || m.host !== myPid()) return;
    m.seats.forEach((s, i) => { if (!s) { m.seats[i] = 'ai'; m.levels[i] = 'difficile'; m.names[i] = 'IA'; } });
    m.status = 'play'; m.upd = Date.now(); return m;
  });
  if (!v || v.status !== 'play') return toast('Impossible de lancer cette table.');
  NET.db.remove(`${NR}/open/${gid}`); openGame(gid);
}
async function leaveTable(gid) {
  const m = NET.mine[gid] || await NET.db.get(GP(gid) + '/meta'), me = myPid();
  if (m && m.status === 'open') {
    if (m.host === me) { NET.db.remove(GP(gid)); NET.db.remove(`${NR}/open/${gid}`); }
    else { await NET.db.tx(GP(gid) + '/meta', x => { if (!x || x.status !== 'open') return; const i = x.seats.indexOf(me); if (i < 0) return; x.seats[i] = ''; x.names[i] = ''; return x; }); NET.db.update(`${NR}/open/${gid}`, { n: m.seats.filter(Boolean).length - 1 }); }
  }
  if (NET.view === gid) NET.view = null; delMine(gid);
}
function sendChat(txt) { txt = (txt || '').trim().slice(0, 280); if (!txt || !NET.uid) return; NET.db.push(`${NR}/chat`, { uid: NET.uid, name: myName() || 'Joueur', text: txt, ts: Date.now() }); }
function inviteLink(gid) { return location.href.split('#')[0] + '#t=' + gid; }

// ---------- affichage du lobby ----------
function showLobby() { $('#menu').hidden = true; $('#app').hidden = true; $('#lobby').hidden = false; lobbyRender(); }
function agoTxt(t) { const d = (Date.now() - (t || 0)) / 60000; return d < 1 ? 'à l’instant' : d < 60 ? `il y a ${Math.round(d)} min` : d < 1440 ? `il y a ${Math.round(d / 60)} h` : `il y a ${Math.round(d / 1440)} j`; }
function gameLine(g, m) {
  const host = m.host === myPid();
  const seatsH = m.seats.map((s, i) => `<span class="lseat ${s ? (s === 'ai' ? 'ai' : 'hum') : 'free'}" style="--pc:${PCOLORS[i].c}">${esc(seatName(m, i))}${host && m.status === 'open' && (!s || s === 'ai') ? ` <button class="mini" data-lai="${g}:${i}" title="Mettre ou retirer une IA">🤖</button>` : ''}</span>`).join('');
  let st, btn = '';
  if (m.status === 'open') { st = `Table ouverte · ${m.seats.filter(Boolean).length}/${m.nb}${m.nb === 2 ? ' (+ Automa)' : ''}`; btn = host ? `<button class="lbtn primary" data-llaunch="${g}">Lancer${m.seats.some(x => !x) ? ' (places libres → IA)' : ''}</button><button class="lbtn" data-lcopy="${g}">🔗 Lien</button><button class="lbtn" data-lleave="${g}">Supprimer</button>` : `<span class="muted">En attente de l’hôte</span><button class="lbtn" data-lleave="${g}">Quitter</button>`; }
  else if (m.status === 'end') { st = 'Partie terminée' + (m.result ? ' · ' + esc(m.result) : ''); btn = `<button class="lbtn" data-lopen="${g}">Revoir</button><button class="lbtn" data-lforget="${g}">Retirer</button>`; }
  else { const t = m.turn; st = myTurnIn(m) ? '<b class="myturn">✋ À toi de jouer</b>' : t >= 0 ? `Au tour de ${esc(seatName(m, t) || 'Automa')}` : 'Partie lancée'; btn = `<button class="lbtn primary" data-lopen="${g}">Ouvrir</button>`; }
  return `<div class="lgame ${myTurnIn(m) ? 'turn' : ''}"><div class="lgh"><span>${st}</span><small>${agoTxt(m.upd)}</small></div><div class="lseats">${seatsH}</div><div class="lgb">${btn}</div></div>`;
}
function lobbyRender() {
  const el = $('#lobby'); if (!el || el.hidden) return;
  const keep = document.activeElement && document.activeElement.id; const chatVal = $('#lChat') ? $('#lChat').value : '';
  const mine = Object.entries(NET.mine).sort((a, b) => (b[1].upd || 0) - (a[1].upd || 0));
  const myTurns = mine.filter(([, m]) => myTurnIn(m)).length;
  const open = Object.values(NET.open).filter(t => !NET.mine[t.gid]).sort((a, b) => b.at - a.at);
  const players = Object.values(NET.players).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const chat = Object.values(NET.chat).sort((a, b) => a.ts - b.ts);
  const pk = NET.peek && !NET.mine[NET.peek.gid] ? NET.peek : null;
  el.innerHTML = `<div class="lob">
  <div class="lobhead"><img src="img/b/logo.webp" alt="ITHERIA"><h1>Jouer en ligne</h1><button class="lbtn" id="lBack">← Menu</button></div>
  ${NET.err ? `<p class="lerr">${esc(NET.err)}</p>` : ''}
  <div class="lobgrid">
    <div class="lcol">
      <div class="lcard"><h2>Ton pseudo</h2><div class="lrow"><input id="lName" maxlength="16" placeholder="Pseudo" value="${esc(myName())}"><button class="lbtn primary" id="lNameOk">OK</button></div></div>
      ${pk ? `<div class="lcard inv"><h2>Invitation</h2><p>Table de <b>${esc(pk.names[0])}</b> · ${pk.nb} joueurs</p>${pk.status === 'open' ? `<button class="lbtn primary" data-ljoin="${pk.gid}">Rejoindre</button>` : '<p class="muted">Cette table a déjà commencé.</p>'}</div>` : ''}
      <div class="lcard"><h2>Mes parties ${myTurns ? `<span class="lpill">${myTurns}</span>` : ''}</h2>${mine.length ? mine.map(([g, m]) => gameLine(g, m)).join('') : '<p class="muted">Aucune partie. Crée une table ou rejoins-en une.</p>'}
      <p class="muted small">Les parties sont enregistrées en ligne : tu peux fermer le jeu et revenir jouer ton tour plus tard. Les tours des IA sont joués par l’appareil d’un joueur qui a la partie ouverte.</p></div>
      <div class="lcard"><h2>Créer une table</h2>
        <div class="lrow">${[2, 3, 4].map(n => `<button class="lbtn primary" data-lnew="${n}">${n} joueurs${n === 2 ? ' + Automa' : ''}</button>`).join('')}</div>
        <p class="muted small">L’hôte peut mettre une IA sur chaque place libre (🤖 : un clic pour l’ajouter, un autre pour la retirer).</p></div>
      <div class="lcard"><h2>Tables ouvertes</h2>${open.length ? open.map(t => `<div class="lopen"><span><b>${esc(t.name)}</b> · ${t.n}/${t.nb} joueurs · ${agoTxt(t.at)}</span><button class="lbtn primary" data-ljoin="${t.gid}">Rejoindre</button></div>`).join('') : '<p class="muted">Aucune table ouverte pour l’instant.</p>'}</div>
    </div>
    <div class="lcol">
      <div class="lcard"><h2>En ligne <small>${players.length}</small></h2>${players.map(p => `<div class="lpl"><i class="dot ${esc(p.status || '')}"></i>${esc(p.name || 'Joueur')} <small>${p.status === 'game' ? 'en partie' : p.status === 'lobby' ? 'au lobby' : ''}</small></div>`).join('') || '<p class="muted">Connexion…</p>'}</div>
      <div class="lcard chat"><h2>Discussion</h2><div class="lchat" id="lChatLog">${chat.map(c => `<div><b>${esc(c.name)}</b> ${esc(c.text)}</div>`).join('') || '<p class="muted">Pas encore de message.</p>'}</div>
        <div class="lrow"><input id="lChat" maxlength="280" placeholder="Message…" value="${esc(chatVal)}"><button class="lbtn" id="lSend">Envoyer</button></div></div>
    </div>
  </div></div>`;
  const log = $('#lChatLog'); if (log) log.scrollTop = 1e9;
  if (keep && $('#' + keep)) { const k = $('#' + keep); k.focus(); if (k.setSelectionRange) k.setSelectionRange(k.value.length, k.value.length); }
}
document.addEventListener('click', e => {
  if (e.target.closest('#mLobby')) { netStart(); return; }
  if (!$('#lobby') || $('#lobby').hidden) return;
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (b.id === 'lBack') { $('#lobby').hidden = true; $('#menu').hidden = false; return; }
  if (b.id === 'lNameOk') { myName(); presence('lobby'); toast('Pseudo enregistré.'); return; }
  if (b.id === 'lSend') { sendChat($('#lChat').value); $('#lChat').value = ''; return; }
  if (d.lnew) createTable(+d.lnew);
  else if (d.ljoin) joinTable(d.ljoin);
  else if (d.lai) { const [g, i] = d.lai.split(':'); setSeatAI(g, +i); }
  else if (d.llaunch) launchTable(d.llaunch);
  else if (d.lleave) leaveTable(d.lleave);
  else if (d.lforget) delMine(d.lforget);
  else if (d.lopen) openGame(d.lopen);
  else if (d.lcopy) { const t = inviteLink(d.lcopy); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Lien copié : envoie-le à tes joueurs.')).catch(() => toast('Lien d’invitation : ' + t)); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'lChat') { sendChat(e.target.value); e.target.value = ''; } if (e.key === 'Enter' && e.target && e.target.id === 'lName') { myName(); presence('lobby'); toast('Pseudo enregistré.'); } });

// ---------- partie en ligne ----------
async function openGame(gid) {
  if (openGame.busy) return; openGame.busy = true;
  try { await openGame2(gid); } finally { openGame.busy = false; }
}
async function openGame2(gid) {
  const m = await NET.db.get(GP(gid) + '/meta');
  if (!m) { toast('Partie introuvable.'); delMine(gid); return; }
  if (m.status === 'open') { toast('La partie n’a pas encore été lancée.'); return; }
  netQuit();
  const mv = (await NET.db.get(GP(gid) + '/mv')) || {};
  const moves = [], by = []; Object.keys(mv).sort().forEach(k => { moves[+k] = JSON.parse(mv[k].v); by[+k] = mv[k].by; });
  const players = m.seats.map((s, i) => ({ name: m.names[i] || 'Joueur', color: PCOLORS[i].c, ai: s === 'ai' }));
  // tour par tour : les coups déjà vus passent en accéléré, ceux manqués depuis la dernière visite sont rejoués avec leurs animations
  let seen = getSeen(gid); seen = seen == null ? moves.length : Math.min(seen, moves.length);
  const N = window.NETG = { gid, meta: m, me: myPid(), mySeat: seatOf(m), moves, by, mi: 0, catchup: seen > 0, seen, replayEnd: moves.length, unsub: [], waiters: {}, rev0: m.rev || 0 };
  const E = ITH.startNet(players, m.seed, N.mySeat, m.levels);
  N.E = E;
  N.unsub.push(NET.db.on(GP(gid) + '/mv', v => netMoves(N, v || {})));
  N.unsub.push(NET.db.on(GP(gid) + '/meta', x => {
    if (!x) return; N.meta = x;
    // un joueur a refait son tour : tout le monde recharge la partie depuis les coups conservés
    if ((x.rev || 0) !== N.rev0 && window.NETG === N) { N.rev0 = x.rev || 0; setTimeout(() => { if (window.NETG === N) openGame(gid); }, 50); }
  }));
  N.here = {}; N.unsub.push(NET.db.on(GP(gid) + '/here', x => { N.here = x || {}; N.hereOk = true; }));
  const beat = () => { if (window.NETG === N) NET.db.set(GP(gid) + '/here/' + N.me, Date.now()); };
  if (N.mySeat >= 0) { beat(); const t = setInterval(beat, 8000); N.unsub.push(() => { clearInterval(t); NET.db.remove(GP(gid) + '/here/' + N.me); }); }
  presence('game');
  if (N.catchup) ITH.setPrompt(`<div class="t">Chargement de la partie (${moves.length} coups)…</div>`);
  openGame.busy = false; // la partie tourne : on peut la rouvrir (ex. après un retour arrière)
  let res;
  try { res = await E.run(); } catch (e) { if (window.NETG !== N) return; console.error(e); ITH.setPrompt(`<div class="t">Erreur : ${esc(e.message)}</div>`); return; }
  if (window.NETG !== N) return;
  N.catchup = false; ITH.render();
  if (N.meta.status !== 'end' && res && res[0]) NET.db.update(GP(gid) + '/meta', { status: 'end', turn: -1, upd: Date.now(), result: `${res[0].name} gagne avec ${res[0].vp} PV` });
}
function netMoves(N, obj) {
  if (window.NETG !== N) return;
  for (const k of Object.keys(obj).sort()) { const i = +k; if (N.moves[i] === undefined) { N.moves[i] = JSON.parse(obj[k].v); N.by[i] = obj[k].by; } }
  for (const k in N.waiters) { if (N.moves[k] !== undefined) { const w = N.waiters[k]; delete N.waiters[k]; w(N.moves[k]); } }
}
function isDriver(N) {
  if (N.mySeat < 0 || !N.hereOk) return false;
  const now = Date.now(), live = N.meta.seats.filter(s => s && s !== 'ai' && (s === N.me || now - ((N.here || {})[s] || 0) < 20000));
  return live[0] === N.me;
}
function netWrite(N, idx, v) { N.by[idx] = N.me; return NET.db.claim(GP(N.gid) + '/mv/' + pad6(idx), { v: JSON.stringify(v === undefined ? null : v), by: N.me, t: Date.now() }); }
// refaire son tour en ligne : possible si tous les coups depuis le début du tour sont les miens (et rien de caché pioché)
function netCanUndo() {
  const N = window.NETG; if (!N || !N.E || !N.E.undoSnap || N.E.undoSnap.netIdx == null) return false;
  for (let i = N.E.undoSnap.netIdx; i < N.mi - 1; i++) if (N.by[i] !== N.me) return false;
  return true;
}
async function netUndo() {
  const N = window.NETG; if (!netCanUndo()) { toast('Impossible de revenir en arrière : un autre joueur a déjà répondu pendant ce tour.'); return; }
  const T = N.E.undoSnap.netIdx, del = {};
  for (let i = T; i < N.moves.length; i++) if (N.moves[i] !== undefined) del[pad6(i)] = null;
  await NET.db.update(GP(N.gid) + '/mv', del);
  await NET.db.tx(GP(N.gid) + '/meta', m => { if (!m) return; m.rev = (m.rev || 0) + 1; m.upd = Date.now(); return m; });
  toast('Tour annulé : vous pouvez rejouer.');
}
// toutes les questions du moteur passent ici en ligne
window.netAsk = function (p, q, localAsk) {
  const N = window.NETG; if (!N) return localAsk(p, q);
  const idx = N.mi++;
  if (N.E && N.E.undoSnap && N.E.undoSnap.netIdx == null) N.E.undoSnap.netIdx = idx; // premier coup du tour en cours
  if (N.moves[idx] !== undefined) {
    if (N.catchup && (idx + 1 >= N.seen || N.moves[idx + 1] === undefined)) { N.catchup = false; ITH.render(); }
    if (!N.catchup && idx >= N.seen && idx < N.replayEnd) return replayStep(N, p, idx); // coup manqué : on le rejoue en le montrant
    if (!N.catchup) setSeen(N, idx + 1);
    return Promise.resolve(N.moves[idx]);
  }
  if (N.catchup) { N.catchup = false; ITH.render(); }
  setSeen(N, idx);
  const seat = p.i, owner = seat < N.meta.seats.length ? N.meta.seats[seat] : 'ai';
  if (N.meta.turn !== seat && N.meta.status === 'play') { N.meta.turn = seat; NET.db.update(GP(N.gid) + '/meta', { turn: seat < N.meta.seats.length ? seat : -1, upd: Date.now() }); }
  const wait = new Promise(res => { N.waiters[idx] = res; });
  if (owner === N.me) {
    if (document.hidden) notifyTurn(N.meta);
    localAsk(p, q).then(v => { if (N.moves[idx] === undefined) { N.moves[idx] = v; netWrite(N, idx, v); } const w = N.waiters[idx]; if (w) { delete N.waiters[idx]; w(v); } });
  } else if (owner === 'ai') {
    if (q.k !== 'turn' || true) ITH.setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">réfléchit…</div><div class="ticker" id="tick"></div>`), ITH.renderTicker();
    const run = async () => {
      if (window.NETG !== N || N.moves[idx] !== undefined) return;
      if (!isDriver(N)) { setTimeout(run, 2500); return; } // un seul appareil fait jouer les IA
      let v; try { v = await AI.decide(N.E, p, q); } catch (e) { console.error(e); v = q.o && q.o.length ? q.o[0].v : null; }
      if (window.NETG === N && N.moves[idx] === undefined) { N.moves[idx] = v; await netWrite(N, idx, v); const w = N.waiters[idx]; if (w) { delete N.waiters[idx]; w(v); } }
    };
    setTimeout(run, 60);
  } else {
    ITH.setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">En attente de son coup…</div><div class="ticker" id="tick"></div>`); ITH.renderTicker();
  }
  return wait;
};
// mémoire locale du dernier coup vu pour chaque partie
function getSeen(gid) { try { const v = store().getItem('it_seen_' + gid); return v == null ? null : +v; } catch (e) { return null; } }
function setSeen(N, i) { if (i <= (N.lastSeenW || 0)) return; N.lastSeenW = i; try { store().setItem('it_seen_' + N.gid, String(i)); } catch (e) { } }
// rejouer un coup manqué : bandeau « Coups manqués » + bouton pour passer le rattrapage
async function replayStep(N, p, idx) {
  const total = N.replayEnd - N.seen, k = idx - N.seen + 1;
  ITH.setPrompt(`<div class="who" style="color:${p.color}">${esc(p.name)}</div><div class="t">Coups manqués : ${k} / ${total}</div><button class="opt none" id="rpSkip">Passer le rattrapage</button>`);
  const b = document.getElementById('rpSkip'); if (b) b.onclick = () => { N.catchup = true; N.seen = N.replayEnd; };
  ITH.render();
  await new Promise(r => setTimeout(r, Math.min(450, ITH.SPEED * .4)));
  setSeen(N, idx + 1);
  if (idx + 1 >= N.replayEnd) { N.catchup = false; ITH.render(); }
  return N.moves[idx];
}
function netQuit() {
  const N = window.NETG; if (!N) return;
  N.unsub.forEach(f => f()); window.NETG = null; ITH.abortPending();
  presence('lobby');
}
window.NETAPI = { netStart, openGame, quit: netQuit, undo: netUndo, canUndo: netCanUndo };
// lien d'invitation : ouvrir directement le lobby
if (/t=[a-z0-9]+/.test(location.hash)) addEventListener('load', () => setTimeout(netStart, 50));
}
