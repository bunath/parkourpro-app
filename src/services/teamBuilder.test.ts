import { describe, expect, it } from "vitest";
import {
  addPlayerToLeastFilled,
  addTeam,
  autoSplit,
  createTeamBuilder,
  getAvailablePlayers,
  importFromChaseHistory,
  importPlayers,
  importTeams,
  movePlayerOrder,
  removePlayerFromTeam,
  removeTeam,
  renameTeam,
} from "./teamBuilder";
import type { ChaseCompetition, Player, Team } from "../lib/types";

function players(): Player[] {
  return [
    { id: "p1", name: "Lea", pseudo: "lea" },
    { id: "p2", name: "Theo", pseudo: "theo" },
    { id: "p3", name: "Mia", pseudo: "mia" },
    { id: "p4", name: "Hugo", pseudo: "hugo" },
    { id: "p5", name: "Zoe", pseudo: "zoe" },
  ];
}

function teams(): Team[] {
  return [
    { id: "team-a", name: "Equipe A", playerIds: ["p1"] },
    { id: "team-b", name: "Equipe B", playerIds: [] },
  ];
}

describe("ajout et retrait", () => {
  it("ajoute un joueur disponible dans l'equipe la moins remplie", () => {
    const state = addPlayerToLeastFilled(createTeamBuilder(players(), teams()), "p2");
    expect(state.teams[1].playerIds).toEqual(["p2"]);
    expect(state.teams[0].playerIds).toEqual(["p1"]);
  });

  it("ne fait rien si le joueur est deja dans une equipe", () => {
    const state = createTeamBuilder(players(), teams());
    expect(addPlayerToLeastFilled(state, "p1")).toBe(state);
  });

  it("retire un joueur, qui revient dans les disponibles", () => {
    const state = removePlayerFromTeam(createTeamBuilder(players(), teams()), "p1");
    expect(state.teams[0].playerIds).toEqual([]);
    expect(getAvailablePlayers(state).map((player) => player.id)).toContain("p1");
  });

  it("liste les joueurs disponibles", () => {
    const state = createTeamBuilder(players(), teams());
    expect(getAvailablePlayers(state).map((player) => player.id)).toEqual(["p2", "p3", "p4", "p5"]);
  });
});

describe("renommage et equipes", () => {
  it("renomme une equipe en conservant l'ordre de passage", () => {
    const state = renameTeam(createTeamBuilder(players(), teams()), "team-a", "Les Rapides");
    expect(state.teams[0].name).toBe("Les Rapides");
    expect(state.teamOrders["team-a"]).toEqual(["p1"]);
  });

  it("ajoute et supprime une equipe", () => {
    let state = addTeam(createTeamBuilder(players(), teams()), "Equipe C");
    expect(state.teams).toHaveLength(3);
    expect(state.teamOrders[state.teams[2].id]).toEqual([]);
    state = removeTeam(state, "team-b");
    expect(state.teams).toHaveLength(2);
    expect(state.teamOrders["team-b"]).toBeUndefined();
  });
});

describe("ordre de passage", () => {
  it("monte et descend un joueur, sans sortir des bornes", () => {
    const initial = createTeamBuilder(players(), [
      { id: "team-a", name: "Equipe A", playerIds: ["p1", "p2", "p3"] },
    ]);
    const movedDown = movePlayerOrder(initial, "team-a", "p1", "down");
    expect(movedDown.teamOrders["team-a"]).toEqual(["p2", "p1", "p3"]);
    const movedUp = movePlayerOrder(movedDown, "team-a", "p1", "up");
    expect(movedUp.teamOrders["team-a"]).toEqual(["p1", "p2", "p3"]);
    // Aux bornes : aucun changement.
    expect(movePlayerOrder(initial, "team-a", "p1", "up")).toBe(initial);
    expect(movePlayerOrder(initial, "team-a", "p3", "down")).toBe(initial);
  });
});

describe("autoSplit", () => {
  it("repartit en round-robin sans ecraser les noms d'equipes", () => {
    const state = autoSplit(createTeamBuilder(players(), teams()), () => 0);
    expect(state.teams[0].name).toBe("Equipe A");
    expect(state.teams[1].name).toBe("Equipe B");
    const counts = state.teams.map((team) => team.playerIds.length);
    expect(counts).toEqual([3, 2]);
    const all = state.teams.flatMap((team) => team.playerIds).sort();
    expect(all).toEqual(["p1", "p2", "p3", "p4", "p5"]);
  });

  it("avec une seule equipe, melange simplement la liste", () => {
    const state = autoSplit(
      createTeamBuilder(players(), [
        { id: "solo", name: "Participants", playerIds: ["p1", "p2", "p3"] },
      ]),
      () => 0,
    );
    expect(state.teams[0].playerIds).toHaveLength(5);
    expect(state.teamOrders["solo"]).toEqual(state.teams[0].playerIds);
  });
});

describe("imports", () => {
  it("importe les joueurs enregistres dans les equipes les moins remplies", () => {
    const state = importPlayers(createTeamBuilder(players(), teams()));
    const counts = state.teams.map((team) => team.playerIds.length);
    expect(counts).toEqual([3, 2]);
    expect(getAvailablePlayers(state)).toEqual([]);
  });

  it("importe des equipes enregistrees", () => {
    const imported: Team[] = [
      { id: "t1", name: "Rouges", playerIds: ["p1", "p2"] },
      { id: "t2", name: "Bleus", playerIds: ["p3"] },
    ];
    const state = importTeams(createTeamBuilder(players(), teams()), imported);
    expect(state.teams).toEqual(imported);
    expect(state.teamOrders).toEqual({ t1: ["p1", "p2"], t2: ["p3"] });
  });

  it("importe depuis l'historique chase en preservant l'ordre des equipes", () => {
    const competition: ChaseCompetition = {
      id: "c1",
      type: "chase",
      name: "Chase 1",
      date: "28/12/2026",
      createdAt: 1,
      players: ["p1", "p2", "p3"],
      teams: [
        { id: "t1", name: "Rouges", playerIds: ["p2", "p1"] },
        { id: "t2", name: "Bleus", playerIds: ["p3"] },
      ],
      results: [],
      scores: { t1: 0, t2: 0 },
      winner: null,
      manches: 0,
      rules: "",
      owner: "nath",
    };
    const state = importFromChaseHistory(createTeamBuilder(players(), teams()), competition);
    expect(state.teams.map((team) => team.id)).toEqual(["t1", "t2"]);
    // L'ordre n'est pas reinitialise : l'ordre saisi est conserve.
    expect(state.teamOrders).toEqual({ t1: ["p2", "p1"], t2: ["p3"] });
  });
});
