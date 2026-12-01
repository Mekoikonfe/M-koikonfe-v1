# Venivi V23 — notes pour le dépôt (non publiées sur le site)

Base : le design de la V22, avec le reste de la V18 remis et les données préparées la nuit.

## Ce qui est publié
`scripts/build-site.sh` construit `dist/` avec la liste exacte des fichiers du site. Le code est regroupé et compressé
(esbuild), sans fichier de correspondance. Rien d'autre du dépôt n'est publié : ni `sync.py`, ni les tests, ni ce fichier.

## Sécurité
- Aucune clé dans le site. Ticketmaster, Awin (Fnac, BilletRéduc) et Fever ne sont lus que par la synchronisation
  de la nuit (GitHub Actions), à partir des secrets GitHub. Ne jamais remettre de `config.js` avec une clé.
- `_headers` : politique de sécurité du contenu (scripts du site seulement), anti-iframe, HSTS, etc.
  Si on ajoute un service externe (police, statistiques, formulaire), il faut l'ajouter dans `Content-Security-Policy`.
- Le dépôt doit rester privé : les journaux GitHub Actions et le code de synchronisation n'ont pas à être publics.

## Données
- `sync.py` (chaque nuit) : Ville de Paris, OpenAgenda Île-de-France (jeu public, sans clé), Ticketmaster, puis Fnac
  Spectacles (offres + spectacles d'Île-de-France absents du catalogue), BilletRéduc et Fever (offres). Horizon 550 jours.
- Heures : écrites à l'heure de Paris dans `start` (la Ville écrit un décalage faux en hiver : on lit l'heure telle quelle).
- `data/catalog.js` : format compact v2 (séances regroupées, licences en table), déplié par `engine.js` (`expand`).
- `data/tours.js` : dates Fnac partout en France par artiste, chargé seulement quand une recherche ne trouve rien ici.
- `live.js` : à l'ouverture, demande aux bases publiques ce qui a changé depuis la nuit ; une recherche les interroge aussi.
  Plus d'interrogation toutes les minutes.
- État de chaque source (reçus, retenus, motifs d'exclusion) : dans le journal de l'étape « Synchroniser les sources ».

## Fever (API Impact)
Secrets `IMPACT_ACCOUNT_SID` et `IMPACT_AUTH_TOKEN` (jeton Impact en lecture seule, droits « Catalogs »), présentés à la synchro dans `env` de `sync.yml`.
Catalogue mondial Fever filtré : Île-de-France, euros, offres commissionnées, sorties culturelles (règles FEVER_SKIP / FEVER_RULES dans sync.py).
