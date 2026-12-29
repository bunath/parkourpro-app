// Persistance : le backend local adosse a un fichier .database
// (format __pp_db, version 3.0). Le code des moteurs et des ecrans
// n'utilise que l'interface DataBackend.

import { migrateDatabaseFile } from "../lib/migration";
import { generateId, isValidAccessCode } from "../lib/validation";
import type {
  ChaseCompetition,
  LivePayload,
  LocalDatabase,
  LoginResult,
  Player,
  SpeedCompetition,
  Team,
  UserData,
} from "../lib/types";

export class BackendError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BackendError";
    this.code = code;
  }
}

// Stockage fichier injecte : l'adaptateur Tauri fs/dialog sera branche par
// le frontend, les tests utilisent MemoryFileStore.
export interface FileStore {
  readText(path: string): Promise<string | null>;
  writeText(path: string, text: string): Promise<void>;
  exists(path: string): Promise<boolean>;
}

export class MemoryFileStore implements FileStore {
  private files = new Map<string, string>();

  async readText(path: string): Promise<string | null> {
    return this.files.get(path) ?? null;
  }

  async writeText(path: string, text: string): Promise<void> {
    this.files.set(path, text);
  }

  async exists(path: string): Promise<boolean> {
    return this.files.has(path);
  }
}

export interface DataBackend {
  login(username: string, code: string): Promise<LoginResult>;
  changeCode(oldCode: string, newCode: string): Promise<void>;
  deleteAccount(): Promise<void>;
  getPlayers(): Promise<Player[]>;
  getTeams(): Promise<Team[]>;
  getChase(): Promise<ChaseCompetition[]>;
  getSpeed(): Promise<SpeedCompetition[]>;
  savePlayer(player: Player): Promise<Player>;
  deletePlayer(playerId: string): Promise<void>;
  saveTeam(team: Team): Promise<Team>;
  deleteTeam(teamId: string): Promise<void>;
  saveChase(competition: ChaseCompetition): Promise<ChaseCompetition>;
  deleteChase(competitionId: string): Promise<void>;
  saveSpeed(competition: SpeedCompetition): Promise<SpeedCompetition>;
  deleteSpeed(competitionId: string): Promise<void>;
  saveLive(payload: LivePayload): Promise<void>;
  getLive(username?: string): Promise<LivePayload | null>;
}

// Backend local adosse a un fichier .database (format __pp_db, version 3.0).
// La session locale est liee au fichier : choix du compte puis code verifie
// contre le fichier. Les anciens fichiers sont importes a l'ouverture.
export class LocalBackend implements DataBackend {
  private readonly store: FileStore;
  private readonly filePath: string;
  private db: LocalDatabase | null = null;
  private currentUsername: string | null = null;
  private live: LivePayload | null = null;

  constructor(store: FileStore, filePath = "parkour-pro.database") {
    this.store = store;
    this.filePath = filePath;
  }

  get fileName(): string {
    return this.filePath;
  }

  get isLoaded(): boolean {
    return this.db !== null;
  }

  get isLoggedIn(): boolean {
    return this.currentUsername !== null;
  }

  // Ouvre un fichier .database existant (anciens fichiers importes).
  async loadFromText(text: string): Promise<void> {
    this.db = migrateDatabaseFile(text);
    this.currentUsername = null;
  }

  async load(): Promise<void> {
    const text = await this.store.readText(this.filePath);
    if (text === null) {
      throw new BackendError("no-database", "Aucun fichier .database trouve.");
    }
    await this.loadFromText(text);
  }

  // Cree une base neuve avec un premier compte, puis la persiste.
  async createDatabase(username: string, code: string): Promise<void> {
    if (!isValidAccessCode(code)) {
      throw new BackendError("invalid-code", "Le code doit contenir 6 chiffres.");
    }
    this.db = {
      __pp_db: true,
      __version: "3.0",
      __created: new Date().toISOString(),
      users: {
        [username]: {
          code,
          createdAt: Date.now(),
          players: [],
          teams: [],
          chaseHistory: [],
          speedHistory: [],
        },
      },
    };
    this.currentUsername = username;
    await this.persist();
  }

  listUsernames(): string[] {
    if (this.db === null) {
      return [];
    }
    return Object.keys(this.db.users);
  }

  createAccount(username: string, code: string): void {
    if (this.db === null) {
      throw new BackendError("no-database", "Aucune base ouverte.");
    }
    if (this.db.users[username] !== undefined) {
      throw new BackendError("user-exists", "Ce nom d'utilisateur existe deja.");
    }
    if (!isValidAccessCode(code)) {
      throw new BackendError("invalid-code", "Le code doit contenir 6 chiffres.");
    }
    this.db.users[username] = {
      code,
      createdAt: Date.now(),
      players: [],
      teams: [],
      chaseHistory: [],
      speedHistory: [],
    };
  }

  serialize(): string {
    if (this.db === null) {
      throw new BackendError("no-database", "Aucune base ouverte.");
    }
    return JSON.stringify(this.db, null, 2);
  }

  // Persistance explicite de la base (bouton Sauvegarder, creation de
  // compte dans une base existante).
  async save(): Promise<void> {
    if (this.db === null) {
      throw new BackendError("no-database", "Aucune base ouverte.");
    }
    await this.store.writeText(this.filePath, this.serialize());
  }

  private async persist(): Promise<void> {
    if (this.db === null || this.currentUsername === null) {
      return;
    }
    const record = this.db.users[this.currentUsername];
    if (record !== undefined) {
      record.savedAt = Date.now();
    }
    await this.store.writeText(this.filePath, this.serialize());
  }

