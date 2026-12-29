// Persistance : une seule abstraction DataBackend pour les deux modes.
// Le mode en ligne parle a l'API Node/MariaDB par HTTP, le mode local a un
// fichier .database. Le code des moteurs et des ecrans n'utilise que cette
// interface.
//
// Contrat de l'API en ligne (serveur Express, routes dans server/src) :
// REST sous {baseUrl}/api, enveloppe {success: true, ...donnees} ou
// {success: false, error}, authentification par token opaque en en-tete
// Authorization: Bearer. L'URL de base est configurable : en production,
// l'API est exposee derriere le reverse proxy existant, sous un chemin
// propre (par exemple /parcours), sans nouveau port Funnel et sans port
// en dur dans le code.
//
// Routes :
// POST   /api/auth/login {username, code} -> {token, username, isAdmin}
// POST   /api/auth/request-access {fullname, email, username, reason} -> {ref}
// POST   /api/auth/change-code {oldCode, newCode}
// DELETE /api/auth/account
// POST   /api/auth/logout
// GET    /api/players -> {players: [{id, name, pseudo}]}
// POST   /api/players {id, name, pseudo} -> {id} (upsert sur l'UUID)
// DELETE /api/players/:id
// GET    /api/teams -> {teams: [{id, name, playerIds: [uuids]}]}
// POST   /api/teams {id, name, playerIds: [uuids]} -> {id} (upsert)
// DELETE /api/teams/:id
// GET    /api/chase -> {history: [documents]}
// POST   /api/chase {document complet} -> {id} (upsert sur l'UUID)
// DELETE /api/chase/:id
// GET    /api/speed -> {history: [documents]}
// POST   /api/speed {document complet} -> {id} (upsert sur l'UUID)
// DELETE /api/speed/:id
// GET    /api/admin/requests -> {requests: [{id, ref, ...}]}
// POST   /api/admin/requests/:id/approve -> {username, email, code}
// POST   /api/admin/requests/:id/reject
// POST   /api/live {state}
// GET    /api/live/:username -> {live}
//
// Alignement sur les identifiants : le modele client utilise des UUID
// stables (crypto.randomUUID()). Le client envoie son UUID dans le corps
// des POST savePlayer / saveTeam / saveChase / saveSpeed, et le serveur
// l'utilise comme cle primaire en base : le POST est un upsert (creation
// ou mise a jour), une modification ne change jamais l'id, les references
// portees par les equipes et les historiques restent valides. Seules les
// demandes d'acces gardent un id numerique en base, resolu depuis leur
// reference cote client.

