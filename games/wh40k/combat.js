// ---------------------------------------------------------------------------
// combat.js — RÈGLES DE COMBAT : tour par tour, déplacement, attaques,
// capacités, effets, objectifs et fin de partie.
// Aucun accès au DOM : testable seul avec Node.
// ---------------------------------------------------------------------------
import {
    ARMES, CAPACITES, ENNEMIS,
    PV_PAR_BLESSURE_MIN, PV_PAR_BLESSURE_MAX,
} from './donnees.js';
import { statsMarine } from './progression.js';
import {
    cle, distance, voisins, dansCarte, porteeDeplacement, cheminVers,
    casesDansRayon, offsetVersAxial,
} from './hex.js';

// ---------------------------------------------------------------------------
// Création d'une partie
// ---------------------------------------------------------------------------

/** Crée l'unité de combat d'un marine (ses stats viennent de progression.js). */
export function creerUniteJoueur(marine, stats, position, index) {
    const armeBase = ARMES[marine.arme] || ARMES.bolter;
    const arme = {
        nom: armeBase.nom,
        type: armeBase.type,
        porteeMin: armeBase.porteeMin,
        porteeMax: armeBase.porteeMax + (stats.porteeBonus || 0),
        degats: armeBase.degats,
        perceArmure: (armeBase.perceArmure || 0) + (stats.perceBonus || 0),
        surchauffe: armeBase.surchauffe || 0,
    };
    const capBase = marine.capacite ? CAPACITES[marine.capacite] : null;
    return {
        id: marine.id || ('marine_' + index),
        equipe: 'joueur',
        marine,
        nom: marine.nom,
        classe: marine.classe,
        estMarine: true,
        numero: index + 1,
        q: position.q,
        r: position.r,
        pv: stats.pvMax,
        pvMax: stats.pvMax,
        blessures: stats.blessures,
        pvParBlessure: stats.pvParBlessure,
        armure: stats.armure,
        sauvegarde: stats.sauvegarde,
        endurance: stats.endurance,
        force: stats.force,
        deplacement: stats.deplacement,
        bonusMelee: stats.bonusMelee,
        bonusDistance: stats.bonusDistance,
        chanceCritique: stats.chanceCritique,
        multiplicateurCritique: stats.multiplicateurCritique,
        puissanceCapacite: stats.puissanceCapacite,
        arme,
        capacite: capBase ? {
            id: marine.capacite,
            nom: capBase.nom,
            description: capBase.description,
            recharge: Math.max(1, capBase.recharge - (stats.rechargeBonus || 0)),
            rechargeRestante: 0,
            cible: capBase.cible,
            portee: capBase.portee,
            rayon: capBase.rayon || 0,
            effet: capBase.effet,
        } : null,
        effets: [],
        aJoue: { deplacement: false, action: false },
        regeneration: 0,
    };
}

/** Crée l'unité de combat d'un ennemi (type = clé de ENNEMIS). */
export function creerUniteEnnemi(type, position, index) {
    const def = ENNEMIS[type];
    const pvParBlessure = PV_PAR_BLESSURE_MIN
        + Math.floor(Math.random() * (PV_PAR_BLESSURE_MAX - PV_PAR_BLESSURE_MIN + 1));
    const blessures = def.pv;
    const pvMax = blessures * pvParBlessure;
    return {
        id: 'ennemi_' + type + '_' + index,
        equipe: 'ennemi',
        type,
        nom: def.nom,
        estMarine: false,
        q: position.q,
        r: position.r,
        pv: pvMax,
        pvMax,
        blessures,
        pvParBlessure,
        armure: def.armure,
        sauvegarde: def.sauvegarde,
        endurance: def.endurance,
        force: def.force,
        deplacement: def.deplacement,
        bonusMelee: 0,
        bonusDistance: 0,
        chanceCritique: 10,
        multiplicateurCritique: 1.5,
        puissanceCapacite: 0,
        arme: {
            nom: def.arme.nom, type: def.arme.type,
            porteeMin: def.arme.porteeMin, porteeMax: def.arme.porteeMax,
            degats: def.arme.degats, perceArmure: def.arme.perceArmure || 0, surchauffe: 0,
        },
        capacite: null,
        effets: [],
        aJoue: { deplacement: false, action: false },
        regeneration: def.regeneration || 0,
    };
}

