import { describe, expect, it } from "vitest";
import {
  confirmSelection,
  createChaseGame,
  endChase,
  escape,
  getCurrentChatPlayerId,
  getCurrentSourisPlayerId,
  startManche,
  toChaseCompetition,
  touch,
  type ChaseSelection,
  type ChaseState,
} from "./chase";
import type { Team } from "../lib/types";

function makeTeams(): Team[] {
  return [
    { id: "team-a", name: "Equipe A", playerIds: ["a1", "a2"] },
    { id: "team-b", name: "Equipe B", playerIds: ["b1", "b2"] },
  ];
}

function startGame(rounds: number | null = null): ChaseState {
  return createChaseGame({
    name: "Chase test",
    teams: makeTeams(),
    durationSeconds: 30,
    rounds,
    firstChatTeamId: "team-a",
    rules: "Regles libres",
  });
}

function selection(chatPlayerId: string, sourisPlayerId: string): ChaseSelection {
  return {
    chatTeamId: "team-a",
    chatPlayerId,
    sourisTeamId: "team-b",
    sourisPlayerId,
  };
}

function playManche(
  state: ChaseState,
  sel: ChaseSelection,
  outcome: "touché" | "échappée",
  timeMs = 12000,
): ChaseState {
  const confirmed = confirmSelection(state, sel);
  const running = startManche(confirmed);
  return outcome === "échappée" ? escape(running, timeMs) : touch(running, timeMs);
}

describe("createChaseGame", () => {
  it("initialise le chat choisi a la main et la souris suivante", () => {
    const state = startGame();
    expect(state.chatTeamId).toBe("team-a");
    expect(state.sourisTeamId).toBe("team-b");
    expect(state.currentManche).toBe(1);
    expect(state.scores).toEqual({ "team-a": 0, "team-b": 0 });
    expect(state.sourisConsecutive).toEqual({ "team-a": 1, "team-b": 1 });
    expect(state.rules).toBe("Regles libres");
    // Ordre de passage = ordre de saisie, jamais melange.
    expect(state.teamOrders["team-a"]).toEqual(["a1", "a2"]);
  });

  it("refuse moins de deux equipes ou une equipe vide", () => {
    expect(() =>
      createChaseGame({ name: "x", teams: [makeTeams()[0]], firstChatTeamId: "team-a" }),
    ).toThrow();
    expect(() =>
      createChaseGame({
        name: "x",
        teams: [
          { id: "team-a", name: "A", playerIds: [] },
          { id: "team-b", name: "B", playerIds: ["b1"] },
        ],
        firstChatTeamId: "team-a",
      }),
    ).toThrow();
  });
});

describe("selection manuelle", () => {
  it("refuse de demarrer sans selection confirmee", () => {
    expect(() => startManche(startGame())).toThrow();
  });

  it("refuse chat et souris dans la meme equipe", () => {
    expect(() =>
      confirmSelection(startGame(), {
        chatTeamId: "team-a",
        chatPlayerId: "a1",
        sourisTeamId: "team-a",
        sourisPlayerId: "a2",
      }),
    ).toThrow();
  });

  it("refuse un joueur qui n'appartient pas a son equipe", () => {
    expect(() => confirmSelection(startGame(), selection("b1", "b1"))).toThrow();
  });

  it("cale les index sur les joueurs choisis", () => {
    const state = confirmSelection(startGame(), selection("a2", "b2"));
    expect(getCurrentChatPlayerId(state)).toBe("a2");
    expect(getCurrentSourisPlayerId(state)).toBe("b2");
    expect(state.selectionConfirmed).toBe(true);
  });
});

describe("echappee", () => {
  it("donne +1 a l'equipe souris et fait tourner le chat", () => {
    const state = playManche(startGame(), selection("a1", "b1"), "échappée");
    expect(state.scores["team-b"]).toBe(1);
    expect(state.scores["team-a"]).toBe(0);
    expect(getCurrentChatPlayerId(state)).toBe("a2");
    expect(getCurrentSourisPlayerId(state)).toBe("b1");
    expect(state.currentManche).toBe(2);
    expect(state.running).toBe(false);
    expect(state.selectionConfirmed).toBe(false);
    expect(state.results).toHaveLength(1);
    expect(state.results[0].outcome).toBe("échappée");
    expect(state.results[0].timeMs).toBe(12000);
  });

  it("fait tourner la souris apres 2 manches d'affilee", () => {
    let state = startGame();
    // Manche 1 : echappee, compteur souris passe a 2, souris reste b1.
    state = playManche(state, selection("a1", "b1"), "échappée");
    expect(state.sourisConsecutive["team-b"]).toBe(2);
    expect(getCurrentSourisPlayerId(state)).toBe("b1");
    // Manche 2 : echappee, compteur depasse 2, rotation vers b2, compteur a 1.
    state = playManche(state, selection("a2", "b1"), "échappée");
    expect(state.sourisConsecutive["team-b"]).toBe(1);
    expect(getCurrentSourisPlayerId(state)).toBe("b2");
    expect(state.scores["team-b"]).toBe(2);
  });

  it("refuse une issue sans manche en cours", () => {
    expect(() => escape(startGame(), 1000)).toThrow();
  });
});

