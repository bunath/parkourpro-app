import { afterEach, describe, expect, it, vi } from "vitest";
import { REPO_URL } from "../lib/constants";
import { RELEASE_PAGE_URL, isNewerVersion, loadLatestRelease } from "./updateCheck";

function releasePayload(tag: string, assets: { name: string; browser_download_url: string }[]) {
  return {
    ok: true,
    json: async () => ({ tag_name: tag, assets }),
  };
}

describe("vérification des mises à jour", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renvoie le tag et les liens .exe et .zip de la dernière release", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        releasePayload("v0.2.0", [
          { name: "ParkourPro_0.2.0_x64-setup.exe", browser_download_url: "https://dl/exe" },
          { name: "ParkourPro_0.2.0_x64-setup.zip", browser_download_url: "https://dl/zip" },
        ]),
      ),
    );
    expect(await loadLatestRelease()).toEqual({
      tag: "v0.2.0",
      exeUrl: "https://dl/exe",
      zipUrl: "https://dl/zip",
    });
  });

  it("renvoie null quand la réponse n'est pas ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({}) })),
    );
    expect(await loadLatestRelease()).toBeNull();
  });

  it("renvoie null quand le fetch échoue", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("réseau indisponible");
      }),
    );
    expect(await loadLatestRelease()).toBeNull();
  });

  it("renvoie des liens nuls quand aucun asset ne correspond", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        releasePayload("v0.2.0", [{ name: "notes.txt", browser_download_url: "https://dl/notes" }]),
      ),
    );
    expect(await loadLatestRelease()).toEqual({ tag: "v0.2.0", exeUrl: null, zipUrl: null });
  });

  it("compare les versions avec ou sans v initial", () => {
    expect(isNewerVersion("v0.2.0", "0.1.0")).toBe(true);
    expect(isNewerVersion("v0.1.1", "0.1.0")).toBe(true);
    expect(isNewerVersion("v0.1.0", "0.1.0")).toBe(false);
    expect(isNewerVersion("0.1.0", "0.1.0")).toBe(false);
    expect(isNewerVersion("v0.1.0", "0.2.0")).toBe(false);
  });

  it("pointe vers la page des releases du dépôt", () => {
    expect(RELEASE_PAGE_URL).toBe(`${REPO_URL}/releases/latest`);
  });
});