/**
 * Crée une partie à partir d'une mission (donnees.js) et des marines qui y
 * participent. `positions` (optionnel) donne la case axiale { q, r } de chaque
 * marine ; sinon on utilise les cases de déploiement de la mission.
 */
export function creerPartie(mission, marines, positions) {
    const carte = { largeur: mission.carte.largeur, hauteur: mission.carte.hauteur };
    const obstacles = new Set();
    for (const [col, ligne] of mission.obstacles || []) {
        const a = offsetVersAxial(col, ligne);
        obstacles.add(cle(a.q, a.r));
    }
    const unites = [];
    marines.forEach((marine, i) => {
        let pos;
        if (positions && positions[i]) {
            const p = positions[i];
            pos = (p.q != null && p.r != null) ? { q: p.q, r: p.r } : offsetVersAxial(p[0], p[1]);
        } else if (mission.deploiement && mission.deploiement[i]) {
            const [col, ligne] = mission.deploiement[i];
            pos = offsetVersAxial(col, ligne);
        } else {
            pos = { q: -100 - i, r: -100 - i }; // en réserve (hors carte)
        }
        unites.push(creerUniteJoueur(marine, statsMarine(marine), pos, i));
    });
    let compteur = 0;
    for (const e of mission.ennemis || []) {
        const pos = offsetVersAxial(e.pos[0], e.pos[1]);
        unites.push(creerUniteEnnemi(e.type, pos, compteur++));
    }
    const vagues = (mission.vagues || []).map(v => ({
        tour: v.tour,
        faite: false,
        ennemis: v.ennemis.map(e => ({ type: e.type, pos: offsetVersAxial(e.pos[0], e.pos[1]) })),
    }));
    const partie = {
        mission,
        carte,
        obstacles,
        unites,
        vagues,
        objectif: mission.objectif,
        tour: 1,
        phase: 'joueur',
        evenements: [],
        resultat: null,
        compteurEnnemis: compteur,
        effectifJoueur: marines.length,
    };
    partie.evenements.push({ type: 'tour', tour: 1, phase: 'joueur' });
    return partie;
}

// ---------------------------------------------------------------------------
// Déploiement : les héros choisissent leur case dans la zone autorisée
// ---------------------------------------------------------------------------

/** Crée une partie en phase de déploiement (héros en réserve, hors carte). */
export function creerPartieDeploiement(mission, marines) {
    const positions = marines.map((m, i) => ({ q: -100 - i, r: -100 - i }));
    const partie = creerPartie(mission, marines, positions);
    partie.phase = 'deploiement';
    partie.tour = 1;
    partie.evenements = [];
    return partie;
}

/** Cases (axiales) de la zone de déploiement de la mission. */
export function casesDeploiement(partie) {
    const cases = [];
    for (const [col, ligne] of partie.mission.deploiement || []) {
        const a = offsetVersAxial(col, ligne);
        if (!dansCarte(partie.carte, a.q, a.r)) continue;
        if (partie.obstacles.has(cle(a.q, a.r))) continue;
        cases.push(a);
    }
    return cases;
}

/** L'unité est-elle sur le plateau (et pas en réserve) ? */
export function estPlacee(partie, unite) {
    return !!unite && dansCarte(partie.carte, unite.q, unite.r);
}

