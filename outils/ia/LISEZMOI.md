# Entraînement de l'IA d'ITHERIA (Node.js, hors navigateur)

- `node stats.js 150` : statistiques sur 150 parties par nombre de joueurs (victoires par place, sources de PV, comportements).
- `node train.js 60` : entraînement par auto-jeu pendant 60 min ; le meilleur jeu de réglages est écrit dans `champ.json`.
- `node evaluate.js dif nor 450` : duel entre niveaux (`dif`, `nor`, `fac`, `old` = IA d'origine).

Les réglages retenus sont recopiés dans `js/ai.js` (`AI_TRAINED`). Niveaux : `AI.LVL` dans `js/ai.js`.
