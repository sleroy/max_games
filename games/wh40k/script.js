// ---------------------------------------------------------------------------
// script.js — ORCHESTRATEUR du jeu WH40k : écrans, boucle de rendu, clics sur
// la carte, tour de l'IA, sauvegarde. Toute la logique de jeu est dans les
// modules (combat.js, ia.js, campagne.js, progression.js, armurerie.js).
// ---------------------------------------------------------------------------
import * as Combat from './combat.js';
import * as Campagne from './campagne.js';
import * as Armurerie from './armurerie.js';
import * as Progression from './progression.js';
import * as IA from './ia.js';
import * as Rendu from './rendu.js?v=3';
import * as Interface from './interface.js?v=3';
import { jouerSon } from './sound.js';
import { cle } from './hex.js';

const store = window.localStorage;
const canvas = document.getElementById('carte');
const canvas3d = document.getElementById('carte3d');
const zoneCarte = document.getElementById('zone-carte');
const modale = document.getElementById('modale');
const ecranJeu = document.getElementById('ecran-jeu');
const btnFinTour = document.getElementById('btn-fin-tour');
const btnEffacer = document.getElementById('btn-effacer');
const btnMenu = document.getElementById('btn-menu');
const btnVue2d = document.getElementById('btn-vue-2d');
const btnVue3d = document.getElementById('btn-vue-3d');

// Rendu 2D canvas (style Tacticus) = vue principale. La vue 3D utilise un
// second canvas : un même canvas ne peut pas porter à la fois du 2D et du WebGL.
const ctx = canvas.getContext('2d');
let rendu3d = null;
let partie3d = null;
let changementVueEnCours = false;

const etat = {
    ecran: 'accueil',
    slot: 1,
    sauvegarde: null,
    creation: null,
    preparation: null,
    participants: [],
    herosSelectionne: null,
    partie: null,
    selection: null,
    modeCapacite: false,
    casesAtteignables: null,
    casesDeploiement: [],
    cibles: [],
    ciblesAlliees: [],
    casesZone: [],
    animations: [],
    cadrage: null,
    tailleCanvas: { largeur: 800, hauteur: 600 },
    phaseEnnemiEnCours: false,
    vue: '2d',
};
let alea = IA.prng(1);
let jetonCombat = 0;

const attendre = (ms) => new Promise(resoudre => setTimeout(resoudre, ms));

function sauvegarder() {
    if (etat.sauvegarde) Campagne.sauvegarder(store, etat.slot, etat.sauvegarde);
}

// ---------------------------------------------------------------------------
// Modale (écrans hors combat)
// ---------------------------------------------------------------------------
function afficherModale(html, actions) {
    modale.innerHTML = html;
    modale.hidden = false;
    Interface.brancher(modale, actions || {});
}

function cacherModale() {
    modale.hidden = true;
    modale.innerHTML = '';
}

function afficherAccueil() {
    etat.ecran = 'accueil';
    etat.partie = null;
    etat.selection = null;
    ecranJeu.hidden = true;
    const sauvegardes = Campagne.listerSauvegardes(store);
    afficherModale(Interface.htmlAccueil(sauvegardes), {
        nouvelle: (data) => {
            etat.slot = Number(data.slot);
            ouvrirCreation();
        },
        continuer: (data) => {
            etat.slot = Number(data.slot);
            etat.sauvegarde = Campagne.charger(store, etat.slot);
            if (etat.sauvegarde) afficherCampagne();
            else afficherAccueil();
        },
        supprimer: (data) => {
            const slot = Number(data.slot);
            if (window.confirm('Effacer la sauvegarde de l\'emplacement ' + slot + ' ?')) {
                Campagne.supprimer(store, slot);
                afficherAccueil();
            }
        },
    });
}