/** Place un héros sur une case de la zone de déploiement. */
export function placerAuDeploiement(partie, unite, q, r) {
    if (!partie || partie.phase !== 'deploiement') return { ok: false, raison: 'pas en déploiement' };
    if (!unite || unite.equipe !== 'joueur' || unite.pv <= 0) return { ok: false, raison: 'unité invalide' };
    if (!dansCarte(partie.carte, q, r)) return { ok: false, raison: 'hors carte' };
    if (partie.obstacles.has(cle(q, r))) return { ok: false, raison: 'obstacle' };
    const autorisee = casesDeploiement(partie).some(c => c.q === q && c.r === r);
    if (!autorisee) return { ok: false, raison: 'hors zone de déploiement' };
    const occupee = uniteEn(partie, q, r);
    if (occupee && occupee !== unite) return { ok: false, raison: 'case occupée' };
    unite.q = q;
    unite.r = r;
    return { ok: true };
}

/** Retire tous les héros du plateau (retour en réserve) — bouton « Effacer ». */
export function effacerDeploiement(partie) {
    if (!partie || partie.phase !== 'deploiement') return { ok: false, raison: 'pas en déploiement' };
    unitesDe(partie, 'joueur').forEach((u, i) => {
        u.q = -100 - i;
        u.r = -100 - i;
    });
    return { ok: true };
}

/** Tous les héros de l'équipe sont-ils placés sur le plateau ? */
export function deploiementComplet(partie) {
    const joueurs = unitesDe(partie, 'joueur');
    return joueurs.length > 0 && joueurs.every(u => estPlacee(partie, u));
}

/** Termine le déploiement et lance le tour 1 du combat. */
export function commencerCombat(partie) {
    if (!partie || partie.phase !== 'deploiement') return { ok: false, raison: 'pas en déploiement' };
    if (!deploiementComplet(partie)) return { ok: false, raison: 'déploiement incomplet' };
    partie.phase = 'joueur';
    partie.tour = 1;
    partie.evenements.push({ type: 'tour', tour: 1, phase: 'joueur' });
    return { ok: true };
}

// ---------------------------------------------------------------------------
// Requêtes sur la partie
// ---------------------------------------------------------------------------

/** Unités vivantes d'une équipe ('joueur' ou 'ennemi'). */
export function unitesDe(partie, equipe) {
    return partie.unites.filter(u => u.pv > 0 && u.equipe === equipe);
}

/** Unité vivante sur une case, ou null. */
export function uniteEn(partie, q, r) {
    return partie.unites.find(u => u.pv > 0 && u.q === q && u.r === r) || null;
}

/** Ensemble des clés de cases occupées par une unité vivante. */
export function casesOccupees(partie) {
    const occupees = new Set();
    for (const u of partie.unites) {
        if (u.pv > 0) occupees.add(cle(u.q, u.r));
    }
    return occupees;
}

/** Cases atteignables par une unité (BFS : obstacles et unités bloquent). */
export function porteeUnite(partie, unite) {
    return porteeDeplacement(unite, unite.deplacement, {
        carte: partie.carte,
        obstacles: partie.obstacles,
        occupees: casesOccupees(partie),
    });
}

/** Ennemis à portée d'arme depuis une position donnée (ou depuis l'unité). */
export function ennemisAPortee(partie, unite, depuis) {
    const pos = depuis || unite;
    const equipeCible = unite.equipe === 'joueur' ? 'ennemi' : 'joueur';
    return unitesDe(partie, equipeCible).filter(c => {
        const d = distance(pos, c);
        return d >= unite.arme.porteeMin && d <= unite.arme.porteeMax;
    });
}

