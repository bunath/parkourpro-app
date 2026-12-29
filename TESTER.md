# Tester Parkour Pro

Guide pas a pas pour tester l'application (locale uniquement, sans
serveur). Aucun deploiement n'est necessaire : tout se teste en local.

## Prerequis

- Node >= 22, pnpm 10.
- Pour `pnpm tauri dev` / `pnpm tauri build` : une toolchain Rust
  (`cargo`). Sans Rust, tester dans le navigateur avec `pnpm dev`
  (port 1420) : l'interface est la meme, sauf l'ouverture des fichiers
  `.database` (selecteur de fichier du navigateur + telechargement, au
  lieu des dialogues natifs Tauri) et la fenetre scores (onglet `?scores=1`,
  au lieu d'une deuxieme fenetre Tauri).

## 1. Lancer l'application

```sh
pnpm install
pnpm dev                                   # http://localhost:1420
```

La page d'accueil (landing) s'affiche : la carte Mode Local et la carte
Application Bureau (liens de telechargement depuis les releases GitHub
`bunath/parkourpro-app`).

Verifier aussi les outils de verification :

```sh
pnpm typecheck
pnpm lint
pnpm test        # 86 tests attendus
pnpm build       # build web (dist/)
```

## 2. Auth locale (base creee automatiquement)

Pas de selection de fichier : la base est creee toute seule a
l'emplacement par defaut (dossier de donnees de l'application sous Tauri,
nom fixe en developpement web).

1. Premier lancement : sur la landing, choisir « Local », puis creer un
   compte (nom d'utilisateur + code 6 chiffres + confirmation).
   L'accueil s'affiche directement.
2. Se deconnecter, puis se reconnecter avec le nom et le code : la base
   est retrouvee toute seule.
3. Creer un deuxieme compte : sur l'ecran de connexion, « Creer un
   compte dans cette base », puis se connecter avec le nouveau compte.

## 3. Joueurs et equipes

1. Ouvrir « Joueurs & Equipes ».
2. Ajouter deux joueurs (nom + pseudo), puis une equipe avec ces deux
   joueurs.
3. Renommer un joueur : l'equipe suit (references par identifiant, pas
   par nom). Supprimer un joueur : il disparait aussi de l'equipe.

## 4. Wizard chase complet, puis arene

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

## 5. Fenetre scores (live)

1. Pendant une competition (chase ou speedrun), ouvrir la fenetre scores :
   sous Tauri, bouton « Fenetre scores » dans l'arene chase ; en
   developpement web, ouvrir un deuxieme onglet sur
   `http://localhost:1420/?scores=1`.
2. Verifier le compte a rebours 3-2-1 au demarrage, puis les cartes
   equipes (role, joueur courant, score) ou le tableau des temps.

## 6. Wizard et arene speedrun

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

## 7. Historiques

1. Ouvrir « Historique Chase » puis « Historique Speedrun » : les
   competitions terminees aux etapes 4 et 6 sont listees (plus recentes
   d'abord).
2. Cliquer sur une competition : le detail s'affiche (manches avec chat /
   souris et issue pour le chase, runs tries pour le speedrun).
3. Supprimer une competition, verifier qu'elle disparait.
4. Reprendre une competition chase depuis l'historique (bouton prevu) :
   le nom (suffixe « (copie) ») et les equipes sont repris.

## 8. Export / import et suppression de compte

1. Mon Compte > « Exporter mes donnees » : un fichier JSON se
   telecharge (`parkour-pro-backup-<nom>-<horodatage>.json`).
2. Supprimer un joueur, puis « Restaurer mes donnees » avec le fichier
   exporte : les donnees reviennent.
3. Mon Compte > « Exporter la base » : une copie du fichier
   `parkour-pro.database` est enregistree (dialogue sous Tauri,
   telechargement en developpement web).
4. Mon Compte > « Importer une base » : choisir un fichier `.database`,
   la base courante est remplacee, l'ecran de connexion s'affiche :
   se connecter avec un compte de la base importee.
5. Zone dangereuse > « Supprimer le compte » : confirmer, verifier que
   les donnees du compte disparaissent (compte retire du fichier
   `.database`).

## 9. Ce qui ne peut pas etre teste ici

- `pnpm tauri dev` / `pnpm tauri build` : pas de toolchain Rust sur
  cette machine. A verifier sur un poste avec Rust, ainsi que les icones
  dans `src-tauri/icons/`.