import { API_BASE_URL, SESSION_DURATION_MS } from "../lib/constants";
import { migrateDatabaseFile } from "../lib/migration";
import { generateId, isValidAccessCode } from "../lib/validation";
import type {
  AccessRequest,
  AccessRequestInput,
  ApprovedAccount,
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
  requestAccess(input: AccessRequestInput): Promise<{ ref: string }>;
  getRequests(): Promise<AccessRequest[]>;
  approveRequest(ref: string): Promise<ApprovedAccount>;
  rejectRequest(ref: string): Promise<void>;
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

type ApiResponse = {
  success: boolean;
  error?: string;
  token?: string;
  username?: string;
  isAdmin?: boolean;
  ref?: string;
  email?: string;
  code?: string;
  requests?: AccessRequest[];
  players?: Player[];
  teams?: { id: string; name: string; playerIds: string[] }[];
  history?: ChaseCompetition[] | SpeedCompetition[];
  id?: string;
  live?: LivePayload | null;
};

// Client HTTP vers l'API en ligne. Authentification par token opaque :
// login renvoie {token, username, isAdmin}, le token est envoye en en-tete
// Authorization: Bearer a chaque appel et revalide cote serveur. Seul le
// token est conserve en memoire : ni le code, ni isAdmin ne sont stockes.
// Les identifiants sont des UUID stables, identiques cote client et serveur.
export class OnlineBackend implements DataBackend {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private token: string | null = null;
  private username: string | null = null;

  constructor(baseUrl: string = API_BASE_URL, fetchFn: typeof fetch = fetch) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.fetchFn = fetchFn;
  }

  get isLoggedIn(): boolean {
    return this.token !== null;
  }

  // Restaure une session enregistree (token opaque + nom) sans ressaisir
  // le code. La validite est verifiee par le serveur au premier appel.
  setSession(token: string, username: string): void {
    this.token = token;
    this.username = username;
  }

  // Deconnexion : supprime la session cote serveur, puis oublie le token.
  async logout(): Promise<void> {
    if (this.token !== null) {
      try {
        await this.request("POST", "/api/auth/logout");
      } catch {
        // La session locale est oubliee meme si le serveur est injoignable.
      }
    }
    this.token = null;
    this.username = null;
  }

  private async request(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: Record<string, unknown>,
    authenticated = true,
  ): Promise<ApiResponse> {
    if (this.baseUrl.length === 0) {
      throw new BackendError("api-not-configured", "L'URL de l'API en ligne n'est pas configuree.");
    }
    if (authenticated && this.token === null) {
      throw new BackendError("not-authenticated", "Aucune session en cours.");
    }
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token !== null) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new BackendError("network-error", "Le serveur est injoignable.");
    }
    if (response.status === 401) {
      this.token = null;
      throw new BackendError("unauthorized", "La session a expire.");
    }
    const data = (await response.json()) as ApiResponse;
    if (!data.success) {
      throw new BackendError("api-error", data.error ?? `L'appel ${path} a echoue.`);
    }
    return data;
  }

  // Les routes admin utilisent l'id numerique de la demande : il est
  // resolu depuis sa reference via la liste des demandes.
  private async requestServerId(ref: string): Promise<number> {
    const requests = await this.getRequests();
    const request = requests.find((candidate) => candidate.ref === ref);
    if (request === undefined || request.id === undefined) {
      throw new BackendError("not-found", "Demande introuvable.");
    }
    const numeric = Number(request.id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      throw new BackendError("api-error", "Identifiant de demande invalide.");
    }
    return numeric;
  }

  async login(username: string, code: string): Promise<LoginResult> {
    if (!isValidAccessCode(code)) {
      throw new BackendError("invalid-code", "Le code doit contenir 6 chiffres.");
    }
    const data = await this.request("POST", "/api/auth/login", { username, code }, false);
    if (!data.token || !data.username || data.isAdmin === undefined) {
      throw new BackendError("api-error", "Reponse de connexion incomplete.");
    }
    this.token = data.token;
    this.username = data.username;
    return { token: data.token, username: data.username, isAdmin: data.isAdmin };
  }

  async requestAccess(input: AccessRequestInput): Promise<{ ref: string }> {
    const data = await this.request("POST", "/api/auth/request-access", { ...input }, false);
    if (!data.ref) {
      throw new BackendError("api-error", "Reference de demande manquante.");
    }
    return { ref: data.ref };
  }

  async getRequests(): Promise<AccessRequest[]> {
    const data = await this.request("GET", "/api/admin/requests");
    return (data.requests ?? []).map((request) => ({
      ...request,
      id: request.id === undefined ? undefined : String(request.id),
    }));
  }

  async approveRequest(ref: string): Promise<ApprovedAccount> {
    const id = await this.requestServerId(ref);
    const data = await this.request("POST", `/api/admin/requests/${id}/approve`);
    if (!data.username || !data.email || !data.code) {
      throw new BackendError("api-error", "Reponse d'approbation incomplete.");
    }
    return { username: data.username, email: data.email, code: data.code };
  }

  async rejectRequest(ref: string): Promise<void> {
    const id = await this.requestServerId(ref);
    await this.request("POST", `/api/admin/requests/${id}/reject`);
  }

  async changeCode(oldCode: string, newCode: string): Promise<void> {
    if (!isValidAccessCode(newCode)) {
      throw new BackendError("invalid-code", "Le nouveau code doit contenir 6 chiffres.");
    }
    // L'ancien code est verifie cote serveur.
    await this.request("POST", "/api/auth/change-code", { oldCode, newCode });
  }

  async deleteAccount(): Promise<void> {
    await this.request("DELETE", "/api/auth/account");
    this.token = null;
    this.username = null;
  }

  async getPlayers(): Promise<Player[]> {
    const data = await this.request("GET", "/api/players");
    return (data.players ?? []).map((player) => ({ ...player }));
  }

  // Le POST est un upsert sur l'UUID du client : l'id envoye est conserve,
  // le serveur renvoie le meme.
  async savePlayer(player: Player): Promise<Player> {
    const data = await this.request("POST", "/api/players", { ...player });
    return { ...player, id: data.id ?? player.id };
  }

  async deletePlayer(playerId: string): Promise<void> {
    await this.request("DELETE", `/api/players/${playerId}`);
  }

  // Le serveur renvoie les equipes avec les identifiants de leurs joueurs.
  async getTeams(): Promise<Team[]> {
    const data = await this.request("GET", "/api/teams");
    return (data.teams ?? []).map((team) => ({
      id: team.id,
      name: team.name,
      playerIds: [...team.playerIds],
    }));
  }

  async saveTeam(team: Team): Promise<Team> {
    const data = await this.request("POST", "/api/teams", { ...team });
    return { ...team, id: data.id ?? team.id };
  }

  async deleteTeam(teamId: string): Promise<void> {
    await this.request("DELETE", `/api/teams/${teamId}`);
  }

  private mapHistory<T extends ChaseCompetition | SpeedCompetition>(
    history: ChaseCompetition[] | SpeedCompetition[] | undefined,
  ): T[] {
    return ((history ?? []) as T[]).map((competition) => ({ ...competition }));
  }

  async getChase(): Promise<ChaseCompetition[]> {
    const data = await this.request("GET", "/api/chase");
    return this.mapHistory<ChaseCompetition>(data.history);
  }

  async getSpeed(): Promise<SpeedCompetition[]> {
    const data = await this.request("GET", "/api/speed");
    return this.mapHistory<SpeedCompetition>(data.history);
  }

  // Le document complet est stocke tel quel en base (JSON) : les UUID
  // internes (joueurs, equipes, resultats) sont preserves, et l'id de la
  // competition est l'UUID du client, conserve par le serveur (upsert).
  async saveChase(competition: ChaseCompetition): Promise<ChaseCompetition> {
    const data = await this.request("POST", "/api/chase", { ...competition });
    return {
      ...competition,
      id: data.id ?? competition.id,
    };
  }

  async deleteChase(competitionId: string): Promise<void> {
    await this.request("DELETE", `/api/chase/${competitionId}`);
  }

  async saveSpeed(competition: SpeedCompetition): Promise<SpeedCompetition> {
    const data = await this.request("POST", "/api/speed", { ...competition });
    return {
      ...competition,
      id: data.id ?? competition.id,
    };
  }

  async deleteSpeed(competitionId: string): Promise<void> {
    await this.request("DELETE", `/api/speed/${competitionId}`);
  }

  async saveLive(payload: LivePayload): Promise<void> {
    await this.request("POST", "/api/live", { state: payload });
  }

  async getLive(username?: string): Promise<LivePayload | null> {
    const name = username ?? this.username;
    if (name === undefined || name === null) {
      throw new BackendError("not-authenticated", "Nom d'utilisateur inconnu pour le live.");
    }
    const data = await this.request(
      "GET",
      `/api/live/${encodeURIComponent(name)}`,
      undefined,
      false,
    );
    return data.live ?? null;
  }
}

