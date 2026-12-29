// ---------------------------------------------------------------------------
// rendu.js — RENDU CANVAS 2D style Tacticus : champ de bataille hexagonal,
// grands portraits de héros, barres de vie, surbrillances et animations.
// Aucun accès au DOM ici : on reçoit un contexte 2D et un état.
// ---------------------------------------------------------------------------
import { versPixel, depuisPixel, dansCarte, cle } from './hex.js';
import { portraitUnite } from './portraits.js?v=3';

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

const portraits = new Map();

function imagePortrait(src) {
    if (typeof Image === 'undefined') return null;
    let img = portraits.get(src);
    if (!img) {
        img = new Image();
        img.src = src;
        portraits.set(src, img);
    }
    return img && img.complete && img.naturalWidth > 0 ? img : null;
}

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

/** Chemin d'un rectangle arrondi (compatible navigateurs sans ctx.roundRect). */
function traceArrondi(ctx, x, y, l, h, r) {
    const rayon = Math.min(r, l / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rayon, y);
    ctx.lineTo(x + l - rayon, y);
    ctx.quadraticCurveTo(x + l, y, x + l, y + rayon);
    ctx.lineTo(x + l, y + h - rayon);
    ctx.quadraticCurveTo(x + l, y + h, x + l - rayon, y + h);
    ctx.lineTo(x + rayon, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rayon);
    ctx.lineTo(x, y + rayon);
    ctx.quadraticCurveTo(x, y, x + rayon, y);
    ctx.closePath();
}

function melange(q, r) {
    const n = Math.abs((q * 73856093) ^ (r * 19349663));
    return (n % 1000) / 999;
}

function dessinerFond(ctx, largeur, hauteur) {
    const fond = ctx.createLinearGradient(0, 0, 0, hauteur);
    fond.addColorStop(0, '#101a25');
    fond.addColorStop(0.55, '#0b121a');
    fond.addColorStop(1, '#070b10');
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, largeur, hauteur);

    const lueur = ctx.createRadialGradient(
        largeur * 0.5, hauteur * 0.35, 0,
        largeur * 0.5, hauteur * 0.45, Math.max(largeur, hauteur) * 0.72
    );
    lueur.addColorStop(0, 'rgba(76, 122, 150, 0.16)');
    lueur.addColorStop(0.55, 'rgba(30, 54, 74, 0.06)');
    lueur.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lueur;
    ctx.fillRect(0, 0, largeur, hauteur);

    const vignette = ctx.createRadialGradient(
        largeur * 0.5, hauteur * 0.5, Math.min(largeur, hauteur) * 0.35,
        largeur * 0.5, hauteur * 0.5, Math.max(largeur, hauteur) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, largeur, hauteur);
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
            const grain = melange(q, r);
            const variation = grain > 0.62;

            // Ombre portée sous la dalle.
            traceHex(ctx, centre.x, centre.y + taille * 0.06, taille * 0.95);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.fill();

            // Dalle hexagonale avec léger relief.
            traceHex(ctx, centre.x, centre.y, taille * 0.94);
            ctx.fillStyle = estObstacle ? '#202833' : (variation ? COULEURS.caseClaire : COULEURS.case);
            ctx.fill();

            ctx.save();
            ctx.clip();
            const haut = ctx.createLinearGradient(centre.x, centre.y - taille, centre.x, centre.y + taille);
            haut.addColorStop(0, 'rgba(186, 214, 238, ' + (0.07 + grain * 0.04) + ')');
            haut.addColorStop(0.55, 'rgba(186, 214, 238, 0)');
            haut.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
            ctx.fillStyle = haut;
            ctx.fillRect(centre.x - taille, centre.y - taille, taille * 2, taille * 2);

            // Fines lignes de dalle pour casser l'aplat.
            if (!estObstacle && grain > 0.42) {
                ctx.strokeStyle = 'rgba(190, 215, 235, ' + (0.035 + grain * 0.025) + ')';
                ctx.lineWidth = Math.max(1, taille * 0.025);
                ctx.beginPath();
                const d = grain > 0.78 ? 1 : -1;
                ctx.moveTo(centre.x - taille * 0.38, centre.y + taille * 0.18 * d);
                ctx.lineTo(centre.x + taille * 0.1, centre.y - taille * 0.24 * d);
                ctx.lineTo(centre.x + taille * 0.4, centre.y + taille * 0.12 * d);
                ctx.stroke();
            }
            ctx.restore();

            traceHex(ctx, centre.x, centre.y, taille * 0.94);
            ctx.lineWidth = Math.max(1, taille * 0.04);
            ctx.strokeStyle = estObstacle
                ? 'rgba(126, 146, 170, 0.42)'
                : 'rgba(170, 200, 225, 0.11)';
            ctx.stroke();

            // Léger liseré clair sur l'arête supérieure.
            if (!estObstacle) {
                ctx.beginPath();
                ctx.moveTo(centre.x - taille * 0.72, centre.y - taille * 0.34);
                ctx.lineTo(centre.x - taille * 0.36, centre.y - taille * 0.77);
                ctx.lineTo(centre.x - taille * 0.14, centre.y - taille * 0.9);
                ctx.lineWidth = Math.max(1, taille * 0.03);
                ctx.strokeStyle = 'rgba(205, 228, 248, ' + (0.10 + grain * 0.06) + ')';
                ctx.stroke();
            } else {
                dessinerObstacle(ctx, centre, taille, grain);
            }
        }
    }
}

