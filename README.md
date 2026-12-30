# PARKOUR-PRO

Application de bureau de gestion des compétitions de parkour. L’interface utilise React, TypeScript et Vite. Les commandes de bureau et la base SQLite sont gérées par Tauri 2 et Rust.

## Démarrage

Installer Node.js 22 ou plus récent et Rust stable. Sous Windows, Tauri nécessite également les outils de compilation C++ de Visual Studio et WebView2.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

Pour ouvrir uniquement l’interface dans un navigateur, lancer `pnpm dev`. Ce mode utilise le stockage du navigateur pour les données locales.

## Vérifications et compilation

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm tauri build
```

Les installateurs se trouvent dans `src-tauri/target/release/bundle`. Le workflow GitHub Actions permet de lancer une compilation Windows manuellement et de publier les fichiers lors de la création d’un tag `v*`.

## Fonctionnalités

- Profils locaux, connexion par code à six chiffres, changement de code et suppression du profil.
- Gestion des joueurs, photos, pseudonymes et équipes, avec import CSV.
- Préparation Chase Tag, import d’équipes ou d’une compétition passée, ordre des joueurs, durée, règles, chronomètre, rotations, repos et mort subite.
- Speedrun solo ou par équipes, ordre de passage, fautes, pénalités et correction des temps.
- Historiques détaillés, suppression de compétitions et fenêtre de scores en direct.
- Export et restauration JSON. Les sauvegardes de la version Electron sont acceptées.
- Rubriques Acrobaties conservées comme écrans « à venir », conformément à la version précédente.

## Données existantes

Au premier démarrage sur Windows, l’application recherche la base Electron dans les dossiers usuels de `%APPDATA%` et copie les profils et leurs données dans sa nouvelle base. La base d’origine reste intacte. Une sauvegarde JSON exportée depuis l’ancienne application peut également être importée dans Mon compte. La restauration fusionne les éléments par identifiant.

## Organisation

- `src/app` contient la navigation, le tableau de bord, les profils et les historiques.
- `src/components` contient les composants partagés et les listes de participants.
- `src/competition` contient les préparations, les arènes et la logique des épreuves.
- `src/api.ts` regroupe les appels aux commandes Tauri.
- `src-tauri/src` contient les commandes Rust et la persistance SQLite.

La vérification des versions ouvre la page de publication GitHub lorsqu’une mise à jour est disponible. L’installation automatique signée nécessite une configuration de publication et une clé de signature propres au projet.

