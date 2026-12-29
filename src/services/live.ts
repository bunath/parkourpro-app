// Diffusion de l'etat live vers la fenetre scores.
//
// Canal principal : evenement Tauri emis vers la fenetre "scores".
// Replis pour le developpement web : BroadcastChannel et localStorage,
// comme dans l'application historique. La fenetre principale publie a
// chaque changement d'etat et toutes les 2 s pendant que le chrono tourne.

import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow, WebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { LiveCountdown, LivePayload } from "../lib/types";
import { isTauriEnvironment } from "./tauriFileStore";

export const LIVE_EVENT = "pp-live";
export const COUNTDOWN_EVENT = "pp-countdown";
export const LIVE_STORAGE_KEY = "pp_live_scores";
export const COUNTDOWN_STORAGE_KEY = "pp_countdown";
const LIVE_CHANNEL = "pp_live";

function broadcastChannel(): BroadcastChannel | null {
  try {
    return new BroadcastChannel(LIVE_CHANNEL);
  } catch {
    return null;
  }
}

// Publie un etat live : evenement Tauri vers la fenetre scores, puis replis
// web (BroadcastChannel + localStorage).
export async function publishLive(payload: LivePayload): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await emitTo("scores", LIVE_EVENT, payload);
    } catch {
      // La fenetre scores n'est pas encore ouverte : le repli web suffit.
    }
  }
  broadcastChannel()?.postMessage({ type: "live", payload });
  try {
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Stockage indisponible, l'evenement Tauri reste le canal principal.
  }
}

// Publie le compte a rebours de depart (3-2-1) vers la fenetre scores.
export async function publishCountdown(countdown: LiveCountdown): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await emitTo("scores", COUNTDOWN_EVENT, countdown);
    } catch {
      // Fenetre scores absente, le repli web prend le relais.
    }
  }
  broadcastChannel()?.postMessage({ type: "countdown", payload: countdown });
  try {
    localStorage.setItem(COUNTDOWN_STORAGE_KEY, JSON.stringify(countdown));
  } catch {
    // Stockage indisponible, l'evenement Tauri reste le canal principal.
  }
}

export type LiveListener = (payload: LivePayload) => void;
export type CountdownListener = (countdown: LiveCountdown) => void;

// Abonnement a l'etat live, tous canaux confondus. Retourne la fonction de
// desabonnement.
export function subscribeLive(onLive: LiveListener, onCountdown: CountdownListener): () => void {
  const cleanups: Array<() => void> = [];
  if (isTauriEnvironment()) {
    void listen<LivePayload>(LIVE_EVENT, (event) => onLive(event.payload)).then((unlisten) => {
      cleanups.push(unlisten);
    });
    void listen<LiveCountdown>(COUNTDOWN_EVENT, (event) => onCountdown(event.payload)).then(
      (unlisten) => {
        cleanups.push(unlisten);
      },
    );
  }
  const channel = broadcastChannel();
  if (channel !== null) {
    const handler = (event: MessageEvent): void => {
      const data = event.data as { type?: string; payload?: unknown };
      if (data.type === "live") {
        onLive(data.payload as LivePayload);
      } else if (data.type === "countdown") {
        onCountdown(data.payload as LiveCountdown);
      }
    };
    channel.addEventListener("message", handler);
    cleanups.push(() => channel.close());
  }
  const storageHandler = (event: StorageEvent): void => {
    if (event.key === LIVE_STORAGE_KEY && event.newValue !== null) {
      onLive(JSON.parse(event.newValue) as LivePayload);
    } else if (event.key === COUNTDOWN_STORAGE_KEY && event.newValue !== null) {
      onCountdown(JSON.parse(event.newValue) as LiveCountdown);
    }
  };
  window.addEventListener("storage", storageHandler);
  cleanups.push(() => window.removeEventListener("storage", storageHandler));
  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

// Affiche la fenetre scores (Tauri) ou ouvre la vue scores dans le
// navigateur (developpement web).
export async function openScoresWindow(): Promise<void> {
  if (isTauriEnvironment()) {
    const scores = await WebviewWindow.getByLabel("scores");
    if (scores !== null) {
      await scores.show();
      await scores.setFocus();
    }
    return;
  }
  window.open(`${window.location.pathname}?scores=1`, "_blank", "width=1280,height=720");
}

// Detecte si la page courante est la fenetre scores : parametre d'URL en
// developpement web, libelle de la fenetre sous Tauri.
export async function detectScoresWindow(): Promise<boolean> {
  if (new URLSearchParams(window.location.search).get("scores") === "1") {
    return true;
  }
  if (isTauriEnvironment()) {
    try {
      return getCurrentWebviewWindow().label === "scores";
    } catch {
      return false;
    }
  }
  return false;
}

// Couleurs des equipes dans la fenetre scores, par index d'equipe.
export const SCORES_TEAM_COLORS = ["#6366f1", "#ec4899", "#eab308", "#2dd4bf"];
