import { invoke, isTauri } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { openUrl, openPath } from "@tauri-apps/plugin-opener";
import { emptyWorkspace, normalizeWorkspace, type LiveScore, type Workspace } from "./domain";

export const desktop = isTauri();
type Profile = { code: string; workspace: Workspace };
const key = "parkourpro.preview.profiles";
const profiles = (): Record<string, Profile> => JSON.parse(localStorage.getItem(key) || "{}");
const store = (p: Record<string, Profile>) => localStorage.setItem(key, JSON.stringify(p));
export const api = {
  async profiles(): Promise<string[]> {
    return desktop ? invoke("list_profiles") : Object.keys(profiles());
  },
  async register(username: string, code: string): Promise<void> {
    if (desktop) return invoke("register_profile", { username, code });
    const p = profiles();
    if (p[username]) throw new Error("Ce nom de profil existe déjà");
    if (!username.trim() || !/^\d{6}$/.test(code)) throw new Error("Nom ou code invalide");
    p[username] = { code, workspace: emptyWorkspace() }; store(p);
  },
  async login(username: string, code: string): Promise<void> {
    if (desktop) return invoke("login_profile", { username, code });
    if (profiles()[username]?.code !== code) throw new Error("Nom ou code incorrect");
  },
  async load(username: string): Promise<Workspace> {
    const data = desktop ? await invoke("load_workspace", { username }) : profiles()[username]?.workspace;
    return normalizeWorkspace(data);
  },
  async save(username: string, workspace: Workspace): Promise<void> {
    if (desktop) return invoke("save_workspace", { username, workspace });
    const p = profiles(); if (!p[username]) throw new Error("Profil introuvable");
    p[username].workspace = workspace; store(p);
  },
  async changeCode(username: string, oldCode: string, newCode: string): Promise<void> {
    if (desktop) return invoke("change_code", { username, oldCode, newCode });
    const p = profiles(); if (p[username]?.code !== oldCode) throw new Error("Code actuel incorrect");
    if (!/^\d{6}$/.test(newCode)) throw new Error("Code invalide");
    p[username].code = newCode; store(p);
  },
  async deleteProfile(username: string, code: string): Promise<void> {
    if (desktop) return invoke("delete_profile", { username, code });
    const p = profiles(); if (p[username]?.code !== code) throw new Error("Code incorrect");
    delete p[username]; store(p);
  },
  async export(username: string, workspace: Workspace): Promise<boolean> {
    if (desktop) return invoke("write_backup", { username, workspace: { ...workspace, exportDate: new Date().toISOString() } });
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...workspace, user: username, exportDate: new Date().toISOString() }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "parkour-pro-" + username + ".json"; a.click(); URL.revokeObjectURL(url); return true;
  },
  async importNative(): Promise<unknown> { return invoke("read_backup"); },
  async openFolder(): Promise<void> {
    if (!desktop) throw new Error("Disponible dans l’application de bureau");
    const path = await invoke<string>("database_path");
    await openPath(path.replace(/[\\/][^\\/]+$/, ""));
  },
  async openUrl(url: string): Promise<void> { if (desktop) await openUrl(url); else window.open(url, "_blank", "noopener,noreferrer"); },
  async openScores(): Promise<void> {
    if (desktop) return invoke("open_scores");
    window.open("?scores=1", "parkourpro-scores", "width=1000,height=680");
  },
  async publish(scores: LiveScore | null): Promise<void> {
    if (desktop) await invoke("publish_scores", { scores });
    else localStorage.setItem("parkourpro.live", JSON.stringify(scores));
  },
  async getScores(): Promise<LiveScore | null> {
    return desktop ? invoke("get_scores") : JSON.parse(localStorage.getItem("parkourpro.live") || "null");
  },
  async watchScores(callback: (scores: LiveScore | null) => void): Promise<() => void> {
    if (desktop) return listen<LiveScore | null>("live-scores", e => callback(e.payload));
    const onStorage = (e: StorageEvent) => { if (e.key === "parkourpro.live") callback(JSON.parse(e.newValue || "null")); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }
};
export async function checkUpdate(): Promise<{ latest: string; url: string; available: boolean }> {
  const response = await fetch("https://api.github.com/repos/bunath/parkourpro-app/releases/latest", { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Impossible de vérifier les mises à jour");
  const data = await response.json() as { tag_name: string; html_url: string };
  const latest = data.tag_name.replace(/^v/, "");
  const a = latest.split(".").map(Number), b = [4, 0, 0];
  const available = a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])));
  return { latest, url: data.html_url, available };
}

