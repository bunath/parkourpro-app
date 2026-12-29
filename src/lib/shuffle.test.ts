import { describe, expect, it } from "vitest";
import { shuffle } from "./shuffle";

describe("shuffle", () => {
  it("retourne un nouveau tableau avec les memes elements", () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input);
    expect(result).not.toBe(input);
    expect([...result].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  it("est deterministe avec une fonction aleatoire injectee", () => {
    const input = ["a", "b", "c", "d"];
    const alwaysZero = (): number => 0;
    expect(shuffle(input, alwaysZero)).toEqual(["b", "c", "d", "a"]);
    expect(shuffle(input, alwaysZero)).toEqual(["b", "c", "d", "a"]);
  });

  it("gere les tableaux vides et a un element", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(["x"])).toEqual(["x"]);
  });
});
