import { useEffect, useState } from "react";
import { Flag, Trophy } from "lucide-react";
import { api } from "../api";
import { type LiveScore, formatTime } from "../domain";
import { Clock } from "../competition/Arenas";
import { Brand } from "./Brand";

export function Scoreboard() {
  const [score, setScore] = useState<LiveScore | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined; let active = true; let received = false;
    void api.watchScores(s => {
      received = true;
      if (active) setScore(s);
    }).then(fn => {
      if (!active) { fn(); return; }
      stop = fn;
      return api.getScores().then(s => { if (active && !received) setScore(s); });
    }).catch(console.error);
    return () => { active = false; stop?.(); };
  }, []);
  return <main className="scoreboard"><header><Brand/><span className="version-pill"><i/> Écran des scores</span></header>
    {!score ? <div className="score-wait"><Flag size={46}/><h1>En attente</h1><p>Les scores de la prochaine compétition apparaîtront ici.</p></div> :
      <div className="score-content"><div className="eyebrow accent">{score.type === "chase" ? "Chase Tag" : "Speedrun"} · {score.ended ? "Terminé" : "En direct"}</div><h1>{score.name}</h1>
        {score.ended && <div className="winner"><Trophy size={30}/> {score.winner || "—"}</div>}
        {score.type === "chase" ? <>
          <p className="muted">{score.phase || "Manche " + score.round + " / " + (score.rounds || "∞")}</p>
          <div className="arena-teams">{score.teams?.map((t, i) => <div key={i} className={"arena-team color-" + i % 4}><div className="role-label">{t.role || "En attente"}</div><h2>{t.name}</h2><strong>{t.player || "—"}</strong><div className="team-score">{t.score}</div></div>)}</div>
        </> : <div className="score-speed"><h2>{score.player || "Résultats"}</h2><p>{score.team} {score.current && !score.ended ? "· Passage " + score.current + " / " + score.total : ""}</p></div>}
        {!score.ended && <Clock ms={score.timerMs} running={score.running} targetEpoch={score.targetEpoch} startEpoch={score.startEpoch}/>}
        {score.type === "speed" && !!score.results?.length && <div className="panel">{[...score.results].sort((a,b) => a.totalMs - b.totalMs).map((r, i) => <div className="result-line" key={i}><span>{i + 1}. {r.player}</span><strong className="mono">{formatTime(r.totalMs)}</strong></div>)}</div>}
      </div>}
  </main>;
}

