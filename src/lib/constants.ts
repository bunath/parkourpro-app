// Constantes de l'application.

// URL corrigee : le depot est bunath/parkourpro, pas nathbu92/parkourpro.
export const RELEASES_API_URL = "https://api.github.com/repos/bunath/parkourpro/releases/latest";
export const REPO_URL = "https://github.com/bunath/parkourpro";
export const APP_URL = "https://parkour.nathabu.fr";

// Base de l'API en ligne (Node/MariaDB). A renseigner dans la configuration
// de l'application avant la mise en production. En production, l'API est
// exposee derriere le reverse proxy existant, sous un chemin propre
// (par exemple /parcours), sans nouveau port Funnel et sans port en dur.
export const API_BASE_URL = "";

export const SESSION_DURATION_DAYS = 30;
export const SESSION_DURATION_MS = SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000;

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
