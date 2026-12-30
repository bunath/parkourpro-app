// Store global (Zustand) : vue courante, utilisateur, backend local et
// donnees. Le store appelle DataBackend et recharge les donnees apres
// chaque mutation.

import { create } from "zustand";
import { migrateExportJson } from "../lib/migration";
import type {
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
import { LocalBackend, emptyUserData, type DataBackend } from "../services/backend";
import type { ChaseState } from "../services/chase";
import type { SpeedState } from "../services/speed";
import { publishCountdown, publishLive } from "../services/live";
import {
  TauriFileStore,
  ensureDefaultDatabaseDir,
  getDefaultDatabasePath,
} from "../services/tauriFileStore";

export interface CurrentUser {
  username: string;
}

export interface ChasePrefill {
  name: string;
  teams: Team[];
}

interface AppStore {
  view: View;
  user: CurrentUser | null;
  backend: DataBackend | null;
  localBackend: LocalBackend | null;
  localFilePath: string | null;
  localSavedAt: number | null;
  data: UserData;
  dataLoading: boolean;
  error: string | null;
  notice: string | null;
  chaseGame: ChaseState | null;
  speedGame: SpeedState | null;
  chasePrefill: ChasePrefill | null;

  go: (view: View) => void;
  setError: (message: string | null) => void;
  setNotice: (message: string | null) => void;
  setLocalBackend: (backend: LocalBackend, filePath: string) => void;
  initLocal: () => Promise<boolean>;
  createLocalAccount: (username: string, code: string) => Promise<void>;
  addLocalAccount: (username: string, code: string) => Promise<void>;
  importLocalDatabase: (text: string) => Promise<void>;
  loginLocal: (username: string, code: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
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
  view: "local-auth",
  user: null,
  backend: null,
  localBackend: null,
  localFilePath: null,
  localSavedAt: null,
  data: emptyUserData(),
  dataLoading: false,
  error: null,
  notice: null,
  chaseGame: null,
  speedGame: null,
  chasePrefill: null,

  go: (view) => set({ view, error: null }),
  setError: (message) => set({ error: message }),
  setNotice: (message) => set({ notice: message }),

  setLocalBackend: (backend, filePath) =>
    set({ backend, localBackend: backend, localFilePath: filePath }),

  // Ouvre la base a l'emplacement par defaut. Renvoie vrai si une base
  // existe deja (connexion), faux sinon (creation de compte).
  initLocal: async () => {
    const filePath = await getDefaultDatabasePath();
    const backend = createLocalBackend(filePath);
    try {
      await backend.load();
    } catch {
      set({ backend, localBackend: backend, localFilePath: filePath });
      return false;
    }
    set({ backend, localBackend: backend, localFilePath: filePath });
    return true;
  },

  // Premier lancement : cree la base a l'emplacement par defaut avec un
  // premier compte, puis connecte directement.
  createLocalAccount: async (username, code) => {
    const backend = get().localBackend;
    if (backend === null) {
      throw new Error("Base locale non initialisee.");
    }
    await ensureDefaultDatabaseDir();
    await backend.createDatabase(username, code);
    await get().loginLocal(username, code);
  },

  // Ajoute un compte dans la base existante, puis connecte directement.
  addLocalAccount: async (username, code) => {
    const backend = get().localBackend;
    if (backend === null) {
      throw new Error("Base locale non initialisee.");
    }
    backend.createAccount(username, code);
    await backend.save();
    await get().loginLocal(username, code);
  },

  // Remplace la base courante par le contenu importe, puis renvoie vers
  // la connexion (les comptes sont ceux de la base importee).
  importLocalDatabase: async (text) => {
    const backend = get().localBackend;
    if (backend === null) {
      throw new Error("Base locale non initialisee.");
    }
    await backend.loadFromText(text);
    await ensureDefaultDatabaseDir();
    await backend.save();
    set({
      view: "local-auth",
      user: null,
      localSavedAt: null,
      data: emptyUserData(),
      chaseGame: null,
      speedGame: null,
      chasePrefill: null,
    });
    set({ notice: "Base importée. Connectez-vous avec un compte de cette base." });
  },

  loginLocal: async (username, code) => {
    const backend = get().localBackend;
    if (backend === null) {
      throw new Error("Aucune base locale ouverte.");
    }
    const result = await backend.login(username, code);
    set({ user: { username: result.username }, view: "home" });
    await get().refresh();
  },

  logout: () => {
    get().localBackend?.logout();
    set({
      view: "local-auth",
      user: null,
      backend: null,
      localBackend: null,
      localFilePath: null,
      localSavedAt: null,
      data: emptyUserData(),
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
        localSavedAt: Date.now(),
      });
    } finally {
      set({ dataLoading: false });
    }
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
    set({
      view: "local-auth",
      user: null,
      backend: null,
      localBackend: null,
      localFilePath: null,
      data: emptyUserData(),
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
