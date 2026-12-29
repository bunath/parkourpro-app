import { describe, expect, it } from "vitest";
import {
  addFault,
  buildTeamRunOrder,
  computeRunResult,
  createSpeedGame,
  decrementFault,
  editRunRawMs,
  getCurrentPlayerId,
  sortSpeedResults,
  toSpeedCompetition,
  validateRun,
  type SpeedState,
} from "./speed";
import type { Team } from "../lib/types";

function makeTeams(): Team[] {
  return [
    { id: "team-a", name: "Equipe A", playerIds: ["a1", "a2", "a3"] },
    { id: "team-b", name: "Equipe B", playerIds: ["b1", "b2"] },
  ];
}

describe("buildTeamRunOrder", () => {
  it("intercale les ordres par equipe", () => {
    const teams = makeTeams();
    expect(
      buildTeamRunOrder(teams, { "team-a": ["a1", "a2", "a3"], "team-b": ["b1", "b2"] }),
    ).toEqual(["a1", "b1", "a2", "b2", "a3"]);
  });
});

describe("createSpeedGame", () => {
  it("en solo, l'ordre defini en config est celui utilise, sans nouveau melange", () => {
    const state = createSpeedGame({
      name: "Solo",
      teams: [{ id: "solo", name: "Participants", playerIds: ["x", "y", "z"] }],
      mode: "solo",
      teamOrders: { solo: ["x", "y", "z"] },
      soloOrder: ["z", "x", "y"],
    });
    expect(state.runOrder).toEqual(["z", "x", "y"]);
  });

  it("en equipe, l'ordre est l'intercalage des ordres par equipe", () => {
    const state = createSpeedGame({
      name: "Equipes",
      teams: makeTeams(),
      mode: "equipe",
      teamOrders: { "team-a": ["a1", "a2", "a3"], "team-b": ["b1", "b2"] },
    });
    expect(state.runOrder).toEqual(["a1", "b1", "a2", "b2", "a3"]);
  });
});

describe("fautes", () => {
  function startGame(): SpeedState {
    return createSpeedGame({
      name: "Solo",
      teams: [{ id: "solo", name: "Participants", playerIds: ["x", "y"] }],
      mode: "solo",
      teamOrders: { solo: ["x", "y"] },
      soloOrder: ["x", "y"],
    });
  }

  it("incremente puis decremente avec un plancher a zero", () => {
    let state = startGame();
    state = addFault(state);
    state = addFault(state);
    expect(state.faults).toBe(2);
    state = decrementFault(state);
    expect(state.faults).toBe(1);
    state = decrementFault(state);
    state = decrementFault(state);
    expect(state.faults).toBe(0);
  });

  it("refuse les fautes apres la fin de la course", () => {
    let state = startGame();
    state = validateRun(state, 10000);
    state = validateRun(state, 10000);
    expect(state.finished).toBe(true);
    expect(() => addFault(state)).toThrow();
    expect(() => decrementFault(state)).toThrow();
  });
});

describe("validateRun", () => {
  function startGame(): SpeedState {
    return createSpeedGame({
      name: "Solo",
      teams: [{ id: "solo", name: "Participants", playerIds: ["x", "y"] }],
      mode: "solo",
      penaltySeconds: 5,
      teamOrders: { solo: ["x", "y"] },
      soloOrder: ["x", "y"],
    });
  }

  it("calcule penalite et total, puis passe au joueur suivant", () => {
    let state = startGame();
    state = addFault(state);
    state = addFault(state);
    expect(getCurrentPlayerId(state)).toBe("x");
    state = validateRun(state, 30000);
    expect(state.results[0]).toEqual({
      player: "x",
      team: "solo",
      rawMs: 30000,
      faults: 2,
      penaltyMs: 10000,
      totalMs: 40000,
    });
    expect(state.faults).toBe(0);
    expect(getCurrentPlayerId(state)).toBe("y");
    expect(state.finished).toBe(false);
  });

  it("termine la course et designe le meilleur temps total vainqueur", () => {
    let state = startGame();
    state = validateRun(state, 40000);
    state = addFault(state);
    state = validateRun(state, 30000);
    // y : 30000 + 5000 = 35000, meilleur que les 40000 de x.
    expect(state.finished).toBe(true);
    expect(state.winner).toBe("y");
  });
});

describe("computeRunResult et sortSpeedResults", () => {
  it("calcule penalite et total", () => {
    expect(computeRunResult("x", null, 20000, 3, 5)).toEqual({
      player: "x",
      team: null,
      rawMs: 20000,
      faults: 3,
      penaltyMs: 15000,
      totalMs: 35000,
    });
  });

  it("trie par temps total croissant", () => {
    const results = [
      computeRunResult("a", null, 40000, 0, 5),
      computeRunResult("b", null, 30000, 1, 5),
      computeRunResult("c", null, 20000, 0, 5),
    ];
    expect(sortSpeedResults(results).map((result) => result.player)).toEqual(["c", "b", "a"]);
  });
});

describe("editRunRawMs", () => {
  it("modifie le temps brut et recalcule penalite et total", () => {
    const results = [computeRunResult("x", null, 30000, 2, 5)];
    const updated = editRunRawMs(results, 0, "01:02.500");
    expect(updated).not.toBeNull();
    expect(updated?.[0]).toEqual({
      player: "x",
      team: null,
      rawMs: 62500,
      faults: 2,
      penaltyMs: 10000,
      totalMs: 72500,
    });
  });

  it("accepte le format ss.ms", () => {
    const results = [computeRunResult("x", null, 30000, 0, 5)];
    expect(editRunRawMs(results, 0, "12.5")?.[0].rawMs).toBe(12500);
  });

  it("retourne null pour un texte invalide ou un index hors limites", () => {
    const results = [computeRunResult("x", null, 30000, 0, 5)];
    expect(editRunRawMs(results, 0, "abc")).toBeNull();
    expect(editRunRawMs(results, 5, "10.0")).toBeNull();
  });
});

describe("toSpeedCompetition", () => {
  it("construit l'historique avec les resultats tries", () => {
    let state = createSpeedGame({
      name: "Course",
      teams: [{ id: "solo", name: "Participants", playerIds: ["x", "y"] }],
      mode: "solo",
      penaltySeconds: 5,
      teamOrders: { solo: ["x", "y"] },
      soloOrder: ["x", "y"],
    });
    state = validateRun(state, 40000);
    state = validateRun(state, 30000);
    const competition = toSpeedCompetition(state, "nath");
    expect(competition.type).toBe("speed");
    expect(competition.winner).toBe("y");
    expect(competition.results[0].player).toBe("y");
    expect(competition.owner).toBe("nath");
  });
});
