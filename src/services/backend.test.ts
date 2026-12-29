import { describe, expect, it, vi } from "vitest";
import {
  BackendError,
  LocalBackend,
  LocalLivePublisher,
  MemoryFileStore,
  OnlineBackend,
  OnlineLivePublisher,
  type DataBackend,
} from "./backend";
import type { LivePayload, Player } from "../lib/types";

// Fake fetch : enregistre les appels et repond selon la methode, le chemin
// et le corps. Par defaut, le serveur renvoie l'id envoye (upsert sur l'UUID).
function makeFetch(
  respond: (
    method: string,
    path: string,
    body: Record<string, unknown> | null,
  ) => Record<string, unknown>,
) {
  const calls: {
    method: string;
    path: string;
    body: Record<string, unknown> | null;
    auth: string | null;
  }[] = [];
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("https://api.example.test", "");
    const body =
      init?.body === undefined ? null : (JSON.parse(String(init.body)) as Record<string, unknown>);
    const headers = init?.headers as Record<string, string>;
    calls.push({
      method: String(init?.method ?? "GET"),
      path,
      body,
      auth: headers.Authorization ?? null,
    });
    const data = respond(String(init?.method ?? "GET"), path, body);
    return { status: 200, json: async () => data } as Response;
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

async function loggedInBackend(
  respond: (
    method: string,
    path: string,
    body: Record<string, unknown> | null,
  ) => Record<string, unknown>,
): Promise<{ backend: OnlineBackend; calls: ReturnType<typeof makeFetch>["calls"] }> {
  const { fetchFn, calls } = makeFetch((method, path, body) => {
    if (method === "POST" && path === "/api/auth/login") {
      return { success: true, token: "tok-1", username: "nath", isAdmin: false };
    }
    return respond(method, path, body);
  });
  const backend = new OnlineBackend("https://api.example.test", fetchFn);
  await backend.login("nath", "123456");
  return { backend, calls };
}

describe("OnlineBackend", () => {
  it("login renvoie token, username et isAdmin depuis le serveur", async () => {
    const { fetchFn, calls } = makeFetch((method, path) => {
      if (method === "POST" && path === "/api/auth/login") {
        return { success: true, token: "tok-1", username: "nath", isAdmin: true };
      }
      return { success: true, players: [] };
    });
    const backend = new OnlineBackend("https://api.example.test", fetchFn);
    const result = await backend.login("nath", "123456");
    expect(result).toEqual({ token: "tok-1", username: "nath", isAdmin: true });
    await backend.getPlayers();
    // Le token est envoye en Bearer a chaque appel.
    expect(calls[1].auth).toBe("Bearer tok-1");
    expect(calls[1].method).toBe("GET");
    expect(calls[1].path).toBe("/api/players");
  });

  it("refuse un code mal forme sans appeler le serveur", async () => {
    const { fetchFn } = makeFetch(() => ({ success: true }));
    const backend = new OnlineBackend("https://api.example.test", fetchFn);
    await expect(backend.login("nath", "12345")).rejects.toBeInstanceOf(BackendError);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("signale une reponse d'echec du serveur", async () => {
    const { fetchFn } = makeFetch(() => ({ success: false, error: "Code incorrect." }));
    const backend = new OnlineBackend("https://api.example.test", fetchFn);
    await expect(backend.login("nath", "123456")).rejects.toThrow("Code incorrect.");
  });

  it("signale une API non configuree", async () => {
    const backend = new OnlineBackend("");
    await expect(backend.login("nath", "123456")).rejects.toThrow("pas configuree");
  });

  it("savePlayer envoie l'UUID client et le conserve (upsert)", async () => {
    const { backend, calls } = await loggedInBackend((_method, _path, body) => ({
      success: true,
      id: body?.id,
    }));
    const player: Player = { id: "player-uuid-1", name: "Lea", pseudo: "lea" };
    const saved = await backend.savePlayer(player);
    const call = calls.find((candidate) => candidate.path === "/api/players");
    expect(call?.method).toBe("POST");
    expect(call?.body).toEqual({ id: "player-uuid-1", name: "Lea", pseudo: "lea" });
    expect(saved.id).toBe("player-uuid-1");
  });

  it("savePlayer conserve l'UUID quand le serveur ne renvoie pas d'id", async () => {
    const { backend } = await loggedInBackend(() => ({ success: true }));
    const saved = await backend.savePlayer({ id: "player-uuid-1", name: "Lea", pseudo: "lea" });
    expect(saved.id).toBe("player-uuid-1");
  });

  it("saveTeam envoie les UUID des joueurs tels quels", async () => {
    const { backend, calls } = await loggedInBackend((_method, _path, body) => ({
      success: true,
      id: body?.id,
    }));
    const saved = await backend.saveTeam({
      id: "team-uuid-1",
      name: "Equipe A",
      playerIds: ["player-uuid-1", "player-uuid-2"],
    });
    const call = calls.find((candidate) => candidate.path === "/api/teams");
    expect(call?.body).toEqual({
      id: "team-uuid-1",
      name: "Equipe A",
      playerIds: ["player-uuid-1", "player-uuid-2"],
    });
    expect(saved.id).toBe("team-uuid-1");
  });

  it("getTeams lit les identifiants de joueurs renvoyes par le serveur", async () => {
    const { backend } = await loggedInBackend((_method, path) => {
      if (path === "/api/teams") {
        return {
          success: true,
          teams: [
            {
              id: "team-uuid-5",
              name: "Equipe A",
              playerIds: ["player-uuid-1", "player-uuid-2"],
            },
          ],
        };
      }
      return { success: true };
    });
    const teams = await backend.getTeams();
    expect(teams).toEqual([
      { id: "team-uuid-5", name: "Equipe A", playerIds: ["player-uuid-1", "player-uuid-2"] },
    ]);
  });

  it("saveChase et saveSpeed envoient le document complet et conservent l'UUID", async () => {
    const { backend, calls } = await loggedInBackend((_method, _path, body) => ({
      success: true,
      id: body?.id,
    }));
    const chase = await backend.saveChase({
      id: "chase-uuid-1",
      type: "chase",
      name: "C",
      date: "28/12/2026",
      createdAt: 1,
      players: [],
      teams: [],
      results: [],
      scores: {},
      winner: null,
      manches: 0,
      rules: "",
      owner: "nath",
    });
    expect(chase.id).toBe("chase-uuid-1");
    const chaseCall = calls.find((candidate) => candidate.path === "/api/chase");
    expect(chaseCall?.method).toBe("POST");
    expect((chaseCall?.body as { id: string }).id).toBe("chase-uuid-1");
    const speed = await backend.saveSpeed({
      id: "speed-uuid-1",
      type: "speed",
      name: "S",
      date: "28/12/2026",
      createdAt: 1,
      players: [],
      teams: [],
      results: [],
      winner: null,
      owner: "nath",
    });
    expect(speed.id).toBe("speed-uuid-1");
    expect(calls.find((candidate) => candidate.path === "/api/speed")?.method).toBe("POST");
  });

  it("changeCode fait un seul appel avec l'ancien et le nouveau code", async () => {
    const { backend, calls } = await loggedInBackend(() => ({ success: true }));
    await backend.changeCode("111111", "222222");
    const changeCalls = calls.filter((call) => call.path === "/api/auth/change-code");
    expect(changeCalls).toHaveLength(1);
    expect(changeCalls[0].body).toEqual({ oldCode: "111111", newCode: "222222" });
  });

  it("approveRequest resout la reference en id serveur", async () => {
    const { backend, calls } = await loggedInBackend((method, path) => {
      if (method === "GET" && path === "/api/admin/requests") {
        return {
          success: true,
          requests: [
            {
              id: 3,
              ref: "REQ-X",
              fullname: "Marie Dupont",
              email: "marie@example.test",
              username: "marie",
              reason: "Pour le club",
              date: "2026-12-28",
              status: "pending",
            },
          ],
        };
      }
      if (path === "/api/admin/requests/3/approve") {
        return { success: true, username: "marie", email: "marie@example.test", code: "654321" };
      }
      return { success: true };
    });
    const approved = await backend.approveRequest("REQ-X");
    expect(approved).toEqual({
      username: "marie",
      email: "marie@example.test",
      code: "654321",
    });
    expect(
      calls.some((call) => call.method === "POST" && call.path === "/api/admin/requests/3/approve"),
    ).toBe(true);
  });

  it("deleteAccount appelle DELETE et oublie le token", async () => {
    const { backend, calls } = await loggedInBackend(() => ({ success: true }));
    await backend.deleteAccount();
    expect(backend.isLoggedIn).toBe(false);
    expect(
      calls.some((call) => call.method === "DELETE" && call.path === "/api/auth/account"),
    ).toBe(true);
  });

  it("deletePlayer supprime par UUID", async () => {
    const { backend, calls } = await loggedInBackend(() => ({ success: true }));
    await backend.deletePlayer("player-uuid-12");
    expect(
      calls.some((call) => call.method === "DELETE" && call.path === "/api/players/player-uuid-12"),
    ).toBe(true);
  });

  it("saveLive et getLive transmettent le payload", async () => {
    const live: LivePayload = {
      type: "chase",
      competName: "C",
      ended: true,
      winner: "team-a",
      scores: { "team-a": 2 },
      results: null,
      ts: 1,
    };
    const { backend, calls } = await loggedInBackend((method, path) => {
      if (method === "GET" && path === "/api/live/nath") {
        return { success: true, live };
      }
      return { success: true };
    });
    await backend.saveLive(live);
    const saveCall = calls.find((call) => call.path === "/api/live");
    expect(saveCall?.method).toBe("POST");
    expect(saveCall?.body).toEqual({ state: live });
    expect(await backend.getLive()).toEqual(live);
  });
});

const legacyDatabaseText = JSON.stringify({
  __pp_db: true,
  __version: "3.0",
  __created: "2026-01-01T00:00:00.000Z",
  users: {
    nath: {
      code: "123456",
      createdAt: 1700000000000,
      players: [
        { name: "Lea", pseudo: "lea" },
        { name: "Theo", pseudo: "theo" },
      ],
      teams: [{ name: "Equipe A", players: ["Lea", "Theo"] }],
      chaseHistory: [],
      speedHistory: [],
    },
  },
});

describe("LocalBackend", () => {
  async function loggedInBackend(): Promise<LocalBackend> {
    const backend = new LocalBackend(new MemoryFileStore(), "test.database");
    await backend.createDatabase("nath", "123456");
    return backend;
  }

  it("cree une base, connecte avec le code, refuse un mauvais code", async () => {
    const backend = await loggedInBackend();
    expect(backend.listUsernames()).toEqual(["nath"]);
    expect(backend.isLoggedIn).toBe(true);
    await expect(backend.login("nath", "000000")).rejects.toBeInstanceOf(BackendError);
    await expect(backend.login("inconnu", "123456")).rejects.toBeInstanceOf(BackendError);
  });

  it("sauvegarde et relit joueurs et equipes", async () => {
    const backend = await loggedInBackend();
    const player = await backend.savePlayer({ id: "", name: "Lea", pseudo: "lea" });
    expect(player.id.length).toBeGreaterThan(0);
    expect(await backend.getPlayers()).toEqual([player]);
    const team = await backend.saveTeam({
      id: "",
      name: "Equipe A",
      playerIds: [player.id],
    });
    expect(await backend.getTeams()).toEqual([team]);
    await backend.deletePlayer(player.id);
    expect(await backend.getPlayers()).toEqual([]);
  });

  it("sauvegarde et supprime les competitions", async () => {
    const backend = await loggedInBackend();
    const chase = await backend.saveChase({
      id: "",
      type: "chase",
      name: "C",
      date: "28/12/2026",
      createdAt: 1,
      players: [],
      teams: [],
      results: [],
      scores: {},
      winner: null,
      manches: 0,
      rules: "",
      owner: "nath",
    });
    const speed = await backend.saveSpeed({
      id: "",
      type: "speed",
      name: "S",
      date: "28/12/2026",
      createdAt: 1,
      players: [],
      teams: [],
      results: [],
      winner: null,
      owner: "nath",
    });
    expect(await backend.getChase()).toEqual([chase]);
    expect(await backend.getSpeed()).toEqual([speed]);
    await backend.deleteChase(chase.id);
    await backend.deleteSpeed(speed.id);
    expect(await backend.getChase()).toEqual([]);
    expect(await backend.getSpeed()).toEqual([]);
  });

  it("change le code apres verification de l'ancien", async () => {
    const backend = await loggedInBackend();
    await expect(backend.changeCode("000000", "654321")).rejects.toThrow();
    await backend.changeCode("123456", "654321");
    backend.logout();
    await expect(backend.login("nath", "123456")).rejects.toThrow();
    await backend.login("nath", "654321");
  });

  it("supprime le compte", async () => {
    const backend = await loggedInBackend();
    await backend.deleteAccount();
    expect(backend.listUsernames()).toEqual([]);
    expect(backend.isLoggedIn).toBe(false);
  });

  it("persiste dans le fichier via le FileStore", async () => {
    const store = new MemoryFileStore();
    const backend = new LocalBackend(store, "test.database");
    await backend.createDatabase("nath", "123456");
    await backend.savePlayer({ id: "p1", name: "Lea", pseudo: "lea" });
    const text = await store.readText("test.database");
    expect(text).toContain('"__pp_db": true');
    expect(text).toContain('"__version": "3.0"');
    expect(text).toContain("Lea");
    // Relecture : la base rouvre depuis le fichier.
    const reopened = new LocalBackend(store, "test.database");
    await reopened.load();
    await reopened.login("nath", "123456");
    expect(await reopened.getPlayers()).toEqual([{ id: "p1", name: "Lea", pseudo: "lea" }]);
  });

  it("importe un ancien fichier .database avec references par nom", async () => {
    const backend = new LocalBackend(new MemoryFileStore(), "old.database");
    await backend.loadFromText(legacyDatabaseText);
    await backend.login("nath", "123456");
    const players = await backend.getPlayers();
    const teams = await backend.getTeams();
    expect(players).toHaveLength(2);
    expect(teams[0].playerIds).toEqual([players[0].id, players[1].id]);
  });

  it("gere les demandes d'acces en memoire", async () => {
    const backend = await loggedInBackend();
    const { ref } = await backend.requestAccess({
      fullname: "Marie Dupont",
      email: "marie@example.test",
      username: "marie",
      reason: "Pour le club",
    });
    expect(ref.startsWith("REQ-")).toBe(true);
    const approved = await backend.approveRequest(ref);
    expect(approved.username).toBe("marie");
    expect(approved.code).toMatch(/^\d{6}$/);
    backend.logout();
    await backend.login("marie", approved.code);
    expect(backend.isLoggedIn).toBe(true);
  });

  it("conserve le live en memoire", async () => {
    const backend = await loggedInBackend();
    const live: LivePayload = {
      type: "speed",
      competName: "S",
      ended: true,
      winner: "p1",
      scores: null,
      results: [],
      ts: 1,
    };
    await backend.saveLive(live);
    expect(await backend.getLive()).toEqual(live);
  });
});

describe("LivePublisher", () => {
  it("OnlineLivePublisher delegue a saveLive", async () => {
    const saved: LivePayload[] = [];
    const backend = {
      saveLive: async (payload: LivePayload): Promise<void> => {
        saved.push(payload);
      },
    } as unknown as DataBackend;
    const publisher = new OnlineLivePublisher(backend);
    const payload: LivePayload = {
      type: "chase",
      competName: "C",
      ended: true,
      winner: null,
      scores: {},
      results: null,
      ts: 1,
    };
    await publisher.publish(payload);
    expect(saved).toEqual([payload]);
  });

  it("LocalLivePublisher conserve le dernier payload", async () => {
    const publisher = new LocalLivePublisher();
    const payload: LivePayload = {
      type: "chase",
      competName: "C",
      ended: true,
      winner: null,
      scores: {},
      results: null,
      ts: 1,
    };
    await publisher.publish(payload);
    expect(publisher.getLastPayload()).toEqual(payload);
  });
});
