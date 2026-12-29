// ---------------------------------------------------------------------------
// harnais.mjs — petit harnais de tests sans dépendance (Node seul).
// Fournit les assertions, un faux localStorage et le résumé final.
// ---------------------------------------------------------------------------
let verifies = 0;
const echecs = [];
let groupeCourant = '';

function chaine(valeur) {
    if (typeof valeur === 'number') return Number.isInteger(valeur) ? String(valeur) : valeur.toFixed(3);
    return JSON.stringify(valeur);
}

export const harnais = {
    groupe(titre) {
        groupeCourant = titre;
    },

    egal(attendu, obtenu, message) {
        verifies++;
        const identique = Object.is(attendu, obtenu)
            || chaine(attendu) === chaine(obtenu);
        if (!identique) {
            echecs.push(groupeCourant + ' — ' + message + ' : attendu ' + chaine(attendu) + ', obtenu ' + chaine(obtenu));
        }
    },

    vrai(condition, message) {
        harnais.egal(true, !!condition, message);
    },

    faux(condition, message) {
        harnais.egal(false, !!condition, message);
    },

    proche(attendu, obtenu, message) {
        verifies++;
        if (Math.abs(attendu - obtenu) > 1e-6) {
            echecs.push(groupeCourant + ' — ' + message + ' : attendu ' + attendu + ', obtenu ' + obtenu);
        }
    },

    /** Faux localStorage (mêmes méthodes que le vrai). */
    fauxStockage() {
        const donnees = new Map();
        return {
            getItem(cle) { return donnees.has(cle) ? donnees.get(cle) : null; },
            setItem(cle, valeur) { donnees.set(cle, String(valeur)); },
            removeItem(cle) { donnees.delete(cle); },
            clear() { donnees.clear(); },
        };
    },

    resume() {
        console.log('');
        if (echecs.length === 0) {
            console.log(verifies + ' tests verts.');
            return true;
        }
        console.log(verifies + ' tests, ' + echecs.length + ' échec(s) :');
        for (const e of echecs) console.log('  ✗ ' + e);
        return false;
    },
};
