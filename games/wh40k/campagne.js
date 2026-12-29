// ---------------------------------------------------------------------------
// campagne.js — CAMPAGNE : création de l'escouade, rapport de mission
// (XP, étoiles, butin, renforts), déblocage des missions et sauvegarde
// dans localStorage. Aucun accès au DOM : testable seul avec Node.
// ---------------------------------------------------------------------------
import {
    CLASSES, CHOIX_DEPART, ARMES, MISSIONS,
    PV_PAR_BLESSURE_MIN, PV_PAR_BLESSURE_MAX,
} from './donnees.js';
import { ajouterXP, NIVEAU_MAX, POINTS_PAR_NIVEAU } from './progression.js';
import { ajouterButin } from './armurerie.js';

export const VERSION_SAUVEGARDE = 1;
export const CLES_SAUVEGARDE = ['wh40k_sauvegarde_1', 'wh40k_sauvegarde_2', 'wh40k_sauvegarde_3'];
export const NB_MISSIONS = MISSIONS.length;

let compteurId = 0;

/** Capacités disponibles dès le départ pour une classe donnée. */
export function capacitesDeDepart(classe) {
    const base = [...CHOIX_DEPART.capacites];
    if (classe === 'archiviste' && !base.includes('tempetePsy')) base.push('tempetePsy');
    return base;
}

/** Crée une feuille de personnage (marine) prête à être sauvegardée. */
export function creerMarine(options) {
    const o = options || {};
    const classe = CLASSES[o.classe] ? o.classe : 'spaceMarine';
    const def = CLASSES[classe];
    const capacites = capacitesDeDepart(classe);
    const capacite = capacites.includes(o.capacite) ? o.capacite : capacites[0];
    compteurId++;
    return {
        id: o.id || ('m' + compteurId),
        nom: (o.nom || def.nom).trim().slice(0, 20) || def.nom,
        classe,
        niveau: 1,
        xp: 0,
        points: 0,
        caracs: { endurance: 0, force: 0, tir: 0, agilite: 0, volonte: 0 },
        competence: null,
        specialite: null,
        maitrise: false,
        arme: ARMES[o.arme] ? o.arme : 'bolter',
        armure: 'energetique',
        capacite,
        capacitesDebloquees: capacites,
        pvParBlessure: o.pvParBlessure
            || (PV_PAR_BLESSURE_MIN + Math.floor(Math.random() * (PV_PAR_BLESSURE_MAX - PV_PAR_BLESSURE_MIN + 1))),
    };
}

/** Crée la sauvegarde d'une nouvelle campagne avec son escouade de départ. */
export function nouvelleSauvegarde(options) {
    const o = options || {};
    const date = o.maintenant != null ? o.maintenant : Date.now();
    const escouade = Array.isArray(o.escouade) ? o.escouade : [];
    return {
        version: VERSION_SAUVEGARDE,
        joueur: String(o.joueur || 'Commandant').trim().slice(0, 20) || 'Commandant',
        creee: date,
        modifiee: date,
        escouade,
        roster: [],
        equipement: { armes: [...CHOIX_DEPART.armes], armures: ['energetique'] },
        campagne: { missionActuelle: 1, terminee: false, missions: {} },
    };
}

/** Les 3 marines de départ : 1 Sergent + 2 Space Marines personnalisés. */
export function creerEscouadeDepart(options) {
    const o = options || {};
    const marines = [];
    const sergent = creerMarine({
        nom: (o.noms && o.noms[0]) || 'Sergent',
        classe: 'sergent',
        arme: (o.armes && o.armes[0]) || 'epeeTronconneuse',
        capacite: (o.capacites && o.capacites[0]) || 'ordreBataille',
    });
    marines.push(sergent);
    for (let i = 1; i < 3; i++) {
        marines.push(creerMarine({
            nom: (o.noms && o.noms[i]) || ('Space Marine ' + (i + 1)),
            classe: 'spaceMarine',
            arme: (o.armes && o.armes[i]) || 'bolter',
            capacite: (o.capacites && o.capacites[i]) || 'tirConcentre',
        }));
    }
    return marines;
}

/** Mission par son identifiant (1..5). */
export function missionParId(id) {
    return MISSIONS.find(m => m.id === id) || null;
}

