// ---------------------------------------------------------------------------
// armurerie.js — ÉQUIPEMENT : armes, armures et capacités des marines.
// Pas de monnaie : on n'équipe que ce qui a été débloqué (départ + butin).
// Aucun accès au DOM : testable seul avec Node.
// ---------------------------------------------------------------------------
import { ARMES, ARMURES, CAPACITES } from './donnees.js';

/** Liste des armes débloquées dans la sauvegarde. */
export function armesDebloquees(sauvegarde) {
    return sauvegarde.equipement.armes;
}

/** Liste des armures débloquées dans la sauvegarde. */
export function armuresDebloquees(sauvegarde) {
    return sauvegarde.equipement.armures;
}

/** Équipe une arme déjà débloquée : change l'attaque de base du marine. */
export function equiperArme(sauvegarde, marine, idArme) {
    if (!ARMES[idArme] || !sauvegarde.equipement.armes.includes(idArme)) return false;
    marine.arme = idArme;
    return true;
}

/** Équipe une armure déjà débloquée : change armure / déplacement / PV. */
export function equiperArmure(sauvegarde, marine, idArmure) {
    if (!ARMURES[idArmure] || !sauvegarde.equipement.armures.includes(idArmure)) return false;
    marine.armure = idArmure;
    return true;
}

/** Équipe une capacité que ce marine a débloquée (base + spécialité). */
export function equiperCapacite(marine, idCapacite) {
    if (!CAPACITES[idCapacite] || !marine.capacitesDebloquees.includes(idCapacite)) return false;
    marine.capacite = idCapacite;
    return true;
}

/**
 * Ajoute le butin d'une mission à la sauvegarde (sans doublon).
 * Retourne la liste des équipements réellement nouveaux.
 */
export function ajouterButin(sauvegarde, butin) {
    const ajoutes = { armes: [], armures: [] };
    if (!butin) return ajoutes;
    for (const id of butin.armes || []) {
        if (ARMES[id] && !sauvegarde.equipement.armes.includes(id)) {
            sauvegarde.equipement.armes.push(id);
            ajoutes.armes.push(id);
        }
    }
    for (const id of butin.armures || []) {
        if (ARMURES[id] && !sauvegarde.equipement.armures.includes(id)) {
            sauvegarde.equipement.armures.push(id);
            ajoutes.armures.push(id);
        }
    }
    return ajoutes;
}
