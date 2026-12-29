// ---------------------------------------------------------------------------
// rendu3d.js — RENDU THREE.JS (WebGL) du jeu WH40k : terrain hexagonal en
// relief, personnages low-poly procéduraux, décors, lumières, ombres et
// effets. Aucun asset externe : tout est généré par le code.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { versPixel, depuisPixel, dansCarte, offsetVersAxial, cle } from './hex.js';

export const TAILLE = 1;             // rayon d'une case (unités monde)
export const EPAISSEUR = 0.28;       // épaisseur des dalles
export const HAUTEUR_OBSTACLE = 1.1; // hauteur des blocs de ruine

// --- PRNG déterministe (les décors sont reproductibles) ---------------------
function mulberry32(graine) {
    let a = graine >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash3(q, r, s) {
    let h = (q * 374761393 + r * 668265263 + (s || 0) * 144665) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// --- Textures procédurales (canvas 2D → CanvasTexture) ---------------------
function textureBruit(base, amplitude, fissures, graine, taille) {
    const t = taille || 128;
    const c = document.createElement('canvas');
    c.width = c.height = t;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, t, t);
    const alea = mulberry32(graine || 1);
    for (let i = 0; i < 700; i++) {
        const x = alea() * t;
        const y = alea() * t;
        const v = Math.round((alea() - 0.5) * 2 * amplitude);
        g.fillStyle = 'rgba(' + (110 + v) + ',' + (118 + v) + ',' + (130 + v) + ',0.10)';
        g.fillRect(x, y, 2 + alea() * 4, 2 + alea() * 4);
    }
    if (fissures) {
        g.strokeStyle = 'rgba(6,10,16,0.38)';
        for (let i = 0; i < fissures; i++) {
            g.lineWidth = 0.8 + alea() * 1.4;
            g.beginPath();
            let x = alea() * t;
            let y = alea() * t;
            g.moveTo(x, y);
            for (let j = 0; j < 5; j++) {
                x += (alea() - 0.5) * 36;
                y += (alea() - 0.5) * 36;
                g.lineTo(x, y);
            }
            g.stroke();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

function textureDisque(centre, bord) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, centre);
    grad.addColorStop(0.55, centre);
    grad.addColorStop(1, bord);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// --- Repère : carte hexagonale (offset) ↔ monde three.js (x, z) -------------
function creerRepere(carte) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let ligne = 0; ligne < carte.hauteur; ligne++) {
        for (const col of [0, carte.largeur - 1]) {
            const a = offsetVersAxial(col, ligne);
            const p = versPixel(a.q, a.r, TAILLE);
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minZ = Math.min(minZ, p.y);
            maxZ = Math.max(maxZ, p.y);
        }
    }
    return {
        carte,
        centreX: (minX + maxX) / 2,
        centreZ: (minZ + maxZ) / 2,
        largeur: maxX - minX + Math.sqrt(3),
        profondeur: maxZ - minZ + 2,
    };
}

function mondeDepuisCase(repere, q, r) {
    const p = versPixel(q, r, TAILLE);
    return { x: p.x - repere.centreX, z: p.y - repere.centreZ };
}

function caseDepuisMonde(repere, x, z) {
    return depuisPixel(x + repere.centreX, z + repere.centreZ, TAILLE);
}

// --- Petits utilitaires géométrie ------------------------------------------
function materiauStandard(params) {
    return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.82, metalness: 0.06 }, params));
}

function ajouterMesh(parent, geometrie, materiau, x, y, z) {
    const mesh = new THREE.Mesh(geometrie, materiau);
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

// Géométries unitaires partagées + cache de matériaux (par couleur).
const GEO = {
    boite: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 14, 10),
    cylindre: new THREE.CylinderGeometry(1, 1, 1, 10),
    cone: new THREE.CylinderGeometry(0.02, 1, 1, 10),
    anneau: new THREE.RingGeometry(0.62, 0.74, 32),
};
const MATERIAUX = new Map();

function mat(couleur, options) {
    const cleMat = couleur + '|' + JSON.stringify(options || {});
    if (!MATERIAUX.has(cleMat)) {
        MATERIAUX.set(cleMat, materiauStandard(Object.assign({ color: couleur }, options || {})));
    }
    return MATERIAUX.get(cleMat);
}

