// ---------------------------------------------------------------------------
// rendu.js — RENDU CANVAS 2D : hexagones, terrain, unités, surbrillances et
// animations (tirs, impacts, dégâts flottants).
// Aucun accès au DOM ici : on reçoit un contexte 2D et un état.
// ---------------------------------------------------------------------------
import { versPixel, depuisPixel, dansCarte, cle } from './hex.js';

// --- Palette (mêmes couleurs côté HUD dans style.css) -----------------------
export const COULEURS = {
    fond: '#0b1016',
    case: '#1b2733',
    caseClaire: '#22303f',
    obstacle: '#2f3845',
    obstacleBord: '#3f4a59',
    texte: '#e6e2d6',
    joueur: '#f2a94b',
    ennemi: '#c4443a',
    capacite: '#5fb49c',
    bouclier: '#4fd1c5',
};

/** Calcule la taille des hexagones et l'origine pour centrer la carte. */
export function calculerCadrage(largeurCanvas, hauteurCanvas, carte) {
    const racine3 = Math.sqrt(3);
    const largeurUnites = racine3 * (carte.largeur + 0.5);
    const hauteurUnites = 1.5 * (carte.hauteur - 1) + 2;
    const taille = Math.min(largeurCanvas / largeurUnites, hauteurCanvas / hauteurUnites) * 0.97;
    const margeX = (largeurCanvas - taille * largeurUnites) / 2;
    const margeY = (hauteurCanvas - taille * hauteurUnites) / 2;
    return {
        taille,
        decalageX: margeX + (racine3 / 2) * taille,
        decalageY: margeY + taille,
        largeur: carte.largeur,
        hauteur: carte.hauteur,
    };
}

/** Centre en pixels (canvas) d'une case. */
export function centreHex(q, r, cadrage) {
    const p = versPixel(q, r, cadrage.taille);
    return { x: p.x + cadrage.decalageX, y: p.y + cadrage.decalageY };
}

/** Case sous le curseur (ou null si hors carte). */
export function hexDepuisPixel(x, y, cadrage, carte) {
    const c = depuisPixel(x - cadrage.decalageX, y - cadrage.decalageY, cadrage.taille);
    return dansCarte(carte, c.q, c.r) ? c : null;
}

function traceHex(ctx, x, y, taille) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 180) * (60 * i - 90);
        const px = x + taille * Math.cos(angle);
        const py = y + taille * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
}

function dessinerCarte(ctx, partie, cadrage) {
    const { taille } = cadrage;
    for (let ligne = 0; ligne < cadrage.hauteur; ligne++) {
        for (let col = 0; col < cadrage.largeur; col++) {
            // offset -> axial (même formule que hex.js)
            const q = col - ((ligne - (ligne & 1)) / 2);
            const r = ligne;
            const centre = centreHex(q, r, cadrage);
            const estObstacle = partie.obstacles.has(cle(q, r));
            const variation = ((q * 7 + r * 13) % 3) === 0;
            traceHex(ctx, centre.x, centre.y, taille * 0.94);
            ctx.fillStyle = estObstacle ? COULEURS.obstacle : (variation ? COULEURS.caseClaire : COULEURS.case);
            ctx.fill();
            ctx.lineWidth = Math.max(1, taille * 0.045);
            ctx.strokeStyle = estObstacle ? COULEURS.obstacleBord : 'rgba(230,226,214,0.08)';
            ctx.stroke();
            if (estObstacle) {
                ctx.strokeStyle = 'rgba(230,226,214,0.18)';
                ctx.lineWidth = Math.max(1.5, taille * 0.08);
                ctx.beginPath();
                ctx.moveTo(centre.x - taille * 0.32, centre.y + taille * 0.1);
                ctx.lineTo(centre.x - taille * 0.05, centre.y - taille * 0.25);
                ctx.lineTo(centre.x + taille * 0.28, centre.y + taille * 0.12);
                ctx.stroke();
            }
        }
    }
}