// Backend local adosse a un fichier .database (format __pp_db, version 3.0).
// La session locale est liee au fichier : choix du compte puis code verifie
// contre le fichier. Les anciens fichiers sont importes a l'ouverture.
export class LocalBackend implements DataBackend {
  private readonly store: FileStore;
  private readonly filePath: string;
  private db: LocalDatabase | null = null;
  private currentUsername: string | null = null;
  private requests: AccessRequest[] = [];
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
    return { token: `local:${username}`, username, isAdmin: false };
  }

  logout(): void {
    this.currentUsername = null;
  }

  async requestAccess(input: AccessRequestInput): Promise<{ ref: string }> {
    const ref = `REQ-${Date.now().toString(36).toUpperCase()}`;
    this.requests.push({ ...input, ref, date: new Date().toISOString(), status: "pending" });
    return { ref };
  }

  async getRequests(): Promise<AccessRequest[]> {
    return [...this.requests];
  }

  async approveRequest(ref: string): Promise<ApprovedAccount> {
    const request = this.requests.find((candidate) => candidate.ref === ref);
    if (request === undefined) {
      throw new BackendError("not-found", "Demande introuvable.");
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.createAccount(request.username, code);
    request.status = "approved";
    await this.persist();
    return { username: request.username, email: request.email, code };
  }

  async rejectRequest(ref: string): Promise<void> {
    const request = this.requests.find((candidate) => candidate.ref === ref);
    if (request === undefined) {
      throw new BackendError("not-found", "Demande introuvable.");
    }
    request.status = "rejected";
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

export function sessionExpiresAt(from = Date.now()): number {
  return from + SESSION_DURATION_MS;
}

// Publication de l'etat live pendant une competition.
export interface LivePublisher {
  publish(payload: LivePayload): Promise<void>;
}

// En ligne : le live passe par saveLive (emis en fin de competition,
// comme dans l'application historique).
export class OnlineLivePublisher implements LivePublisher {
  private readonly backend: DataBackend;

  constructor(backend: DataBackend) {
    this.backend = backend;
  }

  async publish(payload: LivePayload): Promise<void> {
    await this.backend.saveLive(payload);
  }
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
