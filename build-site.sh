#!/usr/bin/env bash
# Prépare le dossier dist/ avec uniquement les fichiers publiés sur Cloudflare Pages.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/data
cp index.html _headers og.png icon.svg apple-touch-icon.png icon-192.png icon-512.png manifest.webmanifest v2.js v2.css v4.css v4-shotgun.js v5-simple.js v6-accueil.js v7-retours.js v8-billets.js v9-question.js coup-de-coeur.js v10-accueil.js v6.css live-ui.js planner-core.js dist/
cp data/catalog.js dist/data/
echo "dist/ prêt : $(find dist -type f | wc -l) fichiers"
