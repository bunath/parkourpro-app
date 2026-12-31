import { useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check, Maximize, Monitor, Pause, Play, Square, Timer, Trophy, AlertTriangle } from "lucide-react";
import { api, desktop } from "../api";
import { formatTime, uid, type Competition, type LiveScore, type SpeedResult } from "../domain";
import { Modal, PageHeader } from "../components/UI";
import type { Finish, Setup } from "./types";
import { advanceChase, completeChaseRound, initialChase, speedOrder } from "./logic";

export function Clock({ ms, running = false, targetEpoch, startEpoch }: { ms: number; running?: boolean; targetEpoch?: number | null; startEpoch?: number | null }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 25);
    return () => clearInterval(timer);
  }, [running]);
  const value = running && targetEpoch ? Math.max(0, targetEpoch - now) : running && startEpoch ? Math.max(0, now - startEpoch) : ms;
  return <div className="clock" aria-label="Chronomètre">{formatTime(value)}</div>;
}
export function ArenaTools() {
  const [scoresError, setScoresError] = useState("");
  const openScores = async () => {
    setScoresError("");
    try { await api.openScores(); }
    catch (e) { setScoresError("Impossible d’ouvrir l’écran des scores. " + String(e)); }
  };
  const full = async () => {
    if (desktop) { const win = getCurrentWindow(); await win.setFullscreen(!(await win.isFullscreen())); }
    else if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen();
  };
  return <div className="heading-actions"><button className="btn secondary" onClick={() => void full()} title="Plein écran"><Maximize size={17}/> Plein écran</button>
    <button className="btn secondary" onClick={() => void openScores()}><Monitor size={17}/> Écran des scores</button>
    {scoresError && <span className="error" role="alert">{scoresError}</span>}</div>;
}
export function ChaseArena({ setup: s, onFinish, confirm }: { setup: Setup; onFinish: Finish; confirm: (t: string, m: string, f: () => void) => void }) {
  const [state, setState] = useState(() => initialChase(s));
  const finish = (current = state) => {
    const scores = Object.fromEntries(s.groups.map((g, i) => [g.name, current.scores[i]]));
    const max = Math.max(...current.scores);
    const winner = s.groups.filter((_, i) => current.scores[i] === max).map(g => g.name).join(" / ");
    const competition: Competition = { id: uid(), type: "chase", name: s.name, date: new Date().toLocaleDateString("fr-FR"),
      players: s.groups.flatMap(g => g.players), teams: s.groups.map(g => ({ ...g, id: uid() })), results: current.results,
      scores, winner, manches: current.results.length, rules: s.rules };
    void api.publish({ type: "chase", name: s.name, ended: true, winner, teams: s.groups.map((g, i) => ({ name: g.name, score: current.scores[i] })), timerMs: 0, running: false });
    onFinish(competition);
  };
  const endRound = (outcome: "escaped" | "tagged") => {
    setState(completeChaseRound(state, s, outcome, Date.now()));
  };
  const nextRound = () => {
    const next = advanceChase(state, s);
    if (next === null) finish(); else setState(next);
  };
  useEffect(() => {
    if (!state.deadline) return;
    const id = window.setTimeout(() => state.phase === "running" ? endRound("escaped") : nextRound(), Math.max(0, state.deadline - Date.now()));
    return () => clearTimeout(id);
  });
  const live = useMemo<LiveScore>(() => ({
    type: "chase", name: s.name, round: state.round, rounds: s.rounds, phase: state.sudden ? "Mort subite" : state.phase === "rest" ? "Repos" : undefined,
    timerMs: state.phase === "rest" ? 25000 : s.duration * 1000, targetEpoch: state.deadline, running: state.phase !== "ready",
    teams: s.groups.map((g, i) => ({ name: g.name, score: state.scores[i],
      role: i === state.chat ? "chat" : i === state.souris ? "souris" : undefined,
      player: i === state.chat || i === state.souris ? g.players[state.indexes[i]] : undefined,
      next: g.players[(state.indexes[i] + 1) % g.players.length] }))
  }), [s, state]);
  useEffect(() => { void api.publish(live); }, [live]);
  return <>
    <PageHeader eyebrow="Arène · Chase Tag" title={s.name} description={state.sudden ? "Mort subite" : "Manche " + state.round + " / " + (s.rounds || "∞")} actions={<ArenaTools/>}/>
    <div className="arena-teams">{live.teams?.map((t, i) => <div key={i} className={"arena-team color-" + i % 4}>
      <div className="role-label">{t.role === "chat" ? "Chat" : t.role === "souris" ? "Souris" : "En attente"}</div><h2>{t.name}</h2><strong>{t.player || "—"}</strong><div className="team-score">{t.score}</div><small>Suivant · {t.next}</small>
    </div>)}</div>
    <div className="panel arena-control">
      <div className="eyebrow">{state.phase === "rest" ? "Repos" : state.sudden ? "Mort subite" : "Chronomètre"}</div>
      <Clock ms={state.phase === "rest" ? 25000 : s.duration * 1000} running={state.phase !== "ready"} targetEpoch={state.deadline}/>
      {state.phase === "rest" && <p className="muted">{state.last} · Préparation de la prochaine manche</p>}
      <div className="center-actions">
        {state.phase === "ready" && <button className="btn primary" onClick={() => setState({ ...state, phase: "running", deadline: Date.now() + s.duration * 1000 })}><Play size={17}/> Démarrer</button>}
        {state.phase === "running" && <button className="btn primary" onClick={() => endRound("tagged")}><Check size={17}/> Taggé !</button>}
        {state.phase === "rest" && <button className="btn secondary" onClick={nextRound}>Passer le repos</button>}
        <button className="btn danger-outline" onClick={() => confirm("Terminer la compétition ?", "Les manches terminées seront enregistrées.", () => finish())}><Square size={16}/> Terminer</button>
      </div>
    </div>
    {s.rules && <div className="panel"><h2>Règles du parcours</h2><p className="muted prewrap">{s.rules}</p></div>}
    {state.results.length > 0 && <div className="panel"><h2>Manches</h2>{state.results.slice().reverse().map(r => <div className="result-line" key={r.manche}><span>M{r.manche} · {r.chat} / {r.souris}</span><strong>{r.outcome}</strong></div>)}</div>}
  </>;
}

