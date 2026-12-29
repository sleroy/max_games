# 🎮 Collection de jeux web

Ce dépôt regroupe plusieurs petits jeux et démos réalisés en HTML / CSS / JavaScript,
publiés sur **GitHub Pages**.

👉 **Page d'accueil (tous les jeux) :** ouvrez le site GitHub Pages du dépôt.

## Jeux disponibles

| Jeu | Description | Dossier |
|---|---|---|
| ⚔️ **WH40k — Tactique** | Tactique au tour par tour en 3D (three.js) sur carte hexagonale : campagne, escouade personnalisable, XP/niveaux, armurerie | [`games/wh40k/`](games/wh40k/) |
| 🎣 **L'étang du Bois Neuf** | Jeu de pêche en 3D (three.js) — vent, ferrage, épreuve de force | [`games/peche_game/`](games/peche_game/) |
| ⛏️ **Minecraft en JavaScript** | Clone de Minecraft en 3D (three.js) | [`games/minecraft/`](games/minecraft/) |
| 🌐 **Minecraft JS — Version Online** | Version enrichie (survie, monstres, craft) | [`games/minecraft-online/`](games/minecraft-online/) |
| 🪤 **Minecraft Trap PVP** | Arène PVP de type Minecraft | [`games/minecraft-trap-pvp/`](games/minecraft-trap-pvp/) |
| ❌⭕ **Jeu de Morpion** | Tic-tac-toe (2 joueurs ou IA) | [`games/jeu1/`](games/jeu1/) |
| 🟢 **Slime Adventure** | Jeu de plateforme par niveaux | [`games/slime_game/`](games/slime_game/) |
| 📄 **Page de démo** | Exemple de contenu statique | [`games/page 1/`](games/page%201/) |

## Captures d'écran

| | |
|---|---|
| ![Page d'accueil du site](docs/screenshots/accueil.jpg) **Accueil** | ![Jeu de pêche : choix de la place sur la carte en relief](docs/screenshots/peche-accueil.jpg) **Pêche : choix de la place** |
| ![Jeu de pêche : vue 3D de l'étang](docs/screenshots/peche-jeu.jpg) **Pêche : l'étang en 3D** | ![Jeu de pêche : mode quiver avec le scion de canne](docs/screenshots/peche-quiver.jpg) **Pêche : mode quiver** |
| ![Minecraft en JavaScript](docs/screenshots/minecraft.jpg) **Minecraft JS** | ![Minecraft JS, version online](docs/screenshots/minecraft-online.jpg) **Minecraft JS Online** |
| ![Minecraft Trap PVP](docs/screenshots/minecraft-trap-pvp.jpg) **Minecraft Trap PVP** | ![Jeu de morpion](docs/screenshots/morpion.jpg) **Morpion** |
| ![Slime Adventure](docs/screenshots/slime.jpg) **Slime Adventure** | ![Page de démo](docs/screenshots/demo.jpg) **Page de démo** |
| ![WH40k : accueil](docs/screenshots/wh40k-accueil.jpg) **WH40k : accueil** | ![WH40k : combat](docs/screenshots/wh40k-combat.jpg) **WH40k : combat** |
| ![WH40k : campagne](docs/screenshots/wh40k-campagne.jpg) **WH40k : campagne** | ![WH40k : armurerie](docs/screenshots/wh40k-armurerie.jpg) **WH40k : armurerie** |
| ![WH40k : préparation de mission](docs/screenshots/wh40k-preparation.jpg) **WH40k : préparation (choix des héros)** | ![WH40k : déploiement](docs/screenshots/wh40k-deploiement.jpg) **WH40k : déploiement sur la carte** |

## Structure

```
.
├── index.html                 # Page d'accueil (liste des jeux)
├── README.md                  # Présentation du projet
├── AGENTS.md                  # Instructions pour l'agent (Cline)
├── .nojekyll                  # Désactive Jekyll sur GitHub Pages
├── .githooks/post-commit      # Hook de push automatique
└── games/                     # Tous les jeux
    ├── jeu1/                  # Morpion
    ├── minecraft/             # Minecraft JS
    ├── minecraft-online/      # Minecraft JS (version online)
    ├── minecraft-trap-pvp/    # Minecraft Trap PVP
    ├── page 1/                # Page de démo
    ├── peche_game/            # Jeu de pêche 3D
    ├── slime_game/            # Slime Adventure
    └── wh40k/                 # WH40k — Tactique (Canvas 2D)
```

## Lancer en local

Comme `games/peche_game/` et `games/wh40k/` utilisent des modules ES, mieux vaut servir le dossier via un serveur HTTP :

```bash
python3 -m http.server 8000
# puis ouvrir http://127.0.0.1:8000/
```

Pour le jeu de pêche, le plus simple est de lancer son petit script : il démarre le
serveur **et** ouvre le navigateur automatiquement.

```bash
games/peche_game/launch.sh
```

Le jeu tactique WH40k a son propre lancement :

```bash
games/wh40k/launch.sh
```

Ses tests se lancent avec Node seul (aucune dépendance) :

```bash
node games/wh40k/tests/run.mjs
```

Les autres jeux fonctionnent aussi en ouvrant simplement leur fichier `index.html`.

## Déploiement (GitHub Pages)

Le site est publié directement depuis la branche `main` (racine du dépôt) :
chaque jeu est accessible à l'URL `https://sleroy.github.io/max_games/games/<dossier>/`.

- 🏠 Accueil : <https://sleroy.github.io/max_games/>
- 💻 Code : <https://github.com/sleroy/max_games>
- 🎣 Exemple : <https://sleroy.github.io/max_games/games/peche_game/>

## Licence

Le code de ce dépôt est publié sous licence [MIT](LICENSE) (© 2026 sleroy).

Les ressources tierces (images, sons, textures, bibliothèques comme three.js) gardent
**leur propre licence** : voir [`games/peche_game/assets/CREDITS.txt`](games/peche_game/assets/CREDITS.txt).

---

## Author

Maintained by [Sylvain Leroy](https://sylvainleroy.com/). More articles on AWS migration, Java modernization and AI agents on the [blog](https://sylvainleroy.com/).
