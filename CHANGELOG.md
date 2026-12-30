# Changelog

> Ce dépôt est la version locale uniquement (sans serveur) de Parkour Pro,
> basée sur la réécriture v0.1.0. Le serveur et le mode en ligne ne font
> pas partie de ce dépôt.

## Suppression de la page d'accueil

L'application démarre directement en mode local, sans page d'accueil :
l'écran de connexion locale s'affiche au lancement (premier lancement =
création d'un compte, ensuite connexion nom + code).

- Supprimée : page `LandingPage` (choix du mode local, carte
  Application Bureau avec téléchargement .exe / .zip).
- La vérification des mises à jour est déplacée dans Mon Compte
  (nouveau service `updateCheck.ts`, carte « Mises à jour ») : elle
  reste le seul appel vers l'extérieur.
- Déconnexion et suppression de compte renvoient vers la connexion
  locale.
- Tests : 95 (6 nouveaux tests pour la vérification des mises à jour,
  2 pour le démarrage direct en local, 1 pour la version courante).

## Retrait du mode en ligne

Le mode en ligne est retiré : l'application est locale uniquement. Le
seul appel vers l'extérieur est la vérification des mises à jour dans
Mon Compte (releases GitHub `bunath/parkourpro-app`).

- Supprimés : `OnlineBackend`, `OnlineLivePublisher`, pages
  `OnlineAuthPage` et `AdminPage`, service `notifications.ts` (formatage
  Discord des demandes d'accès), flux demande d'accès / approbation /
  refus (types `AccessRequest`, `AccessRequestInput`, `ApprovedAccount`),
  session en ligne (`pp_session_v1`, `SESSION_DURATION_*`), constantes
  `API_BASE_URL` et `APP_URL`.
- `RELEASES_API_URL` et `REPO_URL` pointent sur `bunath/parkourpro-app`.
- La fenêtre scores ne lit plus l'état via l'API : événement Tauri
  uniquement (repli web inchangé).
- Tests : 78 (18 tests en ligne retirés).

## Flux local simplifié

- Plus de sélection de fichier au démarrage : premier lancement =
  création d'un compte (nom + code à 6 chiffres), la base est créée
  automatiquement à l'emplacement par défaut (dossier de données de
  l'application sous Tauri, nom fixe en développement web). Lancements
  suivants = connexion nom + code.
- Mon Compte : « Exporter la base » (copie du fichier `.database`) et
  « Importer une base » (remplace la base courante, retour à la
  connexion). L'export / import JSON reste en place.
- Permissions Tauri : `core:path` (dossier de données), `fs:allow-mkdir`
  et portée `fs:scope` sur `$APPDATA/**`.
- Tests : 86 (8 nouveaux tests pour le flux local et l'import).

## Refonte visuelle

- Thème sombre zinc + ambre conservé, hiérarchie et espacements retravaillés.
- Primitifs partagés : boutons arrondis avec anneau de focus ambre et léger
  rétrécissement au clic, cartes arrondies avec ombre, titres plus grands,
  champs avec anneau de focus, modale avec flou d'arrière-plan.
- Navigation : logo dans un carré ambre, élément actif teinté ambre.
- Accueil, arènes, fenêtre scores, joueurs, assistants et historiques :
  chronos plus grands avec chiffres tabulaires, cartes d'équipes avec
  anneau de rôle, boutons d'action principaux plus grands, tableaux avec
  en-têtes en petites capitales et survol des lignes.
- Aucun changement fonctionnel.

## 0.1.0

Reecriture complete de Parkour Pro en Tauri 2 + React 19 + TypeScript,
d'apres `../parkourpro/ANALYSE-REECRITURE.md`.

### Client (`src/`, `src-tauri/`)

- Scaffold : Tauri 2 + React 19 + TypeScript + Vite, Tailwind CSS 4,
  Zustand, lucide-react, Vitest, ESLint 9, Prettier.
- Plugins Tauri : dialog, fs, updater, process.
- Fenetres declarees : principale (`main`) et scores (`scores`, masquee au
  demarrage).
- Page d'accueil (landing) : choix en ligne / local, telechargement depuis
  les releases GitHub (depot corrige : `bunath/parkourpro`), lien code source.
- Mode en ligne : connexion (nom + code 6 chiffres, session 30 jours,
  token opaque revalide cote serveur), demande d'acces, changement de code,
  deconnexion, suppression de compte.
- Mode local : ouverture ou creation d'un fichier `.database` (3 etapes :
  fichier, compte, code), import des anciens fichiers (references par nom
  converties en identifiants), sauvegarde explicite.
- Joueurs et equipes : creation, renommage, suppression, constructeur
  d'equipes unifie (glisser-deposer, clic, repartition automatique
  Fisher-Yates, ordre de passage).
- Chase Tag : assistant de creation (nom, equipes, config), arene en direct
  (chrono compte a rebours, touchee / echappee, selection manuelle entre
  les manches, rotation des joueurs, limite de 2 manches d'affilee en
  souris), historique et detail des manches, reprise depuis l'historique.
- Speedrun : assistant de creation (solo / equipe, ordre auto / manuel,
  penalite par faute), arene en direct (chrono croissant, fautes,
  validation des runs, modification d'un temps), historique et detail
  (corrige : `rawMs` / `totalMs`, le detail historique etait casse).
- Fenetre scores : compte a rebours 3-2-1, vue chase / speedrun, podium de
  fin. En local, l'etat arrive par evenement Tauri ; en ligne, la fenetre
  interroge l'API (`GET /api/live/:username`).
- Mon Compte : export / import JSON des donnees, suppression du compte.
- Administration : liste des demandes d'acces, approbation (code genere
  renvoye une seule fois) et refus.
- Acrobaties : emplacement reserve, aucune regle definie.
- Identifiants stables : joueurs, equipes et competitions sont references
  par UUID partout (renommer un joueur ne casse plus les equipes ni les
  historiques). Le live et le compte a rebours passent par `localStorage`
  en developpement web.
- EmailJS supprime : plus aucune reference cote client (ni SDK, ni cle).
  Les notifications de demandes d'acces sont envoyees par le serveur
  (webhook Discord).

### Serveur (`server/`)

- Backend Node 22 + Express + MariaDB, remplaçant le Google Apps Script
  historique (21 sites d'appel, chaque action a son equivalent REST).
- Authentification : code 6 chiffres hache (bcrypt), token aleatoire stocke
  hache (SHA-256), expiration 30 jours, `isAdmin` lu en base a chaque
  requete. Premier admin via `pnpm create-admin`.
- Demandes d'acces : enregistrement + notification Discord cote serveur
  (`DISCORD_WEBHOOK_URL`, jamais bloquante, URL jamais exposee au client).
- Joueurs, equipes, historiques chase et speedrun : les ids sont les UUID
  stables envoyes par le client (`CHAR(36)` en base), les POST sont des
  upserts (`INSERT ... ON DUPLICATE KEY UPDATE`), une modification ne
  change jamais l'id. Un UUID deja pris par un autre utilisateur est
  refuse (409). Les equipes renvoient les `playerIds` (plus les noms).
- Etat live : `POST /api/live` (authentifie) et `GET /api/live/:username`
  (public, pour la fenetre scores).
- Chemin de base configurable (`BASE_PATH`, ex. `/parcours`) pour servir
  l'API derriere le reverse proxy existant sans nouveau port.
- Schema MariaDB (`schema.sql`, 10 tables) : `users`, `access_requests`,
  `players`, `teams`, `team_players`, `chase_history`, `speed_history`,
  `sessions`, `live_states`.

### Tests

- Client : 96 tests Vitest (moteurs chase / speedrun, constructeur
  d'equipes, migration des anciens fichiers, backends en ligne et local,
  formatage, validation, notifications).
- Serveur : 40 tests Vitest (validation des entrees dont les UUID,
  authentification, configuration, notifications Discord, conversion des
  lignes d'historique), sans base de donnees.

### Reste ouvert

- Build Tauri non compile ici (pas de toolchain Rust sur cette machine) :
  `pnpm tauri dev` / `pnpm tauri build` restent a verifier sur un poste
  avec Rust, ainsi que les icones dans `src-tauri/icons/`.
- Schema MariaDB non teste contre une vraie base : appliquer `schema.sql`
  et exercer les routes avant le deploiement.
- Remise du code apres validation d'une demande : pour l'instant l'admin
  communique le code manuellement au demandeur (voir
  `server/README.md`, « Question ouverte »).
- Algorithme « tag auto » : reprend les regles de l'application
  historique (voir `ANALYSE-REECRITURE.md`, section 3.5) ; a refaire selon
  les vraies regles, a trancher avec Nathanael.
- Deploiement serveur (systemd, reverse proxy, `BASE_PATH`) et nouveau
  depot / PR : a faire avec l'accord de Nathanael.
