// Constructeur d'equipes partage par les assistants chase et speedrun.
// Les joueurs sont references par identifiant. L'ordre de passage de chaque
// equipe est conserve dans teamOrders, y compris lors d'un import depuis
// l'historique.

import { shuffle } from "../lib/shuffle";
import { generateId } from "../lib/validation";
import type { ChaseCompetition, Player, Team } from "../lib/types";

export interface TeamBuilderState {
  // Joueurs enregistres, presents ou non dans une equipe.
  players: Player[];
  teams: Team[];
  // Ordre de passage par equipe (identifiant d'equipe -> identifiants).
  teamOrders: Record<string, string[]>;
}

export function createTeamBuilder(players: Player[], teams: Team[] = []): TeamBuilderState {
  const teamOrders: Record<string, string[]> = {};
  for (const team of teams) {
    teamOrders[team.id] = [...team.playerIds];
  }
  return { players, teams: structuredClone(teams), teamOrders };
}

function clone(state: TeamBuilderState): TeamBuilderState {
  return structuredClone(state);
}

// Joueurs enregistres non assignes a une equipe.
export function getAvailablePlayers(state: TeamBuilderState): Player[] {
  const assigned = new Set(state.teams.flatMap((team) => team.playerIds));
  return state.players.filter((player) => !assigned.has(player.id));
}

function teamOf(state: TeamBuilderState, playerId: string): Team | undefined {
  return state.teams.find((team) => team.playerIds.includes(playerId));
}

function leastFilledTeam(state: TeamBuilderState): Team | undefined {
  if (state.teams.length === 0) {
    return undefined;
  }
  return state.teams.reduce((smallest, team) =>
    team.playerIds.length < smallest.playerIds.length ? team : smallest,
  );
}

// Ajoute un joueur disponible dans l'equipe la moins remplie.
export function addPlayerToLeastFilled(
  state: TeamBuilderState,
  playerId: string,
): TeamBuilderState {
  if (teamOf(state, playerId) !== undefined) {
    return state;
  }
  const team = leastFilledTeam(state);
  if (team === undefined) {
    return state;
  }
  const next = clone(state);
  const target = next.teams.find((candidate) => candidate.id === team.id);
  if (target === undefined) {
    return state;
  }
  target.playerIds.push(playerId);
  next.teamOrders[target.id] = [...target.playerIds];
  return next;
}

// Retire un joueur de son equipe (il revient dans les disponibles).
export function removePlayerFromTeam(state: TeamBuilderState, playerId: string): TeamBuilderState {
  const team = teamOf(state, playerId);
  if (team === undefined) {
    return state;
  }
  const next = clone(state);
  const target = next.teams.find((candidate) => candidate.id === team.id);
  if (target === undefined) {
    return state;
  }
  target.playerIds = target.playerIds.filter((id) => id !== playerId);
  next.teamOrders[target.id] = [...target.playerIds];
  return next;
}

// Renomme une equipe. L'ordre de passage suit l'identifiant, il est donc
// conserve tel quel.
export function renameTeam(
  state: TeamBuilderState,
  teamId: string,
  name: string,
): TeamBuilderState {
  const next = clone(state);
  const team = next.teams.find((candidate) => candidate.id === teamId);
  if (team === undefined) {
    return state;
  }
  team.name = name;
  return next;
}

// Ajoute une equipe vide.
export function addTeam(state: TeamBuilderState, name: string): TeamBuilderState {
  const next = clone(state);
  const team: Team = { id: generateId(), name, playerIds: [] };
  next.teams.push(team);
  next.teamOrders[team.id] = [];
  return next;
}

// Supprime une equipe. Ses joueurs reviennent dans les disponibles.
export function removeTeam(state: TeamBuilderState, teamId: string): TeamBuilderState {
  const next = clone(state);
  next.teams = next.teams.filter((team) => team.id !== teamId);
  delete next.teamOrders[teamId];
  return next;
}

export type OrderDirection = "up" | "down";

// Monte ou descend un joueur dans l'ordre de passage de son equipe.
export function movePlayerOrder(
  state: TeamBuilderState,
  teamId: string,
  playerId: string,
  direction: OrderDirection,
): TeamBuilderState {
  const order = state.teamOrders[teamId];
  if (order === undefined) {
    return state;
  }
  const index = order.indexOf(playerId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= order.length) {
    return state;
  }
  const next = clone(state);
  const nextOrder = next.teamOrders[teamId];
  const tmp = nextOrder[index];
  nextOrder[index] = nextOrder[target];
  nextOrder[target] = tmp;
  const team = next.teams.find((candidate) => candidate.id === teamId);
  if (team !== undefined) {
    team.playerIds = [...nextOrder];
  }
  return next;
}

// Repartition automatique : melange Fisher-Yates puis distribution
// round-robin sur les equipes existantes. Les noms d'equipes sont conserves.
// Avec une seule equipe, les joueurs sont simplement melanges dans la liste.
export function autoSplit(
  state: TeamBuilderState,
  random: () => number = Math.random,
): TeamBuilderState {
  if (state.teams.length === 0) {
    return state;
  }
  const next = clone(state);
  const shuffled = shuffle(state.players, random);
  if (next.teams.length === 1) {
    const team = next.teams[0];
    team.playerIds = shuffled.map((player) => player.id);
    next.teamOrders[team.id] = [...team.playerIds];
    return next;
  }
  for (const team of next.teams) {
    team.playerIds = [];
  }
  shuffled.forEach((player, index) => {
    const team = next.teams[index % next.teams.length];
    team.playerIds.push(player.id);
  });
  for (const team of next.teams) {
    next.teamOrders[team.id] = [...team.playerIds];
  }
  return next;
}

// Importe tous les joueurs enregistres non assignes, chacun dans l'equipe
// la moins remplie au moment de son ajout.
export function importPlayers(state: TeamBuilderState): TeamBuilderState {
  let next = state;
  for (const player of getAvailablePlayers(state)) {
    next = addPlayerToLeastFilled(next, player.id);
  }
  return next;
}

// Importe des equipes enregistrees (remplace les equipes en cours).
export function importTeams(state: TeamBuilderState, teams: Team[]): TeamBuilderState {
  const next = clone(state);
  next.teams = structuredClone(teams);
  next.teamOrders = {};
  for (const team of next.teams) {
    next.teamOrders[team.id] = [...team.playerIds];
  }
  return next;
}

// Importe les equipes d'une competition chase de l'historique. L'ordre des
// equipes est preserve : teamOrders n'est pas reinitialise.
export function importFromChaseHistory(
  state: TeamBuilderState,
  competition: ChaseCompetition,
): TeamBuilderState {
  return importTeams(state, competition.teams);
}