function dessinerObstacle(ctx, centre, taille, grain) {
    const x = centre.x;
    const y = centre.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((grain - 0.5) * 0.15);

    // Bloc rocheux / barricade.
    ctx.beginPath();
    ctx.moveTo(-taille * 0.5, taille * 0.28);
    ctx.lineTo(-taille * 0.36, -taille * 0.18);
    ctx.lineTo(-taille * 0.08, -taille * 0.44);
    ctx.lineTo(taille * 0.3, -taille * 0.3);
    ctx.lineTo(taille * 0.5, taille * 0.08);
    ctx.lineTo(taille * 0.32, taille * 0.4);
    ctx.lineTo(-taille * 0.2, taille * 0.44);
    ctx.closePath();
    const degradé = ctx.createLinearGradient(0, -taille * 0.45, 0, taille * 0.45);
    degradé.addColorStop(0, '#697586');
    degradé.addColorStop(0.5, '#475160');
    degradé.addColorStop(1, '#28303b');
    ctx.fillStyle = degradé;
    ctx.fill();
    ctx.lineWidth = Math.max(1, taille * 0.055);
    ctx.strokeStyle = 'rgba(10, 14, 19, 0.9)';
    ctx.stroke();

    // Facettes de lumière et d'ombre.
    ctx.beginPath();
    ctx.moveTo(-taille * 0.08, -taille * 0.44);
    ctx.lineTo(taille * 0.3, -taille * 0.3);
    ctx.lineTo(taille * 0.12, taille * 0.03);
    ctx.lineTo(-taille * 0.22, -taille * 0.08);
    ctx.closePath();
    ctx.fillStyle = 'rgba(196, 214, 232, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-taille * 0.36, -taille * 0.18);
    ctx.lineTo(-taille * 0.22, -taille * 0.08);
    ctx.lineTo(-taille * 0.1, taille * 0.35);
    ctx.lineTo(-taille * 0.2, taille * 0.44);
    ctx.lineTo(-taille * 0.5, taille * 0.28);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fill();

    // Petit éclat de roche annexe.
    ctx.beginPath();
    ctx.moveTo(taille * 0.18, taille * 0.35);
    ctx.lineTo(taille * 0.36, taille * 0.12);
    ctx.lineTo(taille * 0.44, taille * 0.36);
    ctx.closePath();
    ctx.fillStyle = '#3a4351';
    ctx.fill();

    ctx.restore();
}

