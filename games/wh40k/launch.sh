#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# ⚔️ WH40k — lancement facile du jeu en local
#
#   1. double-clique sur ce fichier, ou tape ./launch.sh dans un terminal ;
#   2. un petit serveur démarre et le navigateur s'ouvre tout seul ;
#   3. pour arrêter : appuie sur Ctrl+C (ou ferme la fenêtre).
# ---------------------------------------------------------------------------

cd "$(dirname "$0")" || exit 1

NOM="⚔️ WH40k"
PORT=8000

if ! command -v python3 >/dev/null 2>&1; then
    echo "😕 Oups, Python 3 n'est pas installé sur cet ordinateur."
    echo "   Installe-le ici : https://www.python.org/downloads/"
    echo "   puis relance ce fichier."
    read -r -p "Appuie sur Entrée pour fermer…"
    exit 1
fi

port_libre() {
    python3 -c "
import socket, sys
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
try:
    s.bind(('127.0.0.1', int(sys.argv[1])))
except OSError:
    sys.exit(1)
finally:
    s.close()
" "$1"
}

while ! port_libre "$PORT"; do
    PORT=$((PORT + 1))
done

URL="http://127.0.0.1:${PORT}/index.html"

(
    sleep 1
    case "$(uname -s)" in
        Darwin)                open "$URL" ;;
        Linux)                 xdg-open "$URL" >/dev/null 2>&1 ;;
        MINGW*|MSYS*|CYGWIN*)  cmd.exe /c start "" "$URL" ;;
    esac
) &

echo
echo "  $NOM est prêt !"
echo
echo "  Adresse du jeu :  $URL"
echo
echo "  Le navigateur s'ouvre tout seul. Sinon, copie l'adresse ci-dessus."
echo "  Pour ARRÊTER le jeu : appuie sur Ctrl+C."
echo

python3 -m http.server "$PORT" --bind 127.0.0.1 &
SERVEUR=$!

arrete() {
    kill "$SERVEUR" 2>/dev/null
    wait "$SERVEUR" 2>/dev/null
    echo
    echo "  Serveur arrêté. À bientôt !"
    exit 0
}
trap arrete INT TERM HUP

wait "$SERVEUR"
arrete