function boite(parent, materiau, sx, sy, sz, x, y, z) {
    const m = ajouterMesh(parent, GEO.boite, materiau, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
}

function sphere(parent, materiau, r, x, y, z, ecrasement) {
    const m = ajouterMesh(parent, GEO.sphere, materiau, x, y, z);
    m.scale.set(r, r * (ecrasement || 1), r);
    return m;
}

function cylindre(parent, materiau, r, h, x, y, z, rBas) {
    const m = ajouterMesh(parent, GEO.cylindre, materiau, x, y, z);
    m.scale.set(r, h, r);
    if (rBas != null) {
        // cylindre conique (cône) : géométrie dédiée
        m.geometry = GEO.cone;
        m.scale.set(r, h, r);
    }
    return m;
}

function cone(parent, materiau, r, h, x, y, z) {
    const m = ajouterMesh(parent, GEO.cone, materiau, x, y, z);
    m.scale.set(r, h, r);
    return m;
}

// --- Palette des factions ---------------------------------------------------
const COULEURS = {
    marine: 0x1f47ad,
    marineClair: 0x3f6ad8,
    archiviste: 0x25346f,
    ambre: 0xf2a94b,
    or: 0xd9a441,
    metal: 0x1e232b,
    metalClair: 0x565f6d,
    visiere: 0x8fe6ff,
    necron: 0x5c6a62,
    necronSombre: 0x333b36,
    necronVert: 0x59ffa8,
    orkPeau: 0x5f9440,
    orkArmure: 0x7c2e24,
    orkCuir: 0x4a3423,
    orkDent: 0xe8e2c8,
    scarabee: 0x3f7a55,
};

/** Space Marine low-poly (Sergent, Space Marine, Archiviste). */
function creerMarine3D(classe, typeArme, couleurEquipe) {
    const g = new THREE.Group();
    const armure = mat(classe === 'archiviste' ? COULEURS.archiviste : COULEURS.marine, { roughness: 0.55, metalness: 0.25 });
    const armureClaire = mat(classe === 'archiviste' ? 0x3a4f9e : COULEURS.marineClair, { roughness: 0.5, metalness: 0.25 });
    const accent = mat(couleurEquipe || COULEURS.ambre, { roughness: 0.45, metalness: 0.3 });
    const sombre = mat(COULEURS.metal, { roughness: 0.6, metalness: 0.4 });
    const or = mat(COULEURS.or, { roughness: 0.4, metalness: 0.6 });
    const lumineux = mat(COULEURS.visiere, { emissive: 0x2b9bd0, emissiveIntensity: 0.9 });

    // jambes et bottes
    for (const cote of [-1, 1]) {
        boite(g, sombre, 0.24, 0.16, 0.34, cote * 0.17, 0.08, 0.03);
        boite(g, armure, 0.22, 0.44, 0.24, cote * 0.17, 0.38, 0);
        sphere(g, accent, 0.12, cote * 0.17, 0.46, 0.11, 0.8);
    }
    // bassin, torse, ceinture
    boite(g, sombre, 0.58, 0.12, 0.36, 0, 0.6, 0);
    boite(g, armure, 0.6, 0.5, 0.38, 0, 0.88, 0);
    boite(g, armureClaire, 0.34, 0.24, 0.08, 0, 0.93, 0.2);
    boite(g, or, 0.14, 0.14, 0.04, 0, 0.93, 0.245);
    // épaulières
    for (const cote of [-1, 1]) {
        sphere(g, accent, 0.26, cote * 0.4, 1.08, 0, 0.7);
    }
    // tête et visière
    sphere(g, armureClaire, 0.19, 0, 1.22, 0.02, 1.02);
    boite(g, sombre, 0.24, 0.07, 0.06, 0, 1.22, 0.19);
    boite(g, lumineux, 0.2, 0.035, 0.02, 0, 1.22, 0.215);
    if (classe === 'sergent') {
        cone(g, accent, 0.09, 0.22, 0, 1.44, -0.02);
    }
    // sac à dos
    boite(g, sombre, 0.42, 0.46, 0.24, 0, 0.95, -0.3);
    boite(g, armureClaire, 0.3, 0.1, 0.06, 0, 1.12, -0.42);
    // bras et arme
    for (const cote of [-1, 1]) {
        boite(g, armure, 0.16, 0.4, 0.18, cote * 0.4, 0.84, 0.04);
        sphere(g, accent, 0.11, cote * 0.4, 0.96, 0.06, 0.9);
    }
    if (typeArme === 'melee') {
        // épée tronçonneuse tenue devant
        boite(g, sombre, 0.06, 0.12, 0.2, 0.34, 0.68, 0.24);
        boite(g, mat(0xcdd6e0, { roughness: 0.3, metalness: 0.8 }), 0.05, 0.72, 0.14, 0.34, 1.1, 0.3);
    } else {
        // bolter
        boite(g, sombre, 0.14, 0.18, 0.52, 0.34, 0.76, 0.3);
        boite(g, mat(COULEURS.metalClair, { roughness: 0.4, metalness: 0.7 }), 0.06, 0.06, 0.22, 0.34, 0.79, 0.6);
    }
    if (classe === 'archiviste') {
        cone(g, mat(0x1a2450, { roughness: 0.8 }), 0.26, 0.36, 0, 1.32, -0.04);
        cylindre(g, sombre, 0.04, 1.3, -0.4, 0.72, 0.24);
        sphere(g, mat(COULEURS.necronVert, { emissive: 0x2fbf7a, emissiveIntensity: 1.1 }), 0.1, -0.4, 1.4, 0.24);
    }
    return g;
}

/** Nécron low-poly (guerrier, immortel, seigneur). */
function creerNecron3D(type) {
    const g = new THREE.Group();
    const metal = mat(COULEURS.necron, { roughness: 0.45, metalness: 0.65 });
    const sombre = mat(COULEURS.necronSombre, { roughness: 0.5, metalness: 0.6 });
    const vert = mat(COULEURS.necronVert, { emissive: 0x2bd68a, emissiveIntensity: 1.3 });
    const seigneur = type === 'seigneurNecron';

    for (const cote of [-1, 1]) {
        cylindre(g, sombre, 0.075, 0.56, cote * 0.13, 0.28, 0);
        boite(g, sombre, 0.18, 0.08, 0.3, cote * 0.13, 0.04, 0.04);
    }
    boite(g, sombre, 0.36, 0.14, 0.24, 0, 0.6, 0);
    const torse = cylindre(g, metal, 0.2, 0.52, 0, 0.92, 0, true);
    torse.rotation.y = Math.PI / 6;
    for (let i = 0; i < 3; i++) boite(g, sombre, 0.3 - i * 0.02, 0.045, 0.05, 0, 0.8 + i * 0.13, 0.2);
    for (const cote of [-1, 1]) {
        sphere(g, metal, 0.13, cote * 0.3, 1.1, 0, 0.85);
        cylindre(g, sombre, 0.06, 0.5, cote * 0.32, 0.86, 0.06);
    }
    boite(g, metal, 0.22, 0.24, 0.24, 0, 1.28, 0.01);
    boite(g, vert, 0.18, 0.07, 0.03, 0, 1.3, 0.135);

    if (seigneur) {
        const baton = cylindre(g, sombre, 0.035, 1.8, 0.42, 0.92, 0.24);
        baton.rotation.z = -0.12;
        sphere(g, vert, 0.11, 0.53, 1.78, 0.24);
        boite(g, mat(0x1b2226, { roughness: 0.9 }), 0.62, 0.95, 0.06, 0, 0.95, -0.26);
        g.scale.setScalar(1.28);
    } else {
        const canon = cylindre(g, mat(COULEURS.metalClair, { roughness: 0.4, metalness: 0.7 }), 0.05, 0.8, 0.32, 0.9, 0.3);
        canon.rotation.x = Math.PI / 2;
        boite(g, sombre, 0.1, 0.14, 0.24, 0.32, 0.86, 0.3);
    }
    return g;
}

/** Ork low-poly (boyz, nob, loota). */
function creerOrk3D(type) {
    const g = new THREE.Group();
    const peau = mat(COULEURS.orkPeau, { roughness: 0.85 });
    const armure = mat(COULEURS.orkArmure, { roughness: 0.75, metalness: 0.15 });
    const cuir = mat(COULEURS.orkCuir, { roughness: 0.9 });
    const metal = mat(COULEURS.metalClair, { roughness: 0.5, metalness: 0.5 });
    const dent = mat(COULEURS.orkDent, { roughness: 0.6 });
    const rouge = mat(0xc23b2e, { emissive: 0x4a0f08, emissiveIntensity: 0.6 });

    for (const cote of [-1, 1]) {
        boite(g, cuir, 0.26, 0.16, 0.36, cote * 0.18, 0.08, 0.03);
        boite(g, peau, 0.24, 0.34, 0.28, cote * 0.18, 0.3, 0);
    }
    boite(g, armure, 0.72, 0.46, 0.5, 0, 0.7, 0);
    sphere(g, peau, 0.34, 0, 0.74, 0.16, 0.75);
    for (const cote of [-1, 1]) {
        sphere(g, metal, 0.24, cote * 0.46, 0.98, 0, 0.75);
        cone(g, metal, 0.07, 0.2, cote * 0.5, 1.14, 0);
        cylindre(g, peau, 0.11, 0.46, cote * 0.5, 0.7, 0.06);
    }
    sphere(g, peau, 0.23, 0, 1.12, 0.06);
    boite(g, peau, 0.3, 0.16, 0.2, 0, 1.02, 0.16);
    for (const cote of [-1, 1]) {
        cone(g, dent, 0.035, 0.12, cote * 0.1, 1.12, 0.24);
        cone(g, peau, 0.07, 0.2, cote * 0.26, 1.2, 0.04);
        sphere(g, rouge, 0.04, cote * 0.1, 1.19, 0.24);
    }
    if (type === 'loota') {
        const lance = cylindre(g, metal, 0.11, 0.85, 0.4, 0.95, 0.25);
        lance.rotation.x = Math.PI / 2;
        boite(g, armure, 0.16, 0.16, 0.3, 0.4, 0.86, 0.05);
    } else {
        boite(g, cuir, 0.06, 0.5, 0.08, 0.5, 0.6, 0.2);
        boite(g, metal, 0.08, 0.4, 0.3, 0.5, 0.95, 0.28);
    }
    if (type === 'boyz') g.scale.setScalar(0.95);
    if (type === 'nob') g.scale.setScalar(1.12);
    return g;
}

/** Scarabée nécron (petite créature volante). */
function creerScarabee3D() {
    const g = new THREE.Group();
    const corps = mat(COULEURS.scarabee, { roughness: 0.5, metalness: 0.4 });
    const sombre = mat(COULEURS.necronSombre, { roughness: 0.6, metalness: 0.5 });
    const vert = mat(COULEURS.necronVert, { emissive: 0x2bd68a, emissiveIntensity: 1.2 });
    sphere(g, corps, 0.26, 0, 0.28, 0, 0.62);
    sphere(g, sombre, 0.15, 0, 0.24, 0.22, 0.8);
    for (const cote of [-1, 1]) {
        sphere(g, vert, 0.045, cote * 0.09, 0.28, 0.32);
        for (let i = 0; i < 3; i++) {
            const patte = cylindre(g, sombre, 0.022, 0.32, cote * 0.26, 0.18, 0.14 - i * 0.16);
            patte.rotation.z = cote * 1.1;
        }
    }
    return g;
}

/** Modèle 3D d'une unité de combat (retourne le groupe + sa hauteur). */
function creerModeleUnite(unite) {
    if (unite.estMarine) {
        const typeArme = unite.arme && unite.arme.type === 'melee' ? 'melee' : 'distance';
        const g = creerMarine3D(unite.classe, typeArme, COULEURS.ambre);
        g.rotation.y = Math.PI / 2; // regarde vers la droite (+x)
        return { modele: g, hauteur: 1.55 };
    }
    switch (unite.type) {
        case 'scarabee': {
            const g = creerScarabee3D();
            g.rotation.y = -Math.PI / 2;
            return { modele: g, hauteur: 0.85 };
        }
        case 'boyz':
        case 'nob':
        case 'loota': {
            const g = creerOrk3D(unite.type);
            g.rotation.y = -Math.PI / 2;
            return { modele: g, hauteur: unite.type === 'nob' ? 1.7 : 1.45 };
        }
        case 'seigneurNecron': {
            const g = creerNecron3D('seigneurNecron');
            g.rotation.y = -Math.PI / 2;
            return { modele: g, hauteur: 2.05 };
        }
        default: {
            const g = creerNecron3D(unite.type);
            g.rotation.y = -Math.PI / 2;
            return { modele: g, hauteur: 1.6 };
        }
    }
}

// --- Sprites : barre de vie et textes flottants -----------------------------
function creerSpriteBarre() {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 16;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const materiau = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(materiau);
    sprite.scale.set(1.05, 0.17, 1);
    sprite.renderOrder = 20;
    sprite.userData = { canvas: c, ctx: c.getContext('2d'), texture: tex, dernier: '' };
    return sprite;
}

function dessinerBarre(sprite, pv, pvMax) {
    const marque = pv + '/' + pvMax;
    if (sprite.userData.dernier === marque) return;
    sprite.userData.dernier = marque;
    const g = sprite.userData.ctx;
    const L = sprite.userData.canvas.width;
    const H = sprite.userData.canvas.height;
    g.clearRect(0, 0, L, H);
    g.fillStyle = 'rgba(7,11,16,0.88)';
    g.fillRect(0, 0, L, H);
    const ratio = pvMax > 0 ? Math.max(0, Math.min(1, pv / pvMax)) : 0;
    g.fillStyle = ratio > 0.55 ? '#6fcf7a' : ratio > 0.3 ? '#f2a94b' : '#c4443a';
    g.fillRect(2, 2, Math.round((L - 4) * ratio), H - 4);
    sprite.userData.texture.needsUpdate = true;
}

function creerSpriteTexte(texte, couleur) {
    const c = document.createElement('canvas');
    let g = c.getContext('2d');
    g.font = 'bold 44px ui-monospace, monospace';
    const largeur = Math.max(96, Math.ceil(g.measureText(texte).width) + 30);
    c.width = largeur;
    c.height = 64;
    g = c.getContext('2d');
    g.font = 'bold 44px ui-monospace, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(6,10,16,0.92)';
    g.strokeText(texte, largeur / 2, 34);
    g.fillStyle = couleur || '#e6e2d6';
    g.fillText(texte, largeur / 2, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const materiau = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(materiau);
    const echelle = 0.012;
    sprite.scale.set(largeur * echelle, 64 * echelle, 1);
    sprite.renderOrder = 30;
    return sprite;
}

// --- Fabrique du rendu 3D ---------------------------------------------------
export function creerRendu3D(canvas) {
    if (typeof window === 'undefined' || !canvas) return null;
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
        if (typeof window !== 'undefined') window.__erreurWebGL = e && e.message;
        if (typeof console !== 'undefined') console.warn('WH40k : WebGL indisponible, repli 2D —', e && e.message);
        return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1018);
    scene.fog = new THREE.Fog(0x0a1018, 26, 56);
    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 140);

    // Lumières : ciel froid + soleil chaud (ombres) + contre-jour bleu
    scene.add(new THREE.HemisphereLight(0x9db8ff, 0x261d14, 0.6));
    const soleil = new THREE.DirectionalLight(0xffeed6, 2.4);
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(2048, 2048);
    soleil.shadow.bias = -0.0006;
    soleil.shadow.normalBias = 0.03;
    scene.add(soleil);
    scene.add(soleil.target);
    const appoint = new THREE.DirectionalLight(0x6f8fff, 0.85);
    appoint.position.set(7, 7, -9);
    scene.add(appoint);

    // Groupes de la scène
    const groupeTerrain = new THREE.Group();
    const groupeUnites = new THREE.Group();
    const groupeCalques = new THREE.Group();
    const groupeEffets = new THREE.Group();
    scene.add(groupeTerrain, groupeUnites, groupeCalques, groupeEffets);

    // Ciel : grand dôme avec un dégradé nocturne (texture procédurale)
    const cielCanvas = document.createElement('canvas');
    cielCanvas.width = 16;
    cielCanvas.height = 256;
    const gCiel = cielCanvas.getContext('2d');
    const degradeCiel = gCiel.createLinearGradient(0, 0, 0, 256);
    degradeCiel.addColorStop(0, '#05080f');
    degradeCiel.addColorStop(0.42, '#0a1626');
    degradeCiel.addColorStop(0.5, '#1f3550');
    degradeCiel.addColorStop(0.56, '#0a1018');
    degradeCiel.addColorStop(1, '#04070b');
    gCiel.fillStyle = degradeCiel;
    gCiel.fillRect(0, 0, 16, 256);
    const textureCiel = new THREE.CanvasTexture(cielCanvas);
    textureCiel.colorSpace = THREE.SRGBColorSpace;
    const ciel = new THREE.Mesh(
        new THREE.SphereGeometry(70, 24, 16),
        new THREE.MeshBasicMaterial({ map: textureCiel, side: THREE.BackSide, fog: false }),
    );
    ciel.position.y = 4;
    scene.add(ciel);

    // Textures procédurales (partagées entre les missions)
    const textesDalles = [
        textureBruit('#3c4856', 30, 2, 101),
        textureBruit('#34404e', 30, 3, 102),
        textureBruit('#2d3845', 26, 1, 103),
    ];
    const texteRoche = textureBruit('#48505c', 40, 5, 104);
    const materiauxDalles = textesDalles.map(tex => new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.93, metalness: 0.03,
    }));
    const materiauRoche = new THREE.MeshStandardMaterial({ map: texteRoche, roughness: 0.95, metalness: 0.02 });
    const materiauSol = new THREE.MeshStandardMaterial({ color: 0x0c141d, roughness: 1, metalness: 0 });
    const materiauHerbe = new THREE.MeshStandardMaterial({ color: 0x3e6b3a, roughness: 0.95 });
    const materiauGravats = new THREE.MeshStandardMaterial({ color: 0x4a5462, roughness: 0.9 });
    const materiauAnneauJoueur = new THREE.MeshBasicMaterial({ color: 0xf2a94b, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    const materiauAnneauEnnemi = new THREE.MeshBasicMaterial({ color: 0xc4443a, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    const materiauHalo = new THREE.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });

    // Géométries créées une fois pour toutes
    const geoDalle = new THREE.CylinderGeometry(0.95, 0.99, EPAISSEUR, 6, 1);
    const geoBloc = new THREE.CylinderGeometry(0.82, 0.95, HAUTEUR_OBSTACLE * 0.7, 5, 1);
    const geoRocher = new THREE.IcosahedronGeometry(0.5, 0);
    const geoGravats = new THREE.TetrahedronGeometry(0.13, 0);
    const geoTouffe = new THREE.ConeGeometry(0.07, 0.3, 5);
    const geoHexCalque = new THREE.CylinderGeometry(0.86, 0.86, 0.02, 6, 1);
    const geoAnneauCible = new THREE.RingGeometry(0.66, 0.82, 6);
    const geoDisqueZone = new THREE.RingGeometry(0.74, 0.93, 6);
    const geoAnneauSelection = new THREE.RingGeometry(0.7, 0.88, 6);
    const geoHaloDeploiement = new THREE.RingGeometry(0.78, 0.98, 6);
    const geoDisqueImpact = new THREE.RingGeometry(0.3, 0.42, 24);
    const geoDisqueZoneEffet = new THREE.RingGeometry(0.55, 1.05, 24);

    const GEOMETRIES_PARTAGEES = new Set([
        ...Object.values(GEO), geoDalle, geoBloc, geoRocher, geoGravats, geoTouffe,
        geoHexCalque, geoAnneauCible, geoDisqueZone, geoAnneauSelection, geoHaloDeploiement,
        geoDisqueImpact, geoDisqueZoneEffet,
    ]);
    const MATERIAUX_PARTAGES = new Set([
        ...MATERIAUX.values(), ...materiauxDalles, materiauRoche, materiauSol,
        materiauHerbe, materiauGravats, materiauAnneauJoueur, materiauAnneauEnnemi, materiauHalo,
    ]);
    const TEXTURES_PARTAGEES = new Set([...textesDalles, texteRoche]);

    // --- État du rendu ------------------------------------------------------
    let repere = null;
    let partieCourante = null;
    const visuels = new Map();       // id d'unité → { racine, modele, barre, ... }
    const effets = [];               // effets 3D éphémères en cours
    const morceaux = [];             // objets 3D à retirer à la fin d'une animation

    function libererObjet(objet) {
        objet.traverse((o) => {
            if (o.isSprite) {
                if (o.material) {
                    if (o.material.map) o.material.map.dispose();
                    o.material.dispose();
                }
                return;
            }
            if (o.geometry && !GEOMETRIES_PARTAGEES.has(o.geometry)) o.geometry.dispose();
            if (o.material) {
                for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
                    if (MATERIAUX_PARTAGES.has(m)) continue;
                    if (m.map && !TEXTURES_PARTAGEES.has(m.map)) m.map.dispose();
                    m.dispose();
                }
            }
        });
    }

    function viderGroupe(groupe) {
        while (groupe.children.length) {
            const enfant = groupe.children[groupe.children.length - 1];
            groupe.remove(enfant);
            libererObjet(enfant);
        }
    }

    // --- Caméra : plongée de 56° qui cadre toute la carte -------------------
    function cadrerCamera() {
        if (!repere) return;
        const aspect = camera.aspect || 16 / 9;
        const angle = 56 * Math.PI / 180;
        const fovRad = camera.fov * Math.PI / 180;
        const dH = (repere.profondeur * Math.sin(angle) + 2.6) / (2 * Math.tan(fovRad / 2));
        const dL = (repere.largeur + 1.4) / (2 * Math.tan(fovRad / 2) * aspect);
        const distance = Math.max(dH, dL) * 0.98;
        camera.position.set(0, Math.sin(angle) * distance, Math.cos(angle) * distance + 0.5);
        camera.lookAt(0, 0.2, 0.45);
        camera.updateProjectionMatrix();

        const portee = Math.max(repere.largeur, repere.profondeur) * 0.75 + 2;
        soleil.position.set(-repere.largeur * 0.3, 16, repere.profondeur * 0.25 + 3);
        soleil.target.position.set(0, 0, 0);
        soleil.shadow.camera.left = -portee;
        soleil.shadow.camera.right = portee;
        soleil.shadow.camera.top = portee;
        soleil.shadow.camera.bottom = -portee;
        soleil.shadow.camera.near = 1;
        soleil.shadow.camera.far = 46;
        soleil.shadow.camera.updateProjectionMatrix();
        scene.fog.near = distance * 0.85;
        scene.fog.far = distance * 1.75;
    }

    // --- Calques au sol (cases atteignables, cibles, zone, sélection) -------
    function creerPool(geometrie, materiau, y, rotX) {
        return { geometrie, materiau, y, rotX: !!rotX, meshes: [] };
    }
    const pools = {
        cases: creerPool(geoHexCalque, new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.42, depthWrite: false }), 0.025, false),
        cibles: creerPool(geoAnneauCible, new THREE.MeshBasicMaterial({ color: 0xc4443a, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }), 0.045, true),
        alliees: creerPool(geoAnneauCible, new THREE.MeshBasicMaterial({ color: 0x5fb49c, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), 0.045, true),
        zone: creerPool(geoDisqueZone, new THREE.MeshBasicMaterial({ color: 0x5fb49c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), 0.035, true),
        deploiement: creerPool(geoHexCalque, new THREE.MeshBasicMaterial({ color: 0x2fd68e, transparent: true, opacity: 0.42, depthWrite: false }), 0.028, false),
    };
    const anneauSelection = new THREE.Mesh(geoAnneauSelection, new THREE.MeshBasicMaterial({
        color: 0xf2a94b, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false,
    }));
    anneauSelection.rotation.x = -Math.PI / 2;
    anneauSelection.visible = false;
    anneauSelection.renderOrder = 6;
    groupeCalques.add(anneauSelection);

    function placerPool(pool, cases) {
        let visibles = 0;
        for (const c of cases) {
            let mesh = pool.meshes[visibles];
            if (!mesh) {
                mesh = new THREE.Mesh(pool.geometrie, pool.materiau);
                if (pool.rotX) mesh.rotation.x = -Math.PI / 2;
                mesh.renderOrder = 4;
                groupeCalques.add(mesh);
                pool.meshes.push(mesh);
            }
            const pos = mondeDepuisCase(repere, c.q, c.r);
            mesh.position.set(pos.x, pool.y, pos.z);
            mesh.visible = true;
            visibles++;
        }
        for (let i = visibles; i < pool.meshes.length; i++) pool.meshes[i].visible = false;
    }

    // --- Terrain : sol, dalles hexagonales, ruines, petits décors -----------
    function ajouterDecor(pos, q, r) {
        const angle = hash3(q, r, 23) * Math.PI * 2;
        const dx = Math.cos(angle) * 0.46;
        const dz = Math.sin(angle) * 0.46;
        const type = Math.floor(hash3(q, r, 25) * 3);
        if (type === 0) {
            for (let i = 0; i < 3; i++) {
                const brin = new THREE.Mesh(geoTouffe, materiauHerbe);
                brin.position.set(pos.x + dx + (i - 1) * 0.08, 0.15, pos.z + dz + (i % 2) * 0.06);
                brin.rotation.z = (i - 1) * 0.2;
                brin.castShadow = true;
                groupeTerrain.add(brin);
            }
        } else if (type === 1) {
            for (let i = 0; i < 2; i++) {
                const gravat = new THREE.Mesh(geoGravats, materiauGravats);
                gravat.position.set(pos.x + dx + i * 0.1, 0.07, pos.z + dz - i * 0.06);
                gravat.rotation.set(hash3(q, r, 30 + i) * 3, hash3(q, r, 32 + i) * 3, 0);
                gravat.castShadow = true;
                groupeTerrain.add(gravat);
            }
        } else {
            const bloc = new THREE.Mesh(GEO.boite, materiauGravats);
            bloc.position.set(pos.x + dx, 0.1, pos.z + dz);
            bloc.scale.set(0.22, 0.2, 0.28);
            bloc.rotation.y = hash3(q, r, 34) * Math.PI;
            bloc.castShadow = true;
            groupeTerrain.add(bloc);
        }
    }

    function construireTerrain(partie) {
        viderGroupe(groupeTerrain);
        const sol = new THREE.Mesh(
            new THREE.CircleGeometry(Math.max(repere.largeur, repere.profondeur) * 1.5, 40),
            materiauSol,
        );
        sol.rotation.x = -Math.PI / 2;
        sol.position.y = -EPAISSEUR - 0.02;
        sol.receiveShadow = true;
        groupeTerrain.add(sol);

        for (let ligne = 0; ligne < partie.carte.hauteur; ligne++) {
            for (let col = 0; col < partie.carte.largeur; col++) {
                const a = offsetVersAxial(col, ligne);
                const pos = mondeDepuisCase(repere, a.q, a.r);
                if (partie.obstacles.has(cle(a.q, a.r))) {
                    const bloc = new THREE.Mesh(geoBloc, materiauRoche);
                    bloc.position.set(pos.x, HAUTEUR_OBSTACLE * 0.35, pos.z);
                    bloc.rotation.y = hash3(a.q, a.r, 5) * Math.PI;
                    bloc.castShadow = true;
                    bloc.receiveShadow = true;
                    groupeTerrain.add(bloc);
                    const rocher = new THREE.Mesh(geoRocher, materiauRoche);
                    rocher.position.set(
                        pos.x + (hash3(a.q, a.r, 9) - 0.5) * 0.28,
                        HAUTEUR_OBSTACLE * 0.74,
                        pos.z + (hash3(a.q, a.r, 11) - 0.5) * 0.28,
                    );
                    rocher.rotation.set(hash3(a.q, a.r, 12) * 3, hash3(a.q, a.r, 13) * 3, hash3(a.q, a.r, 14) * 3);
                    rocher.scale.setScalar(0.7 + hash3(a.q, a.r, 15) * 0.45);
                    rocher.castShadow = true;
                    rocher.receiveShadow = true;
                    groupeTerrain.add(rocher);
                    continue;
                }
                const dalle = new THREE.Mesh(geoDalle, materiauxDalles[Math.floor(hash3(a.q, a.r, 7) * 3)]);
                dalle.position.set(pos.x, -EPAISSEUR / 2, pos.z);
                dalle.receiveShadow = true;
                groupeTerrain.add(dalle);
                if (hash3(a.q, a.r, 21) > 0.74) ajouterDecor(pos, a.q, a.r);
            }
        }
    }

    // --- Unités : modèle + anneau d'équipe + barre de vie -------------------
    const ECHELLE_UNITE = 1.28; // personnages bien visibles, façon Tacticus

    function creerVisuel(unite) {
        const racine = new THREE.Group();
        const pos = mondeDepuisCase(repere, unite.q, unite.r);
        racine.position.set(pos.x, 0, pos.z);
        racine.visible = dansCarte(partieCourante.carte, unite.q, unite.r);
        const construit = creerModeleUnite(unite);
        construit.modele.scale.multiplyScalar(ECHELLE_UNITE);
        const hauteur = construit.hauteur * ECHELLE_UNITE;
        racine.add(construit.modele);
        const anneau = new THREE.Mesh(
            GEO.anneau,
            unite.equipe === 'joueur' ? materiauAnneauJoueur : materiauAnneauEnnemi,
        );
        anneau.rotation.x = -Math.PI / 2;
        anneau.position.y = 0.03;
        anneau.renderOrder = 2;
        racine.add(anneau);
        // Halo cyan façon Tacticus : visible seulement pendant le déploiement,
        // sur les héros déjà placés.
        const halo = new THREE.Mesh(geoHaloDeploiement, materiauHalo);
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.04;
        halo.renderOrder = 3;
        halo.visible = false;
        racine.add(halo);
        const barre = creerSpriteBarre();
        barre.position.y = hauteur + 0.3;
        racine.add(barre);
        dessinerBarre(barre, unite.pv, unite.pvMax);
        groupeUnites.add(racine);
        const visuel = {
            unite,
            racine,
            modele: construit.modele,
            barre,
            anneau,
            halo,
            hauteur,
            phase: hash3(unite.q, unite.r, 3) * Math.PI * 2,
            survol: construit.modele.position.y,
            mort: null,
        };
        visuels.set(unite.id, visuel);
        return visuel;
    }

    function construireUnites(partie) {
        viderGroupe(groupeUnites);
        visuels.clear();
        for (const unite of partie.unites) {
            if (unite.pv > 0) creerVisuel(unite);
        }
    }

    // --- Effets 3D éphémères (tirs, impacts, textes, zones) ------------------
    const texteFlash = textureDisque('rgba(255,240,200,1)', 'rgba(255,150,50,0)');

    function creerFlash(couleur, taille) {
        const materiau = new THREE.SpriteMaterial({
            map: texteFlash, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, color: couleur,
        });
        const sprite = new THREE.Sprite(materiau);
        sprite.scale.set(taille, taille, 1);
        sprite.renderOrder = 25;
        return sprite;
    }

    function ajouterEffetTir(a) {
        const de = mondeDepuisCase(repere, a.de.q, a.de.r);
        const vers = mondeDepuisCase(repere, a.vers.q, a.vers.r);
        const couleur = a.equipe === 'joueur' ? 0xffd08a : 0xff8a7a;
        const depart = new THREE.Vector3(de.x, 0.95, de.z);
        const arrivee = new THREE.Vector3(vers.x, 0.95, vers.z);
        const direction = arrivee.clone().sub(depart);
        const longueur = Math.max(0.1, direction.length());
        direction.normalize();
        const geo = new THREE.CylinderGeometry(0.045, 0.045, longueur, 6, 1);
        const materiau = new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.95, depthWrite: false });
        const trait = new THREE.Mesh(geo, materiau);
        trait.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        trait.position.copy(depart).add(arrivee).multiplyScalar(0.5);
        trait.renderOrder = 8;
        groupeEffets.add(trait);
        const flash = creerFlash(couleur, 0.55);
        flash.position.copy(depart);
        groupeEffets.add(flash);
        effets.push({
            debut: a.debut,
            duree: a.duree,
            maj(t) {
                trait.material.opacity = Math.max(0, 0.95 - t * 0.95);
                flash.material.opacity = Math.max(0, 1 - t * 2.4);
                flash.scale.setScalar(0.45 + t * 0.9);
            },
            retirer() {
                groupeEffets.remove(trait, flash);
                trait.geometry.dispose();
                trait.material.dispose();
                flash.material.dispose();
            },
        });
    }

    function ajouterEffetImpact(a) {
        const pos = mondeDepuisCase(repere, a.q, a.r);
        const couleur = a.couleur || '#ffd08a';
        const materiau = new THREE.MeshBasicMaterial({
            color: new THREE.Color(couleur), transparent: true, opacity: 0.9,
            side: THREE.DoubleSide, depthWrite: false,
        });
        const anneau = new THREE.Mesh(geoDisqueImpact, materiau);
        anneau.rotation.x = -Math.PI / 2;
        anneau.position.set(pos.x, 0.09, pos.z);
        anneau.renderOrder = 8;
        groupeEffets.add(anneau);
        const flash = creerFlash(new THREE.Color(couleur).getHex(), 0.9);
        flash.position.set(pos.x, 0.9, pos.z);
        groupeEffets.add(flash);
        let etoile = null;
        if (a.critique) {
            etoile = creerFlash(0xfff1a6, 1.8);
            etoile.position.set(pos.x, 1.35, pos.z);
            groupeEffets.add(etoile);
        }
        effets.push({
            debut: a.debut,
            duree: a.duree,
            maj(t) {
                const facteur = a.critique ? 3.8 : 2.4;
                anneau.scale.setScalar(1 + t * facteur);
                anneau.material.opacity = (a.critique ? 1 : 0.85) * (1 - t);
                flash.material.opacity = (a.critique ? 1 : 0.9) * (1 - t);
                flash.scale.setScalar((a.critique ? 0.8 : 0.5) + t * (a.critique ? 1.8 : 1.1));
                if (etoile) {
                    etoile.rotation.z = t * Math.PI * 2;
                    etoile.material.opacity = 0.95 * (1 - t);
                    etoile.scale.setScalar(0.7 + t * 1.5);
                }
            },
            retirer() {
                groupeEffets.remove(anneau, flash);
                if (etoile) groupeEffets.remove(etoile);
                anneau.material.dispose();
                flash.material.dispose();
                if (etoile) etoile.material.dispose();
            },
        });
    }

    function ajouterEffetTexte(a) {
        const pos = mondeDepuisCase(repere, a.q, a.r);
        const sprite = creerSpriteTexte(a.texte, a.couleur);
        sprite.position.set(pos.x, 1.7, pos.z);
        groupeEffets.add(sprite);
        effets.push({
            debut: a.debut,
            duree: a.duree,
            maj(t) {
                sprite.position.y = 1.7 + t * 0.95;
                sprite.material.opacity = Math.max(0, 1 - t * t);
            },
            retirer() {
                groupeEffets.remove(sprite);
                if (sprite.material.map) sprite.material.map.dispose();
                sprite.material.dispose();
            },
        });
    }

    function ajouterEffetZone(a) {
        const pos = mondeDepuisCase(repere, a.q, a.r);
        const echelle = ((a.rayon || 1) + 0.5) * 1.7;
        const materiau = new THREE.MeshBasicMaterial({
            color: 0x5fb49c, transparent: true, opacity: 0.8,
            side: THREE.DoubleSide, depthWrite: false,
        });
        const anneau = new THREE.Mesh(geoDisqueZoneEffet, materiau);
        anneau.rotation.x = -Math.PI / 2;
        anneau.position.set(pos.x, 0.08, pos.z);
        anneau.renderOrder = 7;
        groupeEffets.add(anneau);
        effets.push({
            debut: a.debut,
            duree: a.duree,
            maj(t) {
                anneau.scale.setScalar((0.4 + t * 0.9) * echelle);
                anneau.material.opacity = 0.8 * (1 - t);
            },
            retirer() {
                groupeEffets.remove(anneau);
                anneau.material.dispose();
            },
        });
    }

    function traiterAnimations(animations) {
        for (const a of animations) {
            if (a._vu3d) continue;
            a._vu3d = true;
            if (a.type === 'tir') ajouterEffetTir(a);
            else if (a.type === 'impact') ajouterEffetImpact(a);
            else if (a.type === 'texte') ajouterEffetTexte(a);
            else if (a.type === 'zone') ajouterEffetZone(a);
        }
    }

    function majEffets(temps) {
        for (let i = effets.length - 1; i >= 0; i--) {
            const e = effets[i];
            const t = (temps - e.debut) / e.duree;
            if (t >= 1) {
                e.retirer();
                effets.splice(i, 1);
            } else {
                e.maj(Math.max(0, t));
            }
        }
    }

    // --- Position animée le long d'un chemin de déplacement ------------------
    function positionAnimee(unite, animations, temps) {
        if (!animations) return null;
        for (const a of animations) {
            if (a.type !== 'deplacement' || a.unite !== unite) continue;
            const chemin = a.chemin || [];
            if (chemin.length === 0) return null;
            const t = Math.max(0, Math.min(1, (temps - a.debut) / Math.max(1, a.duree)));
            const pos = t * (chemin.length - 1);
            const i = Math.min(chemin.length - 2, Math.floor(pos));
            const j = Math.min(chemin.length - 1, i + 1);
            const f = pos - i;
            const p1 = mondeDepuisCase(repere, chemin[i].q, chemin[i].r);
            const p2 = mondeDepuisCase(repere, chemin[j].q, chemin[j].r);
            return { x: p1.x + (p2.x - p1.x) * f, z: p1.z + (p2.z - p1.z) * f };
        }
        return null;
    }

    // --- Synchronisation des unités (positions, PV, morts, flottement) -------
    function synchroUnites(etat, temps) {
        const animations = etat.animations || [];
        for (const unite of partieCourante.unites) {
            let visuel = visuels.get(unite.id);
            if (unite.pv <= 0) {
                if (!visuel) continue;
                if (!visuel.mort) {
                    visuel.mort = { debut: temps };
                    visuel.barre.visible = false;
                }
                const t = Math.min(1, (temps - visuel.mort.debut) / 700);
                visuel.modele.rotation.z = t * Math.PI * 0.5;
                visuel.racine.position.y = -t * 0.35;
                if (t >= 1) {
                    groupeUnites.remove(visuel.racine);
                    libererObjet(visuel.racine);
                    visuels.delete(unite.id);
                }
                continue;
            }
            if (!visuel) visuel = creerVisuel(unite);
            const surPlateau = dansCarte(partieCourante.carte, unite.q, unite.r);
            const enDeploiement = partieCourante.phase === 'deploiement';
            visuel.racine.visible = surPlateau;
            visuel.halo.visible = enDeploiement && surPlateau;
            visuel.anneau.visible = !enDeploiement;
            dessinerBarre(visuel.barre, unite.pv, unite.pvMax);

            const anime = positionAnimee(unite, animations, temps);
            if (anime) {
                visuel.racine.position.x = anime.x;
                visuel.racine.position.z = anime.z;
            } else {
                const pos = mondeDepuisCase(repere, unite.q, unite.r);
                visuel.racine.position.x = pos.x;
                visuel.racine.position.z = pos.z;
            }
            const flotte = unite.type === 'scarabee' ? 0.42 : 0;
            visuel.modele.position.y = visuel.survol + flotte + Math.sin(temps / 520 + visuel.phase) * 0.025;
            // unité sans plus rien à faire : légèrement inclinée en arrière
            if (unite.equipe === 'joueur' && unite.aJoue.action && unite.aJoue.deplacement) {
                visuel.modele.rotation.x = -0.05;
            } else {
                visuel.modele.rotation.x = 0;
            }
        }
    }

    // --- Calques au sol : cases, cibles, zone, sélection ---------------------
    function majCalques(etat, temps) {
        const cases = etat.casesAtteignables instanceof Map
            ? Array.from(etat.casesAtteignables.values()).filter(n => n.cout > 0)
            : [];
        placerPool(pools.cases, cases);
        placerPool(pools.cibles, etat.cibles || []);
        placerPool(pools.alliees, etat.ciblesAlliees || []);
        placerPool(pools.zone, etat.casesZone || []);
        placerPool(pools.deploiement, etat.casesDeploiement || []);
        const pulsation = 1 + Math.sin(temps / 200) * 0.05;
        for (const mesh of pools.cibles.meshes) {
            if (mesh.visible) mesh.scale.set(pulsation, pulsation, 1);
        }
        const selection = etat.selection;
        anneauSelection.material.color.setHex(partieCourante.phase === 'deploiement' ? 0x4fd8ff : 0xf2a94b);
        if (selection && selection.pv > 0) {
            const pos = mondeDepuisCase(repere, selection.q, selection.r);
            anneauSelection.visible = true;
            anneauSelection.position.set(pos.x, 0.05, pos.z);
            const s = 1 + Math.sin(temps / 260) * 0.06;
            anneauSelection.scale.set(s, s, 1);
        } else {
            anneauSelection.visible = false;
        }
    }

    // --- API publique --------------------------------------------------------
    const rayonneur = new THREE.Raycaster();
    const planSol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pointImpact = new THREE.Vector3();
    const coordNdc = new THREE.Vector2();

    function definirPartie(partie) {
        partieCourante = partie;
        repere = creerRepere(partie.carte);
        while (effets.length) effets.pop().retirer();
        viderGroupe(groupeTerrain);
        viderGroupe(groupeUnites);
        visuels.clear();
        construireTerrain(partie);
        construireUnites(partie);
        cadrerCamera();
    }

    function redimensionner(largeur, hauteur) {
        const l = Math.max(1, Math.floor(largeur));
        const h = Math.max(1, Math.floor(hauteur));
        renderer.setSize(l, h, false);
        camera.aspect = l / h;
        camera.updateProjectionMatrix();
        if (repere) cadrerCamera();
    }

    function caseDepuisPixel(x, y, carte) {
        if (!repere) return null;
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        coordNdc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
        rayonneur.setFromCamera(coordNdc, camera);
        if (!rayonneur.ray.intersectPlane(planSol, pointImpact)) return null;
        const c = caseDepuisMonde(repere, pointImpact.x, pointImpact.z);
        return dansCarte(carte || repere.carte, c.q, c.r) ? c : null;
    }

    function dessiner(etat) {
        if (!partieCourante || !repere) return;
        const temps = etat.temps || performance.now();
        traiterAnimations(etat.animations || []);
        synchroUnites(etat, temps);
        majCalques(etat, temps);
        majEffets(temps);
        renderer.render(scene, camera);
    }

    /** Compteurs de debug (utilisés par les tests navigateur). */
    function debug() {
        const compte = (pool) => pool.meshes.filter(m => m.visible).length;
        return {
            cases: compte(pools.cases),
            cibles: compte(pools.cibles),
            alliees: compte(pools.alliees),
            zone: compte(pools.zone),
            deploiement: compte(pools.deploiement),
            calques: groupeCalques.children.length,
            unites: visuels.size,
        };
    }

    /** Position en pixels (CSS) du centre d'une case, projetée à l'écran. */
    function positionEcran(q, r) {
        if (!repere) return null;
        const pos = mondeDepuisCase(repere, q, r);
        const v = new THREE.Vector3(pos.x, 0.1, pos.z).project(camera);
        const rect = canvas.getBoundingClientRect();
        return { x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height };
    }

    function detruire() {
        while (effets.length) effets.pop().retirer();
        viderGroupe(groupeTerrain);
        viderGroupe(groupeUnites);
        viderGroupe(groupeEffets);
        try { renderer.dispose(); } catch (e) { /* rien */ }
    }

    return { est3D: true, definirPartie, redimensionner, caseDepuisPixel, positionEcran, dessiner, detruire, debug };
}

