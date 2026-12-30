import { describe, expect, it } from "vitest";
import { advanceChase, completeChaseRound, initialChase, speedOrder } from "./logic";
import type { Setup } from "./types";
const setup: Setup = { type: "chase", name: "Test", solo: false, groups: [
  { name: "A", players: ["A1","A2"] }, { name: "B", players: ["B1","B2"] }
], duration: 30, rounds: 2, firstChat: 0, rules: "", penalty: 5, order: "manual" };
describe("Chase Tag", () => {
  it("attribue un point à la souris lors d’une échappée et change le chat", () => {
    const initial = { ...initialChase(setup), phase: "running" as const, deadline: 31000 };
    const next = completeChaseRound(initial, setup, "escaped", 31000);
    expect(next.scores).toEqual([0,1]);
    expect(next.indexes).toEqual([1,0]);
    expect(next.results[0]).toMatchObject({ chat: "A1", souris: "B1", outcome: "échappée", timeTagged: 30000 });
    expect(next.deadline).toBe(56000);
    expect(advanceChase(next, setup)?.round).toBe(2);
  });
  it("inverse les rôles après un tag et prépare la mort subite en cas d’égalité", () => {
    const initial = { ...initialChase(setup), phase: "running" as const, deadline: 31000 };
    const next = completeChaseRound(initial, setup, "tagged", 6000);
    expect([next.chat,next.souris]).toEqual([1,0]);
    expect(next.indexes).toEqual([0,1]);
    expect(next.results[0].timeTagged).toBe(5000);
    expect(advanceChase({ ...next, round: 2 }, setup)?.sudden).toBe(true);
    expect(advanceChase({ ...next, sudden: true, last: "Échappée" }, setup)).toBeNull();
  });
  it("intercale les passages Speedrun", () => {
    expect(speedOrder(setup).map(x => x.player)).toEqual(["A1","B1","A2","B2"]);
    expect(speedOrder({ ...setup, solo: true })[0].team).toBeNull();
  });
});

