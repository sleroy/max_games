// ---------------------------------------------------------------------------
// ia.js — INTELLIGENCE ARTIFICIELLE des ennemis (et choix automatiques).
// Chaque ennemi évalue toutes ses cases atteignables et toutes les cibles
// possibles, puis joue le meilleur coup : tuer > blesser > rester à l'abri.
// Déterministe pour une graine donnée (PRNG seedé).
// ---------------------------------------------------------------------------
import { distance } from './hex.js';
import {
    unitesDe, porteeUnite, degatsAttaque, deplacerUnite, attaquer,
} from './combat.js';

/** Générateur pseudo-aléatoire seedé (mulberry32) : même graine = même partie. */
export function prng(graine) {
    let a = graine >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Nombre d'unités du joueur capables de frapper une case au tour suivant. */
function menaceSur(partie, pos) {
    let menace = 0;
    for (const j of unitesDe(partie, 'joueur')) {
        const porteeMax = j.arme.porteeMax + j.deplacement;
        if (distance(pos, j) <= porteeMax) menace++;
    }
    return menace;
}

/**
 * Choisit l'action d'une unité ennemie :
 *  - { type: 'attaque', caseCible, cible } : se déplacer puis tirer/frapper
 *  - { type: 'approche', caseCible, cible } : se rapprocher (aucune cible à portée)
 *  - null : aucune unité joueuse vivante
 */
export function choisirAction(partie, unite, rng) {
    const alea = rng || Math.random;
    const portee = porteeUnite(partie, unite);
    const ciblesJoueurs = unitesDe(partie, 'joueur');
    if (!ciblesJoueurs.length) return null;

    let meilleure = null;
    for (const noeud of portee.values()) {
        if (noeud.cout > unite.deplacement) continue;
        const depuis = { q: noeud.q, r: noeud.r };
        for (const cible of ciblesJoueurs) {
            const d = distance(depuis, cible);
            if (d < unite.arme.porteeMin || d > unite.arme.porteeMax) continue;
            const degats = degatsAttaque(partie, unite, cible, {});
            const tue = degats >= cible.pv;
            const blesse = 1 - cible.pv / cible.pvMax;
            const menace = menaceSur(partie, depuis);
            const score = degats * 2 + (tue ? 100 : 0) + blesse * 20 - menace * 6
                - noeud.cout * 0.1 + alea() * 0.01;
            if (!meilleure || score > meilleure.score) {
                meilleure = {
                    score,
                    type: 'attaque',
                    caseCible: { q: noeud.q, r: noeud.r },
                    cible,
                };
            }
        }
    }
    if (meilleure) return meilleure;

    // Aucune cible à portée : se rapprocher de l'unité joueuse la plus proche.
    let plusProche = ciblesJoueurs[0];
    let distanceMin = distance(unite, plusProche);
    for (const c of ciblesJoueurs) {
        const d = distance(unite, c);
        if (d < distanceMin) {
            distanceMin = d;
            plusProche = c;
        }
    }
    // On vise la distance de tir idéale (portée minimale de l'arme du tireur).
    const porteeIdeale = unite.arme.porteeMin || 1;
    const scoreApproche = (pos) => {
        const d = distance(pos, plusProche);
        return Math.abs(d - porteeIdeale) + d * 0.001;
    };
    let caseCible = { q: unite.q, r: unite.r };
    let meilleurScore = scoreApproche(unite);
    for (const noeud of portee.values()) {
        if (noeud.cout > unite.deplacement) continue;
        const pos = { q: noeud.q, r: noeud.r };
        const score = scoreApproche(pos);
        if (score < meilleurScore) {
            meilleurScore = score;
            caseCible = pos;
        }
    }
    return { type: 'approche', caseCible, cible: plusProche };
}

/** Joue le tour complet de l'équipe ennemie. Retourne la liste des actions. */
export function jouerTourIA(partie, rng) {
    const actions = [];
    if (partie.resultat) return actions;
    for (const unite of unitesDe(partie, 'ennemi')) {
        if (partie.resultat) break;
        if (unite.pv <= 0) continue;
        const action = choisirAction(partie, unite, rng);
        if (!action) continue;
        if (action.caseCible.q !== unite.q || action.caseCible.r !== unite.r) {
            deplacerUnite(partie, unite, action.caseCible.q, action.caseCible.r);
        }
        if (action.type === 'attaque' && action.cible.pv > 0) {
            const d = distance(unite, action.cible);
            if (d >= unite.arme.porteeMin && d <= unite.arme.porteeMax) {
                attaquer(partie, unite, action.cible);
            }
        }
        actions.push(action);
    }
    return actions;
}
