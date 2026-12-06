// ITHERIA — données du jeu (transcrites des fichiers d'impression)
'use strict';
const FACS = ['INV', 'SCI', 'ORF', 'INS'];
const FAC_NAME = { INV: 'Invisibles', SCI: 'Scientistes', ORF: 'Orfèvres', INS: 'Insurgés' };
const FAC_COL = { INV: '#3d8fd6', SCI: '#1f9e74', ORF: '#d9a520', INS: '#d6334f' };
const BADGE_NAME = { arme: 'Arme', pers: 'Personne', cons: 'Construction', gear: 'Invention', INV: 'Invisibles', SCI: 'Scientistes', ORF: 'Orfèvres', INS: 'Insurgés', joker: 'Joker' };

// ---------- CARTES FACTION ----------
// cond : b=badge (n), inf=influence mini, spy=espion dans la zone, spies2=2 espions dans 2 zones différentes, seats=n sièges
// effets : jetons séparés par des espaces (voir engine.js)
const C = {};
function F(id, fac, name, cost, cond, badges, flash, be, boost) {
  C[id] = { id: '' + id, kind: 'F', fac, name, cost, ether: 0, cond: cond || [], badges: badges.concat([fac]), flash, boost: be ? { e: be, eff: boost } : null };
}
// INSURGÉS
F(401, 'INS', 'Vente de contrefaçon', 8, [], ['arme'], 'inc4 drawR1', 2, 'inf:ANY inf:ANY');
F(402, 'INS', 'Monopole', 12, [], [], 'inc3 sp:monopole', 1, 'robot1 inf:INV');
F(403, 'INS', 'Armes de prolétaires', 4, [], ['arme'], 'inc1 rev1', 1, 'inf:INS');
F(404, 'INS', 'Prise de contrôle', 12, [{ b: 'cons' }, { b: 'pers' }, { b: 'arme' }], [], 'inc3 inf:INV inf:SCI inf:ORF inf:INS', 2, 'rev1 gold2 drawR1');
F(405, 'INS', 'Erreur de comptabilité', 6, [], [], 'inc1 sp:bribe', 1, 'inf:INS');
F(406, 'INS', 'Igor, chef de parti', 16, [], ['pers'], 'inc4 seat:INS rev1 sp:mostINS', 2, 'sp:copyTile34');
F(407, 'INS', 'Meeting politique', 6, [], [], 'inc3 rev1', 1, 'inf:INS');
F(408, 'INS', 'Nous, le peuple', 14, [], [], 'inc4 sp:peuple', 1, 'rev2');
F(409, 'INS', 'Travaux automatisés', 7, [], ['cons'], 'inc2 sp:incPerCons', 2, 'sp:copyTile3');
F(410, 'INS', 'Armes dérobées', 6, [], [], 'inc2 rev1 drawR1', 1, 'inf:INS');
F(411, 'INS', 'Espionnage des usines', 9, [], [], 'inc2 rev1 sp:revPerMoreTiles', 1, 'search rev1');
F(412, 'INS', 'Brigade anti-émeute', 6, [], ['arme'], 'inc2 sp:brigade', 1, 'inf:INV gold1');
F(413, 'INS', 'Ouvrier qualifié', 6, [{ inf: 'INS', n: 3 }], ['pers'], 'inc2 inf:ANY', 2, 'rev3');
F(414, 'INS', 'Robotique de défense', 5, [], ['arme'], 'inc2 drawR1', 2, 'rev3');
F(415, 'INS', 'Persévérer', 7, [], [], 'inc2 sp:copyInvFlash1', 2, 'sp:copyBoostOwn');
F(416, 'INS', 'Vander, receleur', 8, [], ['pers'], 'inc3 sp:vander', 2, 'seat:SCI');
F(417, 'INS', 'Banque infiltrée', 7, [], [], 'inc2 inf:ORF', 1, 'inf:SCI');
F(418, 'INS', 'Révolte robotique', 11, [{ b: 'arme' }], [], 'inc2 revtile:3', 1, 'rev1 robot2');
F(419, 'INS', 'Soutien inflexible', 9, [{ seats: 2 }], [], 'inc2 ether1 spy rev1', 0, null);
F(420, 'INS', "Pression sur l'acheteur", 4, [{ b: 'pers', n: 2 }], [], 'inc2 contract', 1, 'rev1 draw1 drawR1');
F(421, 'INS', 'Réseaux aériens', 13, [], [], 'inc3 inf:ANY inf:INS inf:INS', 1, 'rev2');
F(422, 'INS', 'Espionne industrielle', 5, [{ spy: 'ORF' }], ['pers'], 'inc1 rev1 drawR1', 2, 'seat:ANY');
F(423, 'INS', 'Banque populaire', 8, [], ['cons'], 'inc2 contract', 2, 'robot2 inf:SCI');
F(424, 'INS', 'Science pour le peuple', 12, [], [], 'inc3 rev2 inf:INS', 2, 'inc6');
// ORFÈVRES
F(301, 'ORF', 'Contrôle des médias', 12, [], [], 'inc3 seat:ANY spy', 1, 'inc1 inf:ORF');
F(302, 'ORF', 'Argent magique', 6, [], [], 'inc2 sp:leastTilesContract', 1, 'inc2 rev1');
F(303, 'ORF', "Labos de raffinage d'éther", 11, [], ['cons'], 'inc3 inf:ORF inf:ORF', 1, 'inc2 gold2');
F(304, 'ORF', 'Salle des coffres', 8, [], ['cons'], 'inc4 drawR1', 1, 'gold4');
F(305, 'ORF', 'Comptable familial', 7, [{ inf: 'SCI', n: 2 }], ['pers'], 'inc2 sp:comptable', 1, 'inf:INV drawR1');
F(306, 'ORF', 'Reconnaissance', 10, [], ['arme'], 'inc3 sp:reco', 2, 'inf:INV inf:ORF gold1');
F(307, 'ORF', 'Guilde secrète', 13, [], [], 'inc3 inf:INV spy spy drawR2', 1, 'inf:ANY');
F(308, 'ORF', 'Recruteurs', 8, [], [], 'inc2 sp:recruteurs', 0, null);
F(309, 'ORF', 'Inspecteurs des impôts', 12, [], ['pers'], 'inc3 seat:ANY spy', 1, 'inf:INV gold1');
F(310, 'ORF', 'Sigfried, maître banquier', 17, [], ['pers'], 'inc4 contract seat:ORF sp:mostORF', 2, 'pick3contract');
F(311, 'ORF', 'Médias mensongers', 8, [{ spy: 'INS' }], [], 'inc2 validate', 1, 'robot1 searchInv');
F(312, 'ORF', 'Pot-de-vin', 6, [{ inf: 'ORF', n: 2 }], [], 'inc1 sp:bribe', 2, 'inf:ANY spy');
F(313, 'ORF', "Manipulation de l'opinion", 9, [], [], 'inc2 inf:ANY spy', 2, 'seat:ORF');
F(314, 'ORF', 'Réseaux secrets', 8, [], ['pers'], 'inc2 inf:SCI', 1, 'inf:INV gold1');
F(315, 'ORF', 'Antenne de propagande', 8, [], ['cons'], 'inc2 inf:ANY', 1, 'contract');
F(316, 'ORF', "Financer l'ennemi", 6, [], ['arme'], 'inc2 sp:financer', 1, 'inf:SCI gold1');
F(317, 'ORF', 'Armer le prolétariat', 12, [{ b: 'arme' }], [], 'inc3 rev2 revtile:2', 0, null);
F(318, 'ORF', 'Propagande armée', 9, [], ['arme'], 'inc2 sp:propArmee', 0, null);
F(319, 'ORF', 'Espionnage des banques', 9, [{ b: 'arme' }], [], 'inc2 sp:revPerAheadIncome', 2, 'seat:ORF');
F(320, 'ORF', 'Pousser la révolte', 12, [], ['arme'], 'inc3 rev2 spy', 2, 'inf:INS inf:INS');
F(321, 'ORF', 'Manifestation anti-banques', 7, [{ b: 'pers', n: 2 }], [], 'inc3 rev2', 2, 'seat:INS');
F(322, 'ORF', 'Concurrence déloyale', 12, [{ b: 'arme' }], [], 'inc2 sp:concurrence', 2, 'sp:copyBoost2');
F(323, 'ORF', 'Espions mercenaires', 9, [{ b: 'cons' }], ['pers'], 'inc2 sp:mercenaires', 1, 'sp:infORFouINV');
F(324, 'ORF', 'Soudoyer la guilde', 12, [], [], 'inc3 inf:ORF inf:INV slotbonus', 2, 'seat:ANY');
// SCIENTISTES
F(201, 'SCI', "Vente d'inventions", 9, [], [], 'inc1 sp:incPerInv', 2, 'seat:SCI');
F(202, 'SCI', 'Réseaux privés', 6, [], [], 'inc3 robot2', 1, 'spy drawR1');
F(203, 'SCI', 'Voler les plans', 6, [], ['pers'], 'sp:volerPlans inc2', 2, 'inf:ORF inf:ORF');
F(204, 'SCI', 'Travail mécanique', 5, [], [], 'inc2 sp:travailMeca', 0, null);
F(205, 'SCI', 'Vol de robots', 6, [{ spies2: 1 }], [], 'inc3 robot2 ether1', 2, 'inf:SCI inf:SCI');
F(206, 'SCI', "Convention d'inventeurs", 7, [], [], 'inc2 robot2 draw1', 2, 'inf:INS inf:SCI');
F(207, 'SCI', 'Nouveaux labos', 12, [], ['cons'], 'inc3 inf:SCI inf:SCI robot1', 1, 'sp:labos');
F(208, 'SCI', 'Lancer des projets', 5, [{ b: 'pers' }], [], 'inc2 search', 1, 'inf:ORF');
F(209, 'SCI', 'Démo technologique', 16, [], ['cons'], 'inc5', 1, 'inf:ORF robot1');
F(210, 'SCI', 'Parc des expositions', 6, [], ['cons'], 'inc1 draw2', 1, 'sp:parcExpo');
F(211, 'SCI', 'Rétrocommissions', 5, [{ b: 'cons' }], [], 'sp:robotPerAheadIncome inc2', 1, 'inf:ANY');
F(212, 'SCI', 'Contreparties', 12, [], [], 'inc3 ether1 robot3 spy', 0, null);
F(213, 'SCI', 'Équipes optimisées', 12, [], [], 'inc3 sp:equipes', 0, null);
F(214, 'SCI', 'Commissaire-priseur robotique', 5, [{ b: 'arme', n: 2 }], [], 'inc2 sp:reprendre', 2, 'inf:INS inf:INS');
F(215, 'SCI', 'Contrebande de fusils à éther', 15, [], ['arme'], 'inc3 sp:revPerSci', 1, 'seat:ANY');
F(216, 'SCI', "Projets d'envergure", 9, [], [], 'inc3 sp:envergure', 0, null);
F(217, 'SCI', "Vision d'avenir", 8, [{ b: 'gear', n: 2 }], [], 'inc2 pick3contract', 1, 'sp:copyBoost1');
F(218, 'SCI', 'Subventions', 6, [], [], 'inc1 robot1 spy', 2, 'seat:INV');
F(219, 'SCI', 'Docteur X', 4, [], ['pers'], 'inc1 drawR1', 2, 'pick3contract');
F(220, 'SCI', 'Viktor, maître inventeur', 16, [], ['pers'], 'inc4 seat:SCI robot2 sp:mostSCI', 1, 'inf:INV');
F(221, 'SCI', 'Armer la révolte', 6, [], ['arme'], 'inc2 rev1', 1, 'rev1 draw1 drawR1');
F(222, 'SCI', 'Métro magnétique', 5, [{ b: 'cons' }], ['cons'], 'inc2 sp:metro', 1, 'inc2 robot1');
F(223, 'SCI', 'Exposition temporaire', 7, [{ b: 'pers', n: 2 }], [], 'inc2 sp:expo', 1, 'searchInv robot1');
F(224, 'SCI', 'Mémorial des orfèvres', 12, [], ['cons'], 'inc3 sp:memorial', 2, 'inf:INS inf:INS');
// INVISIBLES
F(101, 'INV', 'Propagande du culte', 8, [{ b: 'cons', n: 2 }], [], 'inc3 sp:culte', 1, 'inf:INV');
F(102, 'INV', 'Accord secret', 8, [], [], 'inc2 inf:ANY', 1, 'contract');
F(103, 'INV', 'Labos publics', 7, [{ spy: 'ORF' }], ['cons'], 'inc2 contract', 1, 'contractTop');
F(104, 'INV', 'Service de protection', 8, [], ['pers'], 'inc4 drawR1', 1, 'spy rev1');
F(105, 'INV', "Pour l'éther", 4, [{ spy: 'INS' }], [], 'inc2 ether1', 0, null);
F(106, 'INV', 'Les jumeaux', 5, [{ spies2: 1 }], ['pers'], 'inc2 draw2', 1, 'rev2');
F(107, 'INV', 'Menace physique', 8, [], [], 'inc2 sp:menace', 1, 'search gold2');
F(108, 'INV', "Vol d'éther", 6, [], [], 'inc2 sp:volEther', 0, null);
F(109, 'INV', 'Ghost, cheffe de guilde', 16, [], ['pers'], 'inc4 seat:INV spy sp:mostINV', 2, 'inf:INV inf:ANY');
F(110, 'INV', 'Vol de plans', 7, [], ['cons'], 'inc2 sp:drawPerSpy', 2, 'seat:INV');
F(111, 'INV', 'Usine souterraine', 6, [], ['cons'], 'inc2 sp:usine', 1, 'search gold2');
F(112, 'INV', 'Guichets automatiques', 7, [{ b: 'ORF', n: 2 }], ['cons'], 'inc2 contract', 1, 'sp:guichets');
F(113, 'INV', 'Être partout', 8, [{ b: 'cons' }, { b: 'pers' }, { b: 'INV' }], [], 'inc2 inf:ANY inf:ANY drawR1', 0, null);
F(114, 'INV', 'Positionnement agressif', 6, [], [], 'inc2 sp:reserve', 1, 'inf:INV gold1');
F(115, 'INV', 'Elsa la manipulatrice', 9, [{ b: 'arme' }], ['pers'], 'inc2 sp:elsa', 1, 'inf:ANY');
F(116, 'INV', 'Champ de disruption mentale', 8, [], ['arme'], 'inc3 sp:disruption', 0, null);
F(117, 'INV', 'Drones de surveillance', 5, [], [], 'inc3 spy', 0, null);
F(118, 'INV', 'Mouvement de troupe', 10, [], [], 'inc2 inf:ANY spy drawR1', 1, 'search gold2');
F(119, 'INV', 'Anticipation', 4, [{ spy: 'SCI' }], [], 'inc2 refresh drawR1', 1, 'inf:ANY');
F(120, 'INV', 'Spéculateurs', 7, [{ b: 'arme' }, { b: 'cons' }], ['pers'], 'inc2 contract slotbonus', 1, 'inc2 gold2');
F(121, 'INV', 'Révéler la manigance', 5, [], [], 'inc2 sp:moveEnemySpy', 1, 'spy rev1');
F(122, 'INV', 'Espionner la ville', 9, [{ spies2: 1 }], [], 'inc2 sp:twoDiffInf', 1, 'inc2 gold2');
F(123, 'INV', 'Agent double', 8, [{ b: 'arme' }], ['pers'], 'inc2 sp:agentDouble', 2, 'seat:INS');
F(124, 'INV', "Révolte de l'ombre", 12, [], [], 'inc3 inf:INV inf:INS spy', 1, 'inc2 rev1');

