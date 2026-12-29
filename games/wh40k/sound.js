// ---------------------------------------------------------------------------
// sound.js — petits sons synthétisés avec Web Audio (aucun fichier externe).
// Sans navigateur (tests Node), toutes les fonctions ne font rien.
// ---------------------------------------------------------------------------
let contexte = null;
let muet = false;

function ctxAudio() {
    if (typeof window === 'undefined' || muet) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!contexte) {
        try { contexte = new AC(); } catch (e) { return null; }
    }
    return contexte;
}

function note(ctx, frequence, frequenceFin, duree, type, volume, delai) {
    const t0 = ctx.currentTime + (delai || 0);
    const oscillateur = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillateur.type = type || 'sine';
    oscillateur.frequency.setValueAtTime(frequence, t0);
    if (frequenceFin) {
        oscillateur.frequency.exponentialRampToValueAtTime(Math.max(20, frequenceFin), t0 + duree);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume || 0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    oscillateur.connect(gain);
    gain.connect(ctx.destination);
    oscillateur.start(t0);
    oscillateur.stop(t0 + duree + 0.03);
}

/** Active / coupe tous les sons. */
export function setMuet(valeur) {
    muet = !!valeur;
}

/** Joue un son du jeu : clic, tir, impact, mort, soin, capacite, niveau, tour, victoire, defaite. */
export function jouerSon(nom) {
    const ctx = ctxAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* rien */ }
    }
    switch (nom) {
        case 'clic':
            note(ctx, 660, 620, 0.05, 'triangle', 0.06);
            break;
        case 'tir':
            note(ctx, 520, 130, 0.16, 'sawtooth', 0.09);
            break;
        case 'impact':
            note(ctx, 110, 60, 0.14, 'square', 0.09);
            break;
        case 'mort':
            note(ctx, 220, 40, 0.4, 'sawtooth', 0.1);
            break;
        case 'soin':
            note(ctx, 620, 940, 0.28, 'sine', 0.1);
            break;
        case 'capacite':
            note(ctx, 480, 760, 0.2, 'triangle', 0.1);
            break;
        case 'tour':
            note(ctx, 440, 440, 0.08, 'sine', 0.07);
            break;
        case 'niveau':
            note(ctx, 523, 523, 0.12, 'triangle', 0.1, 0);
            note(ctx, 659, 659, 0.12, 'triangle', 0.1, 0.12);
            note(ctx, 784, 784, 0.25, 'triangle', 0.11, 0.24);
            break;
        case 'victoire':
            note(ctx, 523, 523, 0.14, 'triangle', 0.1, 0);
            note(ctx, 659, 659, 0.14, 'triangle', 0.1, 0.14);
            note(ctx, 784, 784, 0.14, 'triangle', 0.1, 0.28);
            note(ctx, 1047, 1047, 0.45, 'triangle', 0.12, 0.42);
            break;
        case 'defaite':
            note(ctx, 392, 392, 0.3, 'sawtooth', 0.09, 0);
            note(ctx, 294, 294, 0.35, 'sawtooth', 0.09, 0.3);
            note(ctx, 196, 160, 0.6, 'sawtooth', 0.09, 0.6);
            break;
        default:
            note(ctx, 440, 440, 0.05, 'sine', 0.05);
    }
}
