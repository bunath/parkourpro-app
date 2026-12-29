import { describe, expect, it } from "vitest";
import {
  DEFAULT_PENALTY_SECONDS,
  DEFAULT_ROUND_SECONDS,
  RELEASES_API_URL,
  REPO_URL,
} from "./constants";

describe("constantes", () => {
  it("utilise le depot bunath/parkourpro-app", () => {
    expect(RELEASES_API_URL).toBe(
      "https://api.github.com/repos/bunath/parkourpro-app/releases/latest",
    );
    expect(REPO_URL).toBe("https://github.com/bunath/parkourpro-app");
  });

  it("conserve les valeurs par defaut", () => {
    expect(DEFAULT_PENALTY_SECONDS).toBe(5);
    expect(DEFAULT_ROUND_SECONDS).toBe(30);
  });
});
