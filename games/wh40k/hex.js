// ---------------------------------------------------------------------------
// hex.js — grille hexagonale.
// La logique travaille en coordonnées AXIALES « q, r » ; les cartes sont
// décrites en OFFSET « col, ligne » (lignes impaires décalées : odd-r).
// Aucune dépendance : testable seule avec Node.
// ---------------------------------------------------------------------------

/** Les 6 directions d'un hexagone en coordonnées axiales. */
export const DIRECTIONS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** Clé texte d'une case (pour les Set / Map). */
export function cle(q, r) { return q + ',' + r; }

/** Convertit une case « offset » (colonne, ligne) en axial. */
export function offsetVersAxial(col, ligne) {
    return { q: col - ((ligne - (ligne & 1)) / 2), r: ligne };
}

/** Convertit une case axiale en « offset » (colonne, ligne). */
export function axialVersOffset(q, r) {
    return { col: q + ((r - (r & 1)) / 2), ligne: r };
}

/** Distance en hexagones entre deux cases. */
export function distance(a, b) {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Les 6 voisins d'une case. */
export function voisins(q, r) {
    return DIRECTIONS.map(([dq, dr]) => ({ q: q + dq, r: r + dr }));
}

/** La case est-elle dans la carte ? (carte = { largeur, hauteur } en offset) */
export function dansCarte(carte, q, r) {
    const { col, ligne } = axialVersOffset(q, r);
    return col >= 0 && ligne >= 0 && col < carte.largeur && ligne < carte.hauteur;
}

/** Centre en pixels d'une case (orientation « pointe en haut »). */
export function versPixel(q, r, taille) {
    const { col, ligne } = axialVersOffset(q, r);
    return {
        x: taille * Math.sqrt(3) * (col + 0.5 * (ligne & 1)),
        y: taille * 1.5 * ligne,
    };
}

/** Case (axiale) la plus proche d'un point en pixels. */
export function depuisPixel(x, y, taille) {
    const ligne = Math.round(y / (1.5 * taille));
    const col = Math.round(x / (Math.sqrt(3) * taille) - 0.5 * (ligne & 1));
    let meilleure = null;
    let meilleureDistance = Infinity;
    for (let dl = -1; dl <= 1; dl++) {
        for (let dc = -1; dc <= 1; dc++) {
            const c = offsetVersAxial(col + dc, ligne + dl);
            const p = versPixel(c.q, c.r, taille);
            const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
            if (d < meilleureDistance) {
                meilleureDistance = d;
                meilleure = c;
            }
        }
    }
    return meilleure;
}

/**
 * Exploration en largeur : toutes les cases atteignables en au plus `portee`
 * pas. On ne traverse ni les obstacles ni les cases occupées.
 * Retourne une Map « q,r » -> { q, r, cout, parent }.
 */
export function porteeDeplacement(depart, portee, options) {
    const opts = options || {};
    const obstacles = opts.obstacles || new Set();
    const occupees = opts.occupees || new Set();
    const vues = new Map();
    const cleDepart = cle(depart.q, depart.r);
    vues.set(cleDepart, { q: depart.q, r: depart.r, cout: 0, parent: null });
    let frontiere = [{ q: depart.q, r: depart.r }];
    for (let pas = 1; pas <= portee; pas++) {
        const suivante = [];
        for (const c of frontiere) {
            for (const v of voisins(c.q, c.r)) {
                const k = cle(v.q, v.r);
                if (vues.has(k)) continue;
                if (opts.carte && !dansCarte(opts.carte, v.q, v.r)) continue;
                if (obstacles.has(k)) continue;
                if (occupees.has(k)) continue;
                vues.set(k, { q: v.q, r: v.r, cout: pas, parent: cle(c.q, c.r) });
                suivante.push(v);
            }
        }
        frontiere = suivante;
        if (!frontiere.length) break;
    }
    return vues;
}

/** Reconstruit le chemin (départ -> case cible) à partir d'une portée BFS. */
export function cheminVers(portee, cibleCle) {
    const chemin = [];
    let k = cibleCle;
    while (k) {
        const n = portee.get(k);
        if (!n) break;
        chemin.unshift({ q: n.q, r: n.r });
        k = n.parent;
    }
    return chemin;
}

/** Toutes les cases dans un rayon autour d'une case (sans les obstacles). */
export function casesDansRayon(centre, rayon, options) {
    const opts = options || {};
    const obstacles = opts.obstacles || new Set();
    const cases = [];
    for (let dq = -rayon; dq <= rayon; dq++) {
        for (let dr = Math.max(-rayon, -dq - rayon); dr <= Math.min(rayon, -dq + rayon); dr++) {
            const q = centre.q + dq;
            const r = centre.r + dr;
            if (opts.carte && !dansCarte(opts.carte, q, r)) continue;
            if (obstacles.has(cle(q, r))) continue;
            cases.push({ q, r });
        }
    }
    return cases;
}
