// ---------------------------------------------------------------------------
// portraits.js — choix du portrait Gemini d'une unité (fonction pure).
// Un portrait par classe de héros et par type d'ennemi, au lieu d'un tirage
// au hasard : le Sergent garde toujours le même visage.
// ---------------------------------------------------------------------------

const PAR_CLASSE = {
    sergent: '01',
    spacemarine: '02',
    archiviste: '03',
    apothicaire: '04',
    chapelain: '05',
    techmarine: '06',
    veteran: '08',
};

const PAR_TYPE = {
    guerriernecron: '09',
    immortel: '10',
    scarabee: '11',
    seigneurnecron: '12',
    boyz: '13',
    loota: '14',
};

function normaliser(texte) {
    return String(texte || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

/**
 * Chemin relatif du portrait d'une unité.
 * Reconnaît les classes de héros, les types d'ennemis et, à défaut, le nom.
 */
export function portraitUnite(unite) {
    const u = unite || {};
    const classe = normaliser(u.classe);
    const type = normaliser(u.type);
    const nom = normaliser(u.nom);
    let numero = PAR_CLASSE[classe] || PAR_TYPE[type];

    if (!numero) {
        if (u.estMarine || u.equipe === 'joueur') {
            if (nom.includes('archiv')) numero = '03';
            else if (nom.includes('apothi')) numero = '04';
            else if (nom.includes('chapel')) numero = '05';
            else if (nom.includes('tech')) numero = '06';
            else if (nom.includes('veteran')) numero = '08';
            else if (nom.includes('sergent')) numero = '01';
            else numero = '02';
        } else if (nom.includes('scarab')) {
            numero = '11';
        } else if (nom.includes('immortel')) {
            numero = '10';
        } else if (nom.includes('seigneur')) {
            numero = '12';
        } else if (nom.includes('loota')) {
            numero = '14';
        } else if (nom.includes('boyz') || nom.includes('ork')) {
            numero = '13';
        } else if (nom.includes('necron') || nom.includes('necron')) {
            numero = '09';
        } else {
            // Repli déterministe pour une unité inconnue.
            const cle = String(u.id || u.nom || u.classe || 'marine');
            let somme = 0;
            for (let i = 0; i < cle.length; i++) somme = (somme + cle.charCodeAt(i) * (i + 1)) % 16;
            numero = String(somme + 1).padStart(2, '0');
        }
    }
    return 'assets/gemini-portrait-' + numero + '.jpg';
}