export function SpeedArena({ setup: s, onFinish, confirm }: { setup: Setup; onFinish: Finish; confirm: (t: string, m: string, f: () => void) => void }) {
  const order = useMemo(() => speedOrder(s), [s]);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [faults, setFaults] = useState(0);
  const [results, setResults] = useState<SpeedResult[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [editTime, setEditTime] = useState("");
  const [editError, setEditError] = useState("");
  const running = start !== null;
  const entry = order[index];
  const finish = () => {
    if (!results.length) { void api.publish(null); onFinish({ id: uid(), type: "speed", name: s.name, date: new Date().toLocaleDateString("fr-FR"), players: order.map(o => o.player), teams: [], results: [], winner: "—" }); return; }
    const winner = [...results].sort((a,b) => a.totalMs - b.totalMs)[0].player;
    const comp: Competition = { id: uid(), type: "speed", name: s.name, date: new Date().toLocaleDateString("fr-FR"),
      players: order.map(o => o.player), teams: s.groups.map(g => ({ ...g, id: uid() })), results, winner };
    void api.publish({ type: "speed", name: s.name, ended: true, winner, results, timerMs: 0, running: false }); onFinish(comp);
  };
  const toggle = () => {
    if (running) { setElapsed(Date.now() - start); setStart(null); }
    else setStart(Date.now() - elapsed);
  };
  const validate = () => {
    if (!entry || (!running && elapsed === 0)) return;
    const rawMs = running ? Date.now() - start : elapsed;
    const penaltyMs = faults * s.penalty * 1000;
    setResults([...results, { ...entry, rawMs, faults, penaltyMs, totalMs: rawMs + penaltyMs }]);
    setIndex(index + 1); setElapsed(0); setStart(null); setFaults(0);
  };
  const live = useMemo<LiveScore>(() => ({ type: "speed", name: s.name, player: entry?.player, team: entry?.team || undefined,
    current: index + 1, total: order.length, faults, timerMs: elapsed, startEpoch: start, running, results, ended: false
  }), [s.name, entry, index, order.length, faults, elapsed, start, running, results]);
  useEffect(() => { void api.publish(live); }, [live]);
  useEffect(() => {
    if (entry || !results.length) return;
    const timer = window.setTimeout(finish, 1500);
    return () => clearTimeout(timer);
  }, [entry, results]);
  const applyEdit = () => {
    if (editing === null) return;
    const match = editTime.match(/^(?:(\d+):)?(\d+)[.,](\d{1,3})$/);
    if (!match) { setEditError("Format attendu : 01:23.45 ou 23.45"); return; }
    const rawMs = (Number(match[1] || 0) * 60 + Number(match[2])) * 1000 + Number(match[3].padEnd(3, "0"));
    setResults(results.map((r, i) => i === editing ? { ...r, rawMs, totalMs: rawMs + r.penaltyMs } : r)); setEditing(null);
  };
  return <>
    <PageHeader eyebrow="Arène · Speedrun" title={s.name} description={entry ? "Passage " + (index + 1) + " / " + order.length + (entry.team ? " · " + entry.team : "") : "Tous les passages sont terminés"} actions={<ArenaTools/>}/>
    <div className="panel arena-control"><div className="eyebrow">Participant actuel</div><h2 className="current-player">{entry?.player || "Passages terminés"}</h2>
      <Clock ms={elapsed} running={running} startEpoch={start}/>
      <div className="fault-label"><AlertTriangle size={16}/> {faults} faute(s) · +{s.penalty} s / faute</div>
      {entry && <div className="center-actions"><button className="btn secondary" onClick={toggle}>{running ? <Pause size={17}/> : <Play size={17}/>} {running ? "Pause" : elapsed ? "Reprendre" : "Démarrer"}</button>
        <button className="btn secondary" onClick={() => setFaults(faults + 1)}>+ Faute</button>
        <button className="btn primary" disabled={!running && !elapsed} onClick={validate}><Check size={17}/> Valider le run</button></div>}
    </div>
    <div className="panel"><h2><Trophy size={20}/> Résultats</h2>{results.length ? <div className="table-wrap"><table><thead><tr><th>Rang</th><th>Joueur</th><th>Temps</th><th>Fautes</th><th>Total</th></tr></thead>
      <tbody>{[...results].sort((a,b) => a.totalMs - b.totalMs).map((r, i) => <tr key={r.player}><td>{i + 1}</td><td>{r.player}</td>
        <td><button className="time-edit" onClick={() => { setEditing(results.indexOf(r)); setEditTime(formatTime(r.rawMs)); setEditError(""); }}>{formatTime(r.rawMs)}</button></td><td>{r.faults}</td><td className="mono">{formatTime(r.totalMs)}</td></tr>)}</tbody></table></div> : <p className="muted">Les résultats apparaîtront après validation des passages.</p>}</div>
    <div className="wizard-actions"><span/><button className="btn primary" disabled={!results.length || !entry} onClick={() => confirm("Terminer la compétition ?", "Les passages validés seront enregistrés.", finish)}><Square size={16}/> Terminer et enregistrer</button></div>
    {editing !== null && <Modal title="Modifier le temps" onClose={() => setEditing(null)}><form onSubmit={e => { e.preventDefault(); applyEdit(); }}><label className="field">Temps (mm:ss.xx)<input autoFocus value={editTime} onChange={e => setEditTime(e.target.value)}/></label>
      {editError && <p className="error">{editError}</p>}<div className="modal-actions"><button className="btn primary">Enregistrer</button></div></form></Modal>}
  </>;
}

