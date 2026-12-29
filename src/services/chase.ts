// Moteur du chase tag. Porte fidele des comportements de l'application
// historique (analyse, section 3.3). Les regles seront refaites plus tard,
// sur decision de l'utilisateur : ce moteur conserve donc les comportements
// actuels, meme ceux qui s'ecartent des vraies regles du chase tag.
// Moteur pur : aucune dependance a React, aucun minuteur. Le chrono est
// branche par le frontend, qui transmet le temps restant a chaque issue.

import { DEFAULT_ROUND_SECONDS, MAX_CONSECUTIVE_SOURIS } from "../lib/constants";
import { generateId } from "../lib/validation";
import type {
  ChaseCompetition,
  ChaseOutcome,
  ChaseResult,
  LiveChasePayload,
  Team,
} from "../lib/types";

// Choix manuel de l'arbitre avant une manche : le role de chaque equipe et
// le joueur qui passe. Le chrono ne demarre jamais sans cette confirmation.
export interface ChaseSelection {
  chatTeamId: string;
  chatPlayerId: string;
  sourisTeamId: string;
  sourisPlayerId: string;
}

export interface ChaseConfig {
  name: string;
  teams: Team[];
  durationSeconds?: number;
  // Nombre de manches. Vide (null) = illimite.
  rounds?: number | null;
  firstChatTeamId: string;
  // Champ stocke et affiche, jamais applique par le moteur.
  rules?: string;
}

export interface ChaseState {
  name: string;
  teams: Team[];
  // Ordre de passage par equipe : ordre de saisie des joueurs, jamais melange.
  teamOrders: Record<string, string[]>;
  durationMs: number;
  rounds: number | null;
  rules: string;
  currentManche: number;
  chatTeamId: string;
  sourisTeamId: string;
  chatPlayerIdx: Record<string, number>;
  sourisPlayerIdx: Record<string, number>;
  sourisConsecutive: Record<string, number>;
  scores: Record<string, number>;
  results: ChaseResult[];
  selection: ChaseSelection | null;
  selectionConfirmed: boolean;
  running: boolean;
  finished: boolean;
  winner: string | null;
}

export function createChaseGame(config: ChaseConfig): ChaseState {
  if (config.teams.length < 2) {
    throw new Error("Une competition chase demande au moins deux equipes.");
  }
  for (const team of config.teams) {
    if (team.playerIds.length === 0) {
      throw new Error(`L'equipe ${team.name} est vide.`);
    }
  }
  const chatIndex = config.teams.findIndex((team) => team.id === config.firstChatTeamId);
  if (chatIndex === -1) {
    throw new Error("La premiere equipe chat est inconnue.");
  }
  const teamOrders: Record<string, string[]> = {};
  const chatPlayerIdx: Record<string, number> = {};
  const sourisPlayerIdx: Record<string, number> = {};
  const sourisConsecutive: Record<string, number> = {};
  const scores: Record<string, number> = {};
  for (const team of config.teams) {
    teamOrders[team.id] = [...team.playerIds];
    chatPlayerIdx[team.id] = 0;
    sourisPlayerIdx[team.id] = 0;
    sourisConsecutive[team.id] = 1;
    scores[team.id] = 0;
  }
  // La souris est l'equipe suivante apres le chat.
  const sourisIndex = (chatIndex + 1) % config.teams.length;
  return {
    name: config.name,
    teams: config.teams,
    teamOrders,
    durationMs: (config.durationSeconds ?? DEFAULT_ROUND_SECONDS) * 1000,
    rounds: config.rounds ?? null,
    rules: config.rules ?? "",
    currentManche: 1,
    chatTeamId: config.teams[chatIndex].id,
    sourisTeamId: config.teams[sourisIndex].id,
    chatPlayerIdx,
    sourisPlayerIdx,
    sourisConsecutive,
    scores,
    results: [],
    selection: null,
    selectionConfirmed: false,
    running: false,
    finished: false,
    winner: null,
  };
}

function clone(state: ChaseState): ChaseState {
  return structuredClone(state);
}

function orderOf(state: ChaseState, teamId: string): string[] {
  return state.teamOrders[teamId];
}