// ---------- INVENTIONS ----------
function I(id, fac, name, cost, ether, badges, power, f1, f2, f3) {
  C[id] = { id: '' + id, kind: 'I', fac, name, cost, ether, cond: [], badges: badges.concat(['gear', fac]), power, fr: [f1, f2, f3], boost: null };
}
I(125, 'INV', 'Radio émetteur', 2, 2, [], 'radio', 'spy', 'spy robot1', 'spy vp1');
I(126, 'INV', "Cape d'invisibilité", 5, 1, [], 'cape', 'spy', 'spy robot1', 'spy inf:ANY');
I(127, 'INV', 'Ordinateur de hacker', 5, 1, [], 'hacker', 'inc2', 'inc3', 'vp1');
I(128, 'INV', 'Imprimante 3D', 3, 2, [], 'imprimante', 'inc3', 'inc4', 'vp1 inf:INV');
I(129, 'INV', 'Drones espion', 4, 2, ['arme'], 'drones', 'spy', 'spy inc2', 'vp1 spy');
I(130, 'INV', 'Monnaie éthérique', 3, 2, [], 'monnaie', 'spy', 'spy inf:INV', 'spy seat:INV');
I(131, 'INV', 'Métaux polymorphes', 4, 2, ['joker'], 'metaux', 'seat:SCI', 'seat:ANY', 'vp1 inf:INV');
I(132, 'INV', 'Robots sentinels', 4, 2, ['arme'], 'sentinels', 'inf:INV', 'seat:INV', 'vp1 inf:INV');
I(325, 'ORF', 'Serveurs optimisés', 3, 1, [], 'serveurs', 'inc2', 'inc3', 'vp1');
I(326, 'ORF', 'Duplicateur de monnaie', 3, 2, [], 'dupMonnaie', 'seat:ORF', 'seat:ANY', 'vp1 inf:ORF');
I(327, 'ORF', 'Intelligence artificielle', 4, 2, [], 'ia', 'contract', 'contract inc1', 'contract rev1');
I(328, 'ORF', 'Auto-clone', 6, 2, [], 'autoclone', 'inf:ORF', 'inf:ORF search', 'inf:ORF vp1');
I(329, 'ORF', 'Duplicateur', 3, 3, [], 'duplicateur', 'contract', 'contract draw1', 'contract vp1');
I(330, 'ORF', 'Ordinateur quantique', 3, 3, [], 'quantique', 'inf:ORF inf:ORF', 'seat:ORF inf:ORF', 'seat:ORF vp1');
I(331, 'ORF', 'Serveurs de mégadonnées', 3, 2, [], 'megadonnees', 'inf:ORF inf:ORF', 'inf:ANY inf:ANY', 'inf:ANY inf:ANY vp1');
I(225, 'SCI', 'Recycleur P12', 3, 1, ['cons'], 'recycleur', 'inf:SCI', 'inf:SCI robot1', 'seat:SCI robot1');
I(226, 'SCI', "Détecteur d'armes", 5, 2, ['arme'], 'detecteur', 'drawR2', 'drawR2 spy', 'vp1 spy');
I(227, 'SCI', 'Réparateur robotique', 4, 1, [], 'reparateur', 'inf:SCI', 'seat:SCI', 'seat:ANY');
I(228, 'SCI', 'Exo-squelette', 5, 1, [], 'exo', 'inf:SCI', 'inf:ANY', 'vp1');
I(229, 'SCI', 'Robots constructeurs', 5, 2, ['cons'], 'constructeurs', 'robot1', 'robot2', 'robot1 vp1');
I(230, 'SCI', 'Clone robotique', 4, 1, ['cons'], 'clone', 'inc2', 'inc3', 'vp1');
I(231, 'SCI', "Extracteur d'énergie", 5, 2, ['cons'], 'extracteur', 'inf:SCI', 'seat:SCI', 'robot1 seat:ANY');
I(232, 'SCI', 'Logiciel espion', 6, 1, [], 'logiciel', 'spy', 'spy robot1', 'vp1');
I(233, 'SCI', 'Télévision de la cité', 4, 2, [], 'television', 'robot1', 'robot2', 'robot1 vp1');
I(425, 'INS', "Incubateur d'éther", 5, 2, [], 'incubateur', 'inc2', 'inc2 rev1', 'inf:INS vp1');
I(426, 'INS', 'Chaîne de production', 7, 1, [], 'chaine', 'rev1', 'rev2', 'rev1 vp1');
I(427, 'INS', 'Robot de rétro-ingénierie', 4, 1, [], 'retro', 'inc2', 'inc3', 'vp1');
I(428, 'INS', 'Réseaux ferrés', 4, 1, ['cons'], 'ferres', 'inc2', 'inc3', 'inc1 seat:INS');
I(429, 'INS', "Pile d'éther", 5, 2, [], 'pile', 'robot1', 'robot1 draw1', 'rev1 vp1');
I(430, 'INS', 'Robot ouvrier', 6, 2, ['cons'], 'ouvrier', 'rev2', 'robot1 rev2', 'rev1 vp1');
I(431, 'INS', 'Prompteur robotique', 5, 2, [], 'prompteur', 'inc2', 'inc3', 'rev1 vp1');
// Inventions secrètes (bicolores) — niveau 1 / niveau 2 (flash de retournement)
function S(id, facs, name, cost, ether, power, f1, f2, f3, flip) {
  C[id] = { id, kind: 'S', fac: facs[0], facs, name, cost, ether, cond: [{ inf: 'SCI', n: 3 }], badges: ['gear'].concat(facs), power, fr: [f1, f2, f3], flip, boost: null };
}
S('S01', ['SCI', 'INS'], 'Manifestant robotique', 5, 1, 'manifestant', 'robot1', 'robot2', 'robot1 vp1', 'robot1');
S('S02', ['INV', 'ORF'], 'Espion robotique', 3, 2, 'espionRob', 'spy', 'spy spy', 'contract contract', 'spy');
S('S03', ['INV', 'INS'], 'Psycho hacking', 2, 2, 'psycho', 'rev1', 'rev2', 'vp1 rev1', 'rev1');
S('S04', ['SCI', 'ORF'], 'Comptable robotique', 4, 1, 'comptableRob', 'robot2', 'robot3', 'vp1', 'drawR1');

