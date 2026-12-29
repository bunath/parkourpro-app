// Store global (Zustand) : vue courante, mode, utilisateur, backend actif et
// donnees. Le store appelle DataBackend, jamais l'API directement, et
// recharge les donnees apres chaque mutation.

import { create } from "zustand";
import { API_BASE_URL, SESSION_DURATION_MS } from "../lib/constants";
import { migrateExportJson } from "../lib/migration";
import type {
  AccessRequest,
  ChaseCompetition,
  LiveCountdown,
  LivePayload,
  Player,
  SpeedCompetition,
  Team,
  UserData,
} from "../lib/types";
import { generateId } from "../lib/validation";
import type { View } from "../app/views";
import { LocalBackend, OnlineBackend, emptyUserData, type DataBackend } from "../services/backend";
import type { ChaseState } from "../services/chase";
import type { SpeedState } from "../services/speed";
import { publishCountdown, publishLive } from "../services/live";
import { TauriFileStore } from "../services/tauriFileStore";

export type Mode = "online" | "local";

export interface CurrentUser {
  username: string;
  isAdmin: boolean;
}

export interface ChasePrefill {
  name: string;
  teams: Team[];
}

interface SessionRecord {
  username: string;
  token: string;
  isAdmin: boolean;
  expiresAt: number;
}

const SESSION_KEY = "pp_session_v1";

function readSession(): SessionRecord | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = JSON.parse(raw) as SessionRecord;
    if (parsed.expiresAt < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(record: SessionRecord): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(record));
}

function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function isOnlineConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

interface AppStore {
  view: View;
  mode: Mode | null;
  user: CurrentUser | null;
  backend: DataBackend | null;
  localBackend: LocalBackend | null;
  localFilePath: string | null;
  localSavedAt: number | null;
  data: UserData;
  dataLoading: boolean;
  error: string | null;
  notice: string | null;
  requests: AccessRequest[];
  chaseGame: ChaseState | null;
  speedGame: SpeedState | null;
  chasePrefill: ChasePrefill | null;

