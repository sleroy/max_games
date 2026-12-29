// ---------------------------------------------------------------------------
// Scénario 02 — combat : déplacement, dégâts, portée, tours, fin de partie.
// ---------------------------------------------------------------------------
import * as X from '../combat.js';
import * as H from '../hex.js';
import * as C from '../campagne.js';
import { animationsDepuisEvenements } from '../rendu.js';

const MISSION_TEST = {
    id: 0, nom: 'test', objectif: { type: 'eliminer' }, xp: 0, etoilesTours: 99,
    carte: { largeur: 8, hauteur: 5 },
    obstacles: [[3, 1]],
    deploiement: [[1, 1], [1, 2], [1, 3]],
    ennemis: [
        { type: 'guerrierNecron', pos: [5, 2] },
        { type: 'guerrierNecron', pos: [6, 3] },
    ],
    vagues: [], butin: { armes: [], armures: [] }, renfort: null,
};

function nouvellePartie(mission) {
    const escouade = C.creerEscouadeDepart({
        noms: ['Chef', 'Alpha', 'Bravo'],
        armes: ['epeeTronconneuse', 'bolter', 'bolter'],
        capacites: ['ordreBataille', 'tirConcentre', 'charge'],
    });
    return X.creerPartie(mission || MISSION_TEST, escouade);
}