// Valide la selection manuelle et cale les index sur les joueurs choisis.
export function confirmSelection(state: ChaseState, selection: ChaseSelection): ChaseState {
  if (state.finished) {
    throw new Error("La competition est terminee.");
  }
  if (state.running) {
    throw new Error("La manche est deja en cours.");
  }
  if (selection.chatTeamId === selection.sourisTeamId) {
    throw new Error("Le chat et la souris doivent etre dans des equipes differentes.");
  }
  const chatOrder = orderOf(state, selection.chatTeamId);
  const sourisOrder = orderOf(state, selection.sourisTeamId);
  const chatIdx = chatOrder?.indexOf(selection.chatPlayerId) ?? -1;
  const sourisIdx = sourisOrder?.indexOf(selection.sourisPlayerId) ?? -1;
  if (chatIdx === -1 || sourisIdx === -1) {
    throw new Error("Un joueur selectionne n'appartient pas a son equipe.");
  }
  const next = clone(state);
  next.chatTeamId = selection.chatTeamId;
  next.sourisTeamId = selection.sourisTeamId;
  next.chatPlayerIdx[selection.chatTeamId] = chatIdx;
  next.sourisPlayerIdx[selection.sourisTeamId] = sourisIdx;
  next.selection = selection;
  next.selectionConfirmed = true;
  return next;
}

// Demarre la manche apres confirmation de la selection manuelle.
export function startManche(state: ChaseState): ChaseState {
  if (state.finished) {
    throw new Error("La competition est terminee.");
  }
  if (!state.selectionConfirmed) {
    throw new Error("Confirmez la selection manuelle avant de demarrer la manche.");
  }
  if (state.running) {
    throw new Error("La manche est deja en cours.");
  }
  const next = clone(state);
  next.running = true;
  return next;
}

export function getCurrentChatPlayerId(state: ChaseState): string {
  return orderOf(state, state.chatTeamId)[state.chatPlayerIdx[state.chatTeamId]];
}

export function getCurrentSourisPlayerId(state: ChaseState): string {
  return orderOf(state, state.sourisTeamId)[state.sourisPlayerIdx[state.sourisTeamId]];
}

function nextPlayerIdx(state: ChaseState, teamId: string, idx: number): number {
  return (idx + 1) % orderOf(state, teamId).length;
}

// Vainqueur = premier du tri des scores. En cas d'egalite, le premier de
// l'ordre des equipes gagne : aucun departage n'existe.
// Limite connue, a revoir lors de la refonte du tag.
export function computeWinner(
  scores: Record<string, number>,
  teamIds: readonly string[],
): string | null {
  if (teamIds.length === 0) {
    return null;
  }
  const sorted = [...teamIds].sort((a, b) => scores[b] - scores[a]);
  return sorted[0];
}

function advanceAfterManche(next: ChaseState): ChaseState {
  next.running = false;
  next.selection = null;
  next.selectionConfirmed = false;
  if (next.rounds !== null && next.currentManche >= next.rounds) {
    next.finished = true;
    next.winner = computeWinner(
      next.scores,
      next.teams.map((team) => team.id),
    );
    return next;
  }
  next.currentManche += 1;
  return next;
}

function recordResult(
  state: ChaseState,
  outcome: ChaseOutcome,
  timeRemainingMs: number,
): ChaseState {
  const result: ChaseResult = {
    manche: state.currentManche,
    chat: getCurrentChatPlayerId(state),
    chatTeam: state.chatTeamId,
    souris: getCurrentSourisPlayerId(state),
    sourisTeam: state.sourisTeamId,
    outcome,
    timeMs: Math.max(0, timeRemainingMs),
  };
  const next = clone(state);
  next.results = [...state.results, result];
  return next;
}