function dessinerSurbrillances(ctx, etat) {
    const { cadrage, casesAtteignables, cibles, casesZone, temps } = etat;
    const { taille } = cadrage;
    if (casesAtteignables instanceof Map) {
        for (const noeud of casesAtteignables.values()) {
            if (noeud.cout === 0) continue;
            const c = centreHex(noeud.q, noeud.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(242,169,75,0.13)';
            ctx.fill();
            traceHex(ctx, c.x, c.y, taille * 0.78);
            ctx.fillStyle = 'rgba(255,208,138,0.08)';
            ctx.fill();
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.lineWidth = Math.max(1.5, taille * 0.06);
            ctx.strokeStyle = 'rgba(242,169,75,0.68)';
            ctx.stroke();
        }
    }
    if (Array.isArray(casesZone)) {
        for (const c0 of casesZone) {
            const c = centreHex(c0.q, c0.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(95,180,156,0.17)';
            ctx.fill();
            ctx.lineWidth = Math.max(1, taille * 0.045);
            ctx.strokeStyle = 'rgba(95,180,156,0.58)';
            ctx.stroke();
        }
    }
    const pulsation = 0.65 + 0.35 * Math.sin((temps || 0) / 220);
    if (Array.isArray(cibles)) {
        for (const cible of cibles) {
            const c = centreHex(cible.q, cible.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(196,68,58,' + (0.10 + 0.12 * pulsation) + ')';
            ctx.fill();
            ctx.lineWidth = Math.max(2, taille * 0.09);
            ctx.strokeStyle = 'rgba(255,116,102,' + (0.55 + 0.45 * pulsation) + ')';
            ctx.stroke();
            traceHex(ctx, c.x, c.y, taille * 0.74);
            ctx.lineWidth = Math.max(1, taille * 0.04);
            ctx.strokeStyle = 'rgba(255,170,150,' + (0.3 + 0.3 * pulsation) + ')';
            ctx.stroke();
        }
    }
    if (Array.isArray(etat.ciblesAlliees)) {
        for (const cible of etat.ciblesAlliees) {
            const c = centreHex(cible.q, cible.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(95,180,156,' + (0.08 + 0.1 * pulsation) + ')';
            ctx.fill();
            ctx.lineWidth = Math.max(2, taille * 0.09);
            ctx.strokeStyle = 'rgba(126,230,204,' + (0.5 + 0.45 * pulsation) + ')';
            ctx.stroke();
        }
    }
    if (Array.isArray(etat.casesDeploiement)) {
        ctx.save();
        for (const c0 of etat.casesDeploiement) {
            const c = centreHex(c0.q, c0.r, cadrage);
            traceHex(ctx, c.x, c.y, taille * 0.9);
            ctx.fillStyle = 'rgba(47,214,142,0.22)';
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, taille * 0.06);
            ctx.strokeStyle = 'rgba(76,238,168,0.88)';
            ctx.setLineDash([taille * 0.22, taille * 0.12]);
            ctx.stroke();
        }
        ctx.restore();
    }
}

function texteTronque(ctx, texte, maxLargeur) {
    if (ctx.measureText(texte).width <= maxLargeur) return texte;
    let coupe = texte;
    while (coupe.length > 1 && ctx.measureText(coupe + '…').width > maxLargeur) {
        coupe = coupe.slice(0, -1);
    }
    return coupe + '…';
}

function dessinerPortrait(ctx, img, gauche, haut, largeur, hauteur) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const echelle = Math.max(largeur / iw, hauteur / ih);
    const sw = largeur / echelle;
    const sh = hauteur / echelle;
    const sx = Math.max(0, Math.min(iw - sw, (iw - sw) / 2));
    const sy = Math.max(0, Math.min(ih - sh, ih * 0.42 - sh * 0.5));
    ctx.drawImage(img, sx, sy, sw, sh, gauche, haut, largeur, hauteur);
}

function dessinerUnite(ctx, unite, cadrage, selection, jeuActif, enDeploiement, centre) {
    const { taille } = cadrage;
    const estJoueur = unite.equipe === 'joueur';
    const aJoue = unite.aJoue || {};
    const eteinte = estJoueur && jeuActif && aJoue.action && aJoue.deplacement;
    const selectionnee = selection === unite;

    const largeur = taille * 1.36;
    const hauteur = taille * 1.64;
    const gauche = centre.x - largeur / 2;
    const haut = centre.y - hauteur * 0.56;
    const bas = haut + hauteur;
    const rayon = Math.max(4, taille * 0.18);
    const couleurEquipe = estJoueur ? COULEURS.joueur : COULEURS.ennemi;
    const clairEquipe = estJoueur ? '#ffd08a' : '#e0645a';

    ctx.save();
    ctx.globalAlpha = eteinte ? 0.55 : 1;

    // Halo de sélection sur la case.
    if (selectionnee) {
        traceHex(ctx, centre.x, centre.y, taille * 0.86);
        ctx.lineWidth = Math.max(2, taille * 0.1);
        ctx.strokeStyle = enDeploiement ? '#4fd8ff' : COULEURS.joueur;
        ctx.stroke();
        traceHex(ctx, centre.x, centre.y, taille * 0.94);
        ctx.lineWidth = Math.max(1, taille * 0.04);
        ctx.strokeStyle = enDeploiement ? 'rgba(79,216,255,0.42)' : 'rgba(242,169,75,0.42)';
        ctx.stroke();
    }

    // Ombre au sol.
    ctx.beginPath();
    ctx.ellipse(centre.x, bas - taille * 0.04, taille * 0.62, taille * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.fill();

    // Cadre / carte du pion.
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = Math.max(4, taille * 0.18);
    ctx.shadowOffsetY = Math.max(2, taille * 0.08);
    traceArrondi(ctx, gauche - 1.5, haut - 1.5, largeur + 3, hauteur + 3, rayon + 1.5);
    ctx.fillStyle = '#0a1017';
    ctx.fill();
    ctx.restore();

    const image = imagePortrait(portraitUnite(unite));

    ctx.save();
    traceArrondi(ctx, gauche, haut, largeur, hauteur, rayon);
    ctx.clip();

    // Fond teinté équipe (visible avant chargement du portrait).
    const fondCarte = ctx.createLinearGradient(gauche, haut, gauche, bas);
    fondCarte.addColorStop(0, estJoueur ? '#32485e' : '#4b2529');
    fondCarte.addColorStop(1, estJoueur ? '#14202d' : '#1d1216');
    ctx.fillStyle = fondCarte;
    ctx.fillRect(gauche, haut, largeur, hauteur);

    if (image) {
        dessinerPortrait(ctx, image, gauche, haut, largeur, hauteur);
    } else {
        ctx.fillStyle = 'rgba(11, 16, 22, 0.4)';
        ctx.fillRect(gauche, haut, largeur, hauteur);
        ctx.fillStyle = clairEquipe;
        ctx.font = 'bold ' + Math.max(10, Math.round(taille * 0.64)) + 'px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const repere = (unite.estMarine && unite.numero) ? String(unite.numero) : (unite.nom || '?').trim().charAt(0).toUpperCase();
        ctx.fillText(repere, centre.x, haut + hauteur * 0.42);
    }

    // Assombrissement bas pour lisibilité de la plaque.
    const piedH = Math.max(13, taille * 0.46);
    const piedY = bas - piedH;
    const ombreBas = ctx.createLinearGradient(centre.x, haut + hauteur * 0.45, centre.x, bas);
    ombreBas.addColorStop(0, 'rgba(7, 11, 16, 0)');
    ombreBas.addColorStop(0.62, 'rgba(7, 11, 16, 0.68)');
    ombreBas.addColorStop(1, 'rgba(7, 11, 16, 0.97)');
    ctx.fillStyle = ombreBas;
    ctx.fillRect(gauche, haut + hauteur * 0.45, largeur, hauteur * 0.55);

    const pad = Math.max(3, taille * 0.075);
    const barreH = Math.max(3, taille * 0.09);
    const barreL = largeur - pad * 2;
    const barreY = bas - Math.max(pad * 0.75, 3) - barreH;
    const ratio = unite.pvMax > 0 ? Math.max(0, Math.min(1, unite.pv / unite.pvMax)) : 0;

    // Nom (si la place le permet) et valeur de PV.
    if (piedH >= 17) {
        const tailleTexte = Math.max(8, Math.min(11, taille * 0.18));
        ctx.font = '600 ' + tailleTexte + 'px "Segoe UI", system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e6e2d6';
        const pvTexte = unite.pvMax > 0 ? String(Math.max(0, Math.ceil(unite.pv))) : '';
        const pvL = pvTexte ? ctx.measureText(pvTexte).width : 0;
        const nom = String(unite.nom || unite.classe || '').trim();
        const nomAffiche = texteTronque(ctx, nom, Math.max(0, barreL - pvL - (pvL ? 4 : 0)));
        ctx.fillText(nomAffiche, gauche + pad, piedY + Math.max(7, taille * 0.13));
        if (pvTexte) {
            ctx.textAlign = 'right';
            ctx.fillStyle = ratio > 0.55 ? '#a8e6b0' : ratio > 0.3 ? '#ffd08a' : '#ff9b8f';
            ctx.font = '700 ' + tailleTexte + 'px ui-monospace, monospace';
            ctx.fillText(pvTexte, gauche + largeur - pad, piedY + Math.max(7, taille * 0.13));
        }
    }

    // Barre de vie.
    ctx.fillStyle = 'rgba(4, 8, 12, 0.9)';
    ctx.fillRect(gauche + pad, barreY, barreL, barreH);
    ctx.fillStyle = ratio > 0.55 ? '#62cf78' : ratio > 0.3 ? '#f2a94b' : '#d9564c';
    ctx.fillRect(gauche + pad, barreY, barreL * ratio, barreH);
    ctx.strokeStyle = 'rgba(230, 226, 214, 0.24)';
    ctx.lineWidth = Math.max(1, taille * 0.02);
    ctx.strokeRect(gauche + pad, barreY, barreL, barreH);

    // Liseré de plaque au-dessus de la barre.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(gauche + pad, piedY, barreL, 1);

    ctx.restore();

    // Cadre coloré (double liseré : sombre puis équipe).
    traceArrondi(ctx, gauche, haut, largeur, hauteur, rayon);
    ctx.lineWidth = Math.max(1.5, taille * 0.065);
    ctx.strokeStyle = 'rgba(6, 10, 15, 0.92)';
    ctx.stroke();
    traceArrondi(ctx, gauche + 1, haut + 1, largeur - 2, hauteur - 2, Math.max(2, rayon - 1));
    ctx.lineWidth = Math.max(1.2, taille * 0.045);
    ctx.strokeStyle = selectionnee ? '#fff0c8' : couleurEquipe;
    ctx.stroke();
    if (selectionnee) {
        traceArrondi(ctx, gauche - 2, haut - 2, largeur + 4, hauteur + 4, rayon + 2);
        ctx.lineWidth = Math.max(1, taille * 0.035);
        ctx.strokeStyle = enDeploiement ? 'rgba(79,216,255,0.9)' : 'rgba(255,208,138,0.85)';
        ctx.stroke();
    }

    const effets = unite.effets || [];
    for (const e of effets) {
        if (e.id === 'bouclier') {
            const marge = Math.max(2.5, taille * 0.09);
            traceArrondi(ctx, gauche - marge, haut - marge, largeur + marge * 2, hauteur + marge * 2, rayon + marge);
            ctx.lineWidth = Math.max(2, taille * 0.075);
            ctx.strokeStyle = COULEURS.bouclier;
            ctx.stroke();
        } else if (e.bonusDegats) {
            ctx.font = 'bold ' + Math.max(10, Math.round(taille * 0.34)) + 'px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const tx = centre.x;
            const ty = haut - Math.max(7, taille * 0.24);
            ctx.lineWidth = Math.max(2, taille * 0.08);
            ctx.strokeStyle = 'rgba(7, 11, 16, 0.9)';
            ctx.strokeText('+' + e.bonusDegats, tx, ty);
            ctx.fillStyle = COULEURS.joueur;
            ctx.fillText('+' + e.bonusDegats, tx, ty);
        }
    }

    // Pastille numéro d'escouade (héros).
    if (unite.estMarine && unite.numero && taille >= 20) {
        const r = Math.max(6, taille * 0.18);
        const bx = gauche + r + 2;
        const by = haut + r + 2;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(8, 13, 19, 0.9)';
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, taille * 0.045);
        ctx.strokeStyle = couleurEquipe;
        ctx.stroke();
        ctx.fillStyle = '#ffe6bd';
        ctx.font = 'bold ' + Math.max(8, Math.round(taille * 0.24)) + 'px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(unite.numero), bx, by + 1);
    }

    // Pastille de capacité (héros).
    if (estJoueur && unite.capacite && taille >= 22) {
        const disponible = unite.capacite.rechargeRestante === 0 && !aJoue.action;
        const r = Math.max(6, taille * 0.2);
        const bx = gauche + largeur - r - 2;
        const by = haut + r + 2;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fillStyle = disponible ? COULEURS.capacite : '#3a4452';
        ctx.fill();
        ctx.lineWidth = Math.max(1, taille * 0.04);
        ctx.strokeStyle = 'rgba(8, 13, 19, 0.9)';
        ctx.stroke();
        ctx.fillStyle = disponible ? '#08221b' : '#d7dde5';
        ctx.font = 'bold ' + Math.max(8, Math.round(taille * 0.24)) + 'px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unite.capacite.rechargeRestante > 0 ? String(unite.capacite.rechargeRestante) : '✦', bx, by + 1);
    }

    ctx.restore();
}

function centreInterpole(animation, temps, cadrage) {
    const points = animation.chemin.map(c => centreHex(c.q, c.r, cadrage));
    if (points.length === 0) return null;
    if (points.length === 1) return points[0];
    const t = Math.max(0, Math.min(1, (temps - animation.debut) / animation.duree));
    const pos = t * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(pos));
    const j = i + 1;
    const f = pos - i;
    return {
        x: points[i].x + (points[j].x - points[i].x) * f,
        y: points[i].y + (points[j].y - points[i].y) * f,
    };
}

function dessinerAnimations(ctx, animations, cadrage, temps) {
    const { taille } = cadrage;
    for (const a of animations || []) {
        const age = temps - a.debut;
        if (age < 0 || age > a.duree) continue;
        const t = Math.min(1, age / a.duree);
        if (a.type === 'tir') {
            const de = centreHex(a.de.q, a.de.r, cadrage);
            const vers = centreHex(a.vers.q, a.vers.r, cadrage);
            const avance = Math.min(1, t * 2.4);
            const ex = de.x + (vers.x - de.x) * avance;
            const ey = de.y + (vers.y - de.y) * avance;
            ctx.save();
            ctx.globalAlpha = 1 - t * 0.78;
            ctx.lineCap = 'round';
            ctx.strokeStyle = a.equipe === 'joueur' ? 'rgba(255, 190, 95, 0.38)' : 'rgba(255, 110, 95, 0.38)';
            ctx.lineWidth = Math.max(4, taille * 0.24);
            ctx.beginPath();
            ctx.moveTo(de.x, de.y - taille * 0.18);
            ctx.lineTo(ex, ey - taille * 0.18);
            ctx.stroke();
            ctx.strokeStyle = a.equipe === 'joueur' ? '#fff1cf' : '#ffc1b6';
            ctx.lineWidth = Math.max(1.5, taille * 0.08);
            ctx.beginPath();
            ctx.moveTo(de.x, de.y - taille * 0.18);
            ctx.lineTo(ex, ey - taille * 0.18);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(ex, ey - taille * 0.18, Math.max(2, taille * 0.12), 0, Math.PI * 2);
            ctx.fillStyle = '#fff6dc';
            ctx.fill();
            ctx.restore();
        } else if (a.type === 'impact') {
            const c = centreHex(a.q, a.r, cadrage);
            ctx.save();
            ctx.globalAlpha = 1 - t;
            const rayon = taille * (a.critique ? 0.25 + 1.05 * t : 0.25 + 0.6 * t);
            ctx.beginPath();
            ctx.arc(c.x, c.y - taille * 0.15, rayon, 0, Math.PI * 2);
            ctx.strokeStyle = a.couleur || '#ffd08a';
            ctx.lineWidth = Math.max(a.critique ? 3 : 2, taille * (a.critique ? 0.16 : 0.1));
            ctx.stroke();
            ctx.fillStyle = a.critique ? 'rgba(255, 241, 166, 0.18)' : 'rgba(255, 208, 138, 0.10)';
            ctx.fill();
            if (a.critique) {
                ctx.translate(c.x, c.y);
                ctx.rotate(t * Math.PI * 0.75);
                ctx.strokeStyle = '#fff1a6';
                ctx.lineWidth = Math.max(2, taille * 0.07);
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
            const y = c.y - taille * 0.72 - t * taille * 0.9;
            ctx.font = 'bold ' + Math.max(12, Math.round(taille * 0.5)) + 'px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = Math.max(3, taille * 0.12);
            ctx.strokeStyle = 'rgba(7, 11, 16, 0.85)';
            ctx.strokeText(a.texte, c.x, y);
            ctx.fillStyle = a.couleur || COULEURS.texte;
            ctx.fillText(a.texte, c.x, y);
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
    dessinerFond(ctx, largeur, hauteur);
    if (!partie) return;
    dessinerCarte(ctx, partie, cadrage);
    dessinerSurbrillances(ctx, etat);

    const jeuActif = partie.phase === 'joueur' && !partie.resultat;
    const deplacements = (animations || []).filter(a => a.type === 'deplacement' &&
        temps >= a.debut && temps <= a.debut + a.duree);
    const unites = [];
    for (const u of partie.unites) {
        if (u.pv <= 0 || !dansCarte(partie.carte, u.q, u.r)) continue;
        const anim = deplacements.find(a => a.unite === u);
        const centre = anim ? centreInterpole(anim, temps, cadrage) : centreHex(u.q, u.r, cadrage);
        if (centre) unites.push({ unite: u, centre });
    }
    unites.sort((a, b) => a.centre.y - b.centre.y);
    for (const item of unites) {
        dessinerUnite(ctx, item.unite, cadrage, selection, jeuActif, partie.phase === 'deploiement', item.centre);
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