function dessinerSurbrillances(ctx, etat) {
    const { cadrage, casesAtteignables, cibles, casesZone, temps } = etat;
    const { taille } = cadrage;
    if (casesAtteignables instanceof Map) {
        for (const noeud of casesAtteignables.values()) {
            if (noeud.cout === 0) continue;
            const c = centreHex(noeud.q, noeud.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(242,169,75,0.16)';
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, taille * 0.055);
            ctx.strokeStyle = 'rgba(242,169,75,0.55)';
            ctx.stroke();
        }
    }
    if (Array.isArray(casesZone)) {
        for (const c0 of casesZone) {
            const c = centreHex(c0.q, c0.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(95,180,156,0.16)';
            ctx.fill();
            ctx.lineWidth = Math.max(1, taille * 0.04);
            ctx.strokeStyle = 'rgba(95,180,156,0.5)';
            ctx.stroke();
        }
    }
    const pulsation = 0.65 + 0.35 * Math.sin((temps || 0) / 220);
    if (Array.isArray(cibles)) {
        for (const cible of cibles) {
            const c = centreHex(cible.q, cible.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.lineWidth = Math.max(2, taille * 0.09);
            ctx.strokeStyle = 'rgba(196,68,58,' + (0.45 + 0.55 * pulsation) + ')';
            ctx.stroke();
        }
    }
    if (Array.isArray(etat.ciblesAlliees)) {
        for (const cible of etat.ciblesAlliees) {
            const c = centreHex(cible.q, cible.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.lineWidth = Math.max(2, taille * 0.09);
            ctx.strokeStyle = 'rgba(95,180,156,' + (0.45 + 0.55 * pulsation) + ')';
            ctx.stroke();
        }
    }
    if (Array.isArray(etat.casesDeploiement)) {
        for (const c0 of etat.casesDeploiement) {
            const c = centreHex(c0.q, c0.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(47,214,142,0.28)';
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, taille * 0.05);
            ctx.strokeStyle = 'rgba(47,214,142,0.8)';
            ctx.stroke();
        }
    }
}

function dessinerUnite(ctx, unite, cadrage, selection, jeuActif, enDeploiement) {
    const { taille } = cadrage;
    const centre = centreHex(unite.q, unite.r, cadrage);
    const rayon = taille * 0.56;
    const estJoueur = unite.equipe === 'joueur';
    const eteinte = estJoueur && jeuActif && unite.aJoue.action && unite.aJoue.deplacement;

    ctx.save();
    ctx.globalAlpha = eteinte ? 0.55 : 1;

    if (selection === unite) {
        traceHex(ctx, centre.x, centre.y, taille * 0.82);
        ctx.lineWidth = Math.max(2, taille * 0.1);
        ctx.strokeStyle = enDeploiement ? '#4fd8ff' : COULEURS.joueur;
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(centre.x, centre.y, rayon, 0, Math.PI * 2);
    const degrade = ctx.createLinearGradient(centre.x, centre.y - rayon, centre.x, centre.y + rayon);
    if (estJoueur) {
        degrade.addColorStop(0, '#ffd08a');
        degrade.addColorStop(1, '#c97e2a');
    } else {
        degrade.addColorStop(0, '#e0645a');
        degrade.addColorStop(1, '#8d2c25');
    }
    ctx.fillStyle = degrade;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, taille * 0.07);
    ctx.strokeStyle = 'rgba(11,16,22,0.85)';
    ctx.stroke();

    ctx.fillStyle = '#0b1016';
    ctx.font = 'bold ' + Math.round(taille * 0.6) + 'px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const etiquette = unite.estMarine
        ? String(unite.numero || 1)
        : (unite.nom || '?').trim().charAt(0).toUpperCase();
    ctx.fillText(etiquette, centre.x, centre.y + taille * 0.02);

    for (const e of unite.effets) {
        if (e.id === 'bouclier') {
            ctx.beginPath();
            ctx.arc(centre.x, centre.y, rayon + taille * 0.14, 0, Math.PI * 2);
            ctx.lineWidth = Math.max(2, taille * 0.07);
            ctx.strokeStyle = COULEURS.bouclier;
            ctx.stroke();
        } else if (e.bonusDegats) {
            ctx.fillStyle = COULEURS.joueur;
            ctx.font = 'bold ' + Math.round(taille * 0.36) + 'px ui-monospace, monospace';
            ctx.fillText('+' + e.bonusDegats, centre.x, centre.y - rayon - taille * 0.42);
        }
    }

    const largeurBarre = taille * 1.15;
    const hauteurBarre = Math.max(3, taille * 0.13);
    const bx = centre.x - largeurBarre / 2;
    const by = centre.y - rayon - taille * 0.26;
    const ratio = unite.pvMax > 0 ? Math.max(0, unite.pv / unite.pvMax) : 0;
    ctx.fillStyle = 'rgba(11,16,22,0.85)';
    ctx.fillRect(bx, by, largeurBarre, hauteurBarre);
    ctx.fillStyle = ratio > 0.55 ? '#6fcf7a' : ratio > 0.3 ? '#f2a94b' : '#c4443a';
    ctx.fillRect(bx, by, largeurBarre * ratio, hauteurBarre);

    if (estJoueur && unite.capacite) {
        const disponible = unite.capacite.rechargeRestante === 0 && !unite.aJoue.action;
        const bx2 = centre.x + rayon * 0.82;
        const by2 = centre.y + rayon * 0.78;
        ctx.beginPath();
        ctx.arc(bx2, by2, taille * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = disponible ? COULEURS.capacite : '#3a4452';
        ctx.fill();
        ctx.fillStyle = '#0b1016';
        ctx.font = 'bold ' + Math.round(taille * 0.26) + 'px ui-monospace, monospace';
        ctx.fillText(unite.capacite.rechargeRestante > 0 ? String(unite.capacite.rechargeRestante) : '✦', bx2, by2 + 1);
    }

    ctx.restore();
}

function dessinerAnimations(ctx, animations, cadrage, temps) {
    const { taille } = cadrage;
    for (const a of animations || []) {
        const age = temps - a.debut;
        if (age < 0 || age > a.duree) continue;
        const t = age / a.duree;
        if (a.type === 'tir') {
            const de = centreHex(a.de.q, a.de.r, cadrage);
            const vers = centreHex(a.vers.q, a.vers.r, cadrage);
            const avance = Math.min(1, t * 2.4);
            ctx.save();
            ctx.globalAlpha = 1 - t * 0.8;
            ctx.strokeStyle = a.equipe === 'joueur' ? '#ffd08a' : '#ff8a7a';
            ctx.lineWidth = Math.max(2, taille * 0.12);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(de.x, de.y);
            ctx.lineTo(de.x + (vers.x - de.x) * avance, de.y + (vers.y - de.y) * avance);
            ctx.stroke();
            ctx.restore();
        } else if (a.type === 'impact') {
            const c = centreHex(a.q, a.r, cadrage);
            ctx.save();
            ctx.globalAlpha = 1 - t;
            ctx.strokeStyle = a.couleur || '#ffd08a';
            ctx.lineWidth = Math.max(a.critique ? 3 : 2, taille * (a.critique ? 0.16 : 0.1));
            ctx.beginPath();
            ctx.arc(c.x, c.y, taille * (a.critique ? 0.25 + 1.05 * t : 0.25 + 0.6 * t), 0, Math.PI * 2);
            ctx.stroke();
            if (a.critique) {
                ctx.translate(c.x, c.y);
                ctx.rotate(t * Math.PI * 0.75);
                ctx.strokeStyle = '#fff1a6';
                ctx.beginPath();
                for (let i = 0; i < 12; i++) {
                    const angle = i * Math.PI / 6;
                    ctx.moveTo(Math.cos(angle) * taille * 0.22, Math.sin(angle) * taille * 0.22);
                    ctx.lineTo(Math.cos(angle) * taille * (0.55 + t * 0.18), Math.sin(angle) * taille * (0.55 + t * 0.18));
                }
                ctx.stroke();
            }
            ctx.restore();
        } else if (a.type === 'texte') {
            const c = centreHex(a.q, a.r, cadrage);
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - t);
            ctx.fillStyle = a.couleur || '#e6e2d6';
            ctx.font = 'bold ' + Math.round(taille * 0.55) + 'px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(a.texte, c.x, c.y - taille * 0.5 - t * taille * 0.9);
            ctx.restore();
        } else if (a.type === 'zone') {
            const c = centreHex(a.q, a.r, cadrage);
            ctx.save();
            ctx.globalAlpha = (1 - t) * 0.6;
            ctx.strokeStyle = COULEURS.capacite;
            ctx.fillStyle = 'rgba(95,180,156,0.18)';
            ctx.lineWidth = Math.max(2, taille * 0.1);
            ctx.beginPath();
            ctx.arc(c.x, c.y, taille * (0.6 + (a.rayon || 1) * 1.3) * (0.5 + 0.5 * t), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }
}

/** Dessine toute la scène de combat. */
export function dessiner(ctx, etat) {
    const { largeur, hauteur, partie, cadrage, selection, animations, temps } = etat;
    ctx.clearRect(0, 0, largeur, hauteur);
    ctx.fillStyle = COULEURS.fond;
    ctx.fillRect(0, 0, largeur, hauteur);
    if (!partie) return;
    dessinerCarte(ctx, partie, cadrage);
    dessinerSurbrillances(ctx, etat);
    const jeuActif = partie.phase === 'joueur' && !partie.resultat;
    for (const u of partie.unites) {
        if (u.pv > 0 && dansCarte(partie.carte, u.q, u.r)) {
            dessinerUnite(ctx, u, cadrage, selection, jeuActif, partie.phase === 'deploiement');
        }
    }
    dessinerAnimations(ctx, animations, cadrage, temps);
}

/** Vrai si une animation est terminée (à retirer de la liste). */
export function animationTerminee(a, temps) {
    return temps - a.debut > a.duree;
}

/** Convertit les événements de combat en animations + textes flottants. */
export function animationsDepuisEvenements(evenements, maintenant) {
    const animations = [];
    for (const e of evenements) {
        if (e.type === 'tir') {
            animations.push({ type: 'tir', de: e.de, vers: e.vers, equipe: e.equipe, debut: maintenant, duree: 240 });
        } else if (e.type === 'degats') {
            const estJoueur = e.cible && e.cible.equipe === 'joueur';
            const critique = !!e.critique;
            animations.push({
                type: 'texte', q: e.q, r: e.r,
                texte: critique ? 'CRITIQUE −' + e.valeur : '−' + e.valeur,
                couleur: critique ? '#fff1a6' : (estJoueur ? '#ff8a7a' : '#ffd08a'),
                debut: maintenant + 60, duree: 800,
                critique,
            });
            animations.push({
                type: 'impact', q: e.q, r: e.r,
                couleur: critique ? '#fff1a6' : (estJoueur ? '#ff8a7a' : '#ffd08a'),
                debut: maintenant, duree: critique ? 620 : 320,
                critique,
            });
        } else if (e.type === 'soin') {
            animations.push({
                type: 'texte', q: e.q, r: e.r,
                texte: '+' + e.valeur,
                couleur: '#5fb49c',
                debut: maintenant, duree: 800,
            });
        } else if (e.type === 'effet') {
            animations.push({
                type: 'texte', q: e.q, r: e.r,
                texte: e.nom,
                couleur: '#e6e2d6',
                debut: maintenant, duree: 900,
            });
        } else if (e.type === 'zone') {
            animations.push({ type: 'zone', q: e.q, r: e.r, rayon: e.rayon, debut: maintenant, duree: 450 });
        } else if (e.type === 'deplacement') {
            const chemin = e.chemin || [];
            if (chemin.length > 1) {
                animations.push({
                    type: 'deplacement', unite: e.unite, chemin,
                    debut: maintenant, duree: 130 * (chemin.length - 1),
                });
            }
        }
    }
    return animations;
}
