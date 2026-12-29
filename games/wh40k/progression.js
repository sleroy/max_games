// ---------------------------------------------------------------------------
// progression.js — XP, niveaux, caractéristiques, compétences/spécialités,
// et calcul des statistiques d'un marine à partir de sa feuille de personnage.
// Aucun accès au DOM : testable seul avec Node.
// ---------------------------------------------------------------------------
import {
    CARACTERISTIQUES, CLASSES, ARMES, ARMURES, CAPACITES,
    COMPETENCES, SPECIALITES, GRADES, RARETES,
} from './donnees.js';

export const NIVEAU_MAX = 10;
export const POINTS_PAR_NIVEAU = 2;

/** XP nécessaire pour passer du niveau `niveauActuel` au niveau suivant. */
export function xpRequise(niveauActuel) {
    return 50 + 50 * niveauActuel; // 1->2 : 100, 2->3 : 150, ... 9->10 : 500
}

/** Titre affiché (grade) pour un niveau donné : Frère, Vétéran, Sergent… */
export function gradeDe(niveau) {
    let titre = GRADES[0].titre;
    for (const g of GRADES) {
        if (niveau >= g.niveau) titre = g.titre;
    }
    return titre;
}

/** Rareté du personnage selon son niveau : commune → légendaire. */
export function rareteDe(niveau) {
    let titre = RARETES[0].titre;
    for (const r of RARETES) {
        if (niveau >= r.niveau) titre = r.titre;
    }
    return titre;
}

/**
 * Statistiques de combat d'un marine, recalculées depuis :
 *  - sa classe (PV, déplacement de base)
 *  - ses caractéristiques (endurance, force, tir, agilité, volonté)
 *  - son arme et son armure équipées
 *  - sa compétence (niv. 3) et sa maîtrise (niv. 9)
 */
export function statsMarine(marine) {
    const base = CLASSES[marine.classe] || CLASSES.spaceMarine;
    const arme = ARMES[marine.arme] || ARMES.bolter;
    const armure = ARMURES[marine.armure] || ARMURES.energetique;
    const c = marine.caracs || {};
    const endurance = c.endurance || 0;
    const force = c.force || 0;
    const tir = c.tir || 0;
    const agilite = c.agilite || 0;
    const volonte = c.volonte || 0;

    const robuste = marine.competence === 'robustesse';
    const mobilite = marine.competence === 'mobilite';
    const coupPuissant = marine.competence === 'coupPuissant';
    const tirPrecis = marine.competence === 'tirPrecis' && arme.type === 'distance';
    const maitrise = marine.maitrise === true;

    const blessures = base.pv + Math.floor(endurance / 10) + armure.pv + (robuste ? 1 : 0);
    if (!marine.pvParBlessure) {
        marine.pvParBlessure = 100 + Math.floor(Math.random() * 51);
    }
    const pvMax = blessures * marine.pvParBlessure;
    let deplacement = base.deplacement + Math.floor(agilite / 10) + armure.deplacement
        + (mobilite ? 1 : 0) + (maitrise ? 1 : 0) - (arme.malusDeplacement || 0);
    deplacement = Math.max(1, deplacement);

    return {
        blessures,
        pvParBlessure: marine.pvParBlessure,
        pvMax,
        armure: armure.armure + (robuste ? 10 : 0) + (maitrise ? 10 : 0),
        sauvegarde: armure.sauvegarde || base.sauvegarde || 30,
        endurance: base.endurance + endurance,
        force: base.force + force,
        ballisticSkill: 3,
        deplacement,
        bonusMelee: Math.floor(force / 10) + (coupPuissant ? 2 : 0),
        bonusDistance: Math.floor(tir / 10),
        porteeBonus: tirPrecis ? 1 : 0,
        perceBonus: tirPrecis ? 10 : 0,
        puissanceCapacite: Math.floor(volonte / 10),
        rechargeBonus: maitrise ? 1 : 0,
        chanceCritique: 10,
        multiplicateurCritique: 1.5,
    };
}

/** Ajoute de l'XP, fait monter de niveau et crédite les points de caractéristique. */
export function ajouterXP(marine, xp) {
    if (!(xp > 0)) return { niveauxGagnes: 0, pointsGagnes: 0 };
    const avant = marine.niveau;
    marine.xp += xp;
    while (marine.niveau < NIVEAU_MAX && marine.xp >= xpRequise(marine.niveau)) {
        marine.xp -= xpRequise(marine.niveau);
        marine.niveau++;
    }
    const niveauxGagnes = marine.niveau - avant;
    const pointsGagnes = niveauxGagnes * POINTS_PAR_NIVEAU;
    marine.points += pointsGagnes;
    return { niveauxGagnes, pointsGagnes };
}

/** Dépense 1 point dans une caractéristique (plafond respecté). */
export function repartirPoint(marine, carac) {
    const def = CARACTERISTIQUES[carac];
    if (!def || marine.points <= 0) return false;
    if ((marine.caracs[carac] || 0) >= def.plafond) return false;
    marine.caracs[carac] = (marine.caracs[carac] || 0) + 10;
    marine.points -= 1;
    return true;
}

/** Recharge effective de la capacité équipée (maîtrise = −1 tour, min. 1). */
export function rechargeEffective(marine, idCapacite) {
    const cap = CAPACITES[idCapacite];
    if (!cap) return 0;
    return Math.max(1, cap.recharge - statsMarine(marine).rechargeBonus);
}

// --- Compétence (niveau 3) ---------------------------------------------------
export function competenceDisponible(marine) {
    return marine.niveau >= 3 && !marine.competence;
}

export function choisirCompetence(marine, id) {
    if (!COMPETENCES[id] || !competenceDisponible(marine)) return false;
    marine.competence = id;
    return true;
}

// --- Spécialité (niveau 6) : débloque une capacité ---------------------------
export function specialiteDisponible(marine) {
    return marine.niveau >= 6 && !marine.specialite;
}

export function choisirSpecialite(marine, id) {
    const specialite = SPECIALITES[id];
    if (!specialite || !specialiteDisponible(marine)) return false;
    marine.specialite = id;
    if (!marine.capacitesDebloquees.includes(specialite.capacite)) {
        marine.capacitesDebloquees.push(specialite.capacite);
    }
    return true;
}

// --- Maîtrise (niveau 9) -----------------------------------------------------
export function maitriseDisponible(marine) {
    return marine.niveau >= 9 && !marine.maitrise;
}

export function choisirMaitrise(marine) {
    if (!maitriseDisponible(marine)) return false;
    marine.maitrise = true;
    return true;
}