/** Déplace une unité (une seule fois par tour). */
export function deplacerUnite(partie, unite, q, r) {
    if (partie.resultat) return { ok: false, raison: 'partie terminée' };
    if (partie.phase === 'deploiement') return { ok: false, raison: 'hors combat' };
    if (unite.pv <= 0) return { ok: false, raison: 'unité morte' };
    if (unite.aJoue.deplacement) return { ok: false, raison: 'déplacement déjà utilisé' };
    if (unite.q === q && unite.r === r) return { ok: false, raison: 'déjà sur place' };
    if (!dansCarte(partie.carte, q, r)) return { ok: false, raison: 'hors carte' };
    if (partie.obstacles.has(cle(q, r))) return { ok: false, raison: 'obstacle' };
    if (uniteEn(partie, q, r)) return { ok: false, raison: 'case occupée' };
    const portee = porteeUnite(partie, unite);
    const cible = cle(q, r);
    if (!portee.has(cible)) return { ok: false, raison: 'trop loin' };
    const chemin = cheminVers(portee, cible);
    unite.q = q;
    unite.r = r;
    unite.aJoue.deplacement = true;
    partie.evenements.push({ type: 'deplacement', unite, chemin });
    return { ok: true, chemin };
}

// ---------------------------------------------------------------------------
// Dégâts et attaques
// ---------------------------------------------------------------------------

/**
 * Calcule les dégâts d'une attaque :
 *   dégâts = max(1, dégâtsArme + bonus carac + bonus effets − armure restante)
 * puis réduction éventuelle (bouclier : −50 %).
 */
export function detailsDegatsAttaque(partie, attaquant, cible, options) {
    const o = options || {};
    const arme = attaquant.arme;
    const multiplicateur = o.multiplicateur != null ? o.multiplicateur : 1;
    let base = arme.degats + (arme.type === 'melee' ? (attaquant.bonusMelee || 0) : (attaquant.bonusDistance || 0));
    for (const e of attaquant.effets) {
        if (e.bonusDegats) base += e.bonusDegats;
    }
    base = Math.round(base * multiplicateur);

    let armure = cible.armure;
    for (const e of cible.effets) {
        if (e.bonusArmure) armure += e.bonusArmure;
    }
    if (o.ignoreArmure) {
        armure = 0;
    } else {
        armure = Math.max(0, armure - (arme.perceArmure || 0) - (o.perceBonus || 0));
    }

    let degats = Math.max(1, base - armure);
    for (const e of cible.effets) {
        if (e.reduction) degats = Math.max(1, Math.ceil(degats * (1 - e.reduction)));
    }
    const pvParBlessure = cible.pvParBlessure || 125;
    let pv = degats * pvParBlessure;
    let critique = false;
    if (o.aleatoire) {
        const rng = o.rng || partie?.rng || Math.random;
        const chanceCritique = attaquant.chanceCritique ?? 10;
        critique = rng() * 100 < chanceCritique;
        let facteur = 0.85 + rng() * 0.30;
        if (critique) facteur *= attaquant.multiplicateurCritique || 1.5;
        pv = Math.max(10, Math.round(pv * facteur / 10) * 10);
    }
    return { degats: pv, critique };
}

/** Compatibilité : renvoie uniquement les dégâts calculés. */
export function degatsAttaque(partie, attaquant, cible, options) {
    return detailsDegatsAttaque(partie, attaquant, cible, options).degats;
}

/** Applique des dégâts à une cible (PV jamais négatifs) et trace un événement. */
export function appliquerDegats(partie, cible, degats, critique) {
    const avant = cible.pv;
    cible.pv = Math.max(0, cible.pv - degats);
    const mort = cible.pv === 0;
    const evt = { type: 'degats', cible, valeur: avant - cible.pv, q: cible.q, r: cible.r, mort, critique: !!critique };
    partie.evenements.push(evt);
    if (mort) partie.evenements.push({ type: 'mort', unite: cible, q: cible.q, r: cible.r });
    // Toute mort peut mettre fin à la partie (victoire ou défaite).
    verifierFin(partie);
    return evt;
}

