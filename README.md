# Parkour Pro (application bureau, locale uniquement)

Application de bureau pour gérer des compétitions de chase tag et de speedrun :
joueurs, équipes, arène en direct et historiques.

**Locale uniquement, sans serveur** : tout est stocké dans un fichier
`.database` sur le poste, zéro réseau requis. Comme l'ancienne version
bureau 3.0.0 (dont le code source est perdu). Cette application est basée
sur la réécriture Tauri v0.1.0 de Parkour Pro.

## État

Version 0.1.0 : la réécriture est complète et vérifiée (voir `CHANGELOG.md`).

Fonctionnel :

- Démarrage direct en mode local : l'application ouvre la connexion
  locale sans page d'accueil. Vérification des mises à jour dans Mon
  Compte (releases GitHub `bunath/parkourpro-app`).
- Mode local : premier lancement = création d'un compte, la base est créée
  automatiquement ; ensuite connexion nom + code. Export / import de la
  base depuis Mon Compte.
- Joueurs et équipes (création, renommage, suppression, constructeur
  d'équipes avec glisser-déposer et répartition automatique).
- Chase Tag : assistant de création, arène en direct (chrono, touchée /
  échappée, sélection manuelle entre les manches), historique et détail.
- Speedrun : assistant de création (solo / équipe, ordre auto / manuel),
  arène en direct (chrono, fautes avec pénalité), historique et détail.
- Fenêtre scores séparée : compte à rebours, vue chase / speedrun, podium.
- Mon Compte : export / import JSON des données, suppression du compte.
- Acrobaties : emplacement réservé (aucune règle définie pour l'instant).

Non fait (voir `CHANGELOG.md`, section « Reste ouvert ») :

- Le build Tauri (`pnpm tauri build`) n'a pas été compilé ici (pas de
  toolchain Rust sur cette machine).
- L'algorithme « tag auto » reprend les règles de l'application historique ;
  il reste à le refaire selon les vraies règles.
- Les icônes dans `src-tauri/icons/` sont à générer (`pnpm tauri icon`).

Le mode en ligne est retiré : seul appel vers l'extérieur, la
vérification des mises à jour dans Mon Compte (releases
`bunath/parkourpro-app`).

## Stack

- Tauri 2 + React 19 + TypeScript + Vite
- Tailwind CSS 4
- Zustand (store), lucide-react (icônes)
- Vitest, ESLint 9, Prettier
- Plugins Tauri : dialog, fs, process

## Commandes

```sh
pnpm install
pnpm dev        # interface web seule, port 1420
pnpm tauri dev  # application Tauri complète
pnpm build      # build web (dist/)
pnpm tauri build
pnpm typecheck
pnpm lint
pnpm test       # 86 tests (Vitest)
pnpm format
```

Node >= 22 requis. Le build Tauri demande en plus une toolchain Rust
(`cargo`), absente de cette machine.

Pour générer les icônes à partir d'un logo PNG 1024x1024 :

```sh
pnpm tauri icon <logo.png>
```

## Structure

Voir `docs/architecture.md`.

## Tester

Voir `TESTER.md` : scénarios pas à pas (mode local uniquement pour ce
dépôt : auth locale, wizards chase et speedrun, arènes, fenêtre
scores, export / import, suppression de compte).
