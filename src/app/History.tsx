import { useState } from "react";
import { ArrowRight, Flag, Plus, Trash2, Trophy, Zap } from "lucide-react";
import { formatTime, type ChaseResult, type Competition, type SpeedResult, type Workspace } from "../domain";
import { Empty, Modal, PageHeader } from "../components/UI";

export function HistoryView({ type, data, save, confirm, create }: {
  type: "chase" | "speed"; data: Workspace; save: (d: Workspace) => void; confirm: (t: string, m: string, f: () => void) => void; create: () => void
}) {
  const [detail, setDetail] = useState<Competition | null>(null);
  const list = type === "chase" ? data.chaseHistory : data.speedHistory;
  const remove = (c: Competition) => confirm("Supprimer cette compétition ?", c.name + " sera retirée de l’historique.", () => {
    save(type === "chase" ? { ...data, chaseHistory: list.filter(x => x.id !== c.id) } : { ...data, speedHistory: list.filter(x => x.id !== c.id) }); setDetail(null);
  });
  return <>
    <PageHeader eyebrow="Historique" title={type === "chase" ? "Chase Tag" : "Speedrun"} description="Consultez les compétitions enregistrées."
      actions={<button className="btn primary" onClick={create}><Plus size={17}/> Nouvelle compétition</button>}/>
    {!list.length ? <Empty title="Aucune compétition enregistrée">Les résultats de vos compétitions apparaîtront ici.</Empty> :
      <div className="history-list">{list.map(c => <button key={c.id} className="history-row" onClick={() => setDetail(c)}>
        <span className="history-icon">{type === "chase" ? <Flag size={21}/> : <Zap size={21}/>}</span>
        <span className="grow"><strong>{c.name}</strong><small>{c.date} · {c.players.length} joueur(s){c.manches ? " · " + c.manches + " manche(s)" : ""}</small></span>
        <span className="history-winner"><Trophy size={15}/> {c.winner}</span><ArrowRight size={17}/>
      </button>)}</div>}
    {detail && <Modal title={detail.name} onClose={() => setDetail(null)} wide>
      <div className="summary-grid"><div><small>Date</small><strong>{detail.date}</strong></div><div><small>Vainqueur</small><strong>{detail.winner}</strong></div></div>
      {detail.type === "chase" ? <>
        {detail.scores && <div className="chips">{Object.entries(detail.scores).map(([name, score]) => <span className="chip" key={name}>{name} · {score} pts</span>)}</div>}
        <h3>Manches</h3>{(detail.results as ChaseResult[]).map((r, i) => <div className="result-line" key={i}><span>M{r.manche} · {r.chat} / {r.souris}</span><strong>{r.outcome}</strong></div>)}
      </> : <div className="table-wrap"><table><thead><tr><th>Rang</th><th>Joueur</th><th>Temps</th><th>Fautes</th><th>Total</th></tr></thead><tbody>
        {(detail.results as SpeedResult[]).slice().sort((a,b) => a.totalMs - b.totalMs).map((r, i) => <tr key={i}><td>{i + 1}</td><td>{r.player}</td><td className="mono">{formatTime(r.rawMs)}</td><td>{r.faults}</td><td className="mono">{formatTime(r.totalMs)}</td></tr>)}</tbody></table></div>}
      <div className="modal-actions"><button className="btn danger-outline" onClick={() => remove(detail)}><Trash2 size={16}/> Supprimer</button><button className="btn secondary" onClick={() => setDetail(null)}>Fermer</button></div>
    </Modal>}
  </>;
}