/** Attaque normale (ou attaque de capacité) d'une unité contre une autre. */
export function attaquer(partie, attaquant, cible, options) {
    const o = options || {};
    if (partie.resultat) return { ok: false, raison: 'partie terminée' };
    if (partie.phase === 'deploiement') return { ok: false, raison: 'hors combat' };
    if (attaquant.pv <= 0) return { ok: false, raison: 'unité morte' };
    if (!cible || cible.pv <= 0) return { ok: false, raison: 'cible invalide' };
    if (attaquant.equipe === cible.equipe) return { ok: false, raison: 'allié' };
    if (!o.capacite && attaquant.aJoue.action) return { ok: false, raison: 'action déjà utilisée' };
    const d = distance(attaquant, cible);
    if (d < attaquant.arme.porteeMin || d > attaquant.arme.porteeMax) {
        return { ok: false, raison: 'hors de portée' };
    }
    const attaque = detailsDegatsAttaque(partie, attaquant, cible, {
        ...o,
        aleatoire: o.aleatoire !== false,
    });
    const degats = attaque.degats;
    partie.evenements.push({
        type: 'tir',
        de: { q: attaquant.q, r: attaquant.r },
        vers: { q: cible.q, r: cible.r },
        equipe: attaquant.equipe,
        critique: attaque.critique,
    });
    appliquerDegats(partie, cible, degats, attaque.critique);
    if (attaquant.arme.surchauffe && attaquant.pv > 1) {
        const perte = Math.min(attaquant.arme.surchauffe, attaquant.pv - 1);
        attaquant.pv -= perte;
        partie.evenements.push({
            type: 'degats', cible: attaquant, valeur: perte,
            q: attaquant.q, r: attaquant.r, mort: false, surchauffe: true,
        });
    }
    if (!o.capacite) attaquant.aJoue.action = true;
    verifierFin(partie);
    return { ok: true, degats, mort: cible.pv === 0, critique: attaque.critique };
}

// ---------------------------------------------------------------------------
// Capacités (pouvoirs spéciaux)
// ---------------------------------------------------------------------------

/** Ajoute (ou remplace) un effet temporaire sur une unité. */
function ajouterEffet(unite, effet, partie) {
    unite.effets = unite.effets.filter(e => e.id !== effet.id);
    unite.effets.push(effet);
    partie.evenements.push({ type: 'effet', cible: unite, nom: effet.nom, q: unite.q, r: unite.r });
}

/** La capacité de l'unité est-elle utilisable maintenant ? */
export function capaciteUtilisable(partie, unite) {
    if (!unite.capacite) return { ok: false, raison: 'aucune capacité' };
    if (partie.resultat) return { ok: false, raison: 'partie terminée' };
    if (partie.phase === 'deploiement') return { ok: false, raison: 'hors combat' };
    if (unite.pv <= 0) return { ok: false, raison: 'unité morte' };
    if (unite.aJoue.action) return { ok: false, raison: 'action déjà utilisée' };
    if (unite.capacite.rechargeRestante > 0) return { ok: false, raison: 'en recharge' };
    if (unite.capacite.effet.type === 'charge' && unite.aJoue.deplacement) {
        return { ok: false, raison: 'déplacement déjà utilisé' };
    }
    return { ok: true };
}

/** Cases d'où l'unité peut terminer sa charge (adjacentes à la cible). */
export function casesCharge(partie, lanceur, cible, distanceCharge) {
    const portee = porteeDeplacement(lanceur, distanceCharge, {
        carte: partie.carte,
        obstacles: partie.obstacles,
        occupees: casesOccupees(partie),
    });
    const candidates = [];
    for (const v of voisins(cible.q, cible.r)) {
        const k = cle(v.q, v.r);
        if (v.q === lanceur.q && v.r === lanceur.r) continue;
        if (!portee.has(k)) continue;
        candidates.push({ q: v.q, r: v.r, cout: portee.get(k).cout, portee });
    }
    candidates.sort((a, b) => a.cout - b.cout);
    return candidates;
}

