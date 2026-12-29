// ---------------------------------------------------------------------------
// Scénario 10 — phase de déploiement et effectifs variables des missions.
// ---------------------------------------------------------------------------
import * as X from '../combat.js';
import * as C from '../campagne.js';
import * as D from '../donnees.js';
import * as H from '../hex.js';
import * as I from '../interface.js';

function escouade(n) {
    const marines = [];
    for (let i = 0; i < n; i++) {
        marines.push(C.creerMarine({
            id: 'm' + i,
            nom: 'Marine ' + i,
            classe: i === 0 ? 'sergent' : 'spaceMarine',
            arme: i === 0 ? 'epeeTronconneuse' : 'bolter',
            capacite: 'tirConcentre',
        }));
    }
    return marines;
}

export default function scenario(t) {
    // --- Effectifs des missions ---------------------------------------------
    t.egal(5, D.MISSIONS.length, '5 missions dans la campagne');
    const effectifs = D.MISSIONS.map(m => m.participants || 3);
    t.egal([3, 3, 3, 4, 4], effectifs, 'effectifs des missions : 3, 3, 3, 4, 4');
    for (const mission of D.MISSIONS) {
        const nb = mission.participants || 3;
        t.vrai(mission.deploiement.length >= nb, 'mission ' + mission.id + ' : zone de déploiement suffisante');
        t.vrai(nb >= 3 && nb <= 6, 'mission ' + mission.id + ' : effectif raisonnable');
    }
    let herosPossedes = 3;
    for (const mission of D.MISSIONS) {
        t.vrai(herosPossedes >= (mission.participants || 3), 'mission ' + mission.id + ' : assez de héros disponibles');
        if (mission.renfort) herosPossedes++;
    }

    // --- Une partie démarre en phase de déploiement -------------------------
    const mission1 = C.missionParId(1);
    const partie = X.creerPartieDeploiement(mission1, escouade(3));
    t.egal('deploiement', partie.phase, 'la partie démarre en phase de déploiement');
    t.egal(3, X.unitesDe(partie, 'joueur').length, '3 héros engagés');
    t.egal(2, X.unitesDe(partie, 'ennemi').length, 'les ennemis sont déjà sur la carte');
    t.faux(X.deploiementComplet(partie), 'déploiement incomplet au départ');
    t.egal('Déploiement : 0/3 héros placés', X.texteObjectif(partie), 'texte objectif du déploiement');

    const cases = X.casesDeploiement(partie);
    t.egal(mission1.deploiement.length, cases.length, 'toutes les cases de la zone sont proposées');
    t.vrai(cases.every(c => H.dansCarte(partie.carte, c.q, c.r)), 'les cases de déploiement sont dans la carte');
    t.faux(cases.some(c => partie.obstacles.has(H.cle(c.q, c.r))), 'aucune case de déploiement sur un obstacle');

    const [m0, m1, m2] = X.unitesDe(partie, 'joueur');
    t.faux(X.estPlacee(partie, m0), 'un héros non placé est en réserve');

    // --- Placement : refus hors zone, accepté dans la zone ------------------
    let r = X.placerAuDeploiement(partie, m0, 7, 0);
    t.faux(r.ok, 'impossible de placer hors de la zone');
    t.egal('hors zone de déploiement', r.raison, 'raison : hors zone de déploiement');

    const c0 = cases[0];
    r = X.placerAuDeploiement(partie, m0, c0.q, c0.r);
    t.vrai(r.ok, 'placement sur une case libre de la zone');
    t.vrai(X.estPlacee(partie, m0), 'le héros est marqué placé');
    t.egal('Déploiement : 1/3 héros placés', X.texteObjectif(partie), 'compteur mis à jour');

    r = X.placerAuDeploiement(partie, m1, c0.q, c0.r);
    t.faux(r.ok, 'case déjà occupée : placement refusé');
    t.egal('case occupée', r.raison, 'raison : case occupée');

    r = X.placerAuDeploiement(partie, m1, 7, 4);
    t.faux(r.ok, 'une case de la carte hors zone est refusée');

    const c1 = cases[1];
    r = X.placerAuDeploiement(partie, m0, c1.q, c1.r);
    t.vrai(r.ok, 'un héros déjà placé peut changer de case');
    t.egal(c1.q, m0.q, 'nouvelle position q');
    t.egal(c1.r, m0.r, 'nouvelle position r');

    // --- Effacer : tous les héros retournent en réserve ---------------------
    t.vrai(X.placerAuDeploiement(partie, m1, cases[2].q, cases[2].r).ok, 'placement temporaire du 2e héros');
    r = X.effacerDeploiement(partie);
    t.vrai(r.ok, 'effacer le déploiement accepté');
    t.faux(X.estPlacee(partie, m0), 'm0 retourne en réserve');
    t.faux(X.estPlacee(partie, m1), 'm1 retourne en réserve');
    t.faux(X.deploiementComplet(partie), 'déploiement incomplet après effacement');
    t.egal('Déploiement : 0/3 héros placés', X.texteObjectif(partie), 'compteur remis à zéro');
    t.vrai(X.placerAuDeploiement(partie, m0, c1.q, c1.r).ok, 'on peut replacer un héros après effacement');

    // --- Aucune action de combat pendant le déploiement ---------------------
    t.faux(X.deplacerUnite(partie, m1, cases[2].q, cases[2].r).ok, 'pas de déplacement de combat pendant le déploiement');
    t.faux(X.attaquer(partie, m1, X.unitesDe(partie, 'ennemi')[0]).ok, 'pas d\'attaque pendant le déploiement');
    t.faux(X.capaciteUtilisable(partie, m1).ok, 'pas de capacité pendant le déploiement');
    t.faux(X.finDeTourJoueur(partie).ok, 'pas de fin de tour pendant le déploiement');
    t.faux(X.commencerCombat(partie).ok, 'le combat ne peut pas commencer si le déploiement est incomplet');

    // --- Déploiement complet puis début du combat ---------------------------
    const libres = cases.filter(c => !(c.q === m0.q && c.r === m0.r));
    t.vrai(X.placerAuDeploiement(partie, m1, libres[0].q, libres[0].r).ok, 'placement du 2e héros');
    t.vrai(X.placerAuDeploiement(partie, m2, libres[1].q, libres[1].r).ok, 'placement du 3e héros');
    t.vrai(X.deploiementComplet(partie), 'déploiement complet');
    t.egal('Déploiement : 3/3 héros placés', X.texteObjectif(partie), 'compteur complet');
    r = X.commencerCombat(partie);
    t.vrai(r.ok, 'le combat commence');
    t.egal('joueur', partie.phase, 'phase du joueur');
    t.egal(1, partie.tour, 'tour 1');
    t.egal('Éliminer les ennemis (2 restants)', X.texteObjectif(partie), 'objectif de combat affiché');
    t.faux(X.placerAuDeploiement(partie, m0, cases[0].q, cases[0].r).ok, 'plus de placement une fois le combat commencé');
    t.faux(X.effacerDeploiement(partie).ok, 'effacer refusé une fois le combat commencé');
    t.vrai(X.capaciteUtilisable(partie, m0).ok, 'capacité de nouveau utilisable en combat');
    t.vrai(X.porteeUnite(partie, m0).size > 1, 'le héros peut se déplacer en combat');

    // --- Mission à 4 héros ---------------------------------------------------
    const mission4 = C.missionParId(4);
    t.egal(4, mission4.participants, 'la mission 4 demande 4 héros');
    const partie4 = X.creerPartieDeploiement(mission4, escouade(4));
    t.egal(4, X.unitesDe(partie4, 'joueur').length, '4 héros engagés');
    const cases4 = X.casesDeploiement(partie4);
    t.vrai(cases4.length >= 4, 'au moins 4 cases de déploiement');
    for (let i = 0; i < 4; i++) {
        const unite = X.unitesDe(partie4, 'joueur')[i];
        const c = cases4[i];
        t.vrai(X.placerAuDeploiement(partie4, unite, c.q, c.r).ok, 'placement du héros ' + (i + 1));
    }
    t.vrai(X.deploiementComplet(partie4), 'déploiement à 4 complet');
    t.vrai(X.commencerCombat(partie4).ok, 'combat à 4 héros lancé');
    t.egal(4, X.unitesDe(partie4, 'joueur').length, 'les 4 héros sont sur le champ de bataille');

    // --- creerPartie accepte des positions choisies --------------------------
    const positions = cases.slice(0, 3).map(c => ({ q: c.q, r: c.r }));
    const p2 = X.creerPartie(mission1, escouade(3), positions);
    const unites = X.unitesDe(p2, 'joueur');
    t.egal(3, unites.length, '3 unités créées');
    t.egal(positions[0].q, unites[0].q, 'position q choisie respectée');
    t.egal(positions[0].r, unites[0].r, 'position r choisie respectée');
    t.egal('joueur', p2.phase, 'creerPartie démarre en phase joueur');

    // --- Choix des participants et XP des seuls participants -----------------
    const sauvegarde = C.nouvelleSauvegarde({ joueur: 'Max', escouade: escouade(3) });
    sauvegarde.roster.push(C.creerMarine({ id: 'r1', nom: 'Réserviste' }));
    t.egal(4, C.herosDisponibles(sauvegarde).length, '4 héros disponibles (escouade + réserve)');
    t.egal(4, C.participantsMission(mission4), 'participantsMission lit la mission');
    t.egal(3, C.participantsMission(mission1), 'participantsMission : 3 par défaut');

    const defaut3 = C.selectionParDefaut(sauvegarde, 3);
    t.egal(3, defaut3.length, 'sélection par défaut : 3 héros');
    t.vrai(defaut3.includes('m0') && defaut3.includes('m1') && defaut3.includes('m2'), 'sélection par défaut : les 3 premiers');
    const defaut4 = C.selectionParDefaut(sauvegarde, 4);
    t.egal(4, defaut4.length, 'sélection par défaut : 4 héros');
    t.vrai(defaut4.includes('r1'), 'le réserviste fait partie des 4');
    t.vrai(C.validerSelection(sauvegarde, ['m0', 'm1', 'r1'], 3), 'sélection valide (3 héros dont le réserviste)');
    t.faux(C.validerSelection(sauvegarde, ['m0', 'm1'], 3), 'sélection incomplète refusée');
    t.faux(C.validerSelection(sauvegarde, ['m0', 'm0', 'm1'], 3), 'doublon refusé');
    t.faux(C.validerSelection(sauvegarde, ['m0', 'm1', 'inconnu'], 3), 'héros inconnu refusé');

    const rapport = C.appliquerRapport(sauvegarde, mission1, { victoire: true, tours: 8, pertes: 1 }, ['m0', 'm1', 'r1']);
    t.egal(3, rapport.xpParMarine.length, 'seuls les 3 participants gagnent de l\'XP');
    t.vrai(sauvegarde.escouade[0].xp > 0, 'm0 (participant) gagne de l\'XP');
    t.vrai(sauvegarde.escouade[1].xp > 0, 'm1 (participant) gagne de l\'XP');
    t.egal(0, sauvegarde.escouade[2].xp, 'm2 (non participant) ne gagne rien');
    t.vrai(sauvegarde.roster[0].xp > 0, 'le réserviste participant gagne de l\'XP');

    // --- Écrans : préparation et carte de campagne ---------------------------
    const htmlPrep4 = I.htmlPreparation(sauvegarde, mission4, C.selectionParDefaut(sauvegarde, 4));
    t.egal(4, (htmlPrep4.match(/ checked/g) || []).length, 'écran de préparation : 4 héros cochés par défaut');
    t.faux(htmlPrep4.includes('data-action="lancer-deploiement" disabled'), 'bouton Déployer actif quand les 4 héros sont choisis');
    t.vrai(htmlPrep4.includes('4 / 4 sélectionnés'), 'compteur 4 / 4 affiché');
    const htmlPrep3sur4 = I.htmlPreparation(sauvegarde, mission4, ['m0', 'm1', 'm2']);
    t.vrai(htmlPrep3sur4.includes('3 / 4 sélectionnés'), 'compteur 3 / 4 affiché');
    t.vrai(htmlPrep3sur4.includes('data-action="lancer-deploiement" disabled'), 'bouton Déployer désactivé si la sélection est incomplète');
    const htmlCamp = I.htmlCampagne(sauvegarde);
    t.vrai(htmlCamp.includes('4 héros'), 'la carte de campagne affiche les missions à 4 héros');
    t.vrai(htmlCamp.includes('3 héros'), 'la carte de campagne affiche les missions à 3 héros');
}
