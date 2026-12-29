// ---------------------------------------------------------------------------
// donnees.js — TOUTES les données du jeu WH40k (factions, personnages, armes,
// capacités, compétences, ennemis, missions).
// Aucun code ici : seulement des objets, faciles à équilibrer ou à renommer.
// ---------------------------------------------------------------------------

// --- Les 5 caractéristiques : 2 points à répartir par niveau --------------
export const CARACTERISTIQUES = {
    endurance: { nom: 'Endurance', effet: '+10 points, jusqu’à 100', plafond: 100 },
    force: { nom: 'Force', effet: '+10 points, jusqu’à 100', plafond: 100 },
    tir: { nom: 'Tir (CT)', effet: '+10 points, jusqu’à 100', plafond: 100 },
    agilite: { nom: 'Agilité', effet: '+10 points, jusqu’à 100', plafond: 100 },
    volonte: { nom: 'Volonté', effet: '+10 points, jusqu’à 100', plafond: 100 },
};

// --- Classes de Space Marines (stats de base) ------------------------------
export const CLASSES = {
    sergent: { nom: 'Sergent', pv: 2, deplacement: 4, force: 40, endurance: 40, sauvegarde: 30, mouvement: 60 },
    spaceMarine: { nom: 'Space Marine', pv: 2, deplacement: 4, force: 40, endurance: 40, sauvegarde: 30, mouvement: 60 },
    archiviste: { nom: 'Archiviste', pv: 2, deplacement: 4, force: 40, endurance: 40, sauvegarde: 30, mouvement: 60 },
};

/** Choix proposés à la création de l'escouade. */
export const CHOIX_DEPART = {
    armes: ['epeeTronconneuse', 'pistoletBolter', 'bolter'],
    capacites: ['ordreBataille', 'tirConcentre', 'charge', 'bouclier'],
};

// --- Armes ------------------------------------------------------------------
// type: 'melee' | 'distance' ; perceArmure: points d'armure ignorés.
export const ARMES = {
    epeeTronconneuse: { nom: 'Épée tronçonneuse', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 2, perceArmure: 20, debloque: 'depart' },
    pistoletBolter: { nom: 'Pistolet bolter', type: 'distance', porteeMin: 1, porteeMax: 2, degats: 1, perceArmure: 10, debloque: 'depart' },
    bolter: { nom: 'Bolter', type: 'distance', porteeMin: 2, porteeMax: 3, degats: 1, perceArmure: 10, debloque: 'depart' },
    epeeEnergetique: { nom: 'Épée énergétique', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 2, perceArmure: 30, debloque: 'mission2' },
    fuseur: { nom: 'Fuseur', type: 'distance', porteeMin: 1, porteeMax: 2, degats: 3, perceArmure: 40, debloque: 'mission2' },
    canonLaser: { nom: 'Canon laser', type: 'distance', porteeMin: 2, porteeMax: 4, degats: 3, perceArmure: 30, debloque: 'mission3' },
    lancePlasma: { nom: 'Lance-plasma', type: 'distance', porteeMin: 2, porteeMax: 3, degats: 3, perceArmure: 30, surchauffe: 1, debloque: 'mission4' },
    gantelet: { nom: 'Gantelet énergétique', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 3, perceArmure: 20, debloque: 'mission4' },
    marteauTonnerre: { nom: 'Marteau tonnerre', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 4, perceArmure: 30, malusDeplacement: 1, debloque: 'mission5' },
};

// --- Armures ----------------------------------------------------------------
export const ARMURES = {
    energetique: { nom: 'Armure énergétique', armure: 10, sauvegarde: 30, deplacement: 0, pv: 0, debloque: 'depart' },
    terminator: { nom: 'Armure terminator', armure: 30, sauvegarde: 20, deplacement: -1, pv: 2, debloque: 'mission4' },
};

