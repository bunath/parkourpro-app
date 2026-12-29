import { describe, expect, it } from "vitest";
import { isValidAccessCode, isValidName, validatePlayerInput } from "./validation";

describe("isValidAccessCode", () => {
  it("accepte exactement 6 chiffres", () => {
    expect(isValidAccessCode("123456")).toBe(true);
    expect(isValidAccessCode("000000")).toBe(true);
  });

  it("refuse les autres formats", () => {
    expect(isValidAccessCode("12345")).toBe(false);
    expect(isValidAccessCode("1234567")).toBe(false);
    expect(isValidAccessCode("12345a")).toBe(false);
    expect(isValidAccessCode("")).toBe(false);
    expect(isValidAccessCode(" 123456")).toBe(false);
  });
});

describe("isValidName", () => {
  it("accepte un nom non vide", () => {
    expect(isValidName("Nathanael")).toBe(true);
  });

  it("refuse un nom vide ou que des espaces", () => {
    expect(isValidName("")).toBe(false);
    expect(isValidName("   ")).toBe(false);
  });
});

describe("validatePlayerInput", () => {
  it("retourne une liste vide pour une saisie valide", () => {
    expect(validatePlayerInput({ name: "Lea", pseudo: "lea" })).toEqual([]);
  });

  it("signale un nom manquant", () => {
    expect(validatePlayerInput({ name: "  ", pseudo: "lea" })).toHaveLength(1);
  });
});
