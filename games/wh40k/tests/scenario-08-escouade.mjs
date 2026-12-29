// ---------------------------------------------------------------------------
// Scénario 08 — création d'escouade : Sergent + 2 Space Marines, noms, armes,
// capacités de départ, validation et échange actif <-> réserve.
// ---------------------------------------------------------------------------
import * as C from '../campagne.js';

export default function scenario(t) {
    // --- creerMarine : valeurs, nettoyage, repli sur défaut ------------------
    const m = C.creerMarine({ nom: '  Bob  ', classe: 'spaceMarine', arme: 'bolter', capacite: 'charge' });
    t.egal('Bob', m.nom, 'nom nettoyé des espaces');
    t.egal('spaceMarine', m.classe, 'classe enregistrée');
    t.egal('bolter', m.arme, 'arme de départ');
    t.egal('charge', m.capacite, 'capacité de départ');
    t.egal('energetique', m.armure, 'armure énergétique par défaut');
    t.egal(1, m.niveau, 'niveau 1');
    t.egal(0, m.xp, '0 XP');
    t.egal(0, m.points, '0 point');
    t.egal(0, m.caracs.endurance, 'caractéristiques à 0');
    t.egal(4, m.capacitesDebloquees.length, '4 capacités de base');
    t.vrai(m.capacitesDebloquees.includes('tirConcentre'), 'Tir concentré débloqué');
    t.vrai(m.capacitesDebloquees.includes('bouclier'), 'Bouclier débloqué');
    t.vrai(!!m.id, 'identifiant attribué');

    const nomLong = C.creerMarine({ nom: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' });
    t.egal(20, nomLong.nom.length, 'nom limité à 20 caractères');
    const sansNom = C.creerMarine({});
    t.egal('Space Marine', sansNom.nom, 'nom par défaut : Space Marine');
    t.egal('spaceMarine', sansNom.classe, 'classe par défaut');
    t.egal('bolter', C.creerMarine({ arme: 'rayonLaser' }).arme, 'arme inconnue → bolter');
    t.egal('ordreBataille', C.creerMarine({ capacite: 'inconnue' }).capacite, 'capacité inconnue → capacité de base');

    const archiviste = C.creerMarine({ classe: 'archiviste', capacite: 'tempetePsy' });
    t.vrai(archiviste.capacitesDebloquees.includes('tempetePsy'), 'l\'Archiviste débloque Tempête psy');
    t.egal('tempetePsy', archiviste.capacite, 'l\'Archiviste peut l\'équiper');
    t.egal('archiviste', C.creerMarine({ classe: 'archiviste' }).classe, 'classe archiviste connue');
    t.vrai(C.capacitesDeDepart('archiviste').includes('tempetePsy'), 'capacitesDeDepart(archiviste)');
    t.faux(C.capacitesDeDepart('spaceMarine').includes('tempetePsy'), 'un Space Marine ne connaît pas Tempête psy');

    // --- Escouade de départ : 1 Sergent + 2 Space Marines personnalisés ------
    const escouade = C.creerEscouadeDepart({
        noms: ['Titus', 'Cato', 'Léon'],
        armes: ['epeeTronconneuse', 'bolter', 'pistoletBolter'],
        capacites: ['ordreBataille', 'tirConcentre', 'bouclier'],
    });
    t.egal(3, escouade.length, '3 marines dans l\'escouade de départ');
    t.egal('sergent', escouade[0].classe, 'le 1er est le Sergent');
    t.egal('spaceMarine', escouade[1].classe, 'le 2e est un Space Marine');
    t.egal('spaceMarine', escouade[2].classe, 'le 3e est un Space Marine');
    t.egal('Titus', escouade[0].nom, 'nom du Sergent personnalisé');
    t.egal('Cato', escouade[1].nom, 'nom du 2e personnalisé');
    t.egal('Léon', escouade[2].nom, 'nom du 3e personnalisé');
    t.egal('epeeTronconneuse', escouade[0].arme, 'arme du Sergent');
    t.egal('pistoletBolter', escouade[2].arme, 'arme du 3e');
    t.egal('bouclier', escouade[2].capacite, 'capacité du 3e');
    t.egal(3, new Set(escouade.map(x => x.id)).size, 'identifiants uniques');

    const defauts = C.creerEscouadeDepart();
    t.egal('Sergent', defauts[0].nom, 'nom par défaut du Sergent');
    t.egal('epeeTronconneuse', defauts[0].arme, 'arme par défaut du Sergent');
    t.egal('bolter', defauts[1].arme, 'arme par défaut des Space Marines');
    t.egal('tirConcentre', defauts[1].capacite, 'capacité par défaut');

    // --- Validation : exactement 3 marines, ids uniques ---------------------
    t.vrai(C.validerEscouade(escouade), 'escouade de 3 valide');
    t.faux(C.validerEscouade(null), 'null refusé');
    t.faux(C.validerEscouade([]), 'escouade vide refusée');
    t.faux(C.validerEscouade(escouade.slice(0, 2)), '2 marines refusés');
    t.faux(C.validerEscouade([...escouade, C.creerMarine()]), '4 marines refusés');
    const doublon = escouade.map(x => ({ ...x }));
    doublon[1].id = doublon[0].id;
    t.faux(C.validerEscouade(doublon), 'identifiants en double refusés');
    const sansClasse = escouade.map(x => ({ ...x }));
    sansClasse[0].classe = 'inconnue';
    t.faux(C.validerEscouade(sansClasse), 'classe inconnue refusée');

    // --- Échange actif <-> réserve ------------------------------------------
    const sauvegarde = C.nouvelleSauvegarde({ joueur: 'Max', escouade: C.creerEscouadeDepart() });
    const renfort = C.creerMarine({ id: 'renfort_x', nom: 'Renfort' });
    sauvegarde.roster.push(renfort);
    const ancienId = sauvegarde.escouade[1].id;
    t.vrai(C.echangerMarine(sauvegarde, 1, 'renfort_x'), 'échange accepté');
    t.egal('renfort_x', sauvegarde.escouade[1].id, 'le renfort devient actif');
    t.egal(3, sauvegarde.escouade.length, 'toujours 3 actifs');
    t.egal(ancienId, sauvegarde.roster[0].id, 'l\'ancien actif part en réserve');
    t.faux(C.echangerMarine(sauvegarde, 1, 'inconnu'), 'échange refusé pour un marine inconnu');
    t.faux(C.echangerMarine(sauvegarde, 5, 'renfort_x'), 'échange refusé pour un index invalide');
    t.faux(C.echangerMarine(sauvegarde, -1, 'renfort_x'), 'échange refusé pour un index négatif');
    t.vrai(C.validerEscouade(sauvegarde.escouade), 'l\'escouade reste valide après échange');
}