const POWER_TXT = {
  radio: 'Quand vous posez votre 2ᵉ espion : +1 influence au choix.',
  cape: 'Revenus : 1 badge Arme → +1 révolte ; 2+ → +2 révolte.',
  hacker: 'Les tuiles Révolte de valeur 4+ vous coûtent 1 de moins.',
  imprimante: 'Quand vous posez une carte de coût 12+ : +1 influence de sa couleur.',
  drones: "Quand vous posez un espion : +1 or par espion adverse dans cette zone.",
  monnaie: 'Revenus : +1 influence au choix par 2 cartes Invisibles posées.',
  metaux: 'Compte comme un badge joker (conditions et majorités).',
  sentinels: 'Revenus : cherchez une carte avec le badge de votre choix.',
  serveurs: 'Revenus : +1 or par carte Orfèvres posée.',
  dupMonnaie: 'Revenus : 1 badge Personne → 2 or ; 2+ → 4 or.',
  ia: 'Revenus : +1 or par contrat validé.',
  autoclone: 'Quand vous validez un contrat : +1 robot.',
  duplicateur: "Quand vous prenez un contrat : gagnez aussi un autre bonus d'emplacement débloqué.",
  quantique: 'Quand vous prenez un contrat : prenez aussi le premier contrat de la pioche.',
  megadonnees: 'Quand vous validez un contrat : +1 or.',
  recycleur: 'Une fois par tour : 2 robots → +1 influence au choix.',
  detecteur: 'Quand un joueur pose un badge Arme : +2 or ou +1 robot.',
  reparateur: "Vous pouvez prendre l'autre côté d'une case double occupée par un adversaire.",
  exo: 'Revenus : 1 badge Construction → 2 or ; 2+ → 5 or.',
  constructeurs: 'Quand vous posez une Invention : +1 influence Scientistes.',
  clone: 'Revenus : +1 robot et +1 carte par paire de cartes Scientistes.',
  extracteur: "Quand vous posez une Invention coûtant 2+ éthers : +1 influence de sa couleur.",
  logiciel: 'Quand vous posez votre 2ᵉ espion : posez un siège dans sa région.',
  television: 'Vous pouvez payer 3 robots au lieu de 1 éther pour un boost.',
  incubateur: 'Revenus : +1 éther par 2 cartes Insurgés posées.',
  chaine: 'Quand vous posez une Invention : piochez 1 carte.',
  retro: 'Revenus : piochez 1 carte par 2 tuiles Révolte.',
  ferres: 'Quand vous posez un siège chez les Insurgés : +1 revenu.',
  pile: "Quand vous achetez une tuile Révolte de valeur 3+ : +1 éther.",
  ouvrier: 'Quand vous posez une carte Insurgés : +1 robot.',
  prompteur: 'Quand vous posez un siège chez les Insurgés : +1 révolte.',
  manifestant: 'Quand vous posez une Invention : achat de tuile Révolte avec -1 (niv. 2 : puis +1 révolte).',
  espionRob: 'Quand vous posez votre 2ᵉ espion : prenez un contrat (niv. 2 : 2ᵉ, 3ᵉ et 4ᵉ).',
  psycho: "Quand vous posez un émissaire : 1 or pour déplacer un espion (niv. 2 : 2 or pour poser un espion, ou déplacement gratuit).",
  comptableRob: 'Une fois par tour : 3 cartes/robots → 1 contrat (niv. 2 : 2).',
};

