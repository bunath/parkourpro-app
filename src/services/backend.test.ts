import { describe, expect, it } from "vitest";
import { BackendError, LocalBackend, LocalLivePublisher, MemoryFileStore } from "./backend";
import type { LivePayload } from "../lib/types";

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

  it("l'import remplace la base courante", async () => {
    const backend = await loggedInBackend();
    await backend.savePlayer({ id: "p1", name: "Lea", pseudo: "lea" });
    const other = new LocalBackend(new MemoryFileStore(), "other.database");
    await other.createDatabase("marie", "654321");
    await backend.loadFromText(other.serialize());
    expect(backend.listUsernames()).toEqual(["marie"]);
    await expect(backend.login("nath", "123456")).rejects.toBeInstanceOf(BackendError);
    await backend.login("marie", "654321");
    expect(await backend.getPlayers()).toEqual([]);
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