  private requireUser(): NonNullable<LocalDatabase["users"][string]> {
    if (this.db === null || this.currentUsername === null) {
      throw new BackendError("not-authenticated", "Aucune session en cours.");
    }
    const record = this.db.users[this.currentUsername];
    if (record === undefined) {
      throw new BackendError("not-authenticated", "Compte introuvable.");
    }
    return record;
  }

  async login(username: string, code: string): Promise<LoginResult> {
    if (this.db === null) {
      await this.load();
    }
    const record = this.db?.users[username];
    if (record === undefined || record.code !== code) {
      throw new BackendError("invalid-credentials", "Nom d'utilisateur ou code incorrect.");
    }
    this.currentUsername = username;
    // Marqueur de session locale, pas un secret : le code reste dans le fichier.
    return { token: `local:${username}`, username };
  }

  logout(): void {
    this.currentUsername = null;
  }

  async changeCode(oldCode: string, newCode: string): Promise<void> {
    const record = this.requireUser();
    if (record.code !== oldCode) {
      throw new BackendError("invalid-credentials", "Ancien code incorrect.");
    }
    if (!isValidAccessCode(newCode)) {
      throw new BackendError("invalid-code", "Le nouveau code doit contenir 6 chiffres.");
    }
    record.code = newCode;
    await this.persist();
  }

  async deleteAccount(): Promise<void> {
    if (this.db === null || this.currentUsername === null) {
      throw new BackendError("not-authenticated", "Aucune session en cours.");
    }
    delete this.db.users[this.currentUsername];
    this.currentUsername = null;
    await this.store.writeText(this.filePath, this.serialize());
  }

  async getPlayers(): Promise<Player[]> {
    return [...this.requireUser().players];
  }

  async getTeams(): Promise<Team[]> {
    return [...this.requireUser().teams];
  }

  async getChase(): Promise<ChaseCompetition[]> {
    return [...this.requireUser().chaseHistory];
  }

  async getSpeed(): Promise<SpeedCompetition[]> {
    return [...this.requireUser().speedHistory];
  }

  async savePlayer(player: Player): Promise<Player> {
    const record = this.requireUser();
    const saved: Player = { ...player, id: player.id || generateId() };
    const index = record.players.findIndex((candidate) => candidate.id === saved.id);
    if (index === -1) {
      record.players.push(saved);
    } else {
      record.players[index] = saved;
    }
    await this.persist();
    return saved;
  }

  async deletePlayer(playerId: string): Promise<void> {
    const record = this.requireUser();
    record.players = record.players.filter((player) => player.id !== playerId);
    await this.persist();
  }

  async saveTeam(team: Team): Promise<Team> {
    const record = this.requireUser();
    const saved: Team = { ...team, id: team.id || generateId() };
    const index = record.teams.findIndex((candidate) => candidate.id === saved.id);
    if (index === -1) {
      record.teams.push(saved);
    } else {
      record.teams[index] = saved;
    }
    await this.persist();
    return saved;
  }

  async deleteTeam(teamId: string): Promise<void> {
    const record = this.requireUser();
    record.teams = record.teams.filter((team) => team.id !== teamId);
    await this.persist();
  }

  async saveChase(competition: ChaseCompetition): Promise<ChaseCompetition> {
    const record = this.requireUser();
    const saved: ChaseCompetition = { ...competition, id: competition.id || generateId() };
    const index = record.chaseHistory.findIndex((candidate) => candidate.id === saved.id);
    if (index === -1) {
      record.chaseHistory.push(saved);
    } else {
      record.chaseHistory[index] = saved;
    }
    await this.persist();
    return saved;
  }

  async deleteChase(competitionId: string): Promise<void> {
    const record = this.requireUser();
    record.chaseHistory = record.chaseHistory.filter(
      (competition) => competition.id !== competitionId,
    );
    await this.persist();
  }

  async saveSpeed(competition: SpeedCompetition): Promise<SpeedCompetition> {
    const record = this.requireUser();
    const saved: SpeedCompetition = { ...competition, id: competition.id || generateId() };
    const index = record.speedHistory.findIndex((candidate) => candidate.id === saved.id);
    if (index === -1) {
      record.speedHistory.push(saved);
    } else {
      record.speedHistory[index] = saved;
    }
    await this.persist();
    return saved;
  }

  async deleteSpeed(competitionId: string): Promise<void> {
    const record = this.requireUser();
    record.speedHistory = record.speedHistory.filter(
      (competition) => competition.id !== competitionId,
    );
    await this.persist();
  }

  async saveLive(payload: LivePayload): Promise<void> {
    this.live = payload;
  }

  async getLive(): Promise<LivePayload | null> {
    return this.live;
  }
}

export function emptyUserData(): UserData {
  return { players: [], teams: [], chaseHistory: [], speedHistory: [] };
}

// Publication de l'etat live pendant une competition.
export interface LivePublisher {
  publish(payload: LivePayload): Promise<void>;
}

// En local : l'etat est conserve en memoire et emis par evenement Tauri
// vers la fenetre scores (a brancher par le frontend).
export class LocalLivePublisher implements LivePublisher {
  private lastPayload: LivePayload | null = null;

  async publish(payload: LivePayload): Promise<void> {
    this.lastPayload = payload;
  }

  getLastPayload(): LivePayload | null {
    return this.lastPayload;
  }
}
