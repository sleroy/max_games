// ---------------------------------------------------------------------------
// Scénario 04 — IA ennemie : elle achève, elle approche, elle est déterministe.
// ---------------------------------------------------------------------------
import * as X from '../combat.js';
import * as C from '../campagne.js';
import * as IA from '../ia.js';
import { distance } from '../hex.js';

function missionTest(ennemis, carte) {
    return {
        id: 0, nom: 'test', objectif: { type: 'eliminer' }, xp: 0, etoilesTours: 99,
        carte: carte || { largeur: 9, hauteur: 5 },
        obstacles: [],
        deploiement: [[0, 2], [0, 1], [0, 3]],
        ennemis,
        vagues: [], butin: { armes: [], armures: [] }, renfort: null,
    };
}

function escouade() {
    return C.creerEscouadeDepart({
        noms: ['Chef', 'Alpha', 'Bravo'],
        armes: ['epeeTronconneuse', 'bolter', 'bolter'],
        capacites: ['ordreBataille', 'tirConcentre', 'charge'],
    });
}

export default function scenario(t) {
    // --- L'IA achève une cible à 1 PV ---------------------------------------
    let partie = X.creerPartie(missionTest([{ type: 'guerrierNecron', pos: [3, 2] }]), escouade());
    let joueurs = X.unitesDe(partie, 'joueur');
    let [ennemi] = X.unitesDe(partie, 'ennemi');
    joueurs[0].pv = 1; // le sergent est presque mort
    const cible = joueurs[0];
    // On rapproche l'ennemi pour qu'il soit à portée du sergent (portée 1..2)
    ennemi.q = cible.q + 2;
    ennemi.r = cible.r;
    const actions = IA.jouerTourIA(partie, IA.prng(7));
    t.vrai(actions.length >= 1, 'l\'IA joue au moins une action');
    t.egal(0, cible.pv, 'l\'IA achève la cible à 1 PV');
    t.vrai(ennemi.aJoue.action, 'l\'ennemi a utilisé son action');

    // --- L'IA se rapproche quand aucune cible n'est à portée -----------------
    partie = X.creerPartie(missionTest([{ type: 'boyz', pos: [8, 2] }]), escouade());
    joueurs = X.unitesDe(partie, 'joueur');
    [ennemi] = X.unitesDe(partie, 'ennemi');
    const avant = distance(ennemi, joueurs[0]);
    IA.jouerTourIA(partie, IA.prng(1));
    const apres = distance(ennemi, joueurs[0]);
    t.vrai(apres < avant, 'l\'IA se rapproche de l\'unité la plus proche');
    t.faux(ennemi.aJoue.action, 'aucune attaque : pas de cible à portée');
    t.vrai(ennemi.aJoue.deplacement, 'le déplacement a été consommé');

    // --- Déterminisme : même graine = même partie --------------------------
    function jouerAvecGraine(graine) {
        const p = X.creerPartie(missionTest([
            { type: 'boyz', pos: [7, 1] },
            { type: 'boyz', pos: [7, 3] },
            { type: 'loota', pos: [8, 2] },
        ]), escouade());
        for (let manche = 0; manche < 3 && !p.resultat; manche++) {
            X.finDeTourJoueur(p);
            IA.jouerTourIA(p, IA.prng(graine));
            if (!p.resultat) X.finDeTourEnnemi(p);
        }
        return p;
    }
    const p1 = jouerAvecGraine(42);
    const p2 = jouerAvecGraine(42);
    const etat = p => p.unites.map(u => u.q + ',' + u.r + ':' + u.pv).join('|');
    t.egal(etat(p1), etat(p2), 'même graine : positions et PV identiques');
    t.vrai(p1.tour > 1, 'les manches ont avancé');

    // --- Toutes les unités ennemies jouent ----------------------------------
    partie = X.creerPartie(missionTest([
        { type: 'guerrierNecron', pos: [2, 2] },
        { type: 'guerrierNecron', pos: [2, 1] },
    ]), escouade());
    const ennemis = X.unitesDe(partie, 'ennemi');
    const marines = X.unitesDe(partie, 'joueur');
    marines[0].q = 1; marines[0].r = 2;
    marines[1].q = 1; marines[1].r = 1;
    marines[2].q = 0; marines[2].r = 3;
    IA.jouerTourIA(partie, IA.prng(3));
    t.vrai(ennemis.every(e => e.aJoue.action), 'chaque ennemi à portée a attaqué');

    // --- L'IA ne joue pas si la partie est terminée -------------------------
    partie = X.creerPartie(missionTest([{ type: 'boyz', pos: [5, 2] }]), escouade());
    partie.resultat = { victoire: true, tours: 1, pertes: 0 };
    t.egal(0, IA.jouerTourIA(partie, IA.prng(1)).length, 'aucune action si la partie est finie');

    // --- Un ennemi mort ne joue pas -----------------------------------------
    partie = X.creerPartie(missionTest([
        { type: 'boyz', pos: [2, 2] },
        { type: 'boyz', pos: [2, 1] },
    ]), escouade());
    const ennemis2 = X.unitesDe(partie, 'ennemi');
    ennemis2[0].pv = 0;
    IA.jouerTourIA(partie, IA.prng(5));
    t.faux(ennemis2[0].aJoue.action, 'une unité morte n\'agit pas');
    t.vrai(partie.evenements.some(e => e.type === 'degats' || e.type === 'deplacement'), 'l\'autre ennemi a bien agi');

    // --- L'IA peut rejouer à chaque manche (déplacement et action remis à zéro)
    partie = X.creerPartie(missionTest([{ type: 'boyz', pos: [8, 2] }]), escouade());
    const mobile = X.unitesDe(partie, 'ennemi')[0];
    const traces = [];
    for (let manche = 0; manche < 2; manche++) {
        X.finDeTourJoueur(partie);
        t.faux(mobile.aJoue.deplacement, 'manche ' + (manche + 1) + ' : déplacement réinitialisé');
        t.faux(mobile.aJoue.action, 'manche ' + (manche + 1) + ' : action réinitialisée');
        const avant = mobile.q + ',' + mobile.r;
        IA.jouerTourIA(partie, IA.prng(1));
        t.vrai(mobile.aJoue.deplacement, 'manche ' + (manche + 1) + ' : l\'IA s\'est déplacée');
        traces.push(avant + '>' + mobile.q + ',' + mobile.r);
        if (!partie.resultat) X.finDeTourEnnemi(partie);
    }
    t.egal(2, new Set(traces).size, 'l\'IA s\'est déplacée à chacune des 2 manches');
    X.finDeTourJoueur(partie);
    IA.jouerTourIA(partie, IA.prng(1));
    t.vrai(mobile.aJoue.action, 'au contact, l\'IA attaque à la manche suivante');
}