export default function scenario(t) {
    // --- Création -----------------------------------------------------------
    let partie = nouvellePartie();
    t.egal(3, X.unitesDe(partie, 'joueur').length, '3 marines sur le terrain');
    t.egal(2, X.unitesDe(partie, 'ennemi').length, '2 ennemis sur le terrain');
    t.egal('joueur', partie.phase, 'la partie commence par la phase du joueur');
    t.egal(1, partie.tour, 'tour 1');

    let [sergent, alpha, bravo] = X.unitesDe(partie, 'joueur');
    let [necron1, necron2] = X.unitesDe(partie, 'ennemi');

    t.egal(250, sergent.pvMax, 'Sergent : 2 blessures × 125 PV');
    t.egal(250, alpha.pvMax, 'Space Marine : 2 blessures × 125 PV');
    t.egal(10, alpha.armure, 'armure énergétique : 10/100');
    t.egal(4, alpha.deplacement, 'déplacement de base (4)');
    t.egal(125, necron1.pvMax, 'Guerrier nécron : 1 blessure × 125 PV');
    t.egal(20, necron1.armure, 'armure du Guerrier nécron : 20/100');

    const attendu = H.offsetVersAxial(1, 1);
    t.egal(H.cle(attendu.q, attendu.r), H.cle(sergent.q, sergent.r), 'déploiement du Sergent en [1,1]');

    // --- Portée et attaque --------------------------------------------------
    let r = X.attaquer(partie, sergent, alpha);
    t.faux(r.ok, 'impossible d\'attaquer un allié');
    t.egal('allié', r.raison, 'raison : allié');

    // Bolter : portée 2..3. À distance 1, on ne peut pas tirer.
    alpha.q = 2; alpha.r = 2;
    necron1.q = 3; necron1.r = 2;
    r = X.attaquer(partie, alpha, necron1);
    t.faux(r.ok, 'bolter : pas de tir à distance 1');
    t.egal('hors de portée', r.raison, 'raison : hors de portée');

    // À distance 2 : bolter 1 dégât, perforation 1 contre armure 2
    necron1.pv = 250;
    necron1.pvMax = 250;
    necron1.q = 4; necron1.r = 2;
    const pvAvant = necron1.pv;
    r = X.attaquer(partie, alpha, necron1);
    t.vrai(r.ok, 'tir à distance 2 accepté');
    t.egal(130, r.degats, 'le bolter inflige environ 130 PV');
    t.egal(pvAvant - 130, necron1.pv, 'les PV de la cible baissent de 130');
    t.faux(X.attaquer(partie, alpha, necron1).ok, 'une seule attaque par tour et par unité');
    t.vrai(alpha.aJoue.action, 'l\'action est marquée utilisée');

    // Dégâts minimum : 1 même contre une armure énorme
    const cibleBlindee = { pv: 125, pvMax: 125, armure: 10, effets: [], pvParBlessure: 125 };
    t.egal(125, X.degatsAttaque(partie, alpha, cibleBlindee), 'dégâts minimum = 125 PV');
    const cibleSansArmure = { pv: 125, pvMax: 125, armure: 0, effets: [], pvParBlessure: 125 };
    t.egal(125, X.degatsAttaque(partie, alpha, cibleSansArmure), 'bolter sans armure = 125 PV');

    // Variabilité : ±15 % des PV, arrondie à 10 PV.
    const cibleVariable = { pv: 500, pvMax: 500, armure: 0, effets: [], pvParBlessure: 100 };
    alpha.chanceCritique = 0;
    t.egal(90, X.degatsAttaque(partie, alpha, cibleVariable, { aleatoire: true, rng: () => 0 }), 'variation basse = 90 PV');
    t.egal(110, X.degatsAttaque(partie, alpha, cibleVariable, { aleatoire: true, rng: () => 1 }), 'variation haute = 110 PV');
    alpha.chanceCritique = 10;
    const critique = X.detailsDegatsAttaque(partie, alpha, cibleVariable, { aleatoire: true, rng: () => 0 });
    t.vrai(critique.critique, 'un résultat aléatoire de 0 déclenche un coup critique');
    t.egal(130, critique.degats, 'coup critique : dégâts de base augmentés à 1,5');

    const effetsCritiques = animationsDepuisEvenements([{
        type: 'degats', cible: necron1, q: necron1.q, r: necron1.r,
        valeur: 150, critique: true,
    }], 1000);
    t.vrai(effetsCritiques.some(a => a.critique && a.type === 'texte'), 'le texte critique est créé');
    t.vrai(effetsCritiques.some(a => a.critique && a.type === 'impact'), 'l\'impact critique est créé');

    // --- Déplacement --------------------------------------------------------
    // bravo est en [1,3] -> axial (0,3). Case [2,3] -> axial (1,3).
    r = X.deplacerUnite(partie, bravo, 1, 3);
    t.vrai(r.ok, 'déplacement vers une case voisine libre');
    t.egal(1, bravo.q, 'q mis à jour');
    t.egal(3, bravo.r, 'r mis à jour');
    t.vrai(bravo.aJoue.deplacement, 'déplacement marqué utilisé');
    t.faux(X.deplacerUnite(partie, bravo, 0, 3).ok, 'un seul déplacement par tour');

    const bravo2 = X.unitesDe(partie, 'joueur')[2];
    bravo2.aJoue.deplacement = false;
    const obstacleAxial = H.offsetVersAxial(3, 1);
    r = X.deplacerUnite(partie, bravo2, obstacleAxial.q, obstacleAxial.r);
    t.faux(r.ok, 'on ne peut pas entrer sur un obstacle');
    t.egal('obstacle', r.raison, 'raison : obstacle');
    r = X.deplacerUnite(partie, bravo2, sergent.q, sergent.r);
    t.faux(r.ok, 'on ne peut pas entrer sur une case occupée');
    t.egal('case occupée', r.raison, 'raison : case occupée');
    r = X.deplacerUnite(partie, bravo2, 7, 0);
    t.faux(r.ok, 'on ne peut pas aller trop loin');
    t.egal('trop loin', r.raison, 'raison : trop loin');
    r = X.deplacerUnite(partie, bravo2, 20, 20);
    t.faux(r.ok, 'on ne peut pas sortir de la carte');

    // --- Mort et fin de partie ----------------------------------------------
    const avantMort = X.unitesDe(partie, 'ennemi').length;
    X.appliquerDegats(partie, necron1, 999);
    t.egal(0, necron1.pv, 'les PV ne deviennent jamais négatifs');
    t.egal(avantMort - 1, X.unitesDe(partie, 'ennemi').length, 'un ennemi mort sort du décompte');
    t.faux(X.uniteEn(partie, necron1.q, necron1.r), 'la case du mort est libérée');
    t.faux(partie.resultat, 'la partie continue tant qu\'il reste un ennemi');

    X.appliquerDegats(partie, necron2, 999);
    t.vrai(partie.resultat && partie.resultat.victoire, 'victoire quand tous les ennemis sont morts');
    t.egal(0, partie.resultat.pertes, 'aucune perte');

    partie = nouvellePartie();
    for (const u of X.unitesDe(partie, 'joueur')) X.appliquerDegats(partie, u, 999);
    t.vrai(partie.resultat && partie.resultat.victoire === false, 'défaite quand toute l\'escouade est à terre');
    t.egal(3, partie.resultat.pertes, '3 pertes');

    // --- Tours --------------------------------------------------------------
    partie = nouvellePartie();
    r = X.finDeTourEnnemi(partie);
    t.faux(r.ok, 'on ne peut pas finir le tour ennemi pendant la phase du joueur');
    r = X.finDeTourJoueur(partie);
    t.vrai(r.ok, 'fin du tour du joueur acceptée');
    t.egal('ennemi', partie.phase, 'on passe à la phase ennemie');
    const ennemi = X.unitesDe(partie, 'ennemi')[0];
    ennemi.aJoue.action = true;
    r = X.finDeTourEnnemi(partie);
    t.vrai(r.ok, 'fin du tour ennemi acceptée');
    t.egal(2, partie.tour, 'on passe au tour 2');
    t.egal('joueur', partie.phase, 'retour à la phase du joueur');
    t.faux(X.unitesDe(partie, 'joueur')[0].aJoue.action, 'les marines peuvent rejouer au tour suivant');
    // La remise à zéro des ennemis a lieu au début de LEUR phase.
    X.finDeTourJoueur(partie);
    t.faux(ennemi.aJoue.action, 'les unités ennemies peuvent rejouer au début de leur phase');
    t.faux(ennemi.aJoue.deplacement, 'les unités ennemies peuvent aussi se redéplacer');

    // --- Objectif « survivre » ----------------------------------------------
    const missionSurvie = {
        ...MISSION_TEST,
        objectif: { type: 'survivre', tours: 2 },
        ennemis: [],
        obstacles: [],
    };
    partie = nouvellePartie(missionSurvie);
    X.finDeTourJoueur(partie);
    t.faux(partie.resultat, 'pas encore de victoire au tour 1');
    X.finDeTourEnnemi(partie);
    t.egal(2, partie.tour, 'tour 2');
    X.finDeTourJoueur(partie);
    t.faux(partie.resultat, 'la victoire n\'est pas accordée avant la phase ennemie du dernier tour');
    X.finDeTourEnnemi(partie);
    t.vrai(partie.resultat && partie.resultat.victoire, 'victoire après avoir tenu les 2 tours');

    // --- Texte de l'objectif ------------------------------------------------
    partie = nouvellePartie();
    t.egal('Éliminer les ennemis (2 restants)', X.texteObjectif(partie), 'texte objectif eliminer');
    t.egal('Tenir 2 tours (tour 1/2)', X.texteObjectif(nouvellePartie(missionSurvie)), 'texte objectif survivre');
}
