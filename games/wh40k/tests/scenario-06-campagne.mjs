// ---------------------------------------------------------------------------
// Scénario 06 — campagne : missions, étoiles, XP, butin, renforts, sauvegarde.
// ---------------------------------------------------------------------------
import * as C from '../campagne.js';
import * as D from '../donnees.js';
import * as H from '../hex.js';

function nouvelleCampagne() {
    const escouade = C.creerEscouadeDepart({
        noms: ['Chef', 'Alpha', 'Bravo'],
        armes: ['epeeTronconneuse', 'bolter', 'bolter'],
        capacites: ['ordreBataille', 'tirConcentre', 'charge'],
    });
    return C.nouvelleSauvegarde({ joueur: 'Max', escouade, maintenant: 1000 });
}

export default function scenario(t) {
    // --- Cohérence des données de mission ---------------------------------
    t.egal(5, D.MISSIONS.length, '5 missions dans la campagne');
    for (const mission of D.MISSIONS) {
        const carte = mission.carte;
        const dans = ([col, ligne]) => col >= 0 && ligne >= 0 && col < carte.largeur && ligne < carte.hauteur;
        const positions = [];
        const nbParticipants = mission.participants || 3;
        t.vrai(mission.deploiement.length >= nbParticipants, 'mission ' + mission.id + ' : zone de déploiement assez grande pour ' + nbParticipants + ' héros');
        for (const p of mission.deploiement) positions.push(p);
        for (const p of mission.obstacles) positions.push(p);
        for (const e of mission.ennemis) {
            positions.push(e.pos);
            t.vrai(!!D.ENNEMIS[e.type], 'mission ' + mission.id + ' : ennemi inconnu ' + e.type);
        }
        for (const vague of mission.vagues) {
            for (const e of vague.ennemis) {
                positions.push(e.pos);
                t.vrai(!!D.ENNEMIS[e.type], 'mission ' + mission.id + ' : ennemi de vague inconnu ' + e.type);
            }
        }
        t.vrai(positions.every(dans), 'mission ' + mission.id + ' : toutes les positions sont dans la carte');
        const cles = positions.map(([c, l]) => H.cle(...Object.values(H.offsetVersAxial(c, l))));
        t.egal(cles.length, new Set(cles).size, 'mission ' + mission.id + ' : aucune position en double');
        for (const a of mission.butin.armes) t.vrai(!!D.ARMES[a], 'mission ' + mission.id + ' : butin d\'arme inconnu');
        for (const a of mission.butin.armures) t.vrai(!!D.ARMURES[a], 'mission ' + mission.id + ' : butin d\'armure inconnu');
        if (mission.renfort) {
            t.vrai(!!D.CLASSES[mission.renfort.classe], 'mission ' + mission.id + ' : classe de renfort valide');
            t.vrai(mission.renfort.id && mission.renfort.nom, 'mission ' + mission.id + ' : renfort nommé');
        }
    }

    // --- Déblocage progressif ----------------------------------------------
    let sauvegarde = nouvelleCampagne();
    t.egal(1, sauvegarde.campagne.missionActuelle, 'la campagne commence à la mission 1');
    t.vrai(C.missionDebloquee(sauvegarde, 1), 'mission 1 accessible');
    t.faux(C.missionDebloquee(sauvegarde, 2), 'mission 2 verrouillée au départ');
    t.faux(C.missionDebloquee(sauvegarde, 5), 'mission 5 verrouillée au départ');
    t.faux(C.missionDebloquee(sauvegarde, 0), 'mission 0 inexistante');
    t.faux(C.missionDebloquee(sauvegarde, 6), 'mission 6 inexistante');
    t.egal(0, C.etoilesMission(sauvegarde, 1), 'aucune étoile au départ');
    t.egal(null, C.resultatMission(sauvegarde, 1), 'aucun résultat au départ');

    // --- Défaite : rien n'est gagné -----------------------------------------
    const mission1 = C.missionParId(1);
    let rapport = C.appliquerRapport(sauvegarde, mission1, { victoire: false, tours: 4, pertes: 2 });
    t.faux(rapport.victoire, 'défaite : rapport non victorieux');
    t.egal(0, rapport.xpGagnee, 'défaite : aucune XP');
    t.egal(0, sauvegarde.escouade[0].xp, 'défaite : XP des marines inchangée');
    t.egal(1, sauvegarde.campagne.missionActuelle, 'défaite : la mission n\'est pas débloquée');
    t.egal(null, C.resultatMission(sauvegarde, 1), 'défaite : aucun résultat enregistré');

    // --- Victoire lente avec perte : 1 étoile, 60 XP ------------------------
    rapport = C.appliquerRapport(sauvegarde, mission1, { victoire: true, tours: 8, pertes: 1 });
    t.vrai(rapport.victoire, 'victoire');
    t.egal(1, rapport.etoiles, 'victoire lente avec perte : 1 étoile');
    t.egal(60, rapport.xpGagnee, 'XP de base de la mission 1 : 60');
    t.egal(3, rapport.xpParMarine.length, 'les 3 marines actifs gagnent de l\'XP');
    t.egal(60, sauvegarde.escouade[0].xp, 'le Sergent gagne 60 XP');
    t.egal(60, sauvegarde.escouade[1].xp, 'le 2e marine gagne 60 XP');
    t.egal(60, sauvegarde.escouade[2].xp, 'le 3e marine gagne 60 XP');
    t.egal(2, sauvegarde.campagne.missionActuelle, 'victoire : la mission 2 est débloquée');
    t.egal(2, rapport.deblocageMission, 'rapport : mission 2 débloquée');
    t.vrai(C.missionDebloquee(sauvegarde, 2), 'mission 2 accessible');
    t.faux(C.missionDebloquee(sauvegarde, 3), 'mission 3 toujours verrouillée');
    t.egal(1, C.etoilesMission(sauvegarde, 1), '1 étoile enregistrée pour la mission 1');

    // --- Étoiles : 2 (sans perte mais lent) et 3 (sans perte et rapide) -----
    sauvegarde = nouvelleCampagne();
    rapport = C.appliquerRapport(sauvegarde, mission1, { victoire: true, tours: 8, pertes: 0 });
    t.egal(2, rapport.etoiles, 'sans perte mais lent : 2 étoiles');
    t.egal(72, rapport.xpGagnee, 'XP : 60 +20 % (sans perte) = 72');

    sauvegarde = nouvelleCampagne();
    rapport = C.appliquerRapport(sauvegarde, mission1, { victoire: true, tours: 4, pertes: 0 });
    t.egal(3, rapport.etoiles, 'sans perte et rapide : 3 étoiles');
    t.egal(78, rapport.xpGagnee, 'XP : 60 +20 % +10 % = 78');
    // Rejouer moins bien ne fait pas perdre l'étoile déjà acquise
    const ancienTours = sauvegarde.campagne.missions[1].tours;
    C.appliquerRapport(sauvegarde, mission1, { victoire: true, tours: 9, pertes: 2 });
    t.egal(3, C.etoilesMission(sauvegarde, 1), 'les étoiles acquises ne se perdent pas');
    t.egal(ancienTours, sauvegarde.campagne.missions[1].tours, 'le meilleur temps est conservé');

    // --- Butin de la mission 2 ----------------------------------------------
    sauvegarde = nouvelleCampagne();
    sauvegarde.campagne.missionActuelle = 2;
    const mission2 = C.missionParId(2);
    rapport = C.appliquerRapport(sauvegarde, mission2, { victoire: true, tours: 5, pertes: 0 });
    t.vrai(sauvegarde.equipement.armes.includes('epeeEnergetique'), 'butin : épée énergétique');
    t.vrai(sauvegarde.equipement.armes.includes('fuseur'), 'butin : fuseur');
    t.egal(2, rapport.butin.armes.length, 'rapport : 2 armes gagnées');
    t.egal(3, sauvegarde.campagne.missionActuelle, 'mission 3 débloquée');
    // Rejouer la mission 2 ne redonne pas le butin
    rapport = C.appliquerRapport(sauvegarde, mission2, { victoire: true, tours: 5, pertes: 0 });
    t.egal(0, rapport.butin.armes.length, 'butin déjà obtenu : rien de neuf');
    t.vrai(rapport.dejaTerminee, 'le rapport signale une mission déjà terminée');

    // --- Renfort de la mission 3 --------------------------------------------
    sauvegarde = nouvelleCampagne();
    sauvegarde.campagne.missionActuelle = 3;
    for (const m of sauvegarde.escouade) m.niveau = 2; // tous niveau 2
    const mission3 = C.missionParId(3);
    rapport = C.appliquerRapport(sauvegarde, mission3, { victoire: true, tours: 5, pertes: 0 });
    t.vrai(!!rapport.renfort, 'la mission 3 donne un renfort');
    t.egal(1, sauvegarde.roster.length, 'le renfort rejoint le roster');
    const renfort = sauvegarde.roster[0];
    t.egal('renfort_veteran', renfort.id, 'Frère Vétéran');
    t.egal('Frère Vétéran', renfort.nom, 'nom du renfort');
    t.egal(2, renfort.niveau, 'renfort : niveau du marine le plus bas (2)');
    t.egal(2, renfort.points, 'renfort : 2 points à répartir pour 1 niveau gagné');
    t.egal(3, sauvegarde.escouade.length, 'l\'escouade reste à 3 actifs');
    t.vrai(sauvegarde.equipement.armes.includes('canonLaser'), 'butin : canon laser');
    rapport = C.appliquerRapport(sauvegarde, mission3, { victoire: true, tours: 5, pertes: 0 });
    t.egal(1, sauvegarde.roster.length, 'pas de second renfort pour la même mission');

    // --- Renfort de la mission 5 (Archiviste) --------------------------------
    sauvegarde = nouvelleCampagne();
    sauvegarde.campagne.missionActuelle = 5;
    const mission5 = C.missionParId(5);
    rapport = C.appliquerRapport(sauvegarde, mission5, { victoire: true, tours: 6, pertes: 0 });
    t.vrai(rapport.renfort && rapport.renfort.id === 'renfort_archiviste', 'la mission 5 donne l\'Archiviste');
    t.vrai(rapport.renfort.capacitesDebloquees.includes('tempetePsy'), 'l\'Archiviste connaît Tempête psy');
    t.vrai(sauvegarde.campagne.terminee, 'la campagne est marquée terminée');
    t.egal(5, sauvegarde.campagne.missionActuelle, 'pas de mission 6');
    t.egal(null, rapport.deblocageMission, 'aucun déblocage après la dernière mission');
    t.vrai(sauvegarde.equipement.armes.includes('marteauTonnerre'), 'butin : marteau tonnerre');

    // --- Sauvegarde / chargement --------------------------------------------
    const store = t.fauxStockage();
    sauvegarde = nouvelleCampagne();
    sauvegarde.campagne.missionActuelle = 3;
    sauvegarde.escouade[0].points = 4;
    t.vrai(C.sauvegarder(store, 1, sauvegarde), 'sauvegarde dans l\'emplacement 1');
    t.egal(null, C.charger(store, 2), 'emplacement 2 vide');
    const relue = C.charger(store, 1);
    t.vrai(!!relue, 'partie rechargée');
    t.egal('Max', relue.joueur, 'joueur conservé');
    t.egal(3, relue.campagne.missionActuelle, 'mission conservée');
    t.egal(4, relue.escouade[0].points, 'points conservés');
    t.egal(sauvegarde.escouade[0].nom, relue.escouade[0].nom, 'noms conservés');
    t.vrai(relue.modifiee > 0, 'date de modification enregistrée');
    t.faux(C.charger(store, 0), 'emplacement 0 invalide');
    t.faux(C.sauvegarder(null, 1, sauvegarde), 'sans stockage : échec propre');

    const liste = C.listerSauvegardes(store);
    t.egal(3, liste.length, '3 emplacements listés');
    t.vrai(liste[0].existe, 'emplacement 1 occupé');
    t.faux(liste[1].existe, 'emplacement 2 libre');
    t.egal('Max', liste[0].joueur, 'résumé : joueur');
    t.egal(3, liste[0].missionActuelle, 'résumé : mission');
    t.egal(3, liste[0].escouade.length, 'résumé : 3 marines');

    t.vrai(C.supprimer(store, 1), 'suppression de l\'emplacement 1');
    t.egal(null, C.charger(store, 1), 'emplacement 1 supprimé');
    t.faux(C.supprimer(store, 9), 'emplacement invalide : suppression refusée');

    store.setItem(C.CLES_SAUVEGARDE[0], JSON.stringify({ version: 999, escouade: [{}] }));
    t.egal(null, C.charger(store, 1), 'sauvegarde d\'une version inconnue ignorée');
    store.setItem(C.CLES_SAUVEGARDE[1], '{ pas du json');
    t.egal(null, C.charger(store, 2), 'sauvegarde corrompue ignorée');

    // --- nouvelleSauvegarde : valeurs par défaut ----------------------------
    const s2 = C.nouvelleSauvegarde({ joueur: '  Lucie  ', escouade: C.creerEscouadeDepart() });
    t.egal('Lucie', s2.joueur, 'nom du joueur nettoyé');
    t.egal(C.VERSION_SAUVEGARDE, s2.version, 'version de sauvegarde');
    t.egal(0, s2.roster.length, 'roster vide au départ');
    t.vrai(s2.equipement.armes.includes('bolter'), 'bolter débloqué au départ');
    t.vrai(s2.equipement.armures.includes('energetique'), 'armure énergétique débloquée');
    t.egal(1, s2.campagne.missionActuelle, 'mission 1 au départ');
}