// ---------- CONTRATS ----------
// q: liste de conditions ; g: gain ; pay: coût (manche III)
const K = {};
function KC(id, r, q, g) { K[id] = { id, r, q, g }; }
KC('C1-0', 1, [{ t: 'seatIn', f: 'INS' }, { t: 'seatOther', f: 'INS' }], 'inf:INS');
KC('C1-1', 1, [{ t: 'seatIn', f: 'SCI' }, { t: 'seatOther', f: 'SCI' }], 'inf:SCI');
KC('C1-2', 1, [{ t: 'seatIn', f: 'ORF' }, { t: 'seatOther', f: 'ORF' }], 'inf:ORF');
KC('C1-3', 1, [{ t: 'cost12', n: 1 }], 'spy');
KC('C1-4', 1, [{ t: 'facCards', f: 'SCI', n: 1 }, { t: 'spies', n: 2 }], 'inf:SCI');
KC('C1-5', 1, [{ t: 'facCards', f: 'INS', n: 1 }, { t: 'spies', n: 2 }], 'inf:INS');
KC('C1-6', 1, [{ t: 'facCards', f: 'INV', n: 1 }, { t: 'spies', n: 2 }], 'inf:INV');
KC('C1-7', 1, [{ t: 'facCards', f: 'ORF', n: 1 }, { t: 'spies', n: 2 }], 'inf:ORF');
KC('C1-8', 1, [{ t: 'facCards', f: 'INV', n: 1 }, { t: 'inf', f: 'INV', n: 2 }], 'spy');
KC('C1-9', 1, [{ t: 'facCards', f: 'INS', n: 1 }, { t: 'inf', f: 'INS', n: 2 }], 'inc2');
KC('C1-10', 1, [{ t: 'facCards', f: 'SCI', n: 1 }, { t: 'inf', f: 'SCI', n: 2 }], 'gold2');
KC('C1-11', 1, [{ t: 'facCards', f: 'ORF', n: 1 }, { t: 'inf', f: 'ORF', n: 2 }], 'robot1');
KC('C1-12', 1, [{ t: 'diffFac', n: 3 }], 'robot1 rev1');
KC('C1-13', 1, [{ t: 'inv2e', n: 1 }], 'inf:INV');
KC('C2-0', 2, [{ t: 'facCards', f: 'INS', n: 2 }, { t: 'seatsSame', n: 2 }], 'inf:ANY');
KC('C2-1', 2, [{ t: 'facCards', f: 'ORF', n: 2 }, { t: 'seatsSame', n: 2 }], 'ether1');
KC('C2-2', 2, [{ t: 'facCards', f: 'SCI', n: 2 }, { t: 'seatsSame', n: 2 }], 'rev2');
KC('C2-3', 2, [{ t: 'facCards', f: 'INV', n: 2 }, { t: 'seatsSame', n: 2 }], 'contract');
KC('C2-4', 2, [{ t: 'diffFac', n: 4 }], 'draw1 gold1 robot1 rev1');
KC('C2-5', 2, [{ t: 'inf', f: 'INS', n: 4 }], 'rev1 gold1');
KC('C2-6', 2, [{ t: 'inf', f: 'ORF', n: 4 }], 'draw1 drawR1');
KC('C2-7', 2, [{ t: 'inf', f: 'SCI', n: 4 }], 'spy');
KC('C2-8', 2, [{ t: 'inf', f: 'INV', n: 4 }], 'ether1');
KC('C2-9', 2, [{ t: 'inventions', n: 2 }], 'inc3');
KC('C2-10', 2, [{ t: 'condCards', n: 2 }], 'inf:ANY');
KC('C2-11', 2, [{ t: 'cost12', n: 2 }], 'seat:ANY');
KC('C2-12', 2, [{ t: 'spyZoneSeat', n: 2 }], 'inf:ANY');
// Manche III : contrebande (payer)
KC('C3-0', 3, [{ t: 'pay', ether: 2 }], 'vp1 robot1');
KC('C3-1', 3, [{ t: 'pay', robot: 4 }], 'vp1 draw1');
KC('C3-2', 3, [{ t: 'paySpies', n: 2 }], 'vp1 drawR1');
KC('C3-3', 3, [{ t: 'pay', gold: 7 }], 'vp1 spy');
KC('C3-4', 3, [{ t: 'pay', ether: 1, robot: 2, gold: 5 }], 'vp1 inf:ANY');
KC('C3-5', 3, [{ t: 'discPlayed', what: 'inv', n: 2 }], 'vp1');
KC('C3-6', 3, [{ t: 'discBadges', n: 2 }], 'vp1 playDisc2');
KC('C3-7', 3, [{ t: 'discPlayed', what: 'cost12', n: 1 }], 'vp1');
KC('C3-8', 3, [{ t: 'discSeats', n: 2 }], 'vp2');
KC('C3-9', 3, [{ t: 'discPlayed', what: 'cond', n: 2 }], 'vp1 ether1');
KC('C3-10', 3, [{ t: 'discHand', n: 4 }], 'vp1');
const CONTRACT_TXT = {
  'C1-0': '1 siège chez les Insurgés + 1 siège ailleurs', 'C1-1': '1 siège chez les Scientistes + 1 siège ailleurs', 'C1-2': '1 siège chez les Orfèvres + 1 siège ailleurs',
  'C1-3': 'Avoir posé une carte coûtant 12+', 'C1-4': '1 carte Scientistes + 2 espions posés', 'C1-5': '1 carte Insurgés + 2 espions posés', 'C1-6': '1 carte Invisibles + 2 espions posés', 'C1-7': '1 carte Orfèvres + 2 espions posés',
  'C1-8': '1 carte Invisibles + 2 influence Invisibles', 'C1-9': '1 carte Insurgés + 2 influence Insurgés', 'C1-10': '1 carte Scientistes + 2 influence Scientistes', 'C1-11': '1 carte Orfèvres + 2 influence Orfèvres',
  'C1-12': '3 cartes de factions différentes', 'C1-13': 'Une invention coûtant 2 éthers',
  'C2-0': '2 cartes Insurgés + 2 sièges dans une même région', 'C2-1': '2 cartes Orfèvres + 2 sièges dans une même région', 'C2-2': '2 cartes Scientistes + 2 sièges dans une même région', 'C2-3': '2 cartes Invisibles + 2 sièges dans une même région',
  'C2-4': 'Une carte de chaque faction', 'C2-5': '4 influence Insurgés', 'C2-6': '4 influence Orfèvres', 'C2-7': '4 influence Scientistes', 'C2-8': '4 influence Invisibles',
  'C2-9': '2 Inventions posées', 'C2-10': '2 cartes à conditions posées', 'C2-11': '2 cartes coûtant 12+', 'C2-12': '2 espions dans une zone + 1 siège dans la même région',
  'C3-0': 'Payer 2 éthers', 'C3-1': 'Payer 4 robots', 'C3-2': 'Retirer 2 de vos espions du plateau', 'C3-3': 'Payer 7 or', 'C3-4': 'Payer 1 éther, 2 robots et 5 or',
  'C3-5': 'Défausser 2 Inventions posées', 'C3-6': 'Défausser des cartes posées totalisant 2 badges Arme/Personne/Construction', 'C3-7': 'Défausser 1 carte posée coûtant 12+',
  'C3-8': "Défausser 2 sièges de l'Assemblée", 'C3-9': 'Défausser 2 cartes posées à conditions', 'C3-10': 'Défausser 4 cartes de votre main',
};

