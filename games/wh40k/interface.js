// ---------------------------------------------------------------------------
// interface.js — ÉCRANS HTML : accueil, création d'escouade, campagne,
// armurerie, rapport de mission, et HUD du combat.
// Les fonctions renvoient des chaînes HTML ; script.js les branche et gère
// l'état. Les textes sont en français, simples et courts.
// ---------------------------------------------------------------------------
import {
    ARMES, ARMURES, CAPACITES, CHOIX_DEPART, COMPETENCES, SPECIALITES,
    MAITRISE, CARACTERISTIQUES, CLASSES, MISSIONS,
} from './donnees.js';
import {
    statsMarine, xpRequise, gradeDe, rareteDe, NIVEAU_MAX,
    competenceDisponible, specialiteDisponible, maitriseDisponible,
} from './progression.js';
import { NB_MISSIONS, resultatMission } from './campagne.js';
import { capaciteUtilisable, deploiementComplet, estPlacee } from './combat.js';
import { armesDebloquees, armuresDebloquees } from './armurerie.js';

/** Échappe le HTML (noms choisis par le joueur). */
export function echappe(texte) {
    return String(texte == null ? '' : texte)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** ★★★ (3 étoiles max). */
export function etoiles(n) {
    let texte = '';
    for (let i = 1; i <= 3; i++) texte += i <= n ? '★' : '☆';
    return texte;
}

/** Branche les éléments [data-action] / [data-champ] sur les callbacks. */
export function brancher(racine, actions) {
    if (!racine) return;
    racine.querySelectorAll('[data-action]').forEach(el => {
        const nom = el.dataset.action;
        const fn = actions[nom];
        if (typeof fn !== 'function') return;
        if (el.tagName === 'SELECT') {
            el.addEventListener('change', () => fn(el.dataset, el.value, el));
        } else {
            el.addEventListener('click', (evenement) => {
                evenement.preventDefault();
                fn(el.dataset, el.value, el);
            });
        }
    });
    racine.querySelectorAll('[data-champ]').forEach(el => {
        el.addEventListener('input', () => {
            if (typeof actions.champ === 'function') actions.champ(el.dataset, el.value, el);
        });
    });
}

/** Petite barre d'XP d'un marine. */
export function barreXP(marine) {
    const max = marine.niveau >= NIVEAU_MAX;
    const requis = xpRequise(marine.niveau);
    const pct = max ? 100 : Math.max(0, Math.min(100, Math.round((marine.xp / requis) * 100)));
    const titre = max ? 'Niveau maximum' : marine.xp + ' / ' + requis + ' XP';
    return '<div class="barre-xp" title="' + titre + '"><span style="width:' + pct + '%"></span></div>';
}

// ---------------------------------------------------------------------------
// Écran d'accueil : les 3 emplacements de sauvegarde
// ---------------------------------------------------------------------------
export function htmlAccueil(sauvegardes) {
    const slots = sauvegardes.map(s => {
        if (!s.existe) {
            return '<div class="slot vide">'
                + '<div class="slot-titre">Emplacement ' + s.slot + '</div>'
                + '<p class="slot-libre">Libre</p>'
                + '<button class="btn-accent" data-action="nouvelle" data-slot="' + s.slot + '">Nouvelle campagne</button>'
                + '</div>';
        }
        const escouade = s.escouade.map(m => echappe(m.nom) + ' (niv. ' + m.niveau + ')').join(' · ');
        const etat = s.terminee ? 'campagne terminée' : 'mission ' + s.missionActuelle + '/' + NB_MISSIONS;
        return '<div class="slot">'
            + '<div class="slot-titre">Emplacement ' + s.slot + ' — <span class="slot-joueur">' + echappe(s.joueur) + '</span></div>'
            + '<p class="slot-detail">' + etat + ' · ★ ' + s.etoiles + ' · ' + s.nbTerminees + '/' + NB_MISSIONS + ' missions</p>'
            + '<p class="slot-escouade">' + escouade + '</p>'
            + '<div class="slot-boutons">'
            + '<button class="btn-accent" data-action="continuer" data-slot="' + s.slot + '">Continuer ▶</button>'
            + '<button class="btn-fantome" data-action="supprimer" data-slot="' + s.slot + '">Supprimer</button>'
            + '</div></div>';
    }).join('');

    return '<div class="carte-accueil">'
        + '<h1 class="titre-plaque">WH40k</h1>'
        + '<p class="sous-titre">La croisade d\'Airain — tactique au tour par tour</p>'
        + '<p class="sous-titre2">Ultramarines · 1 Sergent + 2 Space Marines · 5 missions</p>'
        + '<div class="slots">' + slots + '</div>'
        + '<p class="note">Pas de monnaie, pas de boutique : seules les victoires font progresser l\'escouade.</p>'
        + '</div>';
}

// ---------------------------------------------------------------------------
// Création de l'escouade : Sergent + 2 Space Marines
// ---------------------------------------------------------------------------
export function htmlCreation(etat) {
    const roles = ['Sergent', 'Space Marine', 'Space Marine'];
    const blocs = etat.marines.map((m, i) => {
        const armes = CHOIX_DEPART.armes.map(id => {
            const a = ARMES[id];
            const type = a.type === 'melee' ? 'mêlée' : 'tir ' + a.porteeMin + '-' + a.porteeMax;
            return '<option value="' + id + '"' + (id === m.arme ? ' selected' : '') + '>'
                + echappe(a.nom) + ' (' + type + ')</option>';
        }).join('');
        const capacites = CHOIX_DEPART.capacites.map(id => {
            return '<option value="' + id + '"' + (id === m.capacite ? ' selected' : '') + '>'
                + echappe(CAPACITES[id].nom) + '</option>';
        }).join('');
        return '<div class="bloc-marine">'
            + '<div class="creation-portrait">' + portraitSvg({ classe: i === 0 ? 'sergent' : (i === 2 ? 'archiviste' : 'spaceMarine') }) + '</div>'
            + '<div class="bloc-marine-titre"><span>0' + (i + 1) + '</span>' + roles[i] + '</div>'
            + '<label>Nom <input type="text" maxlength="20" data-champ="nom" data-index="' + i + '" value="' + echappe(m.nom) + '"></label>'
            + '<label>Arme <select data-action="arme" data-index="' + i + '">' + armes + '</select></label>'
            + '<label>Capacité <select data-action="capacite" data-index="' + i + '">' + capacites + '</select></label>'
            + '<p class="bloc-marine-aide">' + echappe(CAPACITES[m.capacite].description) + '</p>'
            + '</div>';
    }).join('');

    return '<div class="carte-creation">'
        + '<h2>Créer l\'escouade <span class="etiquette">emplacement ' + etat.slot + '</span></h2>'
        + '<label class="champ-joueur">Nom du joueur <input type="text" maxlength="20" data-champ="joueur" value="' + echappe(etat.joueur) + '"></label>'
        + '<div class="blocs-marines">' + blocs + '</div>'
        + '<p class="note">Chaque marine peut être renommé. L\'arme et la capacité se changent ensuite à l\'armurerie, grâce au butin des missions (jamais de monnaie).</p>'
        + '<div class="actions">'
        + '<button class="btn-accent" data-action="lancer-campagne">Partir en campagne ▶</button>'
        + '<button class="btn-fantome" data-action="retour-accueil">Retour</button>'
        + '</div></div>';
}

// ---------------------------------------------------------------------------
// Carte de campagne
// ---------------------------------------------------------------------------
function resumeStats(marine) {
    const s = statsMarine(marine);
    const arme = ARMES[marine.arme] || ARMES.bolter;
    const degats = arme.degats + (arme.type === 'melee' ? s.bonusMelee : s.bonusDistance);
    return '❤ ' + s.pvMax + ' PV (' + s.blessures + ' blessures × ' + s.pvParBlessure
        + ') · 🛡 Sv ' + s.sauvegarde + '+ · 👟 ' + s.deplacement
        + ' · T ' + s.endurance + ' · F ' + s.force
        + ' · ⚔ ' + degats + ' dég. (' + echappe(arme.nom) + ')';
}

function ficheMarineCompact(marine) {
    return '<div class="marine-carte">'
        + '<div class="marine-carte-portrait">' + portraitSvg(marine) + '</div>'
        + '<div class="marine-carte-contenu">'
        + '<div class="marine-nom">' + echappe(marine.nom) + '</div>'
        + '<div class="marine-grade">' + echappe(CLASSES[marine.classe].nom) + ' · ' + echappe(gradeDe(marine.niveau))
        + ' · ' + echappe(rareteDe(marine.niveau)) + ' · niveau ' + marine.niveau + '</div>'
        + '<div class="marine-stats">' + resumeStats(marine) + '</div>'
        + barreXP(marine)
        + '</div>'
        + '</div>';
}

export function htmlCampagne(sauvegarde) {
    const missions = Object.values(sauvegarde.campagne.missions || {});
    const totalEtoiles = missions.reduce((t, m) => t + (m.etoiles || 0), 0);
    const noeuds = MISSIONS.map(m => {
        const res = resultatMission(sauvegarde, m.id);
        const debloquee = m.id <= sauvegarde.campagne.missionActuelle;
        const terminee = !!(res && res.terminee);
        const objectif = m.objectif.type === 'survivre' ? 'Tenir ' + m.objectif.tours + ' tours' : 'Éliminer les ennemis';
        const nbHeros = m.participants || 3;
        const details = nbHeros + ' héros · ' + objectif + ' · ' + m.xp + ' XP' + (m.renfort ? ' · renfort' : '');
        let classe = 'verrouillee';
        let etiquette = '🔒';
        let bouton = '';
        if (debloquee) {
            classe = terminee ? 'terminee' : 'disponible';
            etiquette = terminee ? etoiles(res.etoiles) : 'À jouer';
            bouton = '<button class="' + (terminee ? 'btn-fantome' : 'btn-accent') + '" data-action="jouer" data-mission="' + m.id + '">'
                + (terminee ? 'Rejouer' : 'Jouer ▶') + '</button>';
        }
        return '<div class="mission ' + classe + '">'
            + '<div class="mission-num">' + m.id + '</div>'
            + '<div class="mission-info"><div class="mission-nom">' + echappe(m.nom) + '</div>'
            + '<div class="mission-detail">' + details + '</div></div>'
            + '<div class="mission-etat">' + etiquette + '</div>' + bouton + '</div>';
    }).join('');

    const actifs = sauvegarde.escouade.map(ficheMarineCompact).join('');
    let reserve = '';
    if (sauvegarde.roster.length) {
        const cartes = sauvegarde.roster.map(m => {
            const boutons = sauvegarde.escouade.map((actif, i) => {
                return '<button class="btn-fantome" data-action="echanger" data-index="' + i
                    + '" data-marine="' + echappe(m.id) + '">Remplacer ' + echappe(actif.nom) + '</button>';
            }).join('');
            return ficheMarineCompact(m) + '<div class="reserve-boutons">' + boutons + '</div>';
        }).join('');
        reserve = '<div class="reserve"><h3>Réserve</h3>'
            + '<p class="note">Échange un marine de réserve contre un marine actif avant une mission.</p>'
            + cartes + '</div>';
    }

    return '<div class="carte-campagne">'
        + '<div class="campagne-entete">'
        + '<div><h2>La croisade d\'Airain</h2>'
        + '<p class="sous-titre2">Joueur : ' + echappe(sauvegarde.joueur) + ' · ★ ' + totalEtoiles + ' étoile' + (totalEtoiles > 1 ? 's' : '') + '</p></div>'
        + '<div class="actions"><button class="btn-accent" data-action="armurerie">Armurerie & progression</button>'
        + '<button class="btn-fantome" data-action="accueil">Accueil</button></div>'
        + '</div>'
        + '<h3>Missions</h3>'
        + '<div class="missions">' + noeuds + '</div>'
        + '<h3>Escouade active</h3>'
        + '<div class="escouade">' + actifs + '</div>'
        + reserve
        + '</div>';
}

// ---------------------------------------------------------------------------
// Préparation d'une mission : choix des héros qui participent
// ---------------------------------------------------------------------------
export function htmlPreparation(sauvegarde, mission, selection) {
    const heros = [...sauvegarde.escouade, ...sauvegarde.roster];
    const participants = mission.participants || 3;
    const choisis = selection.length;
    const cartes = heros.map(m => {
        const coche = selection.includes(m.id);
        const bloque = choisis >= participants && !coche;
        return '<label class="heros-choix' + (coche ? ' choisi' : '') + (bloque ? ' bloque' : '') + '">'
            + '<input type="checkbox" data-action="choisir-participant" data-marine="' + echappe(m.id) + '"'
            + (coche ? ' checked' : '') + (bloque ? ' disabled' : '') + '>'
            + portraitSvg(m)
            + '<span class="heros-infos">'
            + '<span class="carte-nom">' + echappe(m.nom) + '</span>'
            + '<span class="marine-grade">' + echappe(CLASSES[m.classe].nom) + ' · ' + echappe(gradeDe(m.niveau)) + ' · niveau ' + m.niveau + '</span>'
            + '<span class="marine-stats">' + resumeStats(m) + '</span>'
            + '</span></label>';
    }).join('');
    const objectif = mission.objectif.type === 'survivre' ? 'Tenir ' + mission.objectif.tours + ' tours' : 'Éliminer les ennemis';
    return '<div class="carte-preparation">'
        + '<h2>Préparer la mission <span class="etiquette">' + echappe(mission.nom) + '</span></h2>'
        + '<p class="sous-titre2">' + objectif + ' · ' + mission.xp + ' XP' + (mission.renfort ? ' · renfort à la victoire' : '') + '</p>'
        + '<p class="preparation-compteur">Choisissez les <strong>' + participants + '</strong> héros qui partent au combat '
        + '<span class="etiquette">' + choisis + ' / ' + participants + ' sélectionné' + (choisis > 1 ? 's' : '') + '</span></p>'
        + '<div class="heros-choix-liste">' + cartes + '</div>'
        + '<p class="note">Ensuite, vous placerez chaque héros sur une case en surbrillance avant de commencer le combat.</p>'
        + '<div class="actions">'
        + '<button class="btn-accent" data-action="lancer-deploiement"' + (choisis === participants ? '' : ' disabled') + '>Déployer ▶</button>'
        + '<button class="btn-fantome" data-action="retour-campagne">Retour</button>'
        + '</div></div>';
}

// ---------------------------------------------------------------------------
// Armurerie & progression d'un marine
// ---------------------------------------------------------------------------
export function htmlArmurerie(sauvegarde, idSelectionne) {
    const heros = [...sauvegarde.escouade, ...sauvegarde.roster];
    const choisi = heros.find(m => m.id === idSelectionne) || heros[0];
    const onglets = heros.map(m => {
        return '<button class="onglet' + (m === choisi ? ' actif' : '') + '" data-action="choisir-heros" data-marine="'
            + echappe(m.id) + '">' + echappe(m.nom) + ' <span class="niveau">niv. ' + m.niveau + '</span></button>';
    }).join('');

    const caracs = Object.entries(CARACTERISTIQUES).map(([id, def]) => {
        const valeur = choisi.caracs[id] || 0;
        const peut = choisi.points > 0 && valeur < def.plafond;
        return '<div class="carac">'
            + '<span class="carac-nom">' + echappe(def.nom) + '</span>'
            + '<span class="carac-valeur">' + valeur + ' / ' + def.plafond + '</span>'
            + '<button class="btn-plus" data-action="point" data-carac="' + id + '"' + (peut ? '' : ' disabled') + '>+</button>'
            + '<span class="carac-effet">' + echappe(def.effet) + '</span></div>';
    }).join('');

    let competence;
    if (choisi.competence) {
        competence = '<p class="choix-fait">' + echappe(COMPETENCES[choisi.competence].nom) + ' — ' + echappe(COMPETENCES[choisi.competence].description) + '</p>';
    } else if (choisi.niveau >= 3) {
        competence = '<div class="choix">' + Object.entries(COMPETENCES).map(([id, c]) => {
            return '<button class="btn-choix" data-action="competence" data-id="' + id + '" title="' + echappe(c.description) + '">' + echappe(c.nom) + '</button>';
        }).join('') + '</div><p class="note">Choisissez une compétence (niveau 3).</p>';
    } else {
        competence = '<p class="note">Compétence au niveau 3.</p>';
    }

    let specialite;
    if (choisi.specialite) {
        specialite = '<p class="choix-fait">' + echappe(SPECIALITES[choisi.specialite].nom) + ' — ' + echappe(SPECIALITES[choisi.specialite].description) + '</p>';
    } else if (choisi.niveau >= 6) {
        specialite = '<div class="choix">' + Object.entries(SPECIALITES).map(([id, s]) => {
            return '<button class="btn-choix" data-action="specialite" data-id="' + id + '" title="' + echappe(s.description) + '">' + echappe(s.nom) + '</button>';
        }).join('') + '</div><p class="note">Choisissez une spécialité (niveau 6) : elle débloque une capacité.</p>';
    } else {
        specialite = '<p class="note">Spécialité au niveau 6.</p>';
    }

    let maitrise;
    if (choisi.maitrise) {
        maitrise = '<p class="choix-fait">' + echappe(MAITRISE.nom) + ' — ' + echappe(MAITRISE.description) + '</p>';
    } else if (choisi.niveau >= 9) {
        maitrise = '<button class="btn-choix" data-action="maitrise">' + echappe(MAITRISE.nom) + '</button>'
            + '<p class="note">' + echappe(MAITRISE.description) + '</p>';
    } else {
        maitrise = '<p class="note">Maîtrise au niveau 9.</p>';
    }

    const optionsArme = armesDebloquees(sauvegarde).map(id => {
        const a = ARMES[id];
        const type = a.type === 'melee' ? 'mêlée' : 'tir ' + a.porteeMin + '-' + a.porteeMax;
        return '<option value="' + id + '"' + (id === choisi.arme ? ' selected' : '') + '>'
            + echappe(a.nom) + ' — ' + a.degats + ' dég., ' + type + '</option>';
    }).join('');
    const optionsArmure = armuresDebloquees(sauvegarde).map(id => {
        const a = ARMURES[id];
        return '<option value="' + id + '"' + (id === choisi.armure ? ' selected' : '') + '>'
            + echappe(a.nom) + ' — armure ' + a.armure + (a.pv ? ', +' + a.pv + ' PV' : '') + (a.deplacement ? ', ' + a.deplacement + ' dépl.' : '') + '</option>';
    }).join('');
    const optionsCapacite = choisi.capacitesDebloquees.map(id => {
        return '<option value="' + id + '"' + (id === choisi.capacite ? ' selected' : '') + '>'
            + echappe(CAPACITES[id].nom) + ' — ' + echappe(CAPACITES[id].description) + '</option>';
    }).join('');

    const capacite = CAPACITES[choisi.capacite];
    return '<div class="carte-armurerie">'
        + '<div class="campagne-entete"><h2>Armurerie & progression</h2>'
        + '<div class="actions"><button class="btn-accent" data-action="retour-campagne">Retour à la campagne</button></div></div>'
        + '<div class="onglets">' + onglets + '</div>'
        + '<div class="fiche-marine">'
        + '<div class="armurerie-grille">'
        + '<aside class="dossier-heros">'
        + '<div class="dossier-portrait">' + portraitSvg(choisi) + '</div>'
        + '<div class="marine-nom">' + echappe(choisi.nom) + '</div>'
        + '<div class="marine-grade">' + echappe(CLASSES[choisi.classe].nom) + ' · ' + echappe(gradeDe(choisi.niveau)) + '</div>'
        + '<div class="rarete-hero">' + echappe(rareteDe(choisi.niveau)) + '</div>'
        + '<div class="niveau-hero">Niveau <strong>' + choisi.niveau + '</strong>' + (choisi.niveau >= NIVEAU_MAX ? ' · maximum' : '') + '</div>'
        + barreXP(choisi)
        + '<p class="stats-calculees">' + resumeStats(choisi) + '</p>'
        + '</aside>'
        + '<section class="progression-principale">'
        + '<div class="points-ligne"><span>Points disponibles</span><strong>' + choisi.points + '</strong></div>'
        + '<div class="caracs">' + caracs + '</div>'
        + '</section>'
        + '</div>'
        + '<div class="progression-sections">'
        + '<section><h3>Compétence</h3>' + competence + '</section>'
        + '<section><h3>Spécialité</h3>' + specialite + '</section>'
        + '<section><h3>Maîtrise</h3>' + maitrise + '</section>'
        + '</div>'
        + '<section class="equipement-bloc">'
        + '<h3>Équipement</h3>'
        + '<div class="equipements">'
        + '<label><span>Arme</span><select data-action="equiper-arme">' + optionsArme + '</select></label>'
        + '<label><span>Armure</span><select data-action="equiper-armure">' + optionsArmure + '</select></label>'
        + '<label><span>Capacité</span><select data-action="equiper-capacite">' + optionsCapacite + '</select></label>'
        + '</div>'
        + '<p class="note">Capacité active : ' + echappe(capacite.description) + ' — recharge ' + capacite.recharge + ' tours.</p>'
        + '</section>'
        + '</div></div>';
}

// ---------------------------------------------------------------------------
// Rapport de mission
// ---------------------------------------------------------------------------
export function htmlRapport(rapport, mission) {
    if (!rapport.victoire) {
        return '<div class="carte-rapport defaite">'
            + '<div class="rapport-masthead"><div><span class="rapport-kicker">Mission terminée</span><h2>Défaite</h2></div><span class="rapport-sigle">✕</span></div>'
            + '<p class="rapport-mission">L\'escouade est repoussée sur « ' + echappe(mission.nom) + ' ».</p>'
            + '<p class="rapport-note">Aucune perte définitive : on peut retenter la mission quand on veut.</p>'
            + '<div class="actions">'
            + '<button class="btn-accent" data-action="rejouer" data-mission="' + mission.id + '">Retenter ▶</button>'
            + '<button class="btn-fantome" data-action="retour-campagne">Carte de campagne</button>'
            + '</div></div>';
    }
    const lignes = rapport.xpParMarine.map(l => {
        const montee = l.niveauxGagnes > 0
            ? ' → <strong>niveau +' + l.niveauxGagnes + '</strong> (+' + l.pointsGagnes + ' points à répartir)'
            : '';
        return '<li>' + echappe(l.nom) + ' : +' + l.xp + ' XP' + montee + '</li>';
    }).join('');
    const butin = [];
    for (const id of rapport.butin.armes) butin.push(echappe(ARMES[id].nom));
    for (const id of rapport.butin.armures) butin.push(echappe(ARMURES[id].nom));
    const renfort = rapport.renfort
        ? '<p>🎁 <strong>Renfort : ' + echappe(rapport.renfort.nom) + '</strong> (niveau ' + rapport.renfort.niveau + ') rejoint la réserve.</p>'
        : '';
    const deblocage = rapport.deblocageMission
        ? '<p>🔓 Nouvelle mission débloquée : n° ' + rapport.deblocageMission + '.</p>'
        : '';
    const suivant = rapport.deblocageMission
        ? '<button class="btn-accent" data-action="jouer" data-mission="' + rapport.deblocageMission + '">Mission suivante ▶</button>'
        : '';
    return '<div class="carte-rapport">'
        + '<div class="rapport-masthead"><div><span class="rapport-kicker">Mission accomplie</span><h2>Victoire</h2></div><span class="rapport-sigle">V</span></div>'
        + '<div class="rapport-layout">'
        + '<section class="rapport-resultat"><p class="rapport-mission">' + echappe(mission.nom) + '</p>'
        + '<p class="rapport-etoiles">' + etoiles(rapport.etoiles) + '</p></section>'
        + '<section class="rapport-progression"><h3>Progression</h3><ul class="rapport-xp">' + lignes + '</ul></section>'
        + '<section class="rapport-butins"><h3>Butin</h3><p>' + (butin.length ? butin.join('<br>') : 'Aucun nouvel objet') + '</p>' + renfort + deblocage + '</section>'
        + '</div>'
        + '<div class="actions">'
        + suivant
        + '<button class="btn-fantome" data-action="armurerie">Armurerie</button>'
        + '<button class="btn-fantome" data-action="retour-campagne">Carte de campagne</button>'
        + '</div></div>';
}

// ---------------------------------------------------------------------------
// HUD du combat (DOM)
// ---------------------------------------------------------------------------
/** Portrait stylisé d'un marine (casque vu de face, SVG dessiné en code). */
function portraitSvg(unite) {
    const couleur = unite.classe === 'archiviste' ? '#3a4f9e' : '#3f6ad8';
    const accent = unite.classe === 'archiviste' ? '#5fb49c' : '#f2a94b';
    return '<svg class="portrait-svg" viewBox="0 0 48 48" aria-hidden="true">'
        + '<circle cx="24" cy="24" r="23" fill="#0f1a2b"/>'
        + '<path d="M24 7c-8 0-13 5-13 13v6h5v-6h16v6h5v-6c0-8-5-13-13-13z" fill="' + couleur + '"/>'
        + '<rect x="14" y="25" width="20" height="6" rx="2" fill="#0a1018"/>'
        + '<rect x="16.5" y="27" width="15" height="2.4" rx="1.2" fill="#8fe6ff"/>'
        + '<path d="M18 33h12l-2 7h-8z" fill="' + couleur + '"/>'
        + '<circle cx="24" cy="36.5" r="2" fill="' + accent + '"/>'
        + '</svg>';
}

/** Carte de héros (façon Tacticus) : portrait, nom, barre de PV, capacité. */
function carteHeros(unite, selection, enDeploiement, placee) {
    const ratio = unite.pvMax > 0 ? Math.max(0, Math.min(1, unite.pv / unite.pvMax)) : 0;
    const classes = ['carte-heros'];
    if (selection === unite) classes.push('selectionnee');
    if (enDeploiement) classes.push(placee ? 'placee' : 'a-placer');
    else if (unite.aJoue.action && unite.aJoue.deplacement) classes.push('epuisee');
    const couleurPV = ratio > 0.5 ? '#6fcf7a' : ratio > 0.25 ? '#f2a94b' : '#c4443a';
    const ligne = enDeploiement
        ? (placee ? '✔ placé' : '• à placer')
        : unite.pv + '/' + unite.pvMax + ' PV' + (unite.capacite ? ' · ' + echappe(unite.capacite.nom) : '');
    return '<button type="button" class="' + classes.join(' ') + '" data-action="choisir-marine" data-id="' + echappe(unite.id) + '">'
        + portraitSvg(unite)
        + '<span class="carte-infos">'
        + '<span class="carte-nom">' + echappe(unite.nom) + '</span>'
        + '<span class="barre-pv"><span style="width:' + Math.round(ratio * 100) + '%;background:' + couleurPV + '"></span></span>'
        + '<span class="carte-pv">' + ligne + '</span>'
        + '</span></button>';
}

export function majHud(etat) {
    const { partie, selection, modeCapacite, objectif } = etat;
    if (!partie) return;
    const enDeploiement = partie.phase === 'deploiement';
    const elTour = document.getElementById('hud-tour');
    const elObj = document.getElementById('hud-objectif');
    const btnFin = document.getElementById('btn-fin-tour');
    const btnEffacer = document.getElementById('btn-effacer');
    const fiche = document.getElementById('fiche-unite');
    if (elTour) elTour.textContent = enDeploiement ? 'Déploiement' : 'Tour ' + partie.tour;
    if (elObj) {
        const ennemis = partie.unites.filter(u => u.equipe === 'ennemi' && u.pv > 0).length;
        const texteBase = enDeploiement ? String(objectif || '').replace('Déploiement : ', '') : (objectif || '');
        elObj.textContent = enDeploiement && ennemis > 0
            ? texteBase + ' · ' + ennemis + (ennemis > 1 ? ' ennemis' : ' ennemi')
            : texteBase;
    }
    if (btnEffacer) btnEffacer.hidden = !enDeploiement;
    if (btnFin) {
        btnFin.textContent = enDeploiement ? 'Commencer le combat ▶' : 'Fin du tour ▶';
        btnFin.classList.toggle('btn-commencer', enDeploiement);
        btnFin.disabled = enDeploiement
            ? !deploiementComplet(partie)
            : (partie.phase !== 'joueur' || !!partie.resultat);
    }
    if (!fiche) return;

    const marines = partie.unites.filter(u => u.equipe === 'joueur');
    const cartes = marines.map(u => carteHeros(u, selection, enDeploiement, enDeploiement ? estPlacee(partie, u) : true)).join('');

    let detail;
    if (!selection || selection.pv <= 0) {
        detail = '<div class="fiche-detail"><p class="aide">' + (enDeploiement
            ? 'Touchez une carte de héros puis une case en surbrillance pour le déployer.'
            : 'Touchez une carte de héros ou un marine sur la carte pour agir.') + '</p></div>';
    } else if (enDeploiement) {
        const u = selection;
        const placee = estPlacee(partie, u);
        detail = '<div class="fiche-detail">'
            + '<div class="fiche-nom">' + echappe(u.nom)
            + '<span class="fiche-grade">' + echappe(u.marine ? gradeDe(u.marine.niveau) : '') + '</span></div>'
            + '<div class="fiche-stats">' + (placee
                ? 'Placé sur le champ de bataille — touchez une autre case pour le déplacer.'
                : 'En réserve : choisissez une case en surbrillance pour le déployer.') + '</div>'
            + '<div class="fiche-arme">' + echappe(u.arme.nom) + ' · '
            + (u.arme.type === 'melee' ? 'mêlée' : 'tir ' + u.arme.porteeMin + '-' + u.arme.porteeMax)
            + ' · ' + u.arme.degats + ' dégâts</div>'
            + '</div>';
    } else {
        const u = selection;
        const dispo = capaciteUtilisable(partie, u);
        let texteBouton = 'Aucune capacité';
        if (u.capacite) {
            if (modeCapacite) texteBouton = 'Choisissez une cible… (annuler)';
            else if (u.aJoue.action) texteBouton = u.capacite.nom + ' (utilisée)';
            else if (u.capacite.rechargeRestante > 0) texteBouton = u.capacite.nom + ' (recharge : ' + u.capacite.rechargeRestante + ')';
            else texteBouton = u.capacite.nom + ' (prête)';
        }
        const degats = u.arme.degats + (u.arme.type === 'melee' ? u.bonusMelee : u.bonusDistance);
        detail = '<div class="fiche-detail">'
            + '<div class="fiche-nom">' + echappe(u.nom)
            + '<span class="fiche-grade">' + echappe(u.marine ? gradeDe(u.marine.niveau) : '') + '</span></div>'
            + '<div class="fiche-stats">❤ ' + u.pv + '/' + u.pvMax + ' PV (' + (u.blessures || 1)
            + ' blessures × ' + (u.pvParBlessure || 125) + ') · 🛡 Sv ' + (u.sauvegarde || 30) + '+'
            + ' · T ' + (u.endurance || 4) + ' · F ' + (u.force || 4)
            + ' · 👟 ' + u.deplacement + ' · ⚔ ' + degats + ' dég.</div>'
            + '<div class="fiche-arme">' + echappe(u.arme.nom) + ' · '
            + (u.arme.type === 'melee' ? 'mêlée' : 'tir ' + u.arme.porteeMin + '-' + u.arme.porteeMax)
            + ' · ' + u.arme.degats + ' dégâts</div>'
            + '<div class="fiche-actions">'
            + '<button class="btn-capacite' + (modeCapacite ? ' actif' : '') + '" data-action="capacite" data-id="' + echappe(u.id) + '"'
            + (u.capacite && (modeCapacite || dispo.ok) ? '' : ' disabled') + '>' + echappe(texteBouton) + '</button>'
            + '<span class="fiche-etat">Déplacement : ' + (u.aJoue.deplacement ? 'utilisé' : 'disponible')
            + ' · Action : ' + (u.aJoue.action ? 'utilisée' : 'disponible') + '</span>'
            + '</div></div>';
    }
    fiche.innerHTML = '<div class="cartes-heros">' + cartes + '</div>' + detail;
}

/** Affiche (ou cache) la bannière centrale de tour. */
export function afficherBanniere(texte) {
    const el = document.getElementById('banniere');
    if (!el) return;
    if (!texte) {
        el.hidden = true;
        el.textContent = '';
        return;
    }
    el.textContent = texte;
    el.hidden = false;
}