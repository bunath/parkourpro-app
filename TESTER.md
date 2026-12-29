# Tester Parkour Pro

Guide pas a pas pour tester l'application (client + serveur). Aucun
deploiement n'est necessaire : tout se teste en local.

## Prerequis

- Node >= 22, pnpm 10.
- Pour `pnpm tauri dev` / `pnpm tauri build` : une toolchain Rust
  (`cargo`). Sans Rust, tester dans le navigateur avec `pnpm dev`
  (port 1420) : l'interface est la meme, sauf l'ouverture des fichiers
  `.database` (selecteur de fichier du navigateur + telechargement, au
  lieu des dialogues natifs Tauri) et la fenetre scores (onglet `?scores=1`,
  au lieu d'une deuxieme fenetre Tauri).
- Pour le mode en ligne : MariaDB en local (ou une base distante),
  avec le schema applique et un compte admin (voir « Serveur local »
  ci-dessous).

## 1. Lancer l'application

```sh
cd ~/workspace/projects/parkourpro-tauri   # adapter le chemin si besoin
pnpm install
pnpm dev                                   # http://localhost:1420
```

La page d'accueil (landing) s'affiche : deux cartes de choix (En ligne,
Local) et la carte Application Bureau (liens de telechargement depuis les
releases GitHub `bunath/parkourpro`).

Verifier aussi les outils de verification :

```sh
pnpm typecheck
pnpm lint
pnpm test        # 96 tests attendus
pnpm build       # build web (dist/)
```

## 2. Serveur local (pour le mode en ligne)

Dans un deuxieme terminal :

```sh
cd server
cp .env.example .env   # puis renseigner DB_PASSWORD et le reste
pnpm install
mysql -u <utilisateur> -p parkourpro < schema.sql
pnpm create-admin -- <username> <code>   # code de 6 chiffres, devient admin
pnpm dev                                 # port 3001, rechargement auto
```

Verifier la sante : `curl http://localhost:3001/api/health` repond
`{"success":true}`.

Puis activer le mode en ligne dans le client : renseigner `API_BASE_URL`
dans `src/lib/constants.ts` avec l'URL du serveur local
(`http://localhost:3001`), puis relancer `pnpm dev`. Tant que cette
constante est vide, le mode en ligne est indisponible (c'est normal).

## 3. Auth en ligne (avec le serveur local)

1. Sur la landing, choisir « En ligne ».
2. Se connecter avec le compte admin cree a l'etape 2 (nom + code 6
   chiffres). L'accueil s'affiche.
3. Fermer l'onglet et rouvrir : la session est restauree sans ressaisir
   le code (30 jours).
4. Tester la demande d'acces : se deconnecter, onglet « Demander
   l'acces », remplir le formulaire (nom complet, e-mail, nom
   d'utilisateur, motif). Une reference `REQ-...` s'affiche. Sans
   `DISCORD_WEBHOOK_URL` dans `server/.env`, aucune notification n'est
   envoyee, mais la demande est bien enregistree.
5. Se reconnecter en admin, ouvrir « Administration » : la demande est
   listee « En attente ». L'approuver : le code genere s'affiche une seule
   fois (a communiquer manuellement au demandeur, pour l'instant). Se
   connecter avec le nouveau compte et le code affiche pour verifier.
6. Tester le changement de code (Mon Compte) puis la deconnexion.

## 4. Auth locale (fichier `.database`)

Sans serveur, sans Rust, dans le navigateur :

1. Sur la landing, choisir « Local ».
2. Etape 1 : « Creer une base » avec un nom d'utilisateur et un code
   6 chiffres. Le fichier `parkour-pro-<nom>.database` se telecharge :
   le garder, c'est la base.
3. L'etape compte puis l'etape code s'enchainent, l'accueil s'affiche.
4. Se deconnecter, puis rouvrir le fichier telecharge (etape 1, « Ouvrir
   un fichier .database existant ») : le compte est propose, le code est
   verifie contre le fichier.
5. Sous Tauri (`pnpm tauri dev`, Rust requis), le meme parcours utilise
   les dialogues natifs : ouverture du fichier n'importe ou sur le poste,
   creation avec choix de l'emplacement, sauvegarde dans le meme fichier.

## 5. Joueurs et equipes

1. Ouvrir « Joueurs & Equipes ».
2. Ajouter deux joueurs (nom + pseudo), puis une equipe avec ces deux
   joueurs.
3. Renommer un joueur : l'equipe suit (references par identifiant, pas
   par nom). Supprimer un joueur : il disparait aussi de l'equipe.
4. En mode en ligne, verifier que les modifications sont conservees apres
   deconnexion / reconnexion (upsert : le meme joueur garde son id).

## 6. Wizard chase complet, puis arene

1. Accueil > « Chase Tag » > « Nouvelle competition ».
2. Etape Nom : saisir un nom (obligatoire pour continuer).
3. Etape Equipes : ajouter au moins 2 equipes non vides. Tester
   « Importer les joueurs » (repartition moitie / moitie), « Auto »
   (melange puis repartition) et le glisser-deposer entre equipes.
4. Etape Config : duree par manche (defaut 30 s), nombre de manches
   (vide = illimite), premiere equipe chat, regles libres.
5. Etape Recapitulatif : verifier le resume, puis « Demarrer ».
6. Le panneau de selection manuelle s'affiche : choisir le chat et la
   souris (equipes differentes) puis « Confirmer ». Le chrono demarre.
7. Cliquer « Touchee » : les roles s'inversent. Cliquer « Echappee » :
   +1 point pour l'equipe souris. Verifier le score et le joueur courant.
8. « Terminer » : le vainqueur s'affiche, la competition est enregistree
   dans l'historique.

## 7. Fenetre scores (live)

1. Pendant une competition (chase ou speedrun), ouvrir la fenetre scores :
   sous Tauri, bouton « Fenetre scores » dans l'arene chase ; en
   developpement web, ouvrir un deuxieme onglet sur
   `http://localhost:1420/?scores=1`.
2. Verifier le compte a rebours 3-2-1 au demarrage, puis les cartes
   equipes (role, joueur courant, score) ou le tableau des temps.
3. En mode en ligne, la fenetre scores lit l'etat via l'API : elle
   fonctionne aussi depuis un autre poste (meme nom d'utilisateur).

## 8. Wizard et arene speedrun

1. Accueil > « Speedrun » > « Nouvelle competition ».
2. Choisir Solo ou Equipe, saisir le nom, ajouter les participants
   (constructeur identique au chase).
3. Config : penalite par faute (defaut 5 s), ordre de passage auto ou
   manuel (boutons haut / bas en manuel).
4. Demarrer : le chrono croissant tourne. Cliquer « +1 Faute » puis
   « Valider le run » : le temps total inclut la penalite.
5. Cliquer sur un temps brut dans le tableau pour le modifier
   (format `mm:ss.ms`).
6. A la fin de la liste, le vainqueur (meilleur temps total) s'affiche
   et la competition est enregistree dans l'historique.
7. Ouvrir l'historique speedrun puis le detail : les temps affiches sont
   corrects (le detail historique etait casse : il affichait des valeurs
   invalides).

## 9. Historiques

1. Ouvrir « Historique Chase » puis « Historique Speedrun » : les
   competitions terminees aux etapes 6 et 8 sont listees (plus recentes
   d'abord).
2. Cliquer sur une competition : le detail s'affiche (manches avec chat /
   souris et issue pour le chase, runs tries pour le speedrun).
3. Supprimer une competition, verifier qu'elle disparait.
4. Reprendre une competition chase depuis l'historique (bouton prevu) :
   le nom (suffixe « (copie) ») et les equipes sont repris.

## 10. Export / import et suppression de compte

1. Mon Compte > « Exporter mes donnees » : un fichier JSON se
   telecharge (`parkour-pro-backup-<nom>-<horodatage>.json`).
2. Supprimer un joueur, puis « Restaurer mes donnees » avec le fichier
   exporte : les donnees reviennent.
3. Zone dangereuse > « Supprimer le compte » : confirmer, verifier que
   les donnees du compte disparaissent (en ligne : compte et donnees
   supprimes en base ; en local : compte retire du fichier `.database`).

## 11. Tester le serveur seul

```sh
cd server
pnpm typecheck
pnpm test        # 40 tests attendus, sans base de donnees
pnpm build
```

Avec une base MariaDB, exercer les routes a la main (token d'abord via
`POST /api/auth/login`) :

```sh
TOKEN=$(curl -s -X POST http://localhost:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"<username>","code":"<code>"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
curl -s http://localhost:3001/api/players -H "Authorization: Bearer $TOKEN"
```

Verifier l'upsert : envoyer deux fois le meme joueur avec le meme `id`
(UUID) change le nom sans creer de doublon, et l'id reste le meme.

## 12. Ce qui ne peut pas etre teste ici

- `pnpm tauri dev` / `pnpm tauri build` : pas de toolchain Rust sur
  cette machine. A verifier sur un poste avec Rust, ainsi que les icones
  dans `src-tauri/icons/`.
- Le schema MariaDB contre une vraie base : appliquer `schema.sql` et
  exercer les routes (etape 11) avant tout deploiement.
- La notification Discord : configurer `DISCORD_WEBHOOK_URL` dans
  `server/.env` et envoyer une demande d'acces pour voir le message
  arriver dans le salon.
