// charge le moteur du jeu dans Node (sans navigateur)
const fs = require('fs'), vm = require('vm');
const DIR = process.env.ITH || __dirname + '/../../js/';
const src = ['data.js', 'engine.js', 'ai.js'].map(f => fs.readFileSync(DIR + f, 'utf8')).join('\n') + '\n;({Engine, AI, C, K, RT, MAJ, FACS, PCOLORS, LAWS, TRACK, parseEff, incomeValue, BOARD})';
module.exports = () => { const ctx = vm.createContext({ console, structuredClone, Math, setTimeout }); return vm.runInContext(src, ctx); };
