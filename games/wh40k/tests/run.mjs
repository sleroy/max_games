// ---------------------------------------------------------------------------
// Tests du jeu WH40k (games/wh40k).
//
//   node games/wh40k/tests/run.mjs
//
// Aucune dépendance : Node 20+ seul (les modules ES se chargent directement).
// ---------------------------------------------------------------------------
import { harnais } from './harnais.mjs';
import scenario01 from './scenario-01-hex.mjs';
import scenario02 from './scenario-02-combat.mjs';
import scenario03 from './scenario-03-capacites.mjs';
import scenario04 from './scenario-04-ia.mjs';
import scenario05 from './scenario-05-xp-niveaux.mjs';
import scenario06 from './scenario-06-campagne.mjs';
import scenario07 from './scenario-07-partie-complete.mjs';
import scenario08 from './scenario-08-escouade.mjs';
import scenario09 from './scenario-09-armurerie.mjs';
import scenario10 from './scenario-10-deploiement.mjs';

const SCENARIOS = [
    ['01 — grille hexagonale', scenario01],
    ['02 — combat', scenario02],
    ['03 — capacités', scenario03],
    ['04 — IA ennemie', scenario04],
    ['05 — XP et niveaux', scenario05],
    ['06 — campagne et sauvegarde', scenario06],
    ['07 — partie complète', scenario07],
    ['08 — création d\'escouade', scenario08],
    ['09 — armurerie et spécialités', scenario09],
    ['10 — déploiement et effectifs', scenario10],
];

console.log('Tests WH40k (games/wh40k)');

for (const [titre, scenario] of SCENARIOS) {
    console.log('\n' + titre);
    harnais.groupe(titre);
    const randomOriginal = Math.random;
    try {
        Math.random = () => 0.5;
        await scenario(harnais);
        Math.random = randomOriginal;
    } catch (e) {
        Math.random = randomOriginal;
        harnais.egal('pas d\'exception', e.message, 'exception dans le scénario');
        console.error(e);
    }
}

const ok = harnais.resume();
process.exit(ok ? 0 : 1);