// ---------- TUILES RÉVOLTE ----------
const RT = {};
function RV(k, cost, eff, r3, p4) { RT['R' + k] = { id: 'R' + k, cost, eff, r3: !!r3, p4: !!p4 }; }
RV(0, 1, 'inc2'); RV(1, 1, 'drawR1'); RV(2, 2, 'gold3'); RV(3, 2, 'inf:ANY'); RV(4, 2, 'ether1'); RV(5, 5, 'vp2', 0, 1);
RV(6, 3, 'contract drawR1'); RV(7, 3, 'vp1'); RV(8, 3, 'spy draw1'); RV(9, 4, 'seat:ANY'); RV(10, 5, 'vp2'); RV(11, 3, 'vp1', 0, 1);
RV(12, 1, 'playDisc2', 1); RV(13, 1, 'search', 1); RV(14, 2, 'inf:INS drawR1', 1); RV(15, 2, 'contract', 1); RV(16, 3, 'vp1', 1); RV(17, 4, 'vp1', 1, 1);
RV(18, 3, 'vp1', 1); RV(19, 4, 'validate', 1); RV(20, 4, 'seat:ANY', 1); RV(21, 5, 'vp2', 1);

// ---------- LOIS ----------
const LAWS = {
  INS1: { fac: 'INS', name: 'Économie de guerre', txt: 'Vous pouvez payer les tuiles Révolte avec des robots (1 robot = 1 révolte).' },
  INS2: { fac: 'INS', name: 'Mobilisation générale', txt: 'Pour 1 robot au lieu de 3, on peut se poser sur une case Insurgés déjà occupée.' },
  INS3: { fac: 'INS', name: 'Libre propagande', txt: "Les cartes Insurgés peuvent être jouées sur n'importe quelle case." },
  INS4: { fac: 'INS', name: 'Cellules clandestines', txt: 'Espion posé sur une zone vide : +1 révolte. Si elle est occupée : déplacez un espion adverse.' },
  ORF5: { fac: 'ORF', name: 'Rigueur commerciale', txt: 'Rivière de 4 contrats. Les contrats ne peuvent être remplacés ; chaque contrat non validé en fin de manche coûte 1 PV.' },
  ORF6: { fac: 'ORF', name: 'Garantie bancaire', txt: 'Vous pouvez payer les tuiles Révolte avec des contrats non réalisés (1 contrat = 2 révolte).' },
  ORF7: { fac: 'ORF', name: "Liberté d'investissement", txt: "Les sièges gagnés n'ont plus de couleur : placez-les où vous voulez (influence correspondante)." },
  ORF8: { fac: 'ORF', name: 'Libre-échange', txt: "On peut jouer n'importe quelle carte sur une case Orfèvres." },
  SCI9: { fac: 'SCI', name: 'Recherche ouverte', txt: 'La première carte de la pioche est révélée.' },
  SCI10: { fac: 'SCI', name: 'Expérimentation permanente', txt: 'Pendant votre tour : défaussez une carte pour piocher au hasard ou prendre une invention de la rivière.' },
  SCI11: { fac: 'SCI', name: 'Automatisation avancée', txt: '2 robots = payer un boost de 1 éther ; 4 robots = un boost de 2.' },
  SCI12: { fac: 'SCI', name: 'Innovation universelle', txt: "Une invention de n'importe quelle faction peut être jouée après la pose d'émissaires." },
  INV13: { fac: 'INV', name: 'Réseaux clandestins', txt: "Émissaire posé dans la même région qu'un de vos espions : piochez une carte." },
  INV14: { fac: 'INV', name: 'Agents dormants', txt: '2 espions dans une même région valent 3 de domination.' },
  INV15: { fac: 'INV', name: 'Influence occulte', txt: "Augmentez n'importe quelle influence lorsque vous posez un siège." },
  INV16: { fac: 'INV', name: "Réseau d'infiltration", txt: 'Vous ne pouvez pas déplacer les espions. Avec un symbole espion, vous pouvez à la place récupérer une ressource d’un espion posé (Insurgés : révolte, Orfèvres : or, Scientistes : robot).' },
};

// ---------- MAJORITÉS ----------
const MAJ = {
  M1: { txt: 'Le plus de cartes Invention', t2: [3, 4] }, M2: { txt: 'Le plus de cartes coûtant 12+', t2: [1, 3] },
  M3: { txt: 'Le plus de badges Construction', t2: [2, 3] }, M4: { txt: 'Le plus de badges Arme et Personne', t2: [2, 3] },
  M5: { txt: 'Le plus de cartes à conditions', t2: [2, 3] },
  M6: { txt: "Le plus d'influence Orfèvres (manche II)", t2: [5, 99], only2: 1 }, M7: { txt: "Le plus d'influence Scientistes (manche II)", t2: [5, 99], only2: 1 },
  M8: { txt: "Le plus d'influence Invisibles (manche II)", t2: [5, 99], only2: 1 }, M9: { txt: "Le plus d'influence Insurgés (manche II)", t2: [5, 99], only2: 1 },
  M10: { txt: 'Le plus de badges Orfèvres + Insurgés', t2: [4, 6] }, M11: { txt: 'Le plus de badges Scientistes + Invisibles', t2: [4, 6] },
  M12: { txt: 'Le plus avancé sur la piste de revenus', t2: [15, 25] }, M13: { txt: 'La plus haute influence minimale', t2: [2, 4] },
  M14: { txt: 'Le plus de cartes d’une même faction', t2: [4, 6] },
};

