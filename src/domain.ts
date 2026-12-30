export type Id = string | number;
export interface Player { id: Id; name: string; pseudo: string; photo?: string | null }
export interface Team { id: Id; name: string; players: string[] }
export interface ChaseResult { manche: number; chat: string; chatTeam?: string; souris: string; sourisTeam?: string; outcome: string; timeTagged?: number }
export interface SpeedResult { player: string; team?: string | null; rawMs: number; faults: number; penaltyMs: number; totalMs: number }
export interface Competition {
  id: Id; type: "chase" | "speed"; name: string; date: string; players: string[];
  teams: Team[]; results: (ChaseResult | SpeedResult)[]; winner: string;
  scores?: Record<string, number>; manches?: number; rules?: string
}
export interface Workspace { players: Player[]; teams: Team[]; chaseHistory: Competition[]; speedHistory: Competition[] }
export const emptyWorkspace = (): Workspace => ({ players: [], teams: [], chaseHistory: [], speedHistory: [] });
export const uid = () => crypto.randomUUID();
export const formatTime = (ms: number) => {
  const n = Math.max(0, Math.floor(ms));
  return String(Math.floor(n / 60000)).padStart(2, "0") + ":" + String(Math.floor(n / 1000) % 60).padStart(2, "0") + "." + String(Math.floor(n % 1000 / 10)).padStart(2, "0");
};
export const shuffle = <T,>(input: T[]): T[] => {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function normalizeWorkspace(raw: unknown): Workspace {
  if (!raw || typeof raw !== "object") throw new Error("Sauvegarde JSON invalide");
  const v = raw as Record<string, unknown>;
  if (!["players", "teams", "chaseHistory", "speedHistory"].some(k => Array.isArray(v[k]))) throw new Error("Format de sauvegarde inconnu");
  const array = (key: string) => Array.isArray(v[key]) ? v[key] as Record<string, unknown>[] : [];
  const players = array("players").filter(p => p && typeof p.name === "string").map(p => ({
    id: typeof p.id === "string" || typeof p.id === "number" ? p.id : uid(),
    name: String(p.name), pseudo: String(p.pseudo ?? ""), photo: typeof p.photo === "string" ? p.photo : null
  }));
  const teams = array("teams").filter(t => t && typeof t.name === "string").map(t => ({
    id: typeof t.id === "string" || typeof t.id === "number" ? t.id : uid(),
    name: String(t.name), players: Array.isArray(t.players) ? t.players.map(String) : []
  }));
  const history = (key: string, type: "chase" | "speed"): Competition[] => array(key).filter(c => c && typeof c.name === "string").map(c => ({
    ...c, id: typeof c.id === "string" || typeof c.id === "number" ? c.id : uid(),
    type, name: String(c.name), date: String(c.date ?? ""), winner: String(c.winner ?? "—"),
    players: Array.isArray(c.players) ? c.players.map(String) : [],
    teams: Array.isArray(c.teams) ? c.teams : [],
    results: Array.isArray(c.results) ? c.results.map((r: Record<string, unknown>) => {
      if (type !== "speed") return r;
      const rawMs = Number(r.rawMs ?? r.rawTime ?? 0);
      const totalMs = Number(r.totalMs ?? r.totalTime ?? rawMs);
      return { ...r, rawMs, totalMs, faults: Number(r.faults ?? 0), penaltyMs: Number(r.penaltyMs ?? totalMs - rawMs) };
    }) : []
  } as unknown as Competition));
  return { players, teams, chaseHistory: history("chaseHistory", "chase"), speedHistory: history("speedHistory", "speed") };
}
export function mergeWorkspace(base: Workspace, incoming: Workspace): Workspace {
  const merge = <T extends { id: Id },>(a: T[], b: T[]) => {
    const map = new Map(a.map(x => [String(x.id), x]));
    b.forEach(x => map.set(String(x.id), x));
    return [...map.values()];
  };
  return { players: merge(base.players, incoming.players), teams: merge(base.teams, incoming.teams),
    chaseHistory: merge(base.chaseHistory, incoming.chaseHistory), speedHistory: merge(base.speedHistory, incoming.speedHistory) };
}
export function parseCSV(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split(/\r?\n/, 1)[0];
  const delimiter = first.includes(";") ? ";" : ",";
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (c === '"') {
      if (quoted && clean[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
    } else if (!quoted && c === delimiter) { row.push(cell.trim()); cell = ""; }
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("Guillemets CSV non fermés");
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
export interface LiveTeam { name: string; score: number; role?: "chat" | "souris"; player?: string; next?: string }
export interface LiveScore {
  type: "chase" | "speed"; name: string; ended?: boolean; winner?: string;
  teams?: LiveTeam[]; round?: number; rounds?: number | null; phase?: string;
  timerMs: number; targetEpoch?: number | null; startEpoch?: number | null; running: boolean;
  player?: string; team?: string; current?: number; total?: number; faults?: number; results?: SpeedResult[]
}

