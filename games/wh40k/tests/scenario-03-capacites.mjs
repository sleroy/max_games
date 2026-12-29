// ---------------------------------------------------------------------------
// Scénario 03 — capacités (pouvoirs spéciaux) : effets, recharges, ciblage.
// ---------------------------------------------------------------------------
import * as X from '../combat.js';
import * as C from '../campagne.js';
import * as D from '../donnees.js';
import { distance } from '../hex.js';

/** Fabrique une partie avec 3 marines aux capacités/armes imposées. */
function partieTest(capacites, armes) {
    const escouade = [];
    for (let i = 0; i < 3; i++) {
        const m = C.creerMarine({
            id: 't' + i, nom: 'M' + i,
            classe: i === 0 ? 'sergent' : 'spaceMarine',
            arme: (armes && armes[i]) || 'bolter',
            capacite: (capacites && capacites[i]) || 'tirConcentre',
        });
        m.capacitesDebloquees = Object.keys(D.CAPACITES);
        m.capacite = (capacites && capacites[i]) || 'tirConcentre';
        escouade.push(m);
    }
    const mission = {
        id: 0, nom: 'test', objectif: { type: 'eliminer' }, xp: 0, etoilesTours: 99,
        carte: { largeur: 8, hauteur: 5 },
        obstacles: [],
        deploiement: [[1, 1], [1, 2], [1, 3]],
        ennemis: [
            { type: 'guerrierNecron', pos: [5, 2] },
            { type: 'guerrierNecron', pos: [6, 2] },
        ],
        vagues: [], butin: { armes: [], armures: [] }, renfort: null,
    };
    return X.creerPartie(mission, escouade);
}

/** Termine la manche : fin du tour joueur puis fin du tour ennemi. */
function mancheSuivante(partie) {
    X.finDeTourJoueur(partie);
    X.finDeTourEnnemi(partie);
}