  go: (view: View) => void;
  setError: (message: string | null) => void;
  setNotice: (message: string | null) => void;
  chooseMode: (mode: Mode) => void;
  loginOnline: (username: string, code: string, remember: boolean) => Promise<void>;
  restoreOnlineSession: () => Promise<boolean>;
  setLocalBackend: (backend: LocalBackend, filePath: string) => void;
  loginLocal: (username: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshRequests: () => Promise<void>;
  setChaseGame: (game: ChaseState | null) => void;
  setSpeedGame: (game: SpeedState | null) => void;
  setChasePrefill: (prefill: ChasePrefill | null) => void;
  addPlayer: (name: string, pseudo: string) => Promise<Player>;
  deletePlayer: (playerId: string) => Promise<void>;
  saveTeam: (team: Team) => Promise<Team>;
  deleteTeam: (teamId: string) => Promise<void>;
  saveChaseCompetition: (competition: ChaseCompetition) => Promise<void>;
  deleteChaseCompetition: (competitionId: string) => Promise<void>;
  saveSpeedCompetition: (competition: SpeedCompetition) => Promise<void>;
  deleteSpeedCompetition: (competitionId: string) => Promise<void>;
  approveRequest: (ref: string) => Promise<{ username: string; email: string; code: string }>;
  rejectRequest: (ref: string) => Promise<void>;
  changeCode: (oldCode: string, newCode: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  exportData: () => { filename: string; text: string };
  restoreData: (text: string) => Promise<void>;
  publishLiveState: (payload: LivePayload) => Promise<void>;
  publishCountdownState: (countdown: LiveCountdown) => Promise<void>;
  playerName: (playerId: string) => string;
  teamName: (teamId: string) => string;
}

export const useAppStore = create<AppStore>()((set, get) => ({
  view: "landing",
  mode: null,
  user: null,
  backend: null,
  localBackend: null,
  localFilePath: null,
  localSavedAt: null,
  data: emptyUserData(),
  dataLoading: false,
  error: null,
  notice: null,
  requests: [],
  chaseGame: null,
  speedGame: null,
  chasePrefill: null,

  go: (view) => set({ view, error: null }),
  setError: (message) => set({ error: message }),
  setNotice: (message) => set({ notice: message }),

  chooseMode: (mode) => {
    if (mode === "online") {
      set({
        mode,
        backend: new OnlineBackend(),
        localBackend: null,
        view: "online-auth",
        error: null,
      });
      return;
    }
    set({ mode, view: "local-auth", error: null });
  },

  loginOnline: async (username, code, remember) => {
    const backend = get().backend;
    if (backend === null || !(backend instanceof OnlineBackend)) {
      throw new Error("Backend en ligne non initialise.");
    }
    const result = await backend.login(username, code);
    if (remember) {
      writeSession({
        username: result.username,
        token: result.token,
        isAdmin: result.isAdmin,
        expiresAt: Date.now() + SESSION_DURATION_MS,
      });
    }
    set({ user: { username: result.username, isAdmin: result.isAdmin }, view: "home" });
    await get().refresh();
  },

  restoreOnlineSession: async () => {
    const session = readSession();
    if (session === null || !isOnlineConfigured()) {
      return false;
    }
    const backend = new OnlineBackend();
    backend.setSession(session.token, session.username);
    set({
      mode: "online",
      backend,
      user: { username: session.username, isAdmin: session.isAdmin },
      view: "home",
    });
    try {
      await get().refresh();
      return true;
    } catch {
      clearSession();
      set({ user: null, backend: null, mode: null, view: "landing" });
      return false;
    }
  },

  setLocalBackend: (backend, filePath) =>
    set({ mode: "local", backend, localBackend: backend, localFilePath: filePath }),

  loginLocal: async (username, code) => {
    const backend = get().localBackend;
    if (backend === null) {
      throw new Error("Aucune base locale ouverte.");
    }
    const result = await backend.login(username, code);
    set({ user: { username: result.username, isAdmin: false }, view: "home" });
    await get().refresh();
  },

  logout: async () => {
    const { backend, mode } = get();
    if (mode === "online" && backend instanceof OnlineBackend) {
      await backend.logout();
      clearSession();
    }
    if (mode === "local") {
      get().localBackend?.logout();
    }
    set({
      view: "landing",
      mode: null,
      user: null,
      backend: null,
      localBackend: null,
      localFilePath: null,
      localSavedAt: null,
      data: emptyUserData(),
      requests: [],
      chaseGame: null,
      speedGame: null,
      chasePrefill: null,
    });
  },

  refresh: async () => {
    const backend = get().backend;
    if (backend === null || get().user === null) {
      return;
    }
    set({ dataLoading: true });
    try {
      const [players, teams, chaseHistory, speedHistory] = await Promise.all([
        backend.getPlayers(),
        backend.getTeams(),
        backend.getChase(),
        backend.getSpeed(),
      ]);
      set({
        data: { players, teams, chaseHistory, speedHistory },
        localSavedAt: get().mode === "local" ? Date.now() : null,
      });
      if (get().user?.isAdmin === true) {
        await get().refreshRequests();
      }
    } finally {
      set({ dataLoading: false });
    }
  },

  refreshRequests: async () => {
    const backend = get().backend;
    if (backend === null) {
      return;
    }
    const requests = await backend.getRequests();
    set({ requests });
  },

  setChaseGame: (game) => set({ chaseGame: game }),
  setSpeedGame: (game) => set({ speedGame: game }),
  setChasePrefill: (prefill) => set({ chasePrefill: prefill }),

  addPlayer: async (name, pseudo) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    const saved = await backend.savePlayer({ id: generateId(), name, pseudo });
    await get().refresh();
    return saved;
  },

  deletePlayer: async (playerId) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.deletePlayer(playerId);
    await get().refresh();
  },

  saveTeam: async (team) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    const saved = await backend.saveTeam(team);
    await get().refresh();
    return saved;
  },

  deleteTeam: async (teamId) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.deleteTeam(teamId);
    await get().refresh();
  },

