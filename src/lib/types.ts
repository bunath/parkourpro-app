// Types du modele de donnees de Parkour Pro.
// Les joueurs et les equipes sont references par identifiant stable, jamais
// par nom : renommer un joueur ne casse plus les equipes ni les historiques.

export interface Player {
  id: string;
  name: string;
  pseudo: string;
}

export interface Team {
  id: string;
  name: string;
  // Identifiants des joueurs, dans l'ordre de passage de l'equipe.
  playerIds: string[];
}

export type ChaseOutcome = "touché" | "échappée";

export interface ChaseResult {
  manche: number;
  // Identifiants des joueurs et des equipes.
  chat: string;
  chatTeam: string;
  souris: string;
  sourisTeam: string;
  outcome: ChaseOutcome;
  // Temps restant au moment de l'issue, en millisecondes.
  timeMs: number;
}

export interface ChaseCompetition {
  id: string;
  type: "chase";
  name: string;
  date: string;
  createdAt: number;
  players: string[];
  teams: Team[];
  results: ChaseResult[];
  // Points par identifiant d'equipe.
  scores: Record<string, number>;
  // Identifiant de l'equipe gagnante, null en cas de match nul sans vainqueur.
  winner: string | null;
  manches: number;
  rules: string;
  owner: string;
}

export interface SpeedResult {
  player: string;
  team: string | null;
  rawMs: number;
  faults: number;
  penaltyMs: number;
  totalMs: number;
}

export interface SpeedCompetition {
  id: string;
  type: "speed";
  name: string;
  date: string;
  createdAt: number;
  players: string[];
  teams: Team[];
  results: SpeedResult[];
  // Identifiant du joueur gagnant (meilleur temps total).
  winner: string | null;
  owner: string;
}

export type Competition = ChaseCompetition | SpeedCompetition;

export interface UserData {
  players: Player[];
  teams: Team[];
  chaseHistory: ChaseCompetition[];
  speedHistory: SpeedCompetition[];
}

// Donnees d'un utilisateur dans un fichier .database local.
export interface LocalUserRecord extends UserData {
  code: string;
  createdAt: number;
  savedAt?: number;
}

// Format du fichier .database (mode local).
export interface LocalDatabase {
  __pp_db: true;
  __version: "3.0";
  __created: string;
  users: Record<string, LocalUserRecord>;
}

export interface Session {
  username: string;
  token: string;
  isAdmin: boolean;
  expiresAt: number;
}

export interface LoginResult {
  token: string;
  username: string;
  isAdmin: boolean;
}

export type AccessRequestStatus = "pending" | "approved" | "rejected";

export interface AccessRequest {
  // Identifiant serveur de la demande (nombre en base, en chaine ici).
  // Absent en mode local. Utilise par les routes admin (approve/reject).
  id?: string;
  ref: string;
  fullname: string;
  email: string;
  username: string;
  reason: string;
  date: string;
  status: AccessRequestStatus;
}

export interface AccessRequestInput {
  fullname: string;
  email: string;
  username: string;
  reason: string;
}

export interface ApprovedAccount {
  username: string;
  email: string;
  code: string;
}

// Export JSON (sauvegarde manuelle depuis Mon Compte).
export interface ExportData extends UserData {
  user: string;
  exportDate: string;
}

// Payloads live (fenetre scores). Le live reseau est emis par saveLive,
// la fenetre locale recoit l'etat par evenement Tauri.
export interface LiveChaseTeam {
  id: string;
  name: string;
  score: number;
  isChat: boolean;
  isSouris: boolean;
  currentPlayer: string | null;
  nextPlayer: string | null;
  players: string[];
  colorIdx: number;
}

export interface LiveChasePayload {
  type: "chase";
  competName: string;
  manche: number;
  rounds: number | null;
  ts: number;
  teams: LiveChaseTeam[];
  timer: string;
  timerMs: number;
  targetEpoch: number | null;
  running: boolean;
}

export interface LiveSpeedPayload {
  type: "speed";
  competName: string;
  currentIdx: number;
  total: number;
  currentPlayer: string | null;
  currentTeam: string | null;
  teams: Team[];
  results: SpeedResult[];
  penalty: number;
  timer: string;
  timerMs: number;
  startEpoch: number | null;
  running: boolean;
  ts: number;
}

export interface LiveEndedPayload {
  type: "chase" | "speed";
  competName: string;
  ended: true;
  winner: string | null;
  scores: Record<string, number> | null;
  results: SpeedResult[] | null;
  ts: number;
}

export type LivePayload = LiveChasePayload | LiveSpeedPayload | LiveEndedPayload;

export interface LiveCountdown {
  type: "chase" | "speed";
  competName: string;
  ts: number;
}

// Formes historiques (noms au lieu d'identifiants), pour la migration.
export interface LegacyPlayer {
  id?: string;
  name: string;
  pseudo: string;
}

export interface LegacyTeam {
  id?: string;
  name: string;
  players: string[];
}

export interface LegacyChaseResult {
  manche: number;
  chat: string;
  chatTeam: string;
  souris: string;
  sourisTeam: string;
  outcome: ChaseOutcome;
  timeMs: number;
}

export interface LegacyChaseCompetition {
  id?: number | string;
  type: "chase";
  name: string;
  date: string;
  players: string[];
  teams: LegacyTeam[];
  results: LegacyChaseResult[];
  scores: Record<string, number>;
  winner: string;
  manches: number;
  owner: string;
  rules?: string;
}

export interface LegacySpeedResult {
  player: string;
  team: string | null;
  rawMs: number;
  faults: number;
  penaltyMs: number;
  totalMs: number;
}

export interface LegacySpeedCompetition {
  id?: number | string;
  type: "speed";
  name: string;
  date: string;
  players: string[];
  teams: LegacyTeam[];
  results: LegacySpeedResult[];
  winner: string;
  owner: string;
}

export interface LegacyDatabaseFile {
  __pp_db?: boolean;
  __version?: string;
  __created?: string;
  users: Record<
    string,
    {
      code: string;
      createdAt?: number;
      _savedAt?: number;
      players: LegacyPlayer[];
      teams: LegacyTeam[];
      chaseHistory: LegacyChaseCompetition[];
      speedHistory: LegacySpeedCompetition[];
    }
  >;
}

export interface LegacyExportData {
  user: string;
  exportDate: string;
  players: LegacyPlayer[];
  teams: LegacyTeam[];
  chaseHistory: LegacyChaseCompetition[];
  speedHistory: LegacySpeedCompetition[];
}
