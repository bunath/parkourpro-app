import { describe, expect, it } from "vitest";
import { emptyWorkspace, formatTime, mergeWorkspace, normalizeWorkspace, parseCSV } from "./domain";

describe("Données de compétition", () => {
  it("affiche les centièmes", () => {
    expect(formatTime(83459)).toBe("01:23.45");
    expect(formatTime(-1)).toBe("00:00.00");
  });
  it("lit les CSV avec séparateurs et guillemets", () => {
    expect(parseCSV('\uFEFFnom;pseudo\r\n"Anne; Marie";"A ""M"""\r\n')).toEqual([["nom","pseudo"],["Anne; Marie",'A "M"']]);
    expect(parseCSV('nom,pseudo\n"Jean\nPaul",JP')).toEqual([["nom","pseudo"],["Jean\nPaul","JP"]]);
    expect(() => parseCSV('"incomplet')).toThrow();
  });
  it("convertit les anciens résultats Speedrun", () => {
    const data = normalizeWorkspace({ players: [], teams: [], chaseHistory: [], speedHistory: [
      { id: 1, name: "Course", results: [{ player: "A", rawTime: 10000, totalTime: 15000, faults: 1 }] }
    ] });
    expect(data.speedHistory[0].results[0]).toMatchObject({ rawMs: 10000, totalMs: 15000, penaltyMs: 5000, faults: 1 });
  });
  it("fusionne les identifiants sans perdre les autres éléments", () => {
    const base = { ...emptyWorkspace(), players: [{ id: 1, name: "A", pseudo: "" }, { id: 2, name: "B", pseudo: "" }] };
    const incoming = { ...emptyWorkspace(), players: [{ id: "1", name: "Anne", pseudo: "" }] };
    expect(mergeWorkspace(base, incoming).players.map(p => p.name)).toEqual(["Anne","B"]);
    expect(() => normalizeWorkspace({ invalid: true })).toThrow();
  });
});