/** Cibles (unités ou cases) valides pour la capacité équipée. */
export function ciblesCapacite(partie, lanceur) {
    const cap = lanceur.capacite;
    if (!cap) return [];
    const effet = cap.effet;
    if (effet.type === 'attaque') return ennemisAPortee(partie, lanceur);
    if (effet.type === 'charge') {
        if (lanceur.aJoue.deplacement) return [];
        const equipeCible = lanceur.equipe === 'joueur' ? 'ennemi' : 'joueur';
        return unitesDe(partie, equipeCible).filter(c => {
            const d = distance(lanceur, c);
            return d >= 2 && d <= effet.distance + 1 && casesCharge(partie, lanceur, c, effet.distance).length > 0;
        });
    }
    if (effet.type === 'soin' || effet.type === 'buffDegats' || effet.type === 'buffArmure') {
        return unitesDe(partie, lanceur.equipe).filter(u => distance(lanceur, u) <= cap.portee);
    }
    if (effet.type === 'buffBouclier' || effet.type === 'buffDegatsZone') return [lanceur];
    if (effet.type === 'zone') {
        return casesDansRayon(lanceur, cap.portee, { carte: partie.carte });
    }
    return [];
}

function finCapacite(lanceur) {
    lanceur.aJoue.action = true;
    if (lanceur.capacite) lanceur.capacite.rechargeRestante = lanceur.capacite.recharge + 1;
}

/**
 * Utilise la capacité équipée sur une cible :
 *  - une unité pour attaque / charge / soin / buffs,
 *  - une case { q, r } pour la zone.
 */
export function utiliserCapacite(partie, lanceur, cible) {
    const dispo = capaciteUtilisable(partie, lanceur);
    if (!dispo.ok) return dispo;
    const cap = lanceur.capacite;
    const effet = cap.effet;
    const puissance = lanceur.puissanceCapacite || 0;

    if (effet.type === 'attaque' || effet.type === 'charge') {
        if (!cible || cible.pv <= 0 || cible.equipe === lanceur.equipe) return { ok: false, raison: 'cible invalide' };
        if (effet.type === 'charge') {
            const candidates = casesCharge(partie, lanceur, cible, effet.distance);
            if (!candidates.length) return { ok: false, raison: 'aucune case pour charger' };
            const arr = candidates[0];
            const chemin = cheminVers(arr.portee, cle(arr.q, arr.r));
            lanceur.q = arr.q;
            lanceur.r = arr.r;
            lanceur.aJoue.deplacement = true;
            partie.evenements.push({ type: 'deplacement', unite: lanceur, chemin });
        }
        const res = attaquer(partie, lanceur, cible, {
            multiplicateur: effet.multiplicateur,
            ignoreArmure: effet.ignoreArmure === true,
            capacite: true,
        });
        if (!res.ok) return res;
        finCapacite(lanceur);
        return { ok: true, degats: res.degats, mort: res.mort };
    }

    if (effet.type === 'soin') {
        if (!cible || cible.pv <= 0 || cible.equipe !== lanceur.equipe) return { ok: false, raison: 'cible invalide' };
        if (distance(lanceur, cible) > cap.portee) return { ok: false, raison: 'hors de portée' };
        const soin = Math.min(cible.pvMax - cible.pv, effet.valeur + puissance * 10);
        cible.pv += soin;
        partie.evenements.push({ type: 'soin', cible, valeur: soin, q: cible.q, r: cible.r });
        finCapacite(lanceur);
        return { ok: true, soin };
    }

    if (effet.type === 'buffDegats' || effet.type === 'buffArmure') {
        if (!cible || cible.pv <= 0 || cible.equipe !== lanceur.equipe) return { ok: false, raison: 'cible invalide' };
        if (distance(lanceur, cible) > cap.portee) return { ok: false, raison: 'hors de portée' };
        if (effet.type === 'buffDegats') {
            ajouterEffet(cible, { id: 'bonusDegats', nom: cap.nom, bonusDegats: effet.valeur, toursRestants: effet.duree }, partie);
        } else {
            ajouterEffet(cible, { id: 'bonusArmure', nom: cap.nom, bonusArmure: effet.valeur, toursRestants: effet.duree }, partie);
        }
        finCapacite(lanceur);
        return { ok: true };
    }

    if (effet.type === 'buffBouclier') {
        ajouterEffet(lanceur, { id: 'bouclier', nom: cap.nom, reduction: effet.reduction, toursRestants: effet.duree }, partie);
        finCapacite(lanceur);
        return { ok: true };
    }

    if (effet.type === 'buffDegatsZone') {
        const allies = unitesDe(partie, lanceur.equipe).filter(u => distance(lanceur, u) <= effet.rayon);
        for (const a of allies) {
            ajouterEffet(a, { id: 'bonusDegats', nom: cap.nom, bonusDegats: effet.valeur, toursRestants: effet.duree }, partie);
        }
        finCapacite(lanceur);
        return { ok: true, cibles: allies };
    }

    if (effet.type === 'zone') {
        if (!cible || cible.q == null) return { ok: false, raison: 'case invalide' };
        if (distance(lanceur, cible) > cap.portee) return { ok: false, raison: 'hors de portée' };
        const equipeCible = lanceur.equipe === 'joueur' ? 'ennemi' : 'joueur';
        const rayon = cap.rayon || 1;
        const touches = unitesDe(partie, equipeCible).filter(u => distance(cible, u) <= rayon);
        const base = effet.degats + puissance;
        partie.evenements.push({ type: 'zone', q: cible.q, r: cible.r, rayon });
        for (const t of touches) {
            let armure = t.armure;
            for (const e of t.effets) {
                if (e.bonusArmure) armure += e.bonusArmure;
            }
            let degats = Math.max(1, base - armure);
            for (const e of t.effets) {
                if (e.reduction) degats = Math.max(1, Math.ceil(degats * (1 - e.reduction)));
            }
            degats *= t.pvParBlessure || 125;
            const rng = partie.rng || Math.random;
            const facteur = 0.85 + rng() * 0.30;
            degats = Math.max(10, Math.round(degats * facteur / 10) * 10);
            appliquerDegats(partie, t, degats);
        }
        finCapacite(lanceur);
        verifierFin(partie);
        return { ok: true, touches };
    }

    return { ok: false, raison: 'effet inconnu' };
}

