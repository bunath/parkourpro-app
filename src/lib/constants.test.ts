import { describe, expect, it } from "vitest";
import {
  APP_URL,
  DEFAULT_PENALTY_SECONDS,
  DEFAULT_ROUND_SECONDS,
  RELEASES_API_URL,
  REPO_URL,
  SESSION_DURATION_DAYS,
} from "./constants";

describe("constantes", () => {
  it("utilise le depot bunath/parkourpro, pas nathbu92/parkourpro", () => {
    expect(RELEASES_API_URL).toBe("https://api.github.com/repos/bunath/parkourpro/releases/latest");
    expect(REPO_URL).toBe("https://github.com/bunath/parkourpro");
    expect(APP_URL).toBe("https://parkour.nathabu.fr");
  });

  it("conserve les valeurs par defaut historiques", () => {
    expect(SESSION_DURATION_DAYS).toBe(30);
    expect(DEFAULT_PENALTY_SECONDS).toBe(5);
    expect(DEFAULT_ROUND_SECONDS).toBe(30);
  });
});
