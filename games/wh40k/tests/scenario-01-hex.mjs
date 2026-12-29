// ---------------------------------------------------------------------------
// Scénario 01 — grille hexagonale : distance, voisins, conversions, BFS.
// ---------------------------------------------------------------------------
import * as H from '../hex.js';

export default function scenario(t) {
    const carte = { largeur: 9, hauteur: 6 };

    // --- Distance -----------------------------------------------------------
    t.egal(1, H.distance({ q: 0, r: 0 }, { q: 1, r: 0 }), 'distance 1 (est)');
    t.egal(1, H.distance({ q: 0, r: 0 }, { q: 1, r: -1 }), 'distance 1 (nord-est)');
    t.egal(0, H.distance({ q: 3, r: 2 }, { q: 3, r: 2 }), 'distance nulle');
    t.egal(2, H.distance({ q: 0, r: 0 }, { q: 1, r: 1 }), 'distance 2');
    t.egal(3, H.distance({ q: 0, r: 0 }, { q: 2, r: 1 }), 'distance 3 (mixte)');
    t.egal(H.distance({ q: 0, r: 0 }, { q: 2, r: 1 }), H.distance({ q: 2, r: 1 }, { q: 0, r: 0 }), 'distance symétrique');

    // --- Voisins ------------------------------------------------------------
    const voisins = H.voisins(0, 0);
    t.egal(6, voisins.length, '6 voisins');
    t.vrai(voisins.every(v => H.distance({ q: 0, r: 0 }, v) === 1), 'tous les voisins sont à distance 1');
    t.egal(6, new Set(voisins.map(v => H.cle(v.q, v.r))).size, 'les 6 voisins sont distincts');

    // --- Conversions offset <-> axial ---------------------------------------
    let conversionsOk = true;
    for (let ligne = 0; ligne < carte.hauteur; ligne++) {
        for (let col = 0; col < carte.largeur; col++) {
            const a = H.offsetVersAxial(col, ligne);
            const o = H.axialVersOffset(a.q, a.r);
            if (o.col !== col || o.ligne !== ligne) conversionsOk = false;
        }
    }
    t.vrai(conversionsOk, 'offset <-> axial : aller-retour exact sur toute la carte');

    // --- Carte --------------------------------------------------------------
    const coin = H.offsetVersAxial(0, 0);
    t.vrai(H.dansCarte(carte, coin.q, coin.r), 'la case [0,0] est dans la carte');
    const dehors = H.offsetVersAxial(9, 0);
    t.faux(H.dansCarte(carte, dehors.q, dehors.r), 'la case [9,0] est hors carte');
    const dehors2 = H.offsetVersAxial(0, 6);
    t.faux(H.dansCarte(carte, dehors2.q, dehors2.r), 'la case [0,6] est hors carte');

    // --- Pixels -------------------------------------------------------------
    let pixelsOk = true;
    for (let ligne = 0; ligne < carte.hauteur; ligne++) {
        for (let col = 0; col < carte.largeur; col++) {
            const a = H.offsetVersAxial(col, ligne);
            const p = H.versPixel(a.q, a.r, 40);
            const retour = H.depuisPixel(p.x, p.y, 40);
            if (retour.q !== a.q || retour.r !== a.r) pixelsOk = false;
        }
    }
    t.vrai(pixelsOk, 'pixel <-> hex : aller-retour exact sur toute la carte');
    const centre = H.offsetVersAxial(4, 3);
    const centrePx = H.versPixel(centre.q, centre.r, 40);
    const presque = H.depuisPixel(centrePx.x + 8, centrePx.y - 6, 40);
    t.egal(H.cle(centre.q, centre.r), H.cle(presque.q, presque.r), 'un clic légèrement décalé reste sur la même case');

    // --- Portée de déplacement (BFS) ---------------------------------------
    const depart = H.offsetVersAxial(4, 3);
    const portee2 = H.porteeDeplacement(depart, 2, { carte });
    const rayon2 = H.casesDansRayon(depart, 2, { carte });
    t.egal(rayon2.length, portee2.size, 'portée 2 : autant de cases qu\'un rayon 2 complet');
    t.egal(0, portee2.get(H.cle(depart.q, depart.r)).cout, 'la case de départ coûte 0');
    const voisin = H.offsetVersAxial(5, 3);
    t.egal(1, portee2.get(H.cle(voisin.q, voisin.r)).cout, 'un voisin coûte 1');
    const loin = H.offsetVersAxial(8, 3);
    t.faux(portee2.has(H.cle(loin.q, loin.r)), 'une case à 4 pas n\'est pas atteignable en 2 pas');

    // Obstacle : bloque sa case (et le chemin direct, mais on peut contourner)
    const obstacle = H.offsetVersAxial(5, 3);
    const avecObstacle = H.porteeDeplacement(depart, 2, { carte, obstacles: new Set([H.cle(obstacle.q, obstacle.r)]) });
    t.faux(avecObstacle.has(H.cle(obstacle.q, obstacle.r)), 'un obstacle n\'est jamais atteignable');
    t.vrai(avecObstacle.size < portee2.size, 'l\'obstacle réduit les cases atteignables');

    // Unité : une case occupée n'est pas atteignable
    const occupee = H.offsetVersAxial(4, 2);
    const avecUnite = H.porteeDeplacement(depart, 2, { carte, occupees: new Set([H.cle(occupee.q, occupee.r)]) });
    t.faux(avecUnite.has(H.cle(occupee.q, occupee.r)), 'une case occupée par une unité est bloquée');

    // --- Chemin -------------------------------------------------------------
    const cible = H.offsetVersAxial(6, 4);
    const portee4 = H.porteeDeplacement(depart, 4, { carte });
    const cleCible = H.cle(cible.q, cible.r);
    const chemin = H.cheminVers(portee4, cleCible);
    t.egal(portee4.get(cleCible).cout + 1, chemin.length, 'le chemin contient le départ et la cible');
    t.egal(H.cle(depart.q, depart.r), H.cle(chemin[0].q, chemin[0].r), 'le chemin part de la case de départ');
    t.egal(cleCible, H.cle(chemin[chemin.length - 1].q, chemin[chemin.length - 1].r), 'le chemin arrive sur la cible');
    let pasUn = true;
    for (let i = 1; i < chemin.length; i++) {
        if (H.distance(chemin[i - 1], chemin[i]) !== 1) pasUn = false;
    }
    t.vrai(pasUn, 'chaque étape du chemin est un pas de 1');
}