/** Vérifie qu'une escouade est valide : exactement 3 marines, ids uniques. */
export function validerEscouade(marines) {
    if (!Array.isArray(marines) || marines.length !== 3) return false;
    const ids = new Set();
    for (const m of marines) {
        if (!m || !CLASSES[m.classe] || !m.nom) return false;
        if (ids.has(m.id)) return false;
        ids.add(m.id);
    }
    return true;
}

/** La mission est-elle accessible dans cette campagne ? */
export function missionDebloquee(sauvegarde, id) {
    return id >= 1 && id <= NB_MISSIONS && id <= sauvegarde.campagne.missionActuelle;
}

/** Résultat enregistré pour une mission (ou null). */
export function resultatMission(sauvegarde, id) {
    return sauvegarde.campagne.missions[id] || null;
}

/** Étoiles gagnées pour une mission (0 si jamais terminée). */
export function etoilesMission(sauvegarde, id) {
    const r = resultatMission(sauvegarde, id);
    return r ? r.etoiles : 0;
}

/**
 * Applique le résultat d'un combat à la sauvegarde :
 *  - victoire : XP aux 3 marines actifs, butin, renfort éventuel, étoiles,
 *    déblocage de la mission suivante ;
 *  - défaite : rien (on peut retenter la mission).
 * Retourne un rapport lisible par l'interface (et les tests).
 */
export function appliquerRapport(sauvegarde, mission, resultat, idsParticipants) {
    const rapport = {
        victoire: false,
        etoiles: 0,
        xpGagnee: 0,
        xpParMarine: [],
        butin: { armes: [], armures: [] },
        renfort: null,
        deblocageMission: null,
        dejaTerminee: false,
    };
    if (!resultat || !resultat.victoire) return rapport;

    rapport.victoire = true;
    rapport.dejaTerminee = !!sauvegarde.campagne.missions[mission.id];

    const sansPerte = resultat.pertes === 0;
    const rapide = mission.etoilesTours != null && resultat.tours <= mission.etoilesTours;
    rapport.etoiles = 1 + (sansPerte ? 1 : 0) + (rapide ? 1 : 0);

    const multiplicateur = 1 + (sansPerte ? 0.2 : 0) + (rapide ? 0.1 : 0);
    rapport.xpGagnee = Math.round(mission.xp * multiplicateur);

    // Seuls les héros qui ont participé à la mission gagnent de l'XP.
    const disponibles = [...sauvegarde.escouade, ...sauvegarde.roster];
    const participants = Array.isArray(idsParticipants) && idsParticipants.length
        ? disponibles.filter(m => idsParticipants.includes(m.id))
        : sauvegarde.escouade;
    for (const marine of participants) {
        const gain = ajouterXP(marine, rapport.xpGagnee);
        rapport.xpParMarine.push({
            id: marine.id,
            nom: marine.nom,
            xp: rapport.xpGagnee,
            niveauxGagnes: gain.niveauxGagnes,
            pointsGagnes: gain.pointsGagnes,
        });
    }

    rapport.butin = ajouterButin(sauvegarde, mission.butin);

    // Renfort : un seul exemplaire par mission, au niveau du héros le plus bas.
    const renfort = mission.renfort;
    if (renfort && !sauvegarde.roster.some(m => m.id === renfort.id)) {
        const niveauMin = Math.max(1, Math.min(...disponibles.map(m => m.niveau), NIVEAU_MAX));
        const nouveau = creerMarine({
            id: renfort.id,
            nom: renfort.nom,
            classe: renfort.classe,
            arme: renfort.arme,
            capacite: renfort.capacite,
        });
        nouveau.niveau = niveauMin;
        nouveau.points = (niveauMin - 1) * POINTS_PAR_NIVEAU;
        sauvegarde.roster.push(nouveau);
        rapport.renfort = nouveau;
    }

    const ancien = sauvegarde.campagne.missions[mission.id];
    sauvegarde.campagne.missions[mission.id] = {
        terminee: true,
        etoiles: Math.max(ancien ? ancien.etoiles || 0 : 0, rapport.etoiles),
        tours: ancien && ancien.tours != null ? Math.min(ancien.tours, resultat.tours) : resultat.tours,
    };

    if (mission.id === sauvegarde.campagne.missionActuelle) {
        if (mission.id < NB_MISSIONS) {
            sauvegarde.campagne.missionActuelle = mission.id + 1;
            rapport.deblocageMission = mission.id + 1;
        } else {
            sauvegarde.campagne.terminee = true;
        }
    }
    return rapport;
}