// ---------------------------------------------------------------------------
// Création de l'escouade
// ---------------------------------------------------------------------------
function ouvrirCreation() {
    etat.ecran = 'creation';
    const escouade = Campagne.creerEscouadeDepart();
    etat.creation = {
        slot: etat.slot,
        joueur: '',
        marines: escouade.map(m => ({ nom: m.nom, arme: m.arme, capacite: m.capacite })),
    };
    afficherCreation();
}

function afficherCreation() {
    ecranJeu.hidden = true;
    afficherModale(Interface.htmlCreation(etat.creation), {
        champ: (data, valeur) => {
            if (data.champ === 'joueur') etat.creation.joueur = valeur;
            if (data.champ === 'nom') etat.creation.marines[Number(data.index)].nom = valeur;
        },
        arme: (data, valeur) => {
            etat.creation.marines[Number(data.index)].arme = valeur;
            afficherCreation();
        },
        capacite: (data, valeur) => {
            etat.creation.marines[Number(data.index)].capacite = valeur;
            afficherCreation();
        },
        'lancer-campagne': () => lancerNouvelleCampagne(),
        'retour-accueil': () => afficherAccueil(),
    });
}

function lancerNouvelleCampagne() {
    const c = etat.creation;
    const escouade = [];
    for (let i = 0; i < 3; i++) {
        escouade.push(Campagne.creerMarine({
            nom: c.marines[i].nom,
            classe: i === 0 ? 'sergent' : 'spaceMarine',
            arme: c.marines[i].arme,
            capacite: c.marines[i].capacite,
        }));
    }
    etat.sauvegarde = Campagne.nouvelleSauvegarde({ joueur: c.joueur, escouade });
    etat.herosSelectionne = null;
    sauvegarder();
    jouerSon('clic');
    afficherCampagne();
}

// ---------------------------------------------------------------------------
// Campagne et armurerie
// ---------------------------------------------------------------------------
function afficherCampagne() {
    etat.ecran = 'campagne';
    etat.partie = null;
    etat.selection = null;
    ecranJeu.hidden = true;
    if (!etat.sauvegarde) {
        afficherAccueil();
        return;
    }
    afficherModale(Interface.htmlCampagne(etat.sauvegarde), {
        jouer: (data) => ouvrirPreparation(Number(data.mission)),
        armurerie: () => {
            etat.herosSelectionne = null;
            afficherArmurerie();
        },
        accueil: () => {
            sauvegarder();
            afficherAccueil();
        },
        echanger: (data) => {
            if (Campagne.echangerMarine(etat.sauvegarde, Number(data.index), data.marine)) {
                jouerSon('clic');
                sauvegarder();
            }
            afficherCampagne();
        },
    });
}

