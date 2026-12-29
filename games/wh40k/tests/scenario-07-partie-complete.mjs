// ---------------------------------------------------------------------------
// Scénario 07 — partie complète : on joue une mission de bout en bout (joueur
// automatique + IA) et on vérifie qu'elle se termine proprement.
// ---------------------------------------------------------------------------
import * as X from '../combat.js';
import * as C from '../campagne.js';
import * as D from '../donnees.js';
import * as IA from '../ia.js';
import { distance } from '../hex.js';

/** Joueur automatique simple : s'approcher à portée, capacité si possible, tirer. */
function jouerTourJoueur(partie) {
    for (const u of X.unitesDe(partie, 'joueur')) {
        if (partie.resultat) break;
        let cibles = X.ennemisAPortee(partie, u);
        if (!cibles.length && !u.aJoue.deplacement) {
            const ennemis = X.unitesDe(partie, 'ennemi');
            if (ennemis.length) {
                let cible = ennemis[0];
                for (const e of ennemis) {
                    if (distance(u, e) < distance(u, cible)) cible = e;
                }
                const portee = X.porteeUnite(partie, u);
                const ideal = u.arme.porteeMin || 1;
                let meilleur = null;
                let score = Math.abs(distance(u, cible) - ideal) + distance(u, cible) * 0.001;
                for (const n of portee.values()) {
                    if (n.cout > u.deplacement) continue;
                    const d = distance({ q: n.q, r: n.r }, cible);
                    const s = Math.abs(d - ideal) + d * 0.001;
                    if (s < score) {
                        score = s;
                        meilleur = n;
                    }
                }
                if (meilleur) X.deplacerUnite(partie, u, meilleur.q, meilleur.r);
                cibles = X.ennemisAPortee(partie, u);
            }
        }
        if (cibles.length && X.capaciteUtilisable(partie, u).ok && u.capacite.effet.type === 'attaque') {
            const triees = [...cibles].sort((a, b) => a.pv - b.pv);
            X.utiliserCapacite(partie, u, triees[0]);
        }
        if (cibles.length && !u.aJoue.action) {
            const triees = [...cibles].sort((a, b) => a.pv - b.pv);
            X.attaquer(partie, u, triees[0]);
        }
    }
}

/** Joue une mission entière (max 40 manches) et retourne la partie. */
function jouerMission(mission, marines, graine) {
    const partie = X.creerPartie(mission, marines);
    const alea = IA.prng(graine || 1);
    let manches = 0;
    while (!partie.resultat && manches < 40) {
        jouerTourJoueur(partie);
        if (partie.resultat) break;
        X.finDeTourJoueur(partie);
        if (partie.resultat) break;
        IA.jouerTourIA(partie, alea);
        if (partie.resultat) break;
        X.finDeTourEnnemi(partie);
        manches++;
    }
    return { partie, manches };
}

export default function scenario(t) {
    // --- Mission 1 réelle : elle se termine, sans PV négatifs ----------------
    const escouade = C.creerEscouadeDepart({
        noms: ['Chef', 'Alpha', 'Bravo'],
        armes: ['epeeTronconneuse', 'bolter', 'bolter'],
        capacites: ['ordreBataille', 'tirConcentre', 'charge'],
    });
    const { partie, manches } = jouerMission(D.MISSIONS[0], escouade, 1);
    t.vrai(partie.resultat !== null, 'la mission 1 se termine (victoire ou défaite)');
    t.vrai(manches < 40, 'aucun blocage (moins de 40 manches)');
    t.vrai(partie.unites.every(u => u.pv >= 0), 'aucun PV négatif');
    t.vrai(partie.unites.every(u => u.pv <= u.pvMax), 'aucun PV au-dessus du maximum');

    // --- Mission facile : victoire garantie, rapport appliqué ---------------
    const missionFacile = {
        id: 1, nom: 'Entraînement', objectif: { type: 'eliminer' },
        xp: 60, etoilesTours: 10,
        carte: { largeur: 7, hauteur: 4 },
        obstacles: [],
        deploiement: [[1, 1], [1, 2], [1, 3]],
        ennemis: [{ type: 'scarabee', pos: [4, 2] }],
        vagues: [], butin: { armes: [], armures: [] }, renfort: null,
    };
    const facile = jouerMission(missionFacile, C.creerEscouadeDepart(), 2);
    t.vrai(facile.partie.resultat && facile.partie.resultat.victoire, 'la mission facile est gagnée');
    t.vrai(facile.manches <= 10, 'mission facile bouclée en 10 manches ou moins');

    const sauvegarde = C.nouvelleSauvegarde({ joueur: 'Max', escouade: C.creerEscouadeDepart() });
    const rapport = C.appliquerRapport(sauvegarde, missionFacile, facile.partie.resultat);
    t.vrai(rapport.victoire, 'rapport victorieux');
    t.vrai(rapport.xpGagnee >= 60, 'XP gagnée (au moins 60)');
    t.vrai(sauvegarde.escouade.every(m => m.xp > 0), 'les 3 marines ont gagné de l\'XP');
    t.vrai(C.missionDebloquee(sauvegarde, 2), 'la mission 2 est débloquée');
    t.vrai(sauvegarde.campagne.missions[1].terminee, 'la mission est enregistrée terminée');

    // --- Les autres missions réelles se terminent aussi ----------------------
    const survie = jouerMission(D.MISSIONS[3], C.creerEscouadeDepart(), 3);
    t.vrai(survie.partie.resultat !== null, 'la mission de survie se termine');
    t.vrai(survie.partie.tour <= 6, 'la survie ne dépasse pas 6 tours');
    t.vrai(survie.partie.unites.every(u => u.pv >= 0), 'survie : aucun PV négatif');

    const boss = jouerMission(D.MISSIONS[4], C.creerEscouadeDepart(), 4);
    t.vrai(boss.partie.resultat !== null, 'la mission du boss se termine');
    t.vrai(boss.manches < 40, 'mission du boss : pas de blocage');

    const m2 = jouerMission(D.MISSIONS[1], C.creerEscouadeDepart(), 5);
    t.vrai(m2.partie.resultat !== null, 'la mission 2 se termine');
    const m3 = jouerMission(D.MISSIONS[2], C.creerEscouadeDepart(), 6);
    t.vrai(m3.partie.resultat !== null, 'la mission 3 se termine');
}