// --- Capacités (pouvoirs spéciaux équipables, 1 par marine) ----------------
// cible: 'soi' | 'allie' | 'ennemi' | 'case'
export const CAPACITES = {
    ordreBataille: {
        nom: 'Ordre de bataille', description: '+2 dégâts à un allié pendant 1 tour.',
        recharge: 3, cible: 'allie', portee: 3, effet: { type: 'buffDegats', valeur: 2, duree: 1 },
    },
    tirConcentre: {
        nom: 'Tir concentré', description: 'Attaque à +50 % sur une cible.',
        recharge: 2, cible: 'ennemi', portee: null, effet: { type: 'attaque', multiplicateur: 1.5 },
    },
    charge: {
        nom: 'Charge', description: 'Bondit jusqu\'à 3 hex puis frappe à +50 %.',
        recharge: 3, cible: 'ennemi', portee: null, effet: { type: 'charge', distance: 3, multiplicateur: 1.5 },
    },
    bouclier: {
        nom: 'Bouclier', description: '−50 % dégâts subis pendant 1 tour.',
        recharge: 3, cible: 'soi', portee: 0, effet: { type: 'buffBouclier', reduction: 0.5, duree: 1 },
    },
    narthecium: {
        nom: 'Narthecium', description: 'Soigne 80 PV à un allié à 2 hex.',
        recharge: 2, cible: 'allie', portee: 2, effet: { type: 'soin', valeur: 80 },
    },
    rearmement: {
        nom: 'Réarmement', description: '+20 armure à un allié à 2 hex pendant 2 tours.',
        recharge: 3, cible: 'allie', portee: 2, effet: { type: 'buffArmure', valeur: 20, duree: 2 },
    },
    zele: {
        nom: 'Zèle du Chapelain', description: 'Alliés à 2 hex : +2 dégâts pendant 2 tours.',
        recharge: 3, cible: 'soi', portee: 0, rayon: 2, effet: { type: 'buffDegatsZone', valeur: 2, duree: 2, rayon: 2 },
    },
    tempetePsy: {
        nom: 'Tempête psy', description: 'Dégâts de zone (rayon 1) à portée 3.',
        recharge: 3, cible: 'case', portee: 3, rayon: 1, effet: { type: 'zone', degats: 6 },
    },
    frappeChirurgicale: {
        nom: 'Frappe chirurgicale', description: 'Attaque qui ignore toute l\'armure.',
        recharge: 3, cible: 'ennemi', portee: null, effet: { type: 'attaque', multiplicateur: 1, ignoreArmure: true },
    },
};

// --- Compétences (niveau 3) --------------------------------------------------
export const COMPETENCES = {
    tirPrecis: { nom: 'Tir précis', description: '+1 portée au tir et ignore 1 point d\'armure au tir.' },
    coupPuissant: { nom: 'Coup puissant', description: '+2 dégâts au corps à corps.' },
    robustesse: { nom: 'Robustesse', description: '+1 blessure (+10 à 15 PV) et +1 armure.' },
    mobilite: { nom: 'Mobilité', description: '+1 déplacement.' },
};

// --- Spécialités (niveau 6) : chacune débloque une capacité -----------------
export const SPECIALITES = {
    apothicaire: { nom: 'Apothicaire', capacite: 'narthecium', description: 'Débloque la capacité Narthecium (soin).' },
    techmarine: { nom: 'Techmarine', capacite: 'rearmement', description: 'Débloque la capacité Réarmement (+armure).' },
    chapelain: { nom: 'Chapelain', capacite: 'zele', description: 'Débloque la capacité Zèle du Chapelain (+dégâts en zone).' },
    archiviste: { nom: 'Archiviste', capacite: 'tempetePsy', description: 'Débloque la capacité Tempête psy (dégâts de zone).' },
    veteran: { nom: 'Vétéran', capacite: 'frappeChirurgicale', description: 'Débloque la capacité Frappe chirurgicale (ignore l\'armure).' },
};

// --- Maîtrise (niveau 9) -----------------------------------------------------
export const MAITRISE = {
    nom: 'Maître de guerre',
    description: 'Recharge de la capacité −1 tour, +1 armure, +1 déplacement.',
};

// --- Grades affichés selon le niveau (cosmétique) ---------------------------
export const GRADES = [
    { niveau: 1, titre: 'Frère' },
    { niveau: 3, titre: 'Frère Vétéran' },
    { niveau: 5, titre: 'Sergent' },
    { niveau: 7, titre: 'Lieutenant' },
    { niveau: 9, titre: 'Capitaine' },
];

/** Rareté adaptée au jeu : les héros progressent au-delà du profil de base. */
export const RARETES = [
    { niveau: 1, titre: 'Commune' },
    { niveau: 5, titre: 'Rare' },
    { niveau: 7, titre: 'Héroïque' },
    { niveau: 9, titre: 'Légendaire' },
];

/** Échelle adaptée du jeu : 1 blessure = 100 à 150 PV, tirée une fois par unité. */
export const PV_PAR_BLESSURE_MIN = 100;
export const PV_PAR_BLESSURE_MAX = 150;

// --- Ennemis (IA) ------------------------------------------------------------
export const ENNEMIS = {
    guerrierNecron: {
        nom: 'Guerrier nécron', pv: 1, armure: 20, sauvegarde: 40, endurance: 40, force: 40, deplacement: 3,
        arme: { nom: 'Fusil à éclats', type: 'distance', porteeMin: 1, porteeMax: 2, degats: 1, perceArmure: 10 },
    },
    immortel: {
        nom: 'Immortel', pv: 1, armure: 30, sauvegarde: 30, endurance: 50, force: 50, deplacement: 3,
        arme: { nom: 'Carabine tesla', type: 'distance', porteeMin: 2, porteeMax: 3, degats: 2, perceArmure: 20 },
    },
    scarabee: {
        nom: 'Scarabée nécron', pv: 1, armure: 10, sauvegarde: 70, endurance: 20, force: 30, deplacement: 5,
        arme: { nom: 'Mandibules', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 1, perceArmure: 0 },
    },
    seigneurNecron: {
        nom: 'Seigneur nécron', pv: 6, armure: 40, sauvegarde: 20, endurance: 50, force: 60, deplacement: 3, regeneration: 1,
        arme: { nom: 'Fauchon d\'éclats', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 3, perceArmure: 30 },
    },
    boyz: {
        nom: 'Boyz', pv: 1, armure: 10, sauvegarde: 60, endurance: 50, force: 40, deplacement: 4,
        arme: { nom: 'Kikoup', type: 'melee', porteeMin: 1, porteeMax: 1, degats: 1, perceArmure: 0 },
    },
    loota: {
        nom: 'Loota', pv: 1, armure: 10, sauvegarde: 60, endurance: 40, force: 30, deplacement: 3,
        arme: { nom: 'Lance-rokettes', type: 'distance', porteeMin: 2, porteeMax: 3, degats: 2, perceArmure: 20 },
    },
};

