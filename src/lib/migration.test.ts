import { describe, expect, it } from "vitest";
import { migrateDatabaseFile, migrateExportJson, migrateUserData } from "./migration";
import type { LegacyChaseCompetition, LegacyDatabaseFile, LegacySpeedCompetition } from "./types";

const legacyPlayers = [
  { name: "Lea", pseudo: "lea" },
  { name: "Theo", pseudo: "theo" },
  { name: "Lea", pseudo: "lea2" },
];

describe("migrateUserData", () => {
  it("convertit les references par nom en identifiants stables", () => {
    const data = migrateUserData(
      {
        players: legacyPlayers,
        teams: [{ name: "Equipe A", players: ["Lea", "Theo"] }],
        chaseHistory: [],
        speedHistory: [],
      },
      "nath",
    );
    // Les homonymes sont fusionnes : un seul joueur Lea.
    expect(data.players).toHaveLength(2);
    const lea = data.players.find((player) => player.name === "Lea");
    const theo = data.players.find((player) => player.name === "Theo");
    expect(lea?.id).toBeTruthy();
    expect(data.teams[0].playerIds).toEqual([lea?.id, theo?.id]);
  });

  it("ecarte les noms inconnus des equipes", () => {
    const data = migrateUserData(
      {
        players: [{ name: "Lea", pseudo: "lea" }],
        teams: [{ name: "Equipe A", players: ["Lea", "Fantome"] }],
        chaseHistory: [],
        speedHistory: [],
      },
      "nath",
    );
    expect(data.teams[0].playerIds).toHaveLength(1);
  });

  it("reecrit les historiques avec les memes identifiants", () => {
    const chase: LegacyChaseCompetition = {
      type: "chase",
      name: "Chase 1",
      date: "28/12/2026",
      players: ["Lea", "Theo"],
      teams: [
        { name: "Equipe A", players: ["Lea"] },
        { name: "Equipe B", players: ["Theo"] },
      ],
      results: [
        {
          manche: 1,
          chat: "Lea",
          chatTeam: "Equipe A",
          souris: "Theo",
          sourisTeam: "Equipe B",
          outcome: "échappée",
          timeMs: 12000,
        },
      ],
      scores: { "Equipe A": 0, "Equipe B": 1 },
      winner: "Equipe B",
      manches: 1,
      owner: "nath",
    };
    const speed: LegacySpeedCompetition = {
      type: "speed",
      name: "Speed 1",
      date: "28/12/2026",
      players: ["Lea"],
      teams: [{ name: "Equipe A", players: ["Lea"] }],
      results: [
        {
          player: "Lea",
          team: "Equipe A",
          rawMs: 30000,
          faults: 1,
          penaltyMs: 5000,
          totalMs: 35000,
        },
      ],
      winner: "Lea",
      owner: "nath",
    };
    const data = migrateUserData(
      {
        players: [
          { name: "Lea", pseudo: "lea" },
          { name: "Theo", pseudo: "theo" },
        ],
        teams: [],
        chaseHistory: [chase],
        speedHistory: [speed],
      },
      "nath",
    );
    const leaId = data.players[0].id;
    const theoId = data.players[1].id;
    const teamAId = data.chaseHistory[0].teams[0].id;
    const teamBId = data.chaseHistory[0].teams[1].id;
    expect(data.chaseHistory[0].results[0].chat).toBe(leaId);
    expect(data.chaseHistory[0].results[0].souris).toBe(theoId);
    expect(data.chaseHistory[0].scores).toEqual({ [teamAId]: 0, [teamBId]: 1 });
    expect(data.chaseHistory[0].winner).toBe(teamBId);
    expect(data.speedHistory[0].results[0].player).toBe(leaId);
    expect(data.speedHistory[0].winner).toBe(leaId);
  });
});

describe("migrateExportJson", () => {
  it("importe un export JSON historique", () => {
    const result = migrateExportJson(
      JSON.stringify({
        user: "nath",
        exportDate: "2026-12-28",
        players: [{ name: "Lea", pseudo: "lea" }],
        teams: [{ name: "Equipe A", players: ["Lea"] }],
        chaseHistory: [],
        speedHistory: [],
      }),
    );
    expect(result.owner).toBe("nath");
    expect(result.data.players).toHaveLength(1);
    expect(result.data.teams[0].playerIds).toEqual([result.data.players[0].id]);
  });

  it("rejette un export invalide", () => {
    expect(() => migrateExportJson("{}")).toThrow();
    expect(() => migrateExportJson("pas du json")).toThrow();
  });
});

describe("migrateDatabaseFile", () => {
  it("importe un fichier .database historique", () => {
    const file: LegacyDatabaseFile = {
      __pp_db: true,
      __version: "3.0",
      __created: "2026-01-01T00:00:00.000Z",
      users: {
        nath: {
          code: "123456",
          createdAt: 1700000000000,
          players: [{ name: "Lea", pseudo: "lea" }],
          teams: [{ name: "Equipe A", players: ["Lea"] }],
          chaseHistory: [],
          speedHistory: [],
        },
      },
    };
    const db = migrateDatabaseFile(JSON.stringify(file));
    expect(db.__pp_db).toBe(true);
    expect(db.__version).toBe("3.0");
    expect(db.users.nath.code).toBe("123456");
    expect(db.users.nath.teams[0].playerIds).toEqual([db.users.nath.players[0].id]);
  });

  it("rejette un fichier sans marqueur __pp_db", () => {
    expect(() => migrateDatabaseFile(JSON.stringify({ users: {} }))).toThrow();
  });
});
