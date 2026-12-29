# Architecture

> Ce dépôt est local uniquement : le mode en ligne et le serveur ne font
> pas partie de ce dépôt. Les sections ci-dessous qui décrivent le mode
> en ligne ou le serveur sont des restes de la documentation de la
> réécriture et ne s'appliquent pas ici.

## Dossiers

- `src/main.tsx` : entree React.
- `src/App.tsx` : entree de l'application, choisit la fenetre scores ou
  l'application principale selon le libelle Tauri, restaure la session en
  ligne au demarrage.
- `src/app/` : configuration de l'application (vues, sans routeur).
- `src/pages/` : une page par vue (accueil, joueurs, equipes, chase, speedrun,
  historique, compte, admin).
- `src/components/` : composants reutilisables (constructeur d'equipes, chrono,
  cartes, modales, fenetre scores).
- `src/services/` : abstraction de persistance et appels reseau.
- `src/store/` : store Zustand (etat global de l'application).
- `src/lib/` : utilitaires purs (formatage des durees, validation, melange,
  migration des anciens fichiers, constantes).
- `src/hooks/` : hooks React partages.
- `src-tauri/` : cote natif Tauri (fenetres, plugins, capabilities).
- `server/` : backend Node + Express + MariaDB du mode en ligne.

## Deux modes, une seule abstraction

L'application historique a deux modes : en ligne et local. Les deux partagent
les memes ecrans et les memes moteurs, seule la persistance change. La
nouvelle application garde ce principe : un service de persistance unique
(`DataBackend` dans `src/services/backend.ts`) expose les memes operations
(joueurs, equipes, competitions, comptes) et deux implementations se
branchent derriere.

- Mode en ligne : backend Node + MariaDB dans `server/`, heberge sur le
  serveur personnel. URL de base configurable dans
  `src/lib/constants.ts` (`API_BASE_URL`, vide par defaut : le mode en
  ligne est alors indisponible). En production, l'API est exposee derriere
  le reverse proxy existant, sous un chemin propre (par exemple
  `/parcours`), sans nouveau port Funnel et sans port en dur : cote
  serveur, `BASE_PATH` (`server/.env`) monte toute l'API sous ce meme
  chemin (voir `server/README.md`).
- Mode local : fichier `.database` (format `__pp_db`, version 3.0), lu et
  ecrit via les plugins Tauri fs + dialog. Les anciens fichiers sont
  importes a l'ouverture (references par nom converties en identifiants).

## Identifiants : UUID stables, POST en upsert

Joueurs, equipes et competitions sont references par UUID partout
(`crypto.randomUUID()` cote client), jamais par nom : renommer un joueur ne
casse plus les equipes ni les historiques.

Cote serveur, l'UUID du client est la cle primaire en base (`CHAR(36)` dans
`players`, `teams`, `team_players`, `chase_history`, `speed_history`). Les
POST `savePlayer` / `saveTeam` / `saveChase` / `saveSpeed` sont des upserts
(`INSERT ... ON DUPLICATE KEY UPDATE`) : renvoyer le meme `id` met a jour
au lieu de creer, une modification ne change jamais l'id. Un UUID deja pris
par un autre utilisateur est refuse (409). Les equipes renvoient les
`playerIds` (plus les noms). Seules les demandes d'acces gardent un id
numerique auto-incremente en base, resolu cote client depuis leur reference
(`REQ-...`).

## Serveur en ligne (`server/`)

- Authentification : code 6 chiffres hache (bcrypt), token aleatoire stocke
  hache (SHA-256), expiration 30 jours, `isAdmin` lu en base a chaque
  requete. Premier admin via `pnpm create-admin`.
- Demandes d'acces : enregistrement + notification Discord cote serveur
  (`DISCORD_WEBHOOK_URL`). L'URL du webhook reste cote serveur uniquement :
  elle ne doit jamais apparaitre dans le client. La notification n'est
  jamais bloquante (demande enregistree meme si Discord echoue). EmailJS
  est abandonne : plus aucune reference cote client.
- Etat live : `POST /api/live` (authentifie) ecrit l'etat, `GET
/api/live/:username` (public) le lit pour la fenetre scores.
- Remise du code apres validation : pour l'instant l'admin communique le
  code genere manuellement au demandeur (voir `server/README.md`,
  « Question ouverte »).

## Fenetre live separee

La fenetre `scores` est declaree dans `tauri.conf.json` et masquee au
demarrage. Elle affiche les scores en direct pendant une competition, comme
la page `scores.html` historique.

- En local : la fenetre principale emet l'etat par evenement Tauri
  (`src/services/live.ts`, `emitTo("scores", ...)`), la fenetre scores
  l'ecoute (`listen`).
- En ligne : la fenetre principale envoie aussi l'etat au serveur
  (`POST /api/live`), et la fenetre scores interroge l'API en boucle
  (`GET /api/live/:username`) : le live fonctionne alors depuis un autre
  poste, pas seulement dans le meme navigateur.

## Fichiers locaux : scope fs Tauri

Le mode local ouvre un fichier `.database` quelconque (dialogue de choix de
fichier ou glisser-deposer). Les permissions fs dans
`src-tauri/capabilities/default.json` (`fs:default`,
`fs:allow-read-text-file`, `fs:allow-write-text-file`, `fs:allow-exists`)
suffisent : le plugin dialog ajoute le fichier choisi par l'utilisateur au
scope fs a l'execution (voir `tauri-plugin-dialog`, `commands.rs` : apres
`blocking_pick_file()` / `blocking_save_file()`, `allow_file()` est appele
sur le chemin). Aucune entree de scope large (`$HOME/**`) n'est necessaire.

Limite : l'autorisation est accorde pour la session en cours seulement.
Le chemin du fichier n'est pas conserve d'un lancement a l'autre (il vit
dans le store, en memoire) : a chaque demarrage, l'utilisateur rouvre son
fichier par le dialogue, qui accorde a nouveau l'acces.

## Points ouverts

- Regles exactes du chase tag et du systeme de points (voir
  `ANALYSE-REECRITURE.md`, section 3.5) : l'algorithme actuel reprend celui
  de l'application historique.
- Authentification : la session de 30 jours sans revalidation est conservee
  telle quelle pour l'instant ; le circuit de demande d'acces n'envoie pas
  le code automatiquement (remise manuelle par l'admin).
- Configuration de l'updater (endpoints et cle publique) dans
  `tauri.conf.json`.
- Icones de l'application dans `src-tauri/icons/` (requises pour le
  packaging).
