// ---------------------------------------------------------------------------
// Scénario 05 — XP, niveaux, caractéristiques, compétences et spécialités.
// ---------------------------------------------------------------------------
import * as C from '../campagne.js';
import * as P from '../progression.js';

function marineTest(options) {
    return C.creerMarine({
        nom: 'Test', classe: 'spaceMarine', arme: 'bolter', capacite: 'tirConcentre',
        ...(options || {}),
    });
}

export default function scenario(t) {
    // --- Courbe d'XP --------------------------------------------------------
    t.egal(100, P.xpRequise(1), 'niveau 1 → 2 : 100 XP');
    t.egal(150, P.xpRequise(2), 'niveau 2 → 3 : 150 XP');
    t.egal(500, P.xpRequise(9), 'niveau 9 → 10 : 500 XP');
    t.egal(10, P.NIVEAU_MAX, 'niveau maximum : 10');
    t.egal(2, P.POINTS_PAR_NIVEAU, '2 points de caractéristique par niveau');

    // --- Grades -------------------------------------------------------------
    t.egal('Frère', P.gradeDe(1), 'niveau 1 : Frère');
    t.egal('Frère Vétéran', P.gradeDe(3), 'niveau 3 : Frère Vétéran');
    t.egal('Sergent', P.gradeDe(5), 'niveau 5 : Sergent');
    t.egal('Lieutenant', P.gradeDe(7), 'niveau 7 : Lieutenant');
    t.egal('Capitaine', P.gradeDe(10), 'niveau 10 : Capitaine');
    t.egal('Commune', P.rareteDe(1), 'niveau 1 : rareté commune');
    t.egal('Rare', P.rareteDe(5), 'niveau 5 : rareté rare');
    t.egal('Héroïque', P.rareteDe(7), 'niveau 7 : rareté héroïque');
    t.egal('Légendaire', P.rareteDe(9), 'niveau 9 : rareté légendaire');

    // --- Stats de base ------------------------------------------------------
    let m = marineTest();
    let stats = P.statsMarine(m);
    t.egal(1, m.niveau, 'niveau 1 au départ');
    t.egal(0, m.points, 'aucun point au départ');
    t.egal(250, stats.pvMax, '2 blessures × 125 PV');
    t.egal(10, stats.armure, 'armure énergétique : 10/100');
    t.egal(4, stats.deplacement, 'déplacement de base : 4');
    t.egal(0, stats.bonusDistance, 'aucun bonus de tir');
    t.egal(0, stats.bonusMelee, 'aucun bonus de mêlée');

    // --- Gain de niveau -----------------------------------------------------
    let gain = P.ajouterXP(m, 100);
    t.egal(1, gain.niveauxGagnes, '100 XP : 1 niveau gagné');
    t.egal(2, gain.pointsGagnes, '100 XP : 2 points gagnés');
    t.egal(2, m.niveau, 'niveau 2');
    t.egal(0, m.xp, 'XP remise à 0 après le niveau');
    t.egal(2, m.points, '2 points disponibles');

    m = marineTest();
    gain = P.ajouterXP(m, 450);
    t.egal(3, gain.niveauxGagnes, '450 XP : 3 niveaux gagnés (100 + 150 + 200)');
    t.egal(4, m.niveau, 'niveau 4');
    t.egal(0, m.xp, 'XP exactement consommée');
    t.egal(6, m.points, '6 points disponibles');

    m = marineTest();
    P.ajouterXP(m, 100000);
    t.egal(10, m.niveau, 'le niveau ne dépasse jamais 10');

    // --- Répartition des points --------------------------------------------
    m = marineTest();
    P.ajouterXP(m, 100); // niveau 2, 2 points
    t.vrai(P.repartirPoint(m, 'endurance'), '1 point en Endurance');
    t.egal(10, m.caracs.endurance, 'Endurance = 10/100');
    t.egal(1, m.points, 'il reste 1 point');
    t.egal(375, P.statsMarine(m).pvMax, 'Endurance 10 : +1 blessure');
    t.vrai(P.repartirPoint(m, 'tir'), '1 point en Tir');
    t.egal(1, P.statsMarine(m).bonusDistance, 'Tir 1 : +1 dégât à distance');
    t.faux(P.repartirPoint(m, 'force'), 'plus de point : refusé');
    t.egal(0, m.points, 'aucun point restant');

    m = marineTest({ arme: 'epeeTronconneuse' });
    P.ajouterXP(m, 100);
    P.repartirPoint(m, 'force');
    t.egal(1, P.statsMarine(m).bonusMelee, 'Force 1 : +1 dégât au corps à corps');

    m = marineTest();
    P.ajouterXP(m, 100);
    P.repartirPoint(m, 'agilite');
    t.egal(5, P.statsMarine(m).deplacement, 'Agilité 1 : +1 déplacement');

    m = marineTest();
    P.ajouterXP(m, 100);
    P.repartirPoint(m, 'volonte');
    t.egal(1, P.statsMarine(m).puissanceCapacite, 'Volonté 1 : +1 puissance des capacités');

    // --- Plafonds -----------------------------------------------------------
    m = marineTest();
    m.points = 50;
    for (let i = 0; i < 10; i++) t.vrai(P.repartirPoint(m, 'endurance'), 'Endurance +10');
    t.egal(100, m.caracs.endurance, 'Endurance plafonnée à 100');
    t.faux(P.repartirPoint(m, 'endurance'), 'Endurance au-dessus de 100 refusée');
    for (let i = 0; i < 10; i++) P.repartirPoint(m, 'agilite');
    t.egal(100, m.caracs.agilite, 'Agilité plafonnée à 100');
    t.faux(P.repartirPoint(m, 'agilite'), 'Agilité au-dessus de 100 refusée');
    t.faux(P.repartirPoint(m, 'inconnue'), 'caractéristique inconnue refusée');

    // --- Compétence (niveau 3) ----------------------------------------------
    m = marineTest();
    t.faux(P.competenceDisponible(m), 'pas de compétence au niveau 1');
    t.faux(P.choisirCompetence(m, 'tirPrecis'), 'compétence refusée avant le niveau 3');
    P.ajouterXP(m, 250); // niveau 3
    t.egal(3, m.niveau, 'niveau 3');
    t.vrai(P.competenceDisponible(m), 'compétence disponible au niveau 3');
    t.vrai(P.choisirCompetence(m, 'tirPrecis'), 'Tir précis choisi');
    t.egal('tirPrecis', m.competence, 'compétence enregistrée');
    stats = P.statsMarine(m);
    t.egal(1, stats.porteeBonus, 'Tir précis : +1 portée');
    t.egal(10, stats.perceBonus, 'Tir précis : ignore 10/100 armure');
    t.faux(P.choisirCompetence(m, 'mobilite'), 'une seule compétence au niveau 3');
    const melee = marineTest({ arme: 'epeeTronconneuse' });
    P.ajouterXP(melee, 250);
    P.choisirCompetence(melee, 'tirPrecis');
    t.egal(0, P.statsMarine(melee).porteeBonus, 'Tir précis ne s\'applique pas au corps à corps');
    t.egal(0, P.statsMarine(melee).perceBonus, 'Tir précis : aucun perce-armure au corps à corps');

    const robuste = marineTest();
    P.ajouterXP(robuste, 250);
    P.choisirCompetence(robuste, 'robustesse');
    t.egal(375, P.statsMarine(robuste).pvMax, 'Robustesse : +1 blessure');
    t.egal(20, P.statsMarine(robuste).armure, 'Robustesse : +10/100 armure');

    const cogneur = marineTest({ arme: 'epeeTronconneuse' });
    P.ajouterXP(cogneur, 250);
    P.choisirCompetence(cogneur, 'coupPuissant');
    t.egal(2, P.statsMarine(cogneur).bonusMelee, 'Coup puissant : +2 dégâts mêlée');

    const rapide = marineTest();
    P.ajouterXP(rapide, 250);
    P.choisirCompetence(rapide, 'mobilite');
    t.egal(5, P.statsMarine(rapide).deplacement, 'Mobilité : +1 déplacement');

    // --- Spécialité (niveau 6) ----------------------------------------------
    m = marineTest();
    P.ajouterXP(m, 1000); // niveau 6
    m = marineTest();
    P.ajouterXP(m, 999);
    t.egal(5, m.niveau, '999 XP : niveau 5 seulement');
    t.faux(P.specialiteDisponible(m), 'pas de spécialité au niveau 5');
    t.faux(P.choisirSpecialite(m, 'apothicaire'), 'spécialité refusée avant le niveau 6');
    P.ajouterXP(m, 1);
    t.egal(6, m.niveau, 'niveau 6 atteint');
    t.vrai(P.specialiteDisponible(m), 'spécialité disponible au niveau 6');
    t.vrai(P.choisirSpecialite(m, 'apothicaire'), 'spécialité Apothicaire choisie');
    t.egal('apothicaire', m.specialite, 'spécialité enregistrée');
    t.vrai(m.capacitesDebloquees.includes('narthecium'), 'Narthecium débloqué');
    t.faux(P.choisirSpecialite(m, 'chapelain'), 'une seule spécialité');
    t.faux(P.specialiteDisponible(marineTest()), 'pas de spécialité à bas niveau');

    // --- Maîtrise (niveau 9) -------------------------------------------------
    m = marineTest();
    P.ajouterXP(m, 2200); // niveau 9 : 100+150+200+250+300+350+400+450
    t.egal(9, m.niveau, 'niveau 9');
    t.vrai(P.maitriseDisponible(m), 'maîtrise disponible au niveau 9');
    const avantMaitrise = P.statsMarine(m);
    t.vrai(P.choisirMaitrise(m), 'Maître de guerre choisi');
    t.vrai(m.maitrise, 'maîtrise enregistrée');
    const apresMaitrise = P.statsMarine(m);
    t.egal(avantMaitrise.armure + 10, apresMaitrise.armure, 'Maîtrise : +10/100 armure');
    t.egal(avantMaitrise.deplacement + 1, apresMaitrise.deplacement, 'Maîtrise : +1 déplacement');
    t.egal(1, apresMaitrise.rechargeBonus, 'Maîtrise : −1 tour de recharge');
    t.egal(1, P.rechargeEffective(m, 'tirConcentre'), 'Tir concentré (recharge 2) → 1 avec la maîtrise');
    t.egal(2, P.rechargeEffective(m, 'frappeChirurgicale'), 'Frappe chirurgicale (recharge 3) → 2 avec la maîtrise');
    t.faux(P.choisirMaitrise(m), 'maîtrise déjà acquise');

    // --- Armure terminator ---------------------------------------------------
    m = marineTest();
    m.armure = 'terminator';
    stats = P.statsMarine(m);
    t.egal(500, stats.pvMax, 'Terminator : 4 blessures × 125 PV');
    t.egal(30, stats.armure, 'Terminator : armure 30/100');
    t.egal(3, stats.deplacement, 'Terminator : −1 déplacement');

    // --- Arme lourde (marteau) ------------------------------------------------
    m = marineTest({ arme: 'marteauTonnerre' });
    t.egal(3, P.statsMarine(m).deplacement, 'Marteau tonnerre : −1 déplacement');

    // --- La feuille de personnage survit au JSON -----------------------------
    m = marineTest();
    P.ajouterXP(m, 1000);
    P.repartirPoint(m, 'endurance');
    P.choisirCompetence(m, 'robustesse');
    P.choisirSpecialite(m, 'archiviste');
    const copie = JSON.parse(JSON.stringify(m));
    t.egal(m.niveau, copie.niveau, 'niveau conservé');
    t.egal(m.points, copie.points, 'points non dépensés conservés');
    t.egal(m.caracs.endurance, copie.caracs.endurance, 'caractéristiques conservées');
    t.egal(m.competence, copie.competence, 'compétence conservée');
    t.egal(m.specialite, copie.specialite, 'spécialité conservée');
    t.vrai(copie.capacitesDebloquees.includes('tempetePsy'), 'capacité débloquée conservée');
}
