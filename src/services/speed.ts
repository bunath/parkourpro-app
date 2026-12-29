// Moteur du speedrun. Moteur pur : aucune dependance a React, aucun
// minuteur. Le chrono est branche par le frontend, qui transmet le temps
// brut mesure a la validation de chaque run.

import { DEFAULT_PENALTY_SECONDS } from "../lib/constants";
import { parseDurationMs } from "../lib/format";
import { generateId } from "../lib/validation";
import type { SpeedCompetition, SpeedResult, Team } from "../lib/types";

export type SpeedMode = "solo" | "equipe";

export interface SpeedConfig {
  name: string;
  teams: Team[];
  mode: SpeedMode;
  penaltySeconds?: number;
  // Ordre de passage par equipe (identifiants de joueurs).
  teamOrders: Record<string, string[]>;
  // Ordre des participants en solo, defini a l'etape de configuration.
  soloOrder?: string[];
}

export interface SpeedState {
  name: string;
  teams: Team[];
  mode: SpeedMode;
  penaltySeconds: number;
  // Ordre de passage utilise pour toute la course, fige au demarrage.
  runOrder: string[];
  currentIdx: number;
  faults: number;
  results: SpeedResult[];
  finished: boolean;
  winner: string | null;
}

// Ordre de passage en equipe : intercalage des ordres par equipe
// (eq1[0], eq2[0], eq1[1], eq2[1], ...).
export function buildTeamRunOrder(
  teams: readonly Team[],
  teamOrders: Record<string, string[]>,
): string[] {
  const orders = teams.map((team) => teamOrders[team.id] ?? [...team.playerIds]);
  const maxLength = Math.max(0, ...orders.map((order) => order.length));
  const runOrder: string[] = [];
  for (let i = 0; i < maxLength; i++) {
    for (const order of orders) {
      if (order[i] !== undefined) {
        runOrder.push(order[i]);
      }
    }
  }
  return runOrder;
}

export function createSpeedGame(config: SpeedConfig): SpeedState {
  if (config.mode === "solo" && (!config.soloOrder || config.soloOrder.length === 0)) {
    throw new Error("Un speedrun solo demande au moins un participant.");
  }
  if (config.mode === "equipe" && config.teams.length < 2) {
    throw new Error("Un speedrun en equipe demande au moins deux equipes.");
  }
  // En solo, l'ordre defini a l'etape de configuration est celui utilise :
  // plus de nouveau melange au demarrage.
  const runOrder =
    config.mode === "solo"
      ? [...(config.soloOrder ?? [])]
      : buildTeamRunOrder(config.teams, config.teamOrders);
  if (runOrder.length === 0) {
    throw new Error("L'ordre de passage est vide.");
  }
  return {
    name: config.name,
    teams: config.teams,
    mode: config.mode,
    penaltySeconds: config.penaltySeconds ?? DEFAULT_PENALTY_SECONDS,
    runOrder,
    currentIdx: 0,
    faults: 0,
    results: [],
    finished: false,
    winner: null,
  };
}

function clone(state: SpeedState): SpeedState {
  return structuredClone(state);
}

export function getCurrentPlayerId(state: SpeedState): string | null {
  return state.runOrder[state.currentIdx] ?? null;
}

export function getCurrentTeamId(state: SpeedState): string | null {
  const playerId = getCurrentPlayerId(state);
  if (playerId === null) {
    return null;
  }
  const team = state.teams.find((candidate) => candidate.playerIds.includes(playerId));
  return team?.id ?? null;
}

// +1 faute pour le run en cours.
export function addFault(state: SpeedState): SpeedState {
  if (state.finished) {
    throw new Error("La course est terminee.");
  }
  const next = clone(state);
  next.faults += 1;
  return next;
}

// Annule une faute. Plancher a zero : on ne peut pas descendre en dessous.
export function decrementFault(state: SpeedState): SpeedState {
  if (state.finished) {
    throw new Error("La course est terminee.");
  }
  const next = clone(state);
  next.faults = Math.max(0, next.faults - 1);
  return next;
}

export function computeRunResult(
  playerId: string,
  teamId: string | null,
  rawMs: number,
  faults: number,
  penaltySeconds: number,
): SpeedResult {
  const penaltyMs = faults * penaltySeconds * 1000;
  return {
    player: playerId,
    team: teamId,
    rawMs: Math.max(0, rawMs),
    faults,
    penaltyMs,
    totalMs: Math.max(0, rawMs) + penaltyMs,
  };
}

// Resultats tries par temps total croissant.
export function sortSpeedResults(results: readonly SpeedResult[]): SpeedResult[] {
  return [...results].sort((a, b) => a.totalMs - b.totalMs);
}

// Valide le run en cours : penalite = fautes x penalite, total = brut +
// penalite. Passe au joueur suivant, ou termine la course.
export function validateRun(state: SpeedState, rawMs: number): SpeedState {
  if (state.finished) {
    throw new Error("La course est terminee.");
  }
  const playerId = getCurrentPlayerId(state);
  if (playerId === null) {
    throw new Error("Plus aucun joueur a faire passer.");
  }
  const next = clone(state);
  const result = computeRunResult(
    playerId,
    getCurrentTeamId(state),
    rawMs,
    state.faults,
    state.penaltySeconds,
  );
  next.results = [...state.results, result];
  next.faults = 0;
  next.currentIdx += 1;
  if (next.currentIdx >= next.runOrder.length) {
    next.finished = true;
    next.winner = sortSpeedResults(next.results)[0]?.player ?? null;
  }
  return next;
}

// Modifie le temps brut d'un resultat, a partir d'un texte "mm:ss.ms" ou
// "ss.ms". La penalite et le total sont recalcules. Retourne null si le
// texte n'est pas un temps valide.
export function editRunRawMs(
  results: readonly SpeedResult[],
  index: number,
  text: string,
): SpeedResult[] | null {
  const rawMs = parseDurationMs(text);
  if (rawMs === null || index < 0 || index >= results.length) {
    return null;
  }
  const updated = [...results];
  const target = results[index];
  // La penalite par faute se deduit du resultat d'origine, puis penalite et
  // total sont recalcules avec le nouveau temps brut.
  const penaltyPerFault = target.faults > 0 ? target.penaltyMs / target.faults : 0;
  const penaltyMs = target.faults * penaltyPerFault;
  updated[index] = { ...target, rawMs, penaltyMs, totalMs: rawMs + penaltyMs };
  return updated;
}

export function toSpeedCompetition(state: SpeedState, owner: string): SpeedCompetition {
  return {
    id: generateId(),
    type: "speed",
    name: state.name,
    date: new Date().toLocaleDateString("fr-FR"),
    createdAt: Date.now(),
    players: [...state.runOrder],
    teams: structuredClone(state.teams),
    results: sortSpeedResults(state.results),
    winner: state.winner,
    owner,
  };
}
