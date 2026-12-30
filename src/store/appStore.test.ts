import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalBackend, MemoryFileStore } from "../services/backend";
import { useAppStore } from "./appStore";

function stubLocalStorage(): Map<string, string> {
  const mem = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => mem.get(key) ?? null,
    setItem: (key: string, value: string) => void mem.set(key, value),
    removeItem: (key: string) => void mem.delete(key),
  });
  return mem;
}

describe("flux local automatique", () => {
  beforeEach(() => {
    stubLocalStorage();
    useAppStore.setState({
      view: "local-auth",
      user: null,
      backend: null,
      localBackend: null,
      localFilePath: null,
      localSavedAt: null,
      data: { players: [], teams: [], chaseHistory: [], speedHistory: [] },
      dataLoading: false,
      error: null,
      notice: null,
      chaseGame: null,
      speedGame: null,
      chasePrefill: null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("premier lancement : pas de base, creation de compte puis accueil direct", async () => {
    const store = useAppStore.getState();
    expect(await store.initLocal()).toBe(false);
    expect(useAppStore.getState().localFilePath).toBe("parkour-pro.database");
    await store.createLocalAccount("nath", "123456");
    const after = useAppStore.getState();
    expect(after.user?.username).toBe("nath");
    expect(after.view).toBe("home");
  });

  it("lancements suivants : base presente, connexion nom + code", async () => {
    const store = useAppStore.getState();
    await store.initLocal();
    await store.createLocalAccount("nath", "123456");
    store.logout();
    expect(useAppStore.getState().view).toBe("local-auth");
    expect(await useAppStore.getState().initLocal()).toBe(true);
    await useAppStore.getState().loginLocal("nath", "123456");
    expect(useAppStore.getState().view).toBe("home");
    await expect(useAppStore.getState().loginLocal("nath", "000000")).rejects.toThrow();
  });

  it("ajoute un compte dans la base existante", async () => {
    const store = useAppStore.getState();
    await store.initLocal();
    await store.createLocalAccount("nath", "123456");
    store.logout();
    await useAppStore.getState().initLocal();
    await useAppStore.getState().addLocalAccount("marie", "654321");
    expect(useAppStore.getState().view).toBe("home");
    expect(useAppStore.getState().user?.username).toBe("marie");
    useAppStore.getState().logout();
    await useAppStore.getState().initLocal();
    await useAppStore.getState().loginLocal("nath", "123456");
    expect(useAppStore.getState().view).toBe("home");
  });

  it("la suppression du compte renvoie vers la connexion", async () => {
    const store = useAppStore.getState();
    await store.initLocal();
    await store.createLocalAccount("nath", "123456");
    await useAppStore.getState().deleteAccount();
    const after = useAppStore.getState();
    expect(after.view).toBe("local-auth");
    expect(after.user).toBeNull();
  });

  it("l'import remplace la base courante et renvoie vers la connexion", async () => {
    const store = useAppStore.getState();
    await store.initLocal();
    await store.createLocalAccount("nath", "123456");
    const other = new LocalBackend(new MemoryFileStore(), "other.database");
    await other.createDatabase("marie", "654321");
    await useAppStore.getState().importLocalDatabase(other.serialize());
    const after = useAppStore.getState();
    expect(after.view).toBe("local-auth");
    expect(after.user).toBeNull();
    await useAppStore.getState().loginLocal("marie", "654321");
    expect(useAppStore.getState().view).toBe("home");
  });
});

describe("vue initiale", () => {
  it("au démarrage, l'application ouvre la connexion locale", async () => {
    vi.resetModules();
    const fresh = await import("./appStore");
    expect(fresh.useAppStore.getState().view).toBe("local-auth");
  });
});