// ---------- PISTES ----------
const TRACK = {
  INV: { 2: 'drawR1', 3: 'PW', 6: 'inf:ANY3', 8: 'PW', 9: 'vp1', 11: 'vp2' },
  SCI: { 2: 'robot1', 4: 'PW', 5: 'drawR1', 6: 'vp1', 8: 'PW', 9: 'robot2', 11: 'vp1' },
  ORF: { 2: 'gold2', 3: 'PW', 5: 'gold2', 7: 'vp1', 8: 'PW', 11: 'vp1' },
  INS: { 2: 'inc1', 3: 'PW', 5: 'ether1', 7: 'vp1', 8: 'PW', 11: 'vp1' },
};
const PW_LV = { INV: [3, 8], SCI: [4, 8], ORF: [3, 8], INS: [3, 8] };
const PW_TXT = {
  INV: ['3ᵉ espion', '4ᵉ espion'], SCI: ['Invention secrète', 'Invention secrète niv. 2'],
  ORF: ['3ᵉ emplacement de contrat', 'Contrat immédiat + bonus au choix sur le 3ᵉ emplacement'], INS: ['Tuiles Révolte 4+', '+1 révolte, achat avec remise de 1'],
};
// piste de revenus : index -> valeur / bonus
const INC_VAL = { 0: 15, 1: 16, 2: 17, 4: 18, 6: 19, 8: 20, 10: 21, 12: 22, 14: 23, 16: 24, 19: 25, 22: 26, 25: 27, 29: 28, 33: 30 };
const INC_BON = { 6: 'robot1', 10: 'gold2', 13: 'draw1', 18: 'robot1', 22: 'inf:ANY', 25: 'vp1', 27: 'inf:ANY', 29: 'vp1', 33: 'vp1', 36: 'vp1', 40: 'vp1' };
const INC_MAX = 40;
function incomeValue(i) { let v = 15; for (let k = 0; k <= i; k++) if (INC_VAL[k] != null) v = INC_VAL[k]; return v; }
const SLOT_BONUS = ['gold2', 'rev1', 'spy'];