describe("touchee", () => {
  it("ne marque aucun point, inverse les roles, l'ancien chat devient souris lui-meme", () => {
    const state = playManche(startGame(), selection("a1", "b1"), "touché");
    expect(state.scores).toEqual({ "team-a": 0, "team-b": 0 });
    // L'equipe souris devient chat. Son joueur courant se lit dans
    // chatPlayerIdx, inchange : b1 rejoue donc aussitot en chat. L'avancee
    // de la souris touchee est enregistree dans sourisPlayerIdx et ne
    // s'appliquera que la prochaine fois que l'equipe sera souris.
    expect(state.chatTeamId).toBe("team-b");
    expect(getCurrentChatPlayerId(state)).toBe("b1");
    // L'ancien chat devient souris lui-meme : a1 enchaine chat puis souris.
    expect(state.sourisTeamId).toBe("team-a");
    expect(getCurrentSourisPlayerId(state)).toBe("a1");
    expect(state.sourisConsecutive["team-a"]).toBe(1);
    expect(state.results[0].outcome).toBe("touché");
  });

  it("remet le compteur de la nouvelle souris a 1", () => {
    let state = startGame();
    state = playManche(state, selection("a1", "b1"), "échappée");
    expect(state.sourisConsecutive["team-b"]).toBe(2);
    // Touchee : B devient chat, A devient souris avec compteur a 1.
    state = playManche(
      state,
      { chatTeamId: "team-a", chatPlayerId: "a2", sourisTeamId: "team-b", sourisPlayerId: "b1" },
      "touché",
    );
    expect(state.sourisConsecutive["team-a"]).toBe(1);
  });
});

describe("fin de competition", () => {
  it("termine apres le nombre de manches configure", () => {
    let state = startGame(2);
    state = playManche(state, selection("a1", "b1"), "échappée");
    expect(state.finished).toBe(false);
    state = playManche(state, selection("a2", "b1"), "échappée");
    expect(state.finished).toBe(true);
    expect(state.winner).toBe("team-b");
    expect(state.currentManche).toBe(2);
  });

  it("ne termine jamais avec un nombre de manches illimite", () => {
    let state = startGame(null);
    for (let i = 0; i < 5; i++) {
      state = playManche(state, selection("a1", "b1"), "échappée");
    }
    expect(state.finished).toBe(false);
    expect(state.currentManche).toBe(6);
  });

  it("en cas d'egalite, la premiere equipe de l'ordre gagne (limite connue)", () => {
    let state = startGame(2);
    state = playManche(state, selection("a1", "b1"), "échappée");
    // Manche 2 : touchee, B devient chat, A souris, aucun point.
    state = playManche(
      state,
      { chatTeamId: "team-a", chatPlayerId: "a2", sourisTeamId: "team-b", sourisPlayerId: "b1" },
      "touché",
    );
    expect(state.finished).toBe(true);
    expect(state.scores).toEqual({ "team-a": 0, "team-b": 1 });
    expect(state.winner).toBe("team-b");
    // Egalite 1-1 obtenue autrement : fin anticipee apres une seule echappee
    // de chaque cote n'est pas possible ici, on verifie le tri a scores egaux
    // via endChase sur une partie sans point.
    const tied = endChase(startGame(10));
    expect(tied.winner).toBe("team-a");
  });

  it("endChase fige le vainqueur sur les scores en cours", () => {
    let state = startGame();
    state = playManche(state, selection("a1", "b1"), "échappée");
    const ended = endChase(state);
    expect(ended.finished).toBe(true);
    expect(ended.winner).toBe("team-b");
  });
});

describe("toChaseCompetition", () => {
  it("construit l'historique avec les manches jouees", () => {
    let state = startGame(1);
    state = playManche(state, selection("a1", "b1"), "échappée", 5000);
    const competition = toChaseCompetition(state, "nath");
    expect(competition.type).toBe("chase");
    expect(competition.manches).toBe(1);
    expect(competition.winner).toBe("team-b");
    expect(competition.scores).toEqual({ "team-a": 0, "team-b": 1 });
    expect(competition.results[0].timeMs).toBe(5000);
    expect(competition.owner).toBe("nath");
    expect(competition.rules).toBe("Regles libres");
  });
});