// --- Campagne (Ultramarines) -------------------------------------------------
export const CAMPAGNE = {
    nom: 'La croisade d\'Airain',
    faction: 'Ultramarines',
};

// Positions : [colonne, ligne] en offset ; la logique les convertit en axial.
export const MISSIONS = [
    {
        id: 1, nom: 'Débarquement', objectif: { type: 'eliminer' },
        xp: 60, etoilesTours: 5,
        participants: 3,
        carte: { largeur: 9, hauteur: 6 },
        obstacles: [[4, 1], [5, 3], [3, 4]],
        deploiement: [[0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [1, 3]],
        ennemis: [
            { type: 'guerrierNecron', pos: [7, 2] },
            { type: 'guerrierNecron', pos: [7, 3] },
        ],
        vagues: [],
        butin: { armes: [], armures: [] },
        renfort: null,
    },
    {
        id: 2, nom: 'Le relais brisé', objectif: { type: 'eliminer' },
        xp: 70, etoilesTours: 6,
        participants: 3,
        carte: { largeur: 9, hauteur: 6 },
        obstacles: [[4, 0], [4, 1], [5, 2], [4, 3], [4, 4], [3, 4]],
        deploiement: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]],
        ennemis: [
            { type: 'guerrierNecron', pos: [7, 1] },
            { type: 'guerrierNecron', pos: [7, 4] },
            { type: 'immortel', pos: [8, 2] },
        ],
        vagues: [],
        butin: { armes: ['epeeEnergetique', 'fuseur'], armures: [] },
        renfort: null,
    },
    {
        id: 3, nom: 'Embuscade ork', objectif: { type: 'eliminer' },
        xp: 80, etoilesTours: 6,
        participants: 3,
        carte: { largeur: 9, hauteur: 6 },
        obstacles: [[3, 2], [4, 2], [5, 3], [6, 3]],
        deploiement: [[0, 3], [0, 4], [0, 5], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4]],
        ennemis: [
            { type: 'boyz', pos: [6, 1] },
            { type: 'boyz', pos: [7, 4] },
            { type: 'loota', pos: [8, 0] },
        ],
        vagues: [],
        butin: { armes: ['canonLaser'], armures: [] },
        renfort: { id: 'renfort_veteran', nom: 'Frère Vétéran', classe: 'spaceMarine', arme: 'bolter', capacite: 'charge' },
    },
    {
        id: 4, nom: 'Tenir la position', objectif: { type: 'survivre', tours: 6 },
        xp: 90, etoilesTours: 6,
        participants: 4,
        carte: { largeur: 9, hauteur: 6 },
        obstacles: [[2, 1], [2, 4], [6, 1], [6, 4], [0, 0], [8, 5]],
        deploiement: [[3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [4, 4], [5, 2], [5, 3], [5, 4]],
        ennemis: [],
        vagues: [
            { tour: 1, ennemis: [{ type: 'boyz', pos: [8, 1] }, { type: 'boyz', pos: [8, 4] }] },
            { tour: 2, ennemis: [{ type: 'scarabee', pos: [8, 0] }, { type: 'scarabee', pos: [8, 3] }] },
            { tour: 3, ennemis: [{ type: 'boyz', pos: [8, 2] }, { type: 'scarabee', pos: [0, 1] }] },
            { tour: 5, ennemis: [{ type: 'boyz', pos: [0, 3] }, { type: 'boyz', pos: [0, 4] }] },
        ],
        butin: { armes: ['lancePlasma', 'gantelet'], armures: ['terminator'] },
        renfort: null,
    },
    {
        id: 5, nom: 'Le Seigneur d\'Airain', objectif: { type: 'eliminer' },
        xp: 120, etoilesTours: 7,
        participants: 4,
        carte: { largeur: 9, hauteur: 6 },
        obstacles: [[4, 0], [4, 1], [4, 3], [4, 4], [4, 5]],
        deploiement: [[0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [1, 3], [2, 2], [2, 3]],
        ennemis: [
            { type: 'seigneurNecron', pos: [7, 2] },
            { type: 'guerrierNecron', pos: [7, 1] },
            { type: 'immortel', pos: [8, 3] },
        ],
        vagues: [],
        butin: { armes: ['marteauTonnerre'], armures: [] },
        renfort: { id: 'renfort_archiviste', nom: 'Archiviste', classe: 'archiviste', arme: 'pistoletBolter', capacite: 'tempetePsy' },
    },
];