// ---------------------------------------------------------------------------
// Tours, vagues et fin de partie
// ---------------------------------------------------------------------------

function trouverCaseLibre(partie, pos) {
    const occupees = casesOccupees(partie);
    const libre = p => dansCarte(partie.carte, p.q, p.r)
        && !partie.obstacles.has(cle(p.q, p.r))
        && !occupees.has(cle(p.q, p.r));
    if (libre(pos)) return pos;
    for (let rayon = 1; rayon <= 6; rayon++) {
        for (const c of casesDansRayon(pos, rayon, { carte: partie.carte, obstacles: partie.obstacles })) {
            if (libre(c)) return c;
        }
    }
    return null;
}

/** Fait apparaître les vagues prévues pour le tour courant. */
function faireApparaitreVagues(partie) {
    for (const vague of partie.vagues) {
        if (vague.faite || vague.tour !== partie.tour) continue;
        vague.faite = true;
        let nombre = 0;
        for (const e of vague.ennemis) {
            const pos = trouverCaseLibre(partie, e.pos);
            if (!pos) continue;
            partie.unites.push(creerUniteEnnemi(e.type, pos, partie.compteurEnnemis++));
            nombre++;
        }
        if (nombre) partie.evenements.push({ type: 'vague', nombre, tour: partie.tour });
    }
}

/**
 * Début de phase pour une équipe : tout le monde peut rejouer, les recharges
 * avancent d'un tour, les régénérations s'appliquent, les vagues arrivent.
 */
export function preparerPhase(partie, equipe) {
    for (const u of unitesDe(partie, equipe)) {
        u.aJoue = { deplacement: false, action: false };
        if (u.capacite && u.capacite.rechargeRestante > 0) u.capacite.rechargeRestante--;
        if (u.regeneration > 0 && u.pv < u.pvMax) {
            const soin = Math.min(u.pvMax - u.pv, u.regeneration);
            u.pv += soin;
            partie.evenements.push({ type: 'soin', cible: u, valeur: soin, q: u.q, r: u.r, regeneration: true });
        }
    }
    if (equipe === 'ennemi') faireApparaitreVagues(partie);
}