  saveChaseCompetition: async (competition) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.saveChase(competition);
    await get().refresh();
  },

  deleteChaseCompetition: async (competitionId) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.deleteChase(competitionId);
    await get().refresh();
  },

  saveSpeedCompetition: async (competition) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.saveSpeed(competition);
    await get().refresh();
  },

  deleteSpeedCompetition: async (competitionId) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.deleteSpeed(competitionId);
    await get().refresh();
  },

  approveRequest: async (ref) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    const account = await backend.approveRequest(ref);
    await get().refreshRequests();
    return account;
  },

  rejectRequest: async (ref) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.rejectRequest(ref);
    await get().refreshRequests();
  },

  changeCode: async (oldCode, newCode) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.changeCode(oldCode, newCode);
  },

  deleteAccount: async () => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    await backend.deleteAccount();
    clearSession();
    set({
      view: "landing",
      mode: null,
      user: null,
      backend: null,
      localBackend: null,
      localFilePath: null,
      data: emptyUserData(),
      requests: [],
    });
  },

  exportData: () => {
    const { data, user } = get();
    const username = user?.username ?? "export";
    return {
      filename: `parkour-pro-backup-${username}-${Date.now()}.json`,
      text: JSON.stringify(
        { user: username, exportDate: new Date().toISOString(), ...data },
        null,
        2,
      ),
    };
  },

  // Restauration : remplace les donnees de l'utilisateur connecte par
  // celles de l'export (anciens formats migres vers les identifiants).
  restoreData: async (text) => {
    const backend = get().backend;
    if (backend === null) {
      throw new Error("Aucun backend actif.");
    }
    const { data } = migrateExportJson(text);
    const current = get().data;
    for (const competition of current.speedHistory) {
      await backend.deleteSpeed(competition.id);
    }
    for (const competition of current.chaseHistory) {
      await backend.deleteChase(competition.id);
    }
    for (const team of current.teams) {
      await backend.deleteTeam(team.id);
    }
    for (const player of current.players) {
      await backend.deletePlayer(player.id);
    }
    for (const player of data.players) {
      await backend.savePlayer(player);
    }
    for (const team of data.teams) {
      await backend.saveTeam(team);
    }
    for (const competition of data.chaseHistory) {
      await backend.saveChase(competition);
    }
    for (const competition of data.speedHistory) {
      await backend.saveSpeed(competition);
    }
    await get().refresh();
  },

  publishLiveState: async (payload) => {
    // Table de correspondance identifiants -> noms, lue par la fenetre
    // scores : les payloads live ne portent que des identifiants.
    try {
      const { data } = get();
      localStorage.setItem(
        "pp_live_names",
        JSON.stringify({
          players: Object.fromEntries(data.players.map((player) => [player.id, player.name])),
          teams: Object.fromEntries(data.teams.map((team) => [team.id, team.name])),
        }),
      );
      localStorage.setItem("pp_live_user", get().user?.username ?? "");
    } catch {
      // Stockage indisponible, l'evenement Tauri reste le canal principal.
    }
    await publishLive(payload);
    if (get().mode === "online") {
      try {
        await get().backend?.saveLive(payload);
      } catch {
        // Le live en ligne est un affichage : un echec ne bloque pas l'arene.
      }
    }
  },

  publishCountdownState: async (countdown) => {
    await publishCountdown(countdown);
  },

  playerName: (playerId) => {
    return get().data.players.find((candidate) => candidate.id === playerId)?.name ?? playerId;
  },

  teamName: (teamId) => {
    return get().data.teams.find((team) => team.id === teamId)?.name ?? teamId;
  },
}));

// Fabrique un backend local branche sur l'adaptateur fichier Tauri.
export function createLocalBackend(filePath: string): LocalBackend {
  return new LocalBackend(new TauriFileStore(), filePath);
}