// Echappee : +1 point pour l'equipe souris. Le chat tourne au joueur
// suivant. La souris reste, au maximum 2 manches d'affilee, puis rotation.
export function escape(state: ChaseState, timeRemainingMs: number): ChaseState {
  if (!state.running) {
    throw new Error("Aucune manche en cours.");
  }
  const next = recordResult(state, "échappée", timeRemainingMs);
  next.scores[next.sourisTeamId] += 1;
  next.chatPlayerIdx[next.chatTeamId] = nextPlayerIdx(
    next,
    next.chatTeamId,
    next.chatPlayerIdx[next.chatTeamId],
  );
  next.sourisConsecutive[next.sourisTeamId] += 1;
  if (next.sourisConsecutive[next.sourisTeamId] > MAX_CONSECUTIVE_SOURIS) {
    next.sourisPlayerIdx[next.sourisTeamId] = nextPlayerIdx(
      next,
      next.sourisTeamId,
      next.sourisPlayerIdx[next.sourisTeamId],
    );
    next.sourisConsecutive[next.sourisTeamId] = 1;
  }
  return advanceAfterManche(next);
}

// Touchee : aucun point. La souris touchee sort (son index souris avance,
// il s'appliquera la prochaine fois que son equipe sera souris). Les roles
// d'equipe s'inversent : l'equipe souris devient chat, l'equipe chat devient
// souris. L'ancien chat devient souris lui-meme : son index n'avance pas,
// le meme joueur enchaine un passage en chat puis un passage en souris.
// Le joueur chat de la nouvelle equipe chat se lit dans chatPlayerIdx,
// inchange : la souris touchee rejoue donc aussitot en chat.
export function touch(state: ChaseState, timeRemainingMs: number): ChaseState {
  if (!state.running) {
    throw new Error("Aucune manche en cours.");
  }
  const next = recordResult(state, "touché", timeRemainingMs);
  const oldChatTeamId = next.chatTeamId;
  const oldSourisTeamId = next.sourisTeamId;
  next.sourisPlayerIdx[oldSourisTeamId] = nextPlayerIdx(
    next,
    oldSourisTeamId,
    next.sourisPlayerIdx[oldSourisTeamId],
  );
  next.chatTeamId = oldSourisTeamId;
  next.sourisTeamId = oldChatTeamId;
  next.sourisConsecutive[oldChatTeamId] = 1;
  return advanceAfterManche(next);
}

// Fin anticipee (bouton Terminer) : le vainqueur est fige sur les scores.
export function endChase(state: ChaseState): ChaseState {
  if (state.finished) {
    return state;
  }
  const next = clone(state);
  next.running = false;
  next.finished = true;
  next.winner = computeWinner(
    next.scores,
    next.teams.map((team) => team.id),
  );
  return next;
}

export function toChaseCompetition(state: ChaseState, owner: string): ChaseCompetition {
  return {
    id: generateId(),
    type: "chase",
    name: state.name,
    date: new Date().toLocaleDateString("fr-FR"),
    createdAt: Date.now(),
    players: state.teams.flatMap((team) => team.playerIds),
    teams: structuredClone(state.teams),
    results: structuredClone(state.results),
    scores: { ...state.scores },
    winner: state.winner,
    manches: state.results.length,
    rules: state.rules,
    owner,
  };
}

export interface ChaseTimerInfo {
  timer: string;
  timerMs: number;
  targetEpoch: number | null;
  running: boolean;
}

// Etat live pour la fenetre scores.
export function buildChaseLivePayload(state: ChaseState, timer: ChaseTimerInfo): LiveChasePayload {
  const orderOfTeam = (teamId: string): string[] => state.teamOrders[teamId];
  return {
    type: "chase",
    competName: state.name,
    manche: state.currentManche,
    rounds: state.rounds,
    ts: Date.now(),
    teams: state.teams.map((team, index) => {
      const order = orderOfTeam(team.id);
      const isChat = team.id === state.chatTeamId;
      const isSouris = team.id === state.sourisTeamId;
      const currentIdx = isChat ? state.chatPlayerIdx[team.id] : state.sourisPlayerIdx[team.id];
      const currentPlayer = order[currentIdx] ?? null;
      const nextPlayer = order[(currentIdx + 1) % order.length] ?? null;
      return {
        id: team.id,
        name: team.name,
        score: state.scores[team.id] ?? 0,
        isChat,
        isSouris,
        currentPlayer,
        nextPlayer,
        players: [...order],
        colorIdx: index,
      };
    }),
    timer: timer.timer,
    timerMs: timer.timerMs,
    targetEpoch: timer.targetEpoch,
    running: timer.running,
  };
}