/** Fin de la phase du joueur : on passe à la phase ennemie (l'IA joue ensuite). */
export function finDeTourJoueur(partie) {
    if (partie.resultat) return { ok: false, raison: 'partie terminée' };
    if (partie.phase !== 'joueur') return { ok: false, raison: 'ce n\'est pas le tour du joueur' };
    partie.phase = 'ennemi';
    partie.evenements.push({ type: 'tour', tour: partie.tour, phase: 'ennemi' });
    preparerPhase(partie, 'ennemi');
    verifierFin(partie);
    return { ok: true, phase: partie.phase };
}

/** Fin de la phase ennemie : fin de la manche, retour au joueur (ou fin). */
export function finDeTourEnnemi(partie) {
    if (partie.resultat) return { ok: false, raison: 'partie terminée' };
    if (partie.phase !== 'ennemi') return { ok: false, raison: 'ce n\'est pas le tour de l\'ennemi' };
    // Les effets temporaires durent jusqu'à la fin de la manche.
    for (const u of partie.unites) {
        if (u.pv <= 0) continue;
        u.effets = u.effets.filter(e => {
            e.toursRestants--;
            if (e.toursRestants > 0) return true;
            partie.evenements.push({ type: 'finEffet', cible: u, nom: e.nom });
            return false;
        });
    }
    // Survie : la victoire n'est acquise qu'après la phase ennemie du dernier tour.
    if (partie.objectif.type === 'survivre' && partie.tour >= partie.objectif.tours) {
        finDePartie(partie, true, 'position tenue');
        return { ok: true, fin: true };
    }
    verifierFin(partie);
    if (partie.resultat) return { ok: true, fin: true };
    partie.tour++;
    partie.phase = 'joueur';
    partie.evenements.push({ type: 'tour', tour: partie.tour, phase: 'joueur' });
    preparerPhase(partie, 'joueur');
    verifierFin(partie);
    return { ok: true, tour: partie.tour, phase: partie.phase };
}

/** Vérifie les conditions de victoire / défaite. Retourne le résultat ou null. */
export function verifierFin(partie) {
    if (partie.resultat) return partie.resultat;
    if (partie.phase === 'deploiement') return null;
    const joueurs = unitesDe(partie, 'joueur').length;
    const ennemis = unitesDe(partie, 'ennemi').length;
    if (joueurs === 0) return finDePartie(partie, false, 'escouade éliminée');
    if (partie.objectif.type === 'eliminer' && ennemis === 0) return finDePartie(partie, true);
    return null;
}

function finDePartie(partie, victoire, raison) {
    partie.resultat = {
        victoire,
        tours: partie.tour,
        pertes: partie.effectifJoueur - unitesDe(partie, 'joueur').length,
        raison: raison || (victoire ? 'victoire' : 'défaite'),
    };
    partie.evenements.push({ type: 'fin', victoire });
    return partie.resultat;
}

/** Texte de l'objectif affiché dans le HUD. */
export function texteObjectif(partie) {
    if (partie.phase === 'deploiement') {
        const joueurs = unitesDe(partie, 'joueur');
        const places = joueurs.filter(u => estPlacee(partie, u)).length;
        return 'Déploiement : ' + places + '/' + joueurs.length + ' héros placés';
    }
    if (partie.objectif.type === 'survivre') {
        const tour = Math.min(partie.tour, partie.objectif.tours);
        return 'Tenir ' + partie.objectif.tours + ' tours (tour ' + tour + '/' + partie.objectif.tours + ')';
    }
    const restants = unitesDe(partie, 'ennemi').length;
    return 'Éliminer les ennemis (' + restants + ' restant' + (restants > 1 ? 's' : '') + ')';
}
