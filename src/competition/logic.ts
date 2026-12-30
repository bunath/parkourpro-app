import type { ChaseResult } from "../domain";
import type { Setup } from "./types";

export interface ChaseState {
  round: number; chat: number; souris: number; indexes: number[]; scores: number[]; results: ChaseResult[];
  phase: "ready" | "running" | "rest"; deadline: number | null; sudden: boolean; last?: string
}
export function initialChase(s: Setup): ChaseState {
  return { round: 1, chat: s.firstChat, souris: (s.firstChat + 1) % s.groups.length,
    indexes: s.groups.map(() => 0), scores: s.groups.map(() => 0), results: [], phase: "ready", deadline: null, sudden: false };
}
export function completeChaseRound(state: ChaseState, s: Setup, outcome: "escaped" | "tagged", now: number): ChaseState {
  if (state.phase !== "running") return state;
  const player = (i: number) => s.groups[i].players[state.indexes[i] % s.groups[i].players.length];
  const elapsed = outcome === "escaped" ? s.duration * 1000 : Math.max(0, Math.min(s.duration * 1000, s.duration * 1000 - Math.max(0, (state.deadline || now) - now)));
  const next: ChaseState = { ...state, phase: "rest", deadline: now + 25000,
    indexes: [...state.indexes], scores: [...state.scores],
    results: [...state.results, { manche: state.round, chat: player(state.chat), chatTeam: s.groups[state.chat].name,
      souris: player(state.souris), sourisTeam: s.groups[state.souris].name, outcome: outcome === "escaped" ? "échappée" : "taggé", timeTagged: elapsed }],
    last: outcome === "escaped" ? "Échappée" : "Taggé" };
  if (outcome === "escaped") {
    next.scores[state.souris]++;
    next.indexes[state.chat] = (state.indexes[state.chat] + 1) % s.groups[state.chat].players.length;
  } else {
    next.indexes[state.souris] = (state.indexes[state.souris] + 1) % s.groups[state.souris].players.length;
    next.chat = state.souris; next.souris = state.chat;
  }
  return next;
}
export function advanceChase(state: ChaseState, s: Setup): ChaseState | null {
  if (state.phase !== "rest") return state;
  if (state.sudden && state.last === "Échappée") return null;
  if (s.rounds && state.round >= s.rounds && !state.sudden) {
    const max = Math.max(...state.scores);
    const tied = state.scores.map((n, i) => n === max ? i : -1).filter(i => i >= 0);
    if (tied.length < 2) return null;
    return { ...state, round: state.round + 1, chat: tied[0], souris: tied[1], sudden: true, phase: "ready", deadline: null };
  }
  return { ...state, round: state.round + 1, phase: "ready", deadline: null };
}
export function speedOrder(s: Setup): { player: string; team: string | null }[] {
  const max = Math.max(0, ...s.groups.map(g => g.players.length));
  return Array.from({ length: max }, (_, i) => s.groups.flatMap(g => g.players[i] ? [{ player: g.players[i], team: s.solo ? null : g.name }] : [])).flat();
}
