import { describe, expect, it } from "vitest";
import { formatDurationMs, formatTime, parseDurationMs } from "./format";

describe("formatDurationMs", () => {
  it("formate zero", () => {
    expect(formatDurationMs(0)).toBe("00:00.00");
  });

  it("formate une duree avec minutes, secondes et centiemes", () => {
    expect(formatDurationMs(75430)).toBe("01:15.43");
  });

  it("tronque les millisecondes au centieme", () => {
    expect(formatDurationMs(59999)).toBe("00:59.99");
  });

  it("ramene une valeur negative a zero", () => {
    expect(formatDurationMs(-500)).toBe("00:00.00");
  });
});

describe("formatTime", () => {
  it("formate des secondes au format mm:ss", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(75)).toBe("01:15");
    expect(formatTime(600)).toBe("10:00");
  });

  it("ramene une valeur negative a zero", () => {
    expect(formatTime(-30)).toBe("00:00");
  });
});

describe("parseDurationMs", () => {
  it("parse mm:ss.ms", () => {
    expect(parseDurationMs("01:02.500")).toBe(62500);
    expect(parseDurationMs("00:45.123")).toBe(45123);
  });

  it("parse mm:ss sans millisecondes", () => {
    expect(parseDurationMs("01:30")).toBe(90000);
  });

  it("parse ss.ms", () => {
    expect(parseDurationMs("12.5")).toBe(12500);
    expect(parseDurationMs("45")).toBe(45000);
  });

  it("retourne null pour un texte invalide", () => {
    expect(parseDurationMs("")).toBeNull();
    expect(parseDurationMs("abc")).toBeNull();
    expect(parseDurationMs("01:02:03")).toBeNull();
    expect(parseDurationMs("01:xx")).toBeNull();
    expect(parseDurationMs("12.3456")).toBeNull();
  });
});
