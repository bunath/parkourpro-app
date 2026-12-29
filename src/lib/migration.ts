// Migration des anciennes donnees vers le modele a identifiants stables.
// Les joueurs et les equipes historiques sont references par nom : chaque nom
// distinct recoit un identifiant genere une seule fois, puis toutes les
// references (equipes, historiques) sont reecrites avec ces identifiants.

import { generateId } from "./validation";
import type {
  ChaseCompetition,
  LegacyChaseCompetition,
  LegacyDatabaseFile,
  LegacyExportData,
  LegacyPlayer,
  LegacySpeedCompetition,
  LegacyTeam,
  LocalDatabase,
  Player,
  SpeedCompetition,
  Team,
  UserData,
} from "./types";

// Associe chaque nom de joueur a un identifiant stable. Les homonymes sont
// fusionnes (premier enregistre garde), comme dans l'ancien modele ou le nom
// etait deja la cle.
export function buildPlayerIdMap(players: readonly LegacyPlayer[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const player of players) {
    if (!map.has(player.name)) {
      map.set(player.name, player.id ?? generateId());
    }
  }
  return map;
}

export function migratePlayers(
  players: readonly LegacyPlayer[],
  playerIdByName?: Map<string, string>,
): Player[] {
  const seen = new Set<string>();
  const result: Player[] = [];
  for (const player of players) {
    if (seen.has(player.name)) {
      continue;
    }
    seen.add(player.name);
    result.push({
      id: playerIdByName?.get(player.name) ?? player.id ?? generateId(),
      name: player.name,
      pseudo: player.pseudo,
    });
  }
  return result;
}

export function migrateTeams(
  teams: readonly LegacyTeam[],
  playerIdByName: Map<string, string>,
  teamIdByName?: Map<string, string>,
): Team[] {
  return teams.map((team) => ({
    id: teamIdByName?.get(team.name) ?? team.id ?? generateId(),
    name: team.name,
    // Les noms inconnus (joueur supprime) sont ecartes.
    playerIds: team.players
      .map((name) => playerIdByName.get(name))
      .filter((id): id is string => id !== undefined),
  }));
}

function migrateTeamIdMap(teams: readonly LegacyTeam[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const team of teams) {
    if (!map.has(team.name)) {
      map.set(team.name, team.id ?? generateId());
    }
  }
  return map;
}

export function migrateChaseCompetition(
  competition: LegacyChaseCompetition,
  playerIdByName: Map<string, string>,
  owner: string,
  teamIdByName?: Map<string, string>,
): ChaseCompetition {
  const teamIds = teamIdByName ?? migrateTeamIdMap(competition.teams);
  const teams = migrateTeams(competition.teams, playerIdByName, teamIds);
  const scores: Record<string, number> = {};
  for (const [teamName, points] of Object.entries(competition.scores)) {
    const teamId = teamIds.get(teamName);
    if (teamId !== undefined) {
      scores[teamId] = points;
    }
  }
  return {
    id: String(competition.id ?? generateId()),
    type: "chase",
    name: competition.name,
    date: competition.date,
    createdAt: typeof competition.id === "number" ? competition.id : Date.now(),
    players: competition.players
      .map((name) => playerIdByName.get(name))
      .filter((id): id is string => id !== undefined),
    teams,
    results: competition.results.map((result) => ({
      manche: result.manche,
      chat: playerIdByName.get(result.chat) ?? result.chat,
      chatTeam: teamIds.get(result.chatTeam) ?? result.chatTeam,
      souris: playerIdByName.get(result.souris) ?? result.souris,
      sourisTeam: teamIds.get(result.sourisTeam) ?? result.sourisTeam,
      outcome: result.outcome,
      timeMs: result.timeMs,
    })),
    scores,
    winner: teamIds.get(competition.winner) ?? null,
    manches: competition.manches,
    rules: competition.rules ?? "",
    owner,
  };
}

export function migrateSpeedCompetition(
  competition: LegacySpeedCompetition,
  playerIdByName: Map<string, string>,
  owner: string,
  teamIdByName?: Map<string, string>,
): SpeedCompetition {
  const teamIds = teamIdByName ?? migrateTeamIdMap(competition.teams);
  return {
    id: String(competition.id ?? generateId()),
    type: "speed",
    name: competition.name,
    date: competition.date,
    createdAt: typeof competition.id === "number" ? competition.id : Date.now(),
    players: competition.players
      .map((name) => playerIdByName.get(name))
      .filter((id): id is string => id !== undefined),
    teams: migrateTeams(competition.teams, playerIdByName, teamIds),
    results: competition.results.map((result) => ({
      player: playerIdByName.get(result.player) ?? result.player,
      team: result.team === null ? null : (teamIds.get(result.team) ?? result.team),
      rawMs: result.rawMs,
      faults: result.faults,
      penaltyMs: result.penaltyMs,
      totalMs: result.totalMs,
    })),
    winner: playerIdByName.get(competition.winner) ?? null,
    owner,
  };
}

// Convertit les donnees d'un utilisateur (export JSON ou fichier .database)
// vers le nouveau modele.
export function migrateUserData(
  legacy: {
    players: LegacyPlayer[];
    teams: LegacyTeam[];
    chaseHistory: LegacyChaseCompetition[];
    speedHistory: LegacySpeedCompetition[];
  },
  owner: string,
): UserData {
  const playerIdByName = buildPlayerIdMap(legacy.players);
  // Un seul plan d'identifiants d'equipes pour tout l'utilisateur : une
  // equipe garde le meme id dans la liste et dans les historiques.
  const allTeams = [
    ...legacy.teams,
    ...legacy.chaseHistory.flatMap((competition) => competition.teams),
    ...legacy.speedHistory.flatMap((competition) => competition.teams),
  ];
  const teamIdByName = migrateTeamIdMap(allTeams);
  return {
    players: migratePlayers(legacy.players, playerIdByName),
    teams: migrateTeams(legacy.teams, playerIdByName, teamIdByName),
    chaseHistory: legacy.chaseHistory.map((competition) =>
      migrateChaseCompetition(competition, playerIdByName, owner, teamIdByName),
    ),
    speedHistory: legacy.speedHistory.map((competition) =>
      migrateSpeedCompetition(competition, playerIdByName, owner, teamIdByName),
    ),
  };
}

// Importe un export JSON historique (format {user, exportDate, ...}).
export function migrateExportJson(text: string): { owner: string; data: UserData } {
  const parsed = JSON.parse(text) as LegacyExportData;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.players)) {
    throw new Error("Export JSON invalide : joueurs manquants.");
  }
  return {
    owner: parsed.user,
    data: migrateUserData(parsed, parsed.user),
  };
}

// Importe un fichier .database historique (format __pp_db, version 3.0).
export function migrateDatabaseFile(text: string): LocalDatabase {
  const parsed = JSON.parse(text) as LegacyDatabaseFile;
  if (!parsed || typeof parsed !== "object" || parsed.__pp_db !== true) {
    throw new Error("Fichier .database invalide : marqueur __pp_db manquant.");
  }
  if (!parsed.users || typeof parsed.users !== "object") {
    throw new Error("Fichier .database invalide : comptes manquants.");
  }
  const users: LocalDatabase["users"] = {};
  for (const [username, record] of Object.entries(parsed.users)) {
    const data = migrateUserData(record, username);
    users[username] = {
      ...data,
      code: record.code,
      createdAt: record.createdAt ?? Date.now(),
      savedAt: record._savedAt,
    };
  }
  return {
    __pp_db: true,
    __version: "3.0",
    __created: parsed.__created ?? new Date().toISOString(),
    users,
  };
}