// ---------- PLATEAU ----------
// coordonnées en pixels du rendu 2795 px ; centre (1397,1441)
const BOARD = {
  off: [172.2, 215.8], off4: [168.7, 215.8], size: 2451.1, cx: 1397.8, cy: 1441.3,
  sp3: {
    inv_se: { f: 'INV', n: 2, e: 'spy ether1', bb: [784, 753, 278, 109] },
    d_is: { dual: ['INV', 'SCI'], n: 1, gold: 2, bb: [1205, 772, 381, 115] },
    sci_rce: { f: 'SCI', n: 2, e: 'refresh drawR1 ether1', bb: [1822, 786, 272, 116] },
    inv_inf: { f: 'INV', n: 1, inf: true, e: 'draw1', bb: [710, 921, 306, 105] },
    sci_crI: { f: 'SCI', n: 1, e: 'drawR1 robot1', pI: true, bb: [2025, 1060, 260, 115] },
    inv_cs: { f: 'INV', n: 2, e: 'contract search', bb: [490, 1103, 277, 109] },
    sci_c2I: { f: 'SCI', n: 2, e: 'drawR1 robot2', pI: true, bb: [2025, 1186, 277, 116] },
    inv_sr: { f: 'INV', n: 1, e: 'spy rev1', bb: [490, 1224, 277, 109] },
    orf_c: { f: 'ORF', n: 1, e: 'contract', bb: [2046, 1540, 270, 110] },
    ins_ce: { f: 'INS', n: 1, e: 'contract|ether1', bb: [468, 1553, 278, 111] },
    ins_2r: { f: 'INS', n: 2, e: 'rev2 robot1', bb: [468, 1675, 278, 110] },
    orf_ci: { f: 'ORF', n: 2, e: 'contract inf:ANY', bb: [1907, 1755, 273, 111] },
    orf_cs: { f: 'ORF', n: 2, e: 'contract spy', bb: [1777, 1893, 274, 122] },
    ins_rs: { f: 'INS', n: 2, gold: 2, e: 'rev1 seat:ANY', bb: [808, 2050, 280, 110] },
    d_io: { dual: ['INS', 'ORF'], n: 1, gold: 2, bb: [1264, 2235, 407, 108] },
  },
  sp4: {
    inv_er: { f: 'INV', n: 2, e: 'ether1 rev1', bb: [783, 686, 278, 109] },
    sci_crI: { f: 'SCI', n: 1, e: 'drawR1 robot1', pI: true, bb: [1769, 722, 260, 115] },
    d_is: { dual: ['INV', 'SCI'], n: 1, gold: 2, bb: [1204, 770, 382, 115] },
    inv_se: { f: 'INV', n: 2, e: 'spy ether1', bb: [783, 805, 279, 109] },
    sci_c2I: { f: 'SCI', n: 2, e: 'drawR1 robot2', pI: true, bb: [1769, 848, 278, 115] },
    inv_inf: { f: 'INV', n: 1, inf: true, e: 'draw1', bb: [699, 939, 306, 106] },
    sci_r2: { f: 'SCI', n: 1, e: 'robot2', bb: [2030, 1093, 246, 116] },
    inv_cs: { f: 'INV', n: 2, e: 'contract search', bb: [489, 1102, 278, 109] },
    sci_rce: { f: 'SCI', n: 2, e: 'refresh drawR1 ether1', bb: [2030, 1221, 273, 115] },
    inv_sr: { f: 'INV', n: 1, e: 'spy rev1', bb: [489, 1222, 278, 109] },
    orf_c: { f: 'ORF', n: 1, e: 'contract', bb: [2051, 1474, 269, 111] },
    ins_ce: { f: 'INS', n: 1, e: 'contract|ether1', bb: [467, 1552, 278, 110] },
    orf_ci: { f: 'ORF', n: 2, e: 'contract inf:ANY', bb: [2048, 1596, 272, 110] },
    ins_2r: { f: 'INS', n: 2, e: 'rev2 robot1', bb: [467, 1674, 278, 110] },
    orf_cg: { f: 'ORF', n: 2, e: 'contract gold2', bb: [1897, 1751, 271, 122] },
    orf_cs: { f: 'ORF', n: 2, e: 'contract spy', bb: [1754, 1884, 274, 123] },
    ins_rs: { f: 'INS', n: 2, gold: 2, e: 'rev1 seat:ANY', bb: [807, 1991, 280, 110] },
    ins_r: { f: 'INS', n: 1, e: 'rev1', bb: [842, 2113, 243, 110] },
    d_io: { dual: ['INS', 'ORF'], n: 1, gold: 2, bb: [1263, 2233, 408, 109] },
  },
  // manche III : remplace les cases Insurgés / Orfèvres (coords du mini-plateau, converties)
  sp3r: {
    orf3_cr: { f: 'ORF', n: 1, e: 'contract|rev1', bb: [1908, 320, 265, 111] },
    ins3_rs: { f: 'INS', n: 2, gold: 2, e: 'rev1 seat:ANY', bb: [283, 362, 268, 111] },
    ins3_c: { f: 'INS', n: 1, e: 'contract', bb: [326, 482, 224, 111] },
    orf3_re: { f: 'ORF', n: 2, e: 'rev1 ether1', bb: [1750, 567, 268, 111] },
    orf3_cr2: { f: 'ORF', n: 2, e: 'contract rev1', bb: [1633, 689, 258, 124] },
    ins3_2r: { f: 'INS', n: 2, e: 'rev2 robot1', bb: [630, 868, 268, 111] },
    d_io3: { dual: ['INS', 'ORF'], n: 1, gold: 2, bb: [1094, 1030, 390, 110] },
  },
  r3off: [177.4, 1209.2, 1.0],
  spyZone: { SCI: [1920, 1015], ORF: [2248, 2070], INS: [605, 1860] },
  spyZone3: { ORF: [1940, 2094], INS: [585, 1865] },
  // zones espions (arches) par plateau : 3/4 joueurs, r = manche III ; box = [x, y, l, h], slots = emplacements des espions
  spyArea: {"4":{"SCI":{"box":[1807.9,992.0,214.5,306.4],"slots":[[1946.8,1075.7],[1993.7,1075.7],[1922.3,1128.8],[1969.2,1128.8],[1946.8,1181.9],[1993.7,1181.9],[1969.2,1235.0]],"poly":[1838.5,1030.8,1816.0,1051.2,1816.0,1067.6,1830.3,1077.8,1845.7,1098.2,1918.2,1296.3,2021.3,1297.3,2020.3,1044.1,1996.8,1025.7,1974.3,1015.5,1956.0,1015.5,1942.7,1034.9,1930.4,1037.9,1929.4,1043.0,1920.2,1046.1,1908.0,1044.1,1899.8,1037.9,1898.8,1012.4,1877.3,1012.4]},"INS":{"box":[511.9,1875.4,202.2,284.9],"slots":[[603.8,1959.1],[626.2,2012.3],[673.2,2012.3],[650.7,2065.4],[697.7,2065.4]],"poly":[522.1,1883.6,511.9,1895.8,511.9,1937.7,569.0,2030.6,651.8,2132.8,668.1,2149.1,677.3,2150.1,677.3,2158.3,713.0,2159.3,713.0,1930.5,694.7,1895.8,683.4,1885.6,665.0,1885.6,652.8,1919.3,632.4,1908.1,611.9,1904.0,581.3,1905.0,561.9,1911.1,558.8,1902.0,544.5,1890.7,544.5,1885.6]},"ORF":{"box":[1790.5,2064.3,272.7,303.3],"slots":[[1835.4,2148.1],[1976.4,2148.1],[2023.4,2148.1],[1810.9,2201.2],[1857.9,2201.2],[1904.9,2201.2],[1951.9,2201.2],[1998.9,2201.2],[1835.4,2254.3],[1882.4,2254.3],[1929.4,2254.3],[1810.9,2307.4]],"poly":[2025.4,2095.0,2001.9,2078.6,1984.6,2078.6,1968.2,2102.1,1949.8,2113.4,1920.2,2112.3,1889.6,2117.4,1870.2,2097.0,1866.1,2081.7,1846.7,2080.7,1823.2,2097.0,1808.9,2112.3,1790.5,2145.0,1790.5,2366.6,1823.2,2363.6,1911.0,2317.6,2013.2,2249.2,2019.3,2238.0,2027.5,2238.0,2035.6,2225.7,2043.8,2224.7,2061.2,2209.4,2062.2,2144.0,2052.0,2123.6]}},"3":{"SCI":{"box":[1807.3,994.0,214.5,304.3],"slots":[[1946.2,1077.8],[1993.2,1077.8],[1921.7,1130.9],[1968.7,1130.9],[1946.2,1184.0],[1993.2,1184.0],[1968.7,1237.1]],"poly":[1842.0,1028.7,1814.4,1053.3,1814.4,1069.6,1836.9,1085.9,1848.1,1105.3,1850.2,1118.6,1917.6,1296.3,2020.7,1297.3,2019.7,1045.1,1996.2,1026.7,1969.7,1015.5,1953.3,1015.5,1950.3,1028.7,1938.0,1034.9,1936.0,1043.0,1923.7,1044.1,1922.7,1047.1,1911.5,1047.1,1903.3,1042.0,1897.2,1030.8,1897.2,1013.4,1873.7,1014.5]},"INS":{"box":[521.5,1882.5,194.0,286.0],"slots":[[566.4,1966.3],[613.4,1966.3],[660.4,1966.3],[635.9,2019.4],[682.8,2019.4],[660.4,2072.5]],"poly":[522.5,1882.5,521.5,1957.1,556.2,2013.3,607.3,2082.7,685.9,2167.5,714.5,2167.5,714.5,1937.7,700.2,1905.0,688.0,1890.7,669.6,1889.7,668.5,1893.8,663.4,1893.8,660.4,1907.1,651.2,1918.3,634.8,1910.1,611.4,1905.0,582.8,1906.0,561.3,1913.2,548.0,1894.8,546.0,1882.5]},"ORF":{"box":[1789.9,2062.3,273.7,301.3],"slots":[[1834.9,2146.0],[1975.8,2146.0],[2022.8,2146.0],[1810.4,2199.1],[1857.3,2199.1],[1904.3,2199.1],[1951.3,2199.1],[1998.3,2199.1],[1834.9,2252.3],[1881.8,2252.3],[1928.8,2252.3],[1810.4,2305.4]],"poly":[2032.0,2102.1,2002.4,2080.7,1984.0,2080.7,1962.5,2103.1,1962.5,2108.3,1954.4,2113.4,1910.4,2114.4,1891.0,2119.5,1869.6,2101.1,1865.5,2080.7,1848.1,2080.7,1815.5,2105.2,1799.1,2126.6,1789.9,2147.1,1789.9,2362.6,1826.7,2362.6,1909.4,2319.7,1984.0,2271.7,2026.9,2239.0,2032.0,2229.8,2038.1,2229.8,2056.5,2211.4,2060.6,2211.4,2062.6,2146.0,2048.3,2120.5]}},"4r":{"SCI":{"box":[1808.9,992.0,213.4,306.4],"slots":[[1947.8,1075.7],[1923.3,1128.8],[1970.3,1128.8],[1947.8,1181.9],[1994.8,1181.9],[1970.3,1235.0]],"poly":[1838.5,1030.8,1817.1,1050.2,1817.1,1066.5,1835.4,1079.8,1848.7,1103.3,1920.2,1297.3,2021.3,1297.3,2020.3,1044.1,1996.8,1025.7,1973.3,1015.5,1954.9,1015.5,1946.8,1031.8,1939.6,1034.9,1939.6,1041.0,1923.3,1047.1,1906.9,1044.1,1905.9,1037.9,1899.8,1036.9,1898.8,1012.4,1877.3,1012.4]},"INS":{"box":[493.5,1868.2,209.4,249.2],"slots":[[585.4,1952.0],[607.9,2005.1]],"poly":[518.0,1932.6,518.0,1950.0,524.1,1952.0,526.2,1964.3,599.7,2071.5,637.5,2116.4,662.0,2116.4,661.0,1968.3,646.7,1935.7,625.2,1918.3,591.5,1908.1,555.8,1911.1]},"ORF":{"box":[1805.8,2104.2,275.7,228.8],"slots":[[1897.7,2187.9],[1944.7,2187.9],[1991.7,2187.9],[1920.2,2241.0]],"poly":[2004.0,2148.1,1974.3,2131.7,1935.5,2128.7,1901.8,2137.9,1875.3,2159.3,1861.0,2183.8,1856.9,2202.2,1856.9,2320.7,1851.8,2323.7,1851.8,2331.9,1887.5,2330.9,1975.4,2276.8,2031.5,2233.9,2034.6,2209.4,2028.5,2182.8,2015.2,2159.3]}},"3r":{"SCI":{"box":[1809.3,993.0,213.4,305.4],"slots":[[1948.2,1076.7],[1923.7,1129.9],[1970.7,1129.9],[1948.2,1183.0],[1970.7,1236.1]],"poly":[1842.0,1028.7,1818.5,1049.2,1818.5,1065.5,1838.9,1080.8,1853.2,1108.4,1923.7,1297.3,2020.7,1297.3,2019.7,1045.1,1994.2,1025.7,1971.7,1016.5,1953.3,1016.5,1948.2,1030.8,1938.0,1034.9,1932.9,1045.1,1911.5,1047.1,1903.3,1042.0,1898.2,1031.8,1898.2,1013.4,1873.7,1014.5]},"INS":{"box":[492.9,1868.2,209.4,256.3],"slots":[[584.8,1952.0],[607.3,2005.1]],"poly":[516.4,1931.6,516.4,1947.9,527.6,1968.3,607.3,2082.7,643.0,2123.6,668.5,2123.6,664.5,2100.1,664.5,1968.3,650.2,1935.7,628.7,1918.3,604.2,1909.1,567.4,1909.1,541.9,1918.3,526.6,1931.6]},"ORF":{"box":[1809.3,2104.2,275.7,226.7],"slots":[[1901.2,2187.9],[1948.2,2187.9],[1995.2,2187.9],[1923.7,2241.0]],"poly":[2002.4,2144.0,1976.8,2131.7,1939.0,2128.7,1909.4,2135.8,1880.8,2156.3,1865.5,2181.8,1861.4,2199.1,1859.4,2329.9,1891.0,2329.9,1991.1,2266.6,2025.8,2240.0,2032.0,2229.8,2038.1,2228.8,2038.1,2209.4,2032.0,2182.8,2017.7,2158.3]}}},
  lawSlot: [1397, 1560],
  seats: {"3":{"SCI":[[1066.6,1135.9,"SCI",-32.3],[1160.2,1157.9,"SCI",-24.8],[945.9,1220.8,"SCI",-46.7],[1037.6,1230.9,"SCI",-40.6],[1126.9,1240.4,"INV",-32.9],[1198.1,1280.6,"SCI",-27.3],[943.5,1323.9,"SCI",-55.1],[1033.9,1320.7,"SCI",-48.3],[1121.2,1337.5,"INV",-41.5],[972.9,1409.1,"INV",-61.7],[1062.7,1417.8,"SCI",-56.4]],"ORF":[[1364.0,1036.4,"ORF",0.0],[1473.3,1038.5,"INV",0.0],[1277.6,1121.1,"INV",0.0],[1394.2,1111.5,"ORF",0.0],[1504.3,1118.8,"ORF",0.0],[1296.9,1190.4,"ORF",0.0],[1395.7,1180.4,"INV",0.0],[1488.8,1189.2,"ORF",0.0],[1301.5,1263.2,"ORF",0.0],[1394.7,1254.9,"ORF",0.0],[1485.9,1263.5,"ORF",0.0]],"INS":[[1625.1,1153.4,"INS",21.7],[1713.3,1135.4,"INS",29.8],[1659.4,1235.4,"INS",30.2],[1744.7,1221.5,"INS",38.2],[1841.0,1226.2,"INS",46.5],[1589.8,1276.3,"INV",23.8],[1668.6,1334.3,"INS",39.9],[1754.0,1311.3,"INS",46.8],[1840.9,1310.3,"INV",53.7],[1724.7,1408.8,"INV",55.6],[1820.8,1406.2,"INS",62.7]]},"4":{"SCI":[[1066.1,1135.9,"SCI",-32.1],[1160.3,1157.0,"SCI",-24.2],[945.2,1221.5,"SCI",-47.0],[1038.0,1229.9,"SCI",-40.5],[1126.7,1239.2,"INV",-32.6],[1198.6,1279.9,"SCI",-26.6],[943.4,1322.9,"SCI",-55.4],[1034.8,1319.3,"SCI",-48.3],[1121.7,1336.6,"INV",-41.3],[892.8,1423.1,"SCI",-68.0],[973.5,1408.5,"INV",-62.3],[1063.3,1417.1,"SCI",-56.9]],"ORF":[[1319.2,1040.5,"ORF",0.0],[1414.2,1042.0,"ORF",0.0],[1515.7,1047.2,"INV",0.0],[1286.0,1120.4,"INV",0.0],[1394.8,1107.4,"ORF",0.0],[1499.9,1117.5,"ORF",0.0],[1297.2,1189.4,"ORF",0.0],[1396.3,1179.4,"INV",0.0],[1489.4,1188.2,"ORF",0.0],[1300.7,1263.6,"ORF",0.0],[1395.8,1252.4,"ORF",0.0],[1489.3,1264.4,"ORF",0.0]],"INS":[[1625.5,1152.3,"INS",22.2],[1711.6,1131.1,"INS",29.9],[1659.7,1234.4,"INS",30.8],[1742.0,1217.4,"INS",38.2],[1834.6,1212.0,"INS",45.5],[1585.3,1272.2,"INV",23.5],[1668.8,1333.5,"INS",40.6],[1754.4,1310.1,"INS",47.4],[1841.7,1308.9,"INV",54.2],[1725.3,1407.7,"INV",56.2],[1821.3,1405.1,"INS",63.2],[1898.7,1395.9,"INS",66.3]]},"III":{"L":[[1114.6,1121.8,"L",-28.3],[1225.4,1133.0,"L",-17.7],[1312.4,1170.5,"L",-8.4],[986.0,1180.2,"L",-42.4],[1074.9,1201.8,"L",-36.6],[1175.6,1214.2,"L",-27.1],[1261.4,1246.3,"L",-17.7],[1049.1,1299.9,"L",-46.7],[1152.3,1307.8,"L",-36.7],[943.0,1316.6,"L",-56.0],[1075.0,1391.4,"L",-54.2],[966.6,1418.9,"L",-65.1]],"R":[[1678.2,1113.4,"R",28.4],[1572.8,1133.5,"R",18.6],[1469.6,1164.4,"R",6.9],[1809.3,1181.3,"R",43.4],[1721.8,1201.7,"R",37.7],[1631.2,1211.4,"R",29.1],[1538.8,1245.7,"R",19.1],[1651.4,1314.5,"R",39.7],[1743.4,1290.2,"R",46.8],[1843.4,1310.5,"R",56.1],[1731.2,1411.3,"R",59.5],[1829.5,1407.8,"R",65.4]]}},
  // positions angulaires (x dépliée 0..7200) des cases d'influence 0..11
  infX: {
    INS: [60, 210, 355, 520, 690, 840, 985, 1140, 1320, 1490, 1630, 1760],
    INV: [3520, 3410, 3300, 3140, 2980, 2860, 2670, 2490, 2325, 2150, 2015, 1895],
    SCI: [3670, 3795, 3920, 4045, 4210, 4410, 4560, 4660, 4810, 5000, 5150, 5280],
    ORF: [7120, 6960, 6810, 6625, 6470, 6340, 6200, 6040, 5860, 5690, 5565, 5450],
  },
};
// convertit les coordonnées du mini-plateau III
for (const k in BOARD.sp3r) {
  const b = BOARD.sp3r[k].bb, [ox, oy, s] = BOARD.r3off;
  BOARD.sp3r[k].bb = [ox + b[0] * s, oy + b[1] * s, b[2] * s, b[3] * s];
}
// Automa : cases cibles (plateau 3 joueurs) et effet
const AUTOMA = {
  A40: { f: 'INS', sp: 'd_io', side: 'INS', act: 'seat:INS' },
  A41: { f: 'INS', sp: 'ins_rs', sp3: 'ins3_rs', act: 'seatFirst' },
  A42: { f: 'INS', sp: 'ins_2r', sp3: 'ins3_2r', act: '' },
  A43: { f: 'INS', sp: 'ins_ce', sp3: 'ins3_c', act: '' },
  A10: { f: 'INV', sp: 'd_is', side: 'INV', act: 'seatFirstINV' },
  A11: { f: 'INV', sp: 'inv_se', act: 'spy:SCI' },
  A12: { f: 'INV', sp: 'inv_cs', act: 'spy:ORF' },
  A13: { f: 'INV', sp: 'inv_sr', act: 'spy:INS' },
  A20: { f: 'SCI', sp: 'd_is', side: 'SCI', act: 'seat:SCI' },
  A21: { f: 'SCI', sp: 'sci_c2I', act: '' },
  A22: { f: 'SCI', sp: 'sci_rce', act: 'refresh' },
  A23: { f: 'SCI', sp: 'sci_crI', act: '' },
  A30: { f: 'ORF', sp: 'd_io', side: 'ORF', act: 'seat:ORF' },
  A31: { f: 'ORF', sp: 'orf_ci', sp3: 'orf3_cr2', act: 'discK1' },
  A32: { f: 'ORF', sp: 'orf_cs', sp3: 'orf3_re', act: 'discK2' },
  A33: { f: 'ORF', sp: 'orf_c', sp3: 'orf3_cr', act: 'discK1' },
};
const PCOLORS = [
  { name: 'Rose', c: '#e85aa8' }, { name: 'Blanc', c: '#f2efe6' }, { name: 'Gris', c: '#8f97a3' }, { name: 'Cuivre', c: '#d9824a' },
];