function afficherArmurerie() {
    etat.ecran = 'armurerie';
    ecranJeu.hidden = true;
    const s = etat.sauvegarde;
    if (!s) {
        afficherAccueil();
        return;
    }
    const heros = [...s.escouade, ...s.roster];
    const choisi = heros.find(m => m.id === etat.herosSelectionne) || heros[0];
    etat.herosSelectionne = choisi.id;

    afficherModale(Interface.htmlArmurerie(s, etat.herosSelectionne), {
        'choisir-heros': (data) => {
            etat.herosSelectionne = data.marine;
            afficherArmurerie();
        },
        'retour-campagne': () => {
            sauvegarder();
            afficherCampagne();
        },
        point: (data) => {
            if (Progression.repartirPoint(choisi, data.carac)) {
                jouerSon('clic');
                sauvegarder();
                afficherArmurerie();
            }
        },
        competence: (data) => {
            if (Progression.choisirCompetence(choisi, data.id)) {
                jouerSon('niveau');
                sauvegarder();
                afficherArmurerie();
            }
        },
        specialite: (data) => {
            if (Progression.choisirSpecialite(choisi, data.id)) {
                jouerSon('niveau');
                sauvegarder();
                afficherArmurerie();
            }
        },
        maitrise: () => {
            if (Progression.choisirMaitrise(choisi)) {
                jouerSon('niveau');
                sauvegarder();
                afficherArmurerie();
            }
        },
        'equiper-arme': (data, valeur) => {
            if (Armurerie.equiperArme(s, choisi, valeur)) {
                sauvegarder();
                afficherArmurerie();
            }
        },
        'equiper-armure': (data, valeur) => {
            if (Armurerie.equiperArmure(s, choisi, valeur)) {
                sauvegarder();
                afficherArmurerie();
            }
        },
        'equiper-capacite': (data, valeur) => {
            if (Armurerie.equiperCapacite(choisi, valeur)) {
                sauvegarder();
                afficherArmurerie();
            }
        },
    });
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------
function estVue3D() {
    return etat.vue === '3d' && !!rendu3d;
}

function majBoutonsVue() {
    const en3d = etat.vue === '3d';
    if (btnVue2d) {
        btnVue2d.classList.toggle('actif', !en3d);
        btnVue2d.setAttribute('aria-pressed', String(!en3d));
    }
    if (btnVue3d) {
        btnVue3d.classList.toggle('actif', en3d);
        btnVue3d.setAttribute('aria-pressed', String(en3d));
    }
}

function majPartie3D() {
    if (!rendu3d || etat.vue !== '3d' || !etat.partie) return;
    if (partie3d !== etat.partie) {
        rendu3d.definirPartie(etat.partie);
        partie3d = etat.partie;
    }
}

async function changerVue(vue) {
    if (vue === etat.vue || changementVueEnCours) return;
    if (vue === '2d') {
        etat.vue = '2d';
        canvas.hidden = false;
        canvas3d.hidden = true;
        majBoutonsVue();
        redimensionner();
        return;
    }
    changementVueEnCours = true;
    if (btnVue2d) btnVue2d.disabled = true;
    if (btnVue3d) btnVue3d.disabled = true;
    try {
        if (!rendu3d) {
            try {
                const module3d = await import('./rendu3d.js?v=4');
                rendu3d = module3d.creerRendu3D(canvas3d);
            } catch (erreur) {
                console.warn('WH40k : chargement du rendu 3D impossible —', erreur && erreur.message);
                rendu3d = null;
            }
        }
        if (!rendu3d) {
            if (etat.ecran === 'combat' || etat.ecran === 'deploiement') {
                Interface.afficherBanniere('Vue 3D indisponible — vue 2D conservée');
                setTimeout(() => {
                    if (etat.ecran === 'combat' || etat.ecran === 'deploiement') Interface.afficherBanniere('');
                }, 1800);
            }
            return;
        }
        canvas.hidden = true;
        canvas3d.hidden = false;
        etat.vue = '3d';
        majPartie3D();
        majBoutonsVue();
        redimensionner();
    } finally {
        changementVueEnCours = false;
        if (btnVue2d) btnVue2d.disabled = false;
        if (btnVue3d) btnVue3d.disabled = false;
    }
}

function redimensionner() {
    if (!etat.partie) return;
    const rect = zoneCarte.getBoundingClientRect();
    const largeur = Math.max(240, rect.width);
    const hauteur = Math.max(240, rect.height);
    etat.tailleCanvas = { largeur, hauteur };
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(largeur * dpr);
    canvas.height = Math.round(hauteur * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    etat.cadrage = Rendu.calculerCadrage(largeur, hauteur, etat.partie.carte);
    if (estVue3D()) rendu3d.redimensionner(largeur, hauteur);
}

/** Étape 1 avant une mission : choisir les héros qui y participent. */
function ouvrirPreparation(idMission) {
    const mission = Campagne.missionParId(idMission);
    if (!mission || !etat.sauvegarde) return;
    etat.ecran = 'preparation';
    etat.partie = null;
    etat.selection = null;
    ecranJeu.hidden = true;
    const participants = Campagne.participantsMission(mission);
    const selection = Campagne.selectionParDefaut(etat.sauvegarde, participants);
    etat.preparation = { missionId: idMission, selection };
    afficherPreparation();
}

function afficherPreparation() {
    if (!etat.preparation || !etat.sauvegarde) {
        afficherCampagne();
        return;
    }
    const mission = Campagne.missionParId(etat.preparation.missionId);
    if (!mission) {
        afficherCampagne();
        return;
    }
    const participants = Campagne.participantsMission(mission);
    afficherModale(Interface.htmlPreparation(etat.sauvegarde, mission, etat.preparation.selection), {
        'choisir-participant': (data, valeur, element) => {
            const id = data.marine;
            const selection = etat.preparation.selection;
            const i = selection.indexOf(id);
            if (element && element.checked) {
                if (i < 0 && selection.length < participants) selection.push(id);
            } else if (i >= 0) {
                selection.splice(i, 1);
            }
            afficherPreparation();
        },
        'lancer-deploiement': () => {
            if (Campagne.validerSelection(etat.sauvegarde, etat.preparation.selection, participants)) {
                demarrerDeploiement();
            }
        },
        'retour-campagne': () => afficherCampagne(),
    });
}

/** Étape 2 : placer les héros choisis sur la carte (phase de déploiement). */
function demarrerDeploiement() {
    if (!etat.preparation || !etat.sauvegarde) return;
    const mission = Campagne.missionParId(etat.preparation.missionId);
    if (!mission) return;
    const participants = Campagne.participantsMission(mission);
    const heros = Campagne.herosDisponibles(etat.sauvegarde)
        .filter(m => etat.preparation.selection.includes(m.id));
    if (heros.length !== participants) return;

    jetonCombat++;
    etat.participants = heros.map(m => m.id);
    etat.partie = Combat.creerPartieDeploiement(mission, heros);
    alea = IA.prng(((Date.now() & 0xffff) ^ (mission.id * 7919)) >>> 0);
    etat.ecran = 'deploiement';
    etat.selection = null;
    etat.modeCapacite = false;
    etat.casesAtteignables = null;
    etat.cibles = [];
    etat.ciblesAlliees = [];
    etat.casesZone = [];
    etat.casesDeploiement = Combat.casesDeploiement(etat.partie);
    etat.animations = [];
    etat.phaseEnnemiEnCours = false;
    cacherModale();
    ecranJeu.hidden = false;
    if (estVue3D()) majPartie3D();
    Interface.afficherBanniere('');
    rafraichir();
    redimensionner();
    requestAnimationFrame(redimensionner);
    Interface.afficherBanniere('Déploiement — placez vos héros');
    setTimeout(() => {
        if (etat.ecran === 'deploiement' && etat.partie) Interface.afficherBanniere('');
    }, 1500);
}

function viderEvenements() {
    if (!etat.partie) return;
    const evenements = etat.partie.evenements.splice(0);
    const maintenant = performance.now();
    etat.animations.push(...Rendu.animationsDepuisEvenements(evenements, maintenant));
    for (const e of evenements) {
        if (e.type === 'tir') jouerSon('tir');
        else if (e.type === 'degats') jouerSon(e.mort ? 'mort' : 'impact');
        else if (e.type === 'soin') jouerSon('soin');
        else if (e.type === 'effet') jouerSon('capacite');
    }
}

function rafraichir() {
    const partie = etat.partie;
    if (!partie) return;
    const selection = etat.selection;
    etat.casesAtteignables = null;
    etat.cibles = [];
    etat.ciblesAlliees = [];
    etat.casesZone = [];

    if (partie.phase === 'deploiement') {
        etat.casesDeploiement = Combat.casesDeploiement(partie);
    } else if (selection && selection.pv > 0 && partie.phase === 'joueur' && !partie.resultat) {
        if (etat.modeCapacite && selection.capacite) {
            const cibles = Combat.ciblesCapacite(partie, selection);
            if (selection.capacite.effet.type === 'zone') {
                etat.casesZone = cibles;
            } else if (selection.capacite.cible === 'ennemi') {
                etat.cibles = cibles;
            } else {
                etat.ciblesAlliees = cibles;
            }
        } else {
            if (!selection.aJoue.deplacement) {
                etat.casesAtteignables = Combat.porteeUnite(partie, selection);
            }
            if (!selection.aJoue.action) {
                etat.cibles = Combat.ennemisAPortee(partie, selection);
            }
        }
    }
    Interface.majHud({
        partie,
        selection,
        modeCapacite: etat.modeCapacite,
        objectif: Combat.texteObjectif(partie),
    });
}

function surClicCanvas(evenement) {
    if (!etat.partie || (etat.ecran !== 'combat' && etat.ecran !== 'deploiement')) return;
    const cible = evenement.currentTarget;
    if (!cible || cible.hidden) return;
    const partie = etat.partie;
    const rect = cible.getBoundingClientRect();
    const x = evenement.clientX - rect.left;
    const y = evenement.clientY - rect.top;
    const caseClic = estVue3D()
        ? rendu3d.caseDepuisPixel(x, y, partie.carte)
        : Rendu.hexDepuisPixel(x, y, etat.cadrage, partie.carte);
    if (!caseClic) return;
    const unite = Combat.uniteEn(partie, caseClic.q, caseClic.r);
    const selection = etat.selection;
    const cleCase = cle(caseClic.q, caseClic.r);

    // Phase de déploiement : sélectionner un héros ou le placer sur une case
    if (partie.phase === 'deploiement') {
        if (unite && unite.equipe === 'joueur') {
            etat.selection = unite;
            jouerSon('clic');
            rafraichir();
            return;
        }
        if (!selection || selection.equipe !== 'joueur') return;
        const res = Combat.placerAuDeploiement(partie, selection, caseClic.q, caseClic.r);
        if (res.ok) {
            jouerSon('clic');
            rafraichir();
        }
        return;
    }

    if (partie.resultat || partie.phase !== 'joueur' || etat.phaseEnnemiEnCours) return;

    // 1) Mode capacité : on attend une cible
    if (etat.modeCapacite && selection && selection.pv > 0 && selection.capacite) {
        const cap = selection.capacite;
        let res = null;
        if (cap.effet.type === 'zone') {
            if (!etat.casesZone.some(c => cle(c.q, c.r) === cleCase)) return;
            res = Combat.utiliserCapacite(partie, selection, { q: caseClic.q, r: caseClic.r });
        } else if (unite && unite.pv > 0) {
            const liste = cap.cible === 'ennemi' ? etat.cibles : etat.ciblesAlliees;
            if (!liste.includes(unite)) return;
            res = Combat.utiliserCapacite(partie, selection, unite);
        } else {
            return;
        }
        if (res && res.ok) {
            viderEvenements();
            etat.modeCapacite = false;
            rafraichir();
            verifierFinCombat();
        }
        return;
    }

    // 2) Sélection d'un marine
    if (unite && unite.equipe === 'joueur') {
        etat.selection = unite;
        etat.modeCapacite = false;
        jouerSon('clic');
        rafraichir();
        return;
    }

    // 3) Attaque d'un ennemi à portée
    if (unite && unite.equipe === 'ennemi') {
        if (selection && selection.pv > 0 && !selection.aJoue.action) {
            const res = Combat.attaquer(partie, selection, unite);
            if (res.ok) {
                viderEvenements();
                rafraichir();
                verifierFinCombat();
            }
        }
        return;
    }

    // 4) Déplacement vers une case vide
    if (selection && selection.pv > 0 && !selection.aJoue.deplacement) {
        const res = Combat.deplacerUnite(partie, selection, caseClic.q, caseClic.r);
        if (res.ok) {
            viderEvenements();
            rafraichir();
        }
        return;
    }

    // 5) Sinon : désélection
    etat.selection = null;
    etat.modeCapacite = false;
    rafraichir();
}

function basculerCapacite() {
    const partie = etat.partie;
    const selection = etat.selection;
    if (!partie || !selection || !selection.capacite) return;
    if (etat.modeCapacite) {
        etat.modeCapacite = false;
        rafraichir();
        return;
    }
    if (!Combat.capaciteUtilisable(partie, selection).ok) return;
    const cibles = Combat.ciblesCapacite(partie, selection);
    if (!cibles.length) return;
    // Capacité sur soi (bouclier, zèle) : utilisation immédiate
    if (selection.capacite.cible === 'soi') {
        const res = Combat.utiliserCapacite(partie, selection, selection);
        if (res && res.ok) {
            viderEvenements();
            rafraichir();
            verifierFinCombat();
        }
        return;
    }
    etat.modeCapacite = true;
    rafraichir();
}

function verifierFinCombat() {
    if (etat.partie && etat.partie.resultat) terminerCombat();
}

async function finDeTour() {
    const partie = etat.partie;
    if (!partie || etat.phaseEnnemiEnCours) return;

    // Fin du déploiement : le combat commence (tour 1, phase du joueur)
    if (partie.phase === 'deploiement') {
        const res = Combat.commencerCombat(partie);
        if (!res.ok) return;
        etat.ecran = 'combat';
        etat.casesDeploiement = [];
        etat.selection = null;
        etat.modeCapacite = false;
        viderEvenements();
        rafraichir();
        Interface.afficherBanniere('Tour 1 — à vous');
        jouerSon('tour');
        setTimeout(() => {
            if (etat.partie === partie) Interface.afficherBanniere('');
        }, 900);
        return;
    }

    if (partie.phase !== 'joueur' || partie.resultat) return;
    etat.selection = null;
    etat.modeCapacite = false;
    Combat.finDeTourJoueur(partie);
    viderEvenements();
    rafraichir();
    if (partie.resultat) {
        terminerCombat();
        return;
    }
    etat.phaseEnnemiEnCours = true;
    Interface.afficherBanniere('Tour de l\'ennemi');
    jouerSon('tour');
    await attendre(650);
    if (etat.partie !== partie) return;
    IA.jouerTourIA(partie, alea);
    viderEvenements();
    rafraichir();
    Interface.afficherBanniere('');
    if (partie.resultat) {
        etat.phaseEnnemiEnCours = false;
        terminerCombat();
        return;
    }
    await attendre(550);
    if (etat.partie !== partie) return;
    Combat.finDeTourEnnemi(partie);
    viderEvenements();
    etat.phaseEnnemiEnCours = false;
    rafraichir();
    if (partie.resultat) {
        terminerCombat();
        return;
    }
    Interface.afficherBanniere('Tour ' + partie.tour + ' — à vous');
    jouerSon('tour');
    setTimeout(() => {
        if (etat.partie === partie) Interface.afficherBanniere('');
    }, 900);
}

/** Bouton « Effacer » : retire tous les héros du plateau (retour en réserve). */
function effacerDeploiement() {
    const partie = etat.partie;
    if (!partie || partie.phase !== 'deploiement') return;
    const res = Combat.effacerDeploiement(partie);
    if (!res.ok) return;
    etat.selection = null;
    jouerSon('clic');
    rafraichir();
}

function terminerCombat() {
    const partie = etat.partie;
    if (!partie || !partie.resultat || !etat.sauvegarde) return;
    jetonCombat++;
    etat.phaseEnnemiEnCours = false;
    etat.selection = null;
    etat.modeCapacite = false;
    Interface.afficherBanniere('');
    const mission = partie.mission;
    const rapport = Campagne.appliquerRapport(etat.sauvegarde, mission, partie.resultat, etat.participants);
    sauvegarder();
    jouerSon(rapport.victoire ? 'victoire' : 'defaite');
    etat.partie = null;
    etat.participants = [];
    ecranJeu.hidden = true;
    etat.ecran = 'rapport';
    afficherModale(Interface.htmlRapport(rapport, mission), {
        rejouer: (data) => ouvrirPreparation(Number(data.mission)),
        jouer: (data) => ouvrirPreparation(Number(data.mission)),
        armurerie: () => {
            etat.herosSelectionne = null;
            afficherArmurerie();
        },
        'retour-campagne': () => afficherCampagne(),
    });
}

function abandonnerMission() {
    if (!etat.partie) return;
    const enDeploiement = etat.partie.phase === 'deploiement';
    const message = enDeploiement
        ? 'Annuler le déploiement et revenir à la campagne ?'
        : 'Abandonner la mission et revenir à la campagne ?';
    if (!window.confirm(message)) return;
    jetonCombat++;
    etat.partie = null;
    etat.selection = null;
    etat.casesDeploiement = [];
    etat.participants = [];
    etat.phaseEnnemiEnCours = false;
    Interface.afficherBanniere('');
    ecranJeu.hidden = true;
    afficherCampagne();
}

function boucle() {
    requestAnimationFrame(boucle);
    if ((etat.ecran !== 'combat' && etat.ecran !== 'deploiement') || !etat.partie) return;
    if (!etat.cadrage) return;
    const maintenant = performance.now();
    if (etat.animations.length) {
        etat.animations = etat.animations.filter(a => !Rendu.animationTerminee(a, maintenant));
    }
    etat.temps = maintenant;
    if (estVue3D()) {
        majPartie3D();
        rendu3d.dessiner(etat);
        return;
    }
    Rendu.dessiner(ctx, {
        largeur: etat.tailleCanvas.largeur,
        hauteur: etat.tailleCanvas.hauteur,
        partie: etat.partie,
        cadrage: etat.cadrage,
        selection: etat.selection,
        casesAtteignables: etat.casesAtteignables,
        casesDeploiement: etat.casesDeploiement,
        cibles: etat.cibles,
        ciblesAlliees: etat.ciblesAlliees,
        casesZone: etat.casesZone,
        animations: etat.animations,
        temps: maintenant,
    });
}

// --- Branchements ------------------------------------------------------------
canvas.addEventListener('click', surClicCanvas);
canvas3d.addEventListener('click', surClicCanvas);
if (btnVue2d) btnVue2d.addEventListener('click', () => changerVue('2d'));
if (btnVue3d) btnVue3d.addEventListener('click', () => changerVue('3d'));
majBoutonsVue();
ecranJeu.addEventListener('click', (evenement) => {
    const bouton = evenement.target.closest('[data-action]');
    if (!bouton) return;
    const action = bouton.dataset.action;
    if (action === 'choisir-marine') {
        const unite = etat.partie && etat.partie.unites.find(u => u.id === bouton.dataset.id && u.pv > 0 && u.equipe === 'joueur');
        if (unite) {
            etat.selection = unite;
            etat.modeCapacite = false;
            jouerSon('clic');
            rafraichir();
        }
        return;
    }
    if (action === 'capacite') {
        if (bouton.dataset.id && (!etat.selection || etat.selection.id !== bouton.dataset.id)) {
            const unite = etat.partie && etat.partie.unites.find(u => u.id === bouton.dataset.id && u.pv > 0 && u.equipe === 'joueur');
            if (unite) {
                etat.selection = unite;
                etat.modeCapacite = false;
                rafraichir();
            }
        }
        basculerCapacite();
    }
});
btnFinTour.addEventListener('click', finDeTour);
btnEffacer.addEventListener('click', effacerDeploiement);
btnMenu.addEventListener('click', abandonnerMission);
window.addEventListener('resize', redimensionner);
if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(redimensionner).observe(canvas.parentElement);
}

requestAnimationFrame(boucle);
afficherAccueil();

// Point d'entrée de diagnostic (tests navigateur / console).
window.__wh40k = {
    etat,
    changerVue,
    get rendu3d() { return rendu3d; },
};
