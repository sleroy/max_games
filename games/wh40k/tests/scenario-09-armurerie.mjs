// ---------------------------------------------------------------------------
// Scénario 09 — armurerie & spécialités : armes, armures, capacités.
// ---------------------------------------------------------------------------
import * as C from '../campagne.js';
import * as A from '../armurerie.js';
import * as P from '../progression.js';
import * as X from '../combat.js';
import * as D from '../donnees.js';

const MISSION = {
    id: 0, nom: 'test', objectif: { type: 'eliminer' }, xp: 0, etoilesTours: 99,
    carte: { largeur: 7, hauteur: 4 },
    obstacles: [],
    deploiement: [[0, 1], [0, 2], [0, 3]],
    ennemis: [{ type: 'immortel', pos: [4, 1] }],
    vagues: [], butin: { armes: [], armures: [] }, renfort: null,
};

function partieAvec(marine) {
    return X.creerPartie(MISSION, [marine, C.creerMarine(), C.creerMarine()]);
}

export default function scenario(t) {
    // --- Équipement débloqué au départ --------------------------------------
    const sauvegarde = C.nouvelleSauvegarde({ joueur: 'Max', escouade: C.creerEscouadeDepart() });
    t.egal(3, A.armesDebloquees(sauvegarde).length, '3 armes de départ');
    t.egal(1, A.armuresDebloquees(sauvegarde).length, '1 armure de départ');
    t.vrai(A.armesDebloquees(sauvegarde).includes('bolter'), 'le bolter est disponible');
    t.faux(A.armesDebloquees(sauvegarde).includes('canonLaser'), 'le canon laser n\'est pas disponible');

    // --- Équiper une arme : refus si non débloquée --------------------------
    const marine = sauvegarde.escouade[1];
    t.faux(A.equiperArme(sauvegarde, marine, 'canonLaser'), 'arme non débloquée refusée');
    t.egal('bolter', marine.arme, 'l\'arme du marine n\'a pas changé');
    t.faux(A.equiperArme(sauvegarde, marine, 'armeInexistante'), 'arme inexistante refusée');
    const ajoutes = A.ajouterButin(sauvegarde, D.MISSIONS[2].butin); // canon laser
    t.egal(1, ajoutes.armes.length, 'le butin ajoute le canon laser');
    t.egal('canonLaser', ajoutes.armes[0], 'butin : canonLaser');
    t.vrai(A.equiperArme(sauvegarde, marine, 'canonLaser'), 'arme débloquée acceptée');
    t.egal('canonLaser', marine.arme, 'canon laser équipé');
    const deja = A.ajouterButin(sauvegarde, D.MISSIONS[2].butin);
    t.egal(0, deja.armes.length, 'le butin déjà obtenu n\'est pas redonné');
    t.egal(4, A.armesDebloquees(sauvegarde).length, 'aucun doublon dans l\'armurerie');

    // --- Une arme différente change l'attaque en combat ----------------------
    const melee = C.creerMarine({ nom: 'Lame', arme: 'epeeTronconneuse' });
    let partie = partieAvec(melee);
    let unite = X.unitesDe(partie, 'joueur')[0];
    t.egal('Épée tronçonneuse', unite.arme.nom, 'unité équipée de l\'épée tronçonneuse');
    t.egal(1, unite.arme.porteeMax, 'épée : portée 1');
    t.egal(2, unite.arme.degats, 'épée tronçonneuse : 2 blessures');

    const tireur = C.creerMarine({ nom: 'Tireur', arme: 'canonLaser' });
    partie = partieAvec(tireur);
    unite = X.unitesDe(partie, 'joueur')[0];
    t.egal('Canon laser', unite.arme.nom, 'unité équipée du canon laser');
    t.egal(4, unite.arme.porteeMax, 'canon laser : portée 4');
    t.egal(3, unite.arme.degats, 'canon laser : 3 blessures');

    // --- Arme perforante : ignore des points d'armure ------------------------
    const immortel = X.unitesDe(partie, 'ennemi')[0];
    t.egal(3, immortel.armure, 'Immortel : armure 3');
    const lame = C.creerMarine({ nom: 'Lame', arme: 'epeeEnergetique' });
    const p2 = partieAvec(lame);
    const u2 = X.unitesDe(p2, 'joueur')[0];
    const imm2 = X.unitesDe(p2, 'ennemi')[0];
    t.egal(3, u2.arme.perceArmure, 'épée énergétique : perce 3 points d\'armure');
    t.egal(2, X.degatsAttaque(p2, u2, imm2), 'épée énergétique : 2 blessures contre l\'Immortel');

    const fuseur = C.creerMarine({ nom: 'Fuseur', arme: 'fuseur' });
    const p3 = partieAvec(fuseur);
    const u3 = X.unitesDe(p3, 'joueur')[0];
    const imm3 = X.unitesDe(p3, 'ennemi')[0];
    t.egal(4, u3.arme.perceArmure, 'fuseur : perce 4 points d\'armure');
    t.egal(3, X.degatsAttaque(p3, u3, imm3), 'fuseur : 3 blessures contre l\'Immortel');

    // --- Armure terminator : +6 PV, armure 3, −1 déplacement ----------------
    const termi = C.creerMarine({ nom: 'Termi', arme: 'bolter' });
    termi.armure = 'terminator';
    const p4 = partieAvec(termi);
    const u4 = X.unitesDe(p4, 'joueur')[0];
    t.egal(4, u4.pvMax, 'Terminator : 2 blessures de base + 2');
    t.egal(3, u4.armure, 'Terminator : armure 3');
    t.egal(3, u4.deplacement, 'Terminator : −1 déplacement');

    const s2 = C.nouvelleSauvegarde({ joueur: 'Max', escouade: C.creerEscouadeDepart() });
    const m2 = s2.escouade[0];
    t.faux(A.equiperArmure(s2, m2, 'terminator'), 'armure non débloquée refusée');
    A.ajouterButin(s2, D.MISSIONS[3].butin); // lance-plasma, gantelet, terminator
    t.vrai(A.equiperArmure(s2, m2, 'terminator'), 'armure terminator acceptée après butin');
    t.egal('terminator', m2.armure, 'armure équipée');
    t.faux(A.equiperArmure(s2, m2, 'armureBidon'), 'armure inexistante refusée');

    // --- Capacités : on n'équipe que ce qui est débloqué --------------------
    const m3 = s2.escouade[1];
    t.egal('tirConcentre', m3.capacite, 'capacité de départ');
    t.faux(A.equiperCapacite(m3, 'tempetePsy'), 'capacité non débloquée refusée');
    t.egal('tirConcentre', m3.capacite, 'capacité inchangée après refus');
    t.vrai(A.equiperCapacite(m3, 'bouclier'), 'capacité de base acceptée');
    t.egal('bouclier', m3.capacite, 'bouclier équipé');

    P.ajouterXP(m3, 1000); // niveau 6
    t.egal(6, m3.niveau, 'niveau 6 atteint');
    t.faux(A.equiperCapacite(m3, 'frappeChirurgicale'), 'capacité de spécialité refusée avant le choix');
    t.vrai(P.choisirSpecialite(m3, 'veteran'), 'spécialité Vétéran choisie');
    t.vrai(A.equiperCapacite(m3, 'frappeChirurgicale'), 'Frappe chirurgicale équipable');
    t.egal('frappeChirurgicale', m3.capacite, 'Frappe chirurgicale équipée');

    // La capacité équipée se retrouve bien en combat
    const p5 = X.creerPartie(MISSION, [m3, C.creerMarine(), C.creerMarine()]);
    const u5 = X.unitesDe(p5, 'joueur')[0];
    t.egal('frappeChirurgicale', u5.capacite.id, 'la capacité de combat suit l\'armurerie');
    t.egal(3, u5.capacite.recharge, 'recharge de la Frappe chirurgicale : 3');
    t.egal(0, u5.capacite.rechargeRestante, 'capacité prête au début du combat');
}
