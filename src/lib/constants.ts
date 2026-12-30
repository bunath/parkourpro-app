// Constantes de l'application.

// Version courante de l'application (a aligner sur package.json et
// tauri.conf.json lors des montées de version).
export const APP_VERSION = "0.1.0";

// Releases GitHub de l'application bureau : Mon Compte y verifie les
// mises a jour. C'est le seul appel vers l'exterieur.
export const RELEASES_API_URL =
  "https://api.github.com/repos/bunath/parkourpro-app/releases/latest";
export const REPO_URL = "https://github.com/bunath/parkourpro-app";

// Penalite par faute en speedrun, en secondes.
export const DEFAULT_PENALTY_SECONDS = 5;
// Duree d'une manche de chase tag, en secondes.
export const DEFAULT_ROUND_SECONDS = 30;
// Duree minimale d'une manche, en secondes.
export const MIN_ROUND_SECONDS = 5;
// Nombre maximal de manches d'affilee en souris pour une meme equipe.
export const MAX_CONSECUTIVE_SOURIS = 2;
// Duree de validite du compte a rebours de depart affiche par la fenetre live.
export const COUNTDOWN_MS = 5000;
