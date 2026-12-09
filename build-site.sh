#!/usr/bin/env bash
# Prépare dist/ : uniquement les fichiers publiés sur Cloudflare Pages.
# Le code du site est regroupé et compressé (illisible, sans fichier de correspondance) ;
# rien d'autre du dépôt n'est publié (ni la synchronisation, ni les tests, ni les notes).
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; [ -f "$D/index.html" ] || D="$(dirname "$D")"; cd "$D"  # scripts/build-site.sh ou à la racine
rm -rf dist && mkdir -p dist/data
cp index.html _headers og.png icon.svg apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png manifest.webmanifest migration.js intro.js coup-de-coeur.js sw.js qrcode.js dist/
cp data/catalog.js dist/data/
[ -f data/tours.js ] && cp data/tours.js dist/data/ || echo "tours.js absent : la recherche d'artiste hors Île-de-France attendra la prochaine synchronisation"
ESB="npx --yes esbuild@0.24.2"
if $ESB --version >/dev/null 2>&1; then
  $ESB app.js --bundle --format=esm --splitting --minify --legal-comments=eof --target=es2020 --outdir=dist --log-level=warning
  $ESB venivi.css --minify --outfile=dist/venivi.css --log-level=warning
  $ESB atropos.min.css --minify --outfile=dist/atropos.min.css --log-level=warning
  $ESB migration.js --minify --outfile=dist/migration.js --allow-overwrite --log-level=warning
  $ESB intro.js --minify --outfile=dist/intro.js --allow-overwrite --log-level=warning
  $ESB sw.js --minify --outfile=dist/sw.js --allow-overwrite --log-level=warning
  $ESB qrcode.js --minify --legal-comments=inline --outfile=dist/qrcode.js --allow-overwrite --log-level=warning
  $ESB coup-de-coeur.js --minify --outfile=dist/coup-de-coeur.js --allow-overwrite --log-level=warning
else
  # Secours : fichiers tels quels (le site fonctionne de la même façon).
  echo "::warning::esbuild indisponible, code publié sans compression"
  cp app.js engine.js live.js anime.esm.min.js atropos.min.mjs lenis.mjs venivi.css atropos.min.css dist/
fi
# Mentions de licence des bibliothèques embarquées (anime.js, Atropos, Lenis : MIT)
cat LICENSE-anime.md LICENSE-atropos LICENSE-lenis > dist/licences-tierces.txt 2>/dev/null || true
echo "dist/ prêt : $(find dist -type f | wc -l) fichiers, $(du -sh dist | cut -f1)"