/** Échange un marine actif avec un marine du roster (avant une mission). */
export function echangerMarine(sauvegarde, indexActif, idRoster) {
    if (indexActif < 0 || indexActif >= sauvegarde.escouade.length) return false;
    const i = sauvegarde.roster.findIndex(m => m.id === idRoster);
    if (i < 0) return false;
    const sortant = sauvegarde.escouade[indexActif];
    sauvegarde.escouade[indexActif] = sauvegarde.roster[i];
    sauvegarde.roster[i] = sortant;
    return true;
}

// ---------------------------------------------------------------------------
// Choix des héros qui participent à une mission
// ---------------------------------------------------------------------------

/** Tous les héros possédés : escouade active + réserve. */
export function herosDisponibles(sauvegarde) {
    return [...sauvegarde.escouade, ...sauvegarde.roster];
}

/** Nombre de héros qui peuvent participer à une mission (3 par défaut). */
export function participantsMission(mission) {
    return (mission && mission.participants) || 3;
}

/** Sélection par défaut : les `participants` premiers héros disponibles. */
export function selectionParDefaut(sauvegarde, participants) {
    return herosDisponibles(sauvegarde).slice(0, participants).map(m => m.id);
}

/** La sélection est-elle valide pour cette mission ? */
export function validerSelection(sauvegarde, ids, participants) {
    if (!Array.isArray(ids) || ids.length !== participants) return false;
    if (new Set(ids).size !== ids.length) return false;
    const dispo = new Set(herosDisponibles(sauvegarde).map(m => m.id));
    return ids.every(id => dispo.has(id));
}

// ---------------------------------------------------------------------------
// Sauvegarde / chargement (localStorage, ou n'importe quel objet compatible)
// ---------------------------------------------------------------------------

/** Sauvegarde la partie dans un emplacement (1 à 3). */
export function sauvegarder(store, slot, sauvegarde) {
    const cle = CLES_SAUVEGARDE[slot - 1];
    if (!store || !cle) return false;
    sauvegarde.modifiee = Date.now();
    try {
        store.setItem(cle, JSON.stringify(sauvegarde));
        return true;
    } catch (e) {
        return false;
    }
}

/** Recharge une partie depuis un emplacement (ou null). */
export function charger(store, slot) {
    const cle = CLES_SAUVEGARDE[slot - 1];
    if (!store || !cle) return null;
    try {
        const brut = store.getItem(cle);
        if (!brut) return null;
        const data = JSON.parse(brut);
        if (!data || data.version !== VERSION_SAUVEGARDE) return null;
        if (!Array.isArray(data.escouade) || data.escouade.length === 0) return null;
        return data;
    } catch (e) {
        return null;
    }
}

/** Supprime une sauvegarde. */
export function supprimer(store, slot) {
    const cle = CLES_SAUVEGARDE[slot - 1];
    if (!store || !cle) return false;
    try {
        store.removeItem(cle);
        return true;
    } catch (e) {
        return false;
    }
}

/** Résumé des 3 emplacements (pour l'écran d'accueil). */
export function listerSauvegardes(store) {
    const liste = [];
    for (let slot = 1; slot <= CLES_SAUVEGARDE.length; slot++) {
        const s = charger(store, slot);
        if (!s) {
            liste.push({ slot, existe: false });
            continue;
        }
        const missions = Object.values(s.campagne.missions || {});
        liste.push({
            slot,
            existe: true,
            joueur: s.joueur,
            missionActuelle: s.campagne.missionActuelle,
            terminee: s.campagne.terminee === true,
            modifiee: s.modifiee,
            escouade: s.escouade.map(m => ({ nom: m.nom, niveau: m.niveau })),
            etoiles: missions.reduce((total, m) => total + (m.etoiles || 0), 0),
            nbTerminees: missions.filter(m => m.terminee).length,
        });
    }
    return liste;
}
