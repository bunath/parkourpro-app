import { describe, expect, it, vi } from "vitest";
import {
  getDefaultDatabasePath,
  isTauriEnvironment,
  pickDatabaseFile,
  pickSaveDatabaseFile,
  TauriFileStore,
} from "./tauriFileStore";

function stubLocalStorage(): Map<string, string> {
  const mem = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => mem.get(key) ?? null,
    setItem: (key: string, value: string) => void mem.set(key, value),
    removeItem: (key: string) => void mem.delete(key),
  });
  return mem;
}

describe("chemin de la base par defaut", () => {
  it("hors Tauri, le nom par defaut est fixe", async () => {
    expect(isTauriEnvironment()).toBe(false);
    expect(await getDefaultDatabasePath()).toBe("parkour-pro.database");
  });

  it("hors Tauri, les dialogues renvoient null", async () => {
    expect(await pickDatabaseFile()).toBeNull();
    expect(await pickSaveDatabaseFile()).toBeNull();
  });
});

describe("TauriFileStore (repli web)", () => {
  it("ecrit, relit et verifie l'existence", async () => {
    stubLocalStorage();
    const store = new TauriFileStore();
    await store.writeText("parkour-pro.database", "contenu");
    expect(await store.readText("parkour-pro.database")).toBe("contenu");
    expect(await store.exists("parkour-pro.database")).toBe(true);
    expect(await store.readText("absent.database")).toBeNull();
    expect(await store.exists("absent.database")).toBe(false);
    vi.unstubAllGlobals();
  });
});