export default function scenario(t) {
    // --- Ordre de bataille : +2 dégâts pendant 1 tour ----------------------
    let partie = partieTest(['ordreBataille', 'bolter', 'bolter'], ['epeeTronconneuse', 'bolter', 'bolter']);
    let [sergent, alpha] = X.unitesDe(partie, 'joueur');
    let [necron1, necron2] = X.unitesDe(partie, 'ennemi');
    alpha.q = 2; alpha.r = 2; necron1.q = 4; necron1.r = 2;
    sergent.q = 2; sergent.r = 3; // adjacent à alpha (distance 1)

    let res = X.utiliserCapacite(partie, sergent, alpha);
    t.vrai(res.ok, 'Ordre de bataille utilisable sur un allié à portée');
    t.egal(2, alpha.effets.find(e => e.id === 'bonusDegats').bonusDegats, 'bonus de +2 dégâts posé');
    t.egal(2, X.degatsAttaque(partie, alpha, necron1), 'dégâts du bolter : 1 + 2, perforation contre armure');
    t.vrai(sergent.aJoue.action, 'l\'action du lanceur est consommée');
    mancheSuivante(partie);
    t.egal(0, alpha.effets.length, 'le bonus s\'arrête à la fin du tour (durée 1)');

    // Cible hors de portée (3 hex max)
    partie = partieTest(['ordreBataille', 'bolter', 'bolter']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    sergent.q = 0; sergent.r = 0; alpha.q = 4; alpha.r = 1;
    res = X.utiliserCapacite(partie, sergent, alpha);
    t.faux(res.ok, 'Ordre de bataille refusé hors de portée');
    t.egal('hors de portée', res.raison, 'raison : hors de portée');

    // --- Tir concentré : attaque +50 % -------------------------------------
    partie = partieTest(['tirConcentre', 'tirConcentre', 'tirConcentre']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    necron1.pv = 2;
    necron1.pvMax = 2;
    alpha.q = 2; alpha.r = 2; necron1.q = 4; necron1.r = 2;
    res = X.utiliserCapacite(partie, alpha, necron1);
    t.vrai(res.ok, 'Tir concentré accepté');
    t.egal(1, res.degats, 'Tir concentré : adaptation du bolter à 1 dégât');
    t.vrai(alpha.aJoue.action, 'Tir concentré consomme l\'action');
    res = X.utiliserCapacite(partie, alpha, necron1);
    t.faux(res.ok, 'impossible de rejouer la capacité dans le même tour');

    // --- Charge : bond de 3 hex + frappe +50 % -----------------------------
    partie = partieTest(['charge', 'charge', 'charge'], ['epeeTronconneuse', 'epeeTronconneuse', 'epeeTronconneuse']);
    [sergent] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    sergent.q = 1; sergent.r = 1;
    necron1.q = 4; necron1.r = 1;
    t.egal(3, distance(sergent, necron1), 'cible à 3 hex avant la charge');
    res = X.utiliserCapacite(partie, sergent, necron1);
    t.vrai(res.ok, 'Charge acceptée');
    t.egal(1, distance(sergent, necron1), 'après la charge, le marine est au contact');
    t.egal(3, res.degats, 'Charge : épée tronçonneuse, bonus ×1,5 adapté');
    t.vrai(sergent.aJoue.deplacement && sergent.aJoue.action, 'la charge consomme déplacement et action');

    // Charge impossible si l'unité a déjà utilisé son déplacement
    partie = partieTest(['charge', 'charge', 'charge'], ['epeeTronconneuse', 'epeeTronconneuse', 'epeeTronconneuse']);
    [sergent] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    sergent.q = 1; sergent.r = 1; necron1.q = 4; necron1.r = 1;
    sergent.aJoue.deplacement = true;
    t.faux(X.utiliserCapacite(partie, sergent, necron1).ok, 'pas de charge après un déplacement');
    t.egal(0, X.ciblesCapacite(partie, sergent).length, 'aucune cible de charge après déplacement');

    // --- Bouclier : −50 % dégâts subis pendant 1 tour ----------------------
    partie = partieTest(['bouclier', 'bouclier', 'bouclier']);
    [sergent] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    sergent.q = 3; sergent.r = 2; necron1.q = 4; necron1.r = 2;
    t.egal(1, X.degatsAttaque(partie, necron1, sergent), 'sans bouclier : le fusil nécron inflige 1 blessure');
    res = X.utiliserCapacite(partie, sergent, sergent);
    t.vrai(res.ok, 'Bouclier accepté');
    t.egal(1, X.degatsAttaque(partie, necron1, sergent), 'avec bouclier : dégâts arrondis au minimum');
    mancheSuivante(partie);
    t.egal(1, X.degatsAttaque(partie, necron1, sergent), 'le bouclier retombe après la manche');

    // --- Narthecium : soin de 8 PV (+ Volonté), plafonné aux PV max --------
    partie = partieTest(['narthecium', 'narthecium', 'narthecium']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    alpha.pv = 1;
    res = X.utiliserCapacite(partie, sergent, alpha);
    t.vrai(res.ok, 'Narthecium accepté');
    t.egal(2, alpha.pv, 'soin ramené au maximum de 2 blessures');

    partie = partieTest(['narthecium', 'narthecium', 'narthecium']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    sergent.puissanceCapacite = 2;
    alpha.pv = 1;
    X.utiliserCapacite(partie, sergent, alpha);
    t.egal(2, alpha.pv, 'Volonté 2 : soin plafonné à 2 blessures');
    alpha.pv = 2;
    sergent.aJoue.action = false;
    sergent.capacite.rechargeRestante = 0;
    X.utiliserCapacite(partie, sergent, alpha);
    t.egal(2, alpha.pv, 'le soin ne dépasse jamais les blessures max');
    t.egal(2, alpha.pvMax, 'Blessures max inchangées');

    // --- Réarmement : +2 armure pendant 2 tours ----------------------------
    partie = partieTest(['rearmement', 'rearmement', 'rearmement']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    necron1.q = 1; necron1.r = 1; sergent.q = 1; sergent.r = 2; alpha.q = 1; alpha.r = 3;
    t.egal(1, X.degatsAttaque(partie, necron1, alpha), 'sans Réarmement : 1 blessure');
    res = X.utiliserCapacite(partie, sergent, alpha);
    t.vrai(res.ok, 'Réarmement accepté');
    t.egal(1, X.degatsAttaque(partie, necron1, alpha), 'avec +2 armure : minimum 1 blessure');
    mancheSuivante(partie);
    t.egal(1, X.degatsAttaque(partie, necron1, alpha), 'toujours actif après 1 manche (durée 2)');
    mancheSuivante(partie);
    t.egal(1, X.degatsAttaque(partie, necron1, alpha), 'retombé après 2 manches');

    // --- Zèle du Chapelain : +2 dégâts aux alliés à 2 hex ------------------
    partie = partieTest(['zele', 'zele', 'zele']);
    const joueurs = X.unitesDe(partie, 'joueur');
    joueurs[1].q = 1; joueurs[1].r = 2;
    joueurs[2].q = 1; joueurs[2].r = 3;
    [necron1] = X.unitesDe(partie, 'ennemi');
    res = X.utiliserCapacite(partie, joueurs[0], joueurs[0]);
    t.vrai(res.ok, 'Zèle accepté');
    t.vrai(joueurs.every(u => u.effets.some(e => e.id === 'bonusDegats' && e.bonusDegats === 2)), 'les 3 alliés ont +2 dégâts');
    t.faux(necron1.effets.length > 0, 'les ennemis ne reçoivent pas le Zèle');

    // --- Tempête psy : dégâts de zone (rayon 1) autour d'une case ----------
    partie = partieTest(['tempetePsy', 'tempetePsy', 'tempetePsy']);
    [sergent] = X.unitesDe(partie, 'joueur');
    [necron1, necron2] = X.unitesDe(partie, 'ennemi');
    sergent.q = 1; sergent.r = 1;
    necron1.q = 3; necron1.r = 1; // dans la zone (centre de la case visée)
    necron2.q = 5; necron2.r = 1; // à 2 hex de la case visée : hors zone
    const pv1 = necron1.pv, pv2 = necron2.pv;
    res = X.utiliserCapacite(partie, sergent, { q: 3, r: 1 });
    t.vrai(res.ok, 'Tempête psy acceptée');
    t.egal(0, necron1.pv, 'cible dans la zone : blessure éliminée');
    t.egal(pv2, necron2.pv, 'cible hors zone : aucun dégât');
    t.egal(1, res.touches.length, 'une seule cible touchée');

    partie = partieTest(['tempetePsy', 'tempetePsy', 'tempetePsy']);
    [sergent] = X.unitesDe(partie, 'joueur');
    sergent.puissanceCapacite = 3;
    sergent.q = 1; sergent.r = 1;
    [necron1] = X.unitesDe(partie, 'ennemi');
    necron1.q = 3; necron1.r = 1;
    const pvAvantZone = necron1.pv;
    res = X.utiliserCapacite(partie, sergent, { q: 3, r: 1 });
    t.vrai(res.ok, 'Tempête psy à portée 2');
    t.egal(0, necron1.pv, 'Volonté 3 : cible éliminée en zone');
    t.faux(X.utiliserCapacite(partie, sergent, { q: 7, r: 4 }).ok, 'zone refusée si action déjà utilisée');

    // --- Frappe chirurgicale : ignore toute l'armure ------------------------
    partie = partieTest(['frappeChirurgicale', 'frappeChirurgicale', 'frappeChirurgicale'], ['bolter', 'bolter', 'bolter']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    alpha.q = 2; alpha.r = 2; necron1.q = 4; necron1.r = 2;
    res = X.utiliserCapacite(partie, alpha, necron1);
    t.vrai(res.ok, 'Frappe chirurgicale acceptée');
    t.egal(1, res.degats, 'l\'armure est ignorée : le bolter inflige 1 blessure');

    // --- Recharges : 2 tours d'attente pour une capacité à recharge 2 ------
    partie = partieTest(['tirConcentre', 'tirConcentre', 'tirConcentre']);
    [sergent, alpha] = X.unitesDe(partie, 'joueur');
    [necron1] = X.unitesDe(partie, 'ennemi');
    necron1.pv = 2;
    necron1.pvMax = 2;
    alpha.q = 2; alpha.r = 2; necron1.q = 4; necron1.r = 2;
    X.utiliserCapacite(partie, alpha, necron1);
    t.egal(3, alpha.capacite.rechargeRestante, 'recharge 2 → compteur 3 juste après usage');
    t.faux(X.capaciteUtilisable(partie, alpha).ok, 'capacité indisponible tout de suite');
    mancheSuivante(partie);
    t.egal(2, alpha.capacite.rechargeRestante, 'tour 2 : encore 2');
    t.faux(X.capaciteUtilisable(partie, alpha).ok, 'toujours en recharge au tour 2');
    mancheSuivante(partie);
    t.egal(1, alpha.capacite.rechargeRestante, 'tour 3 : encore 1');
    t.faux(X.capaciteUtilisable(partie, alpha).ok, 'toujours en recharge au tour 3');
    mancheSuivante(partie);
    t.egal(0, alpha.capacite.rechargeRestante, 'tour 4 : prêt');
    t.vrai(X.capaciteUtilisable(partie, alpha).ok, 'capacité de nouveau utilisable au tour 4');
    t.vrai(X.utiliserCapacite(partie, alpha, necron1).ok, 'et elle fonctionne');

    // --- Ciblage -------------------------------------------------------------
    partie = partieTest(['bouclier', 'ordreBataille', 'tempetePsy']);
    const [m0, m1, m2] = X.unitesDe(partie, 'joueur');
    m0.q = 1; m0.r = 1; m1.q = 1; m1.r = 2; m2.q = 5; m2.r = 2;
    t.egal(1, X.ciblesCapacite(partie, m0).length, 'Bouclier : une seule cible (soi)');
    t.egal(m0, X.ciblesCapacite(partie, m0)[0], 'Bouclier : la cible est le lanceur');
    t.egal(2, X.ciblesCapacite(partie, m1).length, 'Ordre de bataille : le lanceur + l\'allié proche (l\'autre est trop loin)');
    t.vrai(X.ciblesCapacite(partie, m2).length > 10, 'Tempête psy : nombreuses cases à portée (3)');
}
