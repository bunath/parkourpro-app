import { useState } from "react";
import { ArrowLeft, ArrowRight, Play, RotateCcw } from "lucide-react";
import { shuffle, type Workspace } from "../domain";
import { newGroup, TeamBuilder, type Group } from "../components/TeamBuilder";
import { PageHeader } from "../components/UI";
import type { Setup } from "./types";

export function CompetitionSetup({ type, data, onStart, onBack }: { type: "chase" | "speed"; data: Workspace; onStart: (setup: Setup) => void; onBack: () => void }) {
  const chase = type === "chase";
  const [solo, setSolo] = useState(!chase);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [groups, setGroups] = useState<Group[]>(chase ? [newGroup(0), newGroup(1)] : [{ name: "Participants", players: [] }]);
  const [duration, setDuration] = useState(30);
  const [rounds, setRounds] = useState("");
  const [firstChat, setFirstChat] = useState(0);
  const [rules, setRules] = useState("");
  const [penalty, setPenalty] = useState(5);
  const [order, setOrder] = useState<"auto" | "manual">("auto");
  const [error, setError] = useState("");
  const labels = chase ? ["Nom", "Équipes", "Configuration", "Récapitulatif"] : ["Format", "Nom", "Participants", "Configuration"];
  const groupStep = chase ? 1 : 2;
  const configStep = chase ? 2 : 3;
  const changeFormat = (isSolo: boolean) => {
    if (solo === isSolo) return;
    const names = groups.flatMap(g => g.players);
    setSolo(isSolo);
    setGroups(isSolo ? [{ name: "Participants", players: names }] : [{ ...newGroup(0), players: names }, newGroup(1)]);
  };
  const validate = () => {
    if (step === (chase ? 0 : 1) && !name.trim()) return "Donnez un nom à la compétition.";
    if (step === groupStep) {
      if (!groups.some(g => g.players.length)) return "Ajoutez au moins un participant.";
      if (!solo && (groups.length < 2 || groups.some(g => !g.name.trim() || !g.players.length))) return "Ajoutez au moins deux équipes nommées avec un joueur chacune.";
      if (!solo && new Set(groups.map(g => g.name.trim().toLowerCase())).size !== groups.length) return "Les noms des équipes doivent être distincts.";
      const names = groups.flatMap(g => g.players).map(n => n.toLowerCase());
      if (new Set(names).size !== names.length) return "Chaque joueur doit apparaître une seule fois.";
    }
    if (step === configStep) {
      if (chase && (!Number.isInteger(duration) || duration < 5 || (rounds && (!Number.isInteger(Number(rounds)) || Number(rounds) < 1)))) return "Vérifiez la durée et le nombre de manches.";
      if (!chase && (!Number.isFinite(penalty) || penalty < 0)) return "La pénalité doit être positive ou nulle.";
    }
    return "";
  };
  const next = () => {
    const problem = validate(); setError(problem); if (problem) return;
    if (step < labels.length - 1) { setStep(step + 1); return; }
    const clean = groups.map(g => ({ ...g, name: g.name.trim(), players: [...g.players] }));
    if (!chase && order === "auto") clean.forEach(g => { g.players = shuffle(g.players); });
    onStart({ type, name: name.trim(), groups: clean, solo, duration, rounds: rounds ? Number(rounds) : null,
      firstChat: Math.min(firstChat, clean.length - 1), rules, penalty, order });
  };
  const loadHistory = (id: string) => {
    const c = (chase ? data.chaseHistory : data.speedHistory).find(x => String(x.id) === id);
    if (!c) return;
    setGroups(c.teams.length ? c.teams.map(t => ({ name: t.name, players: [...t.players] })) : [{ name: "Participants", players: [...c.players] }]);
    if (!chase) setSolo(c.teams.length < 2);
    setRules(c.rules || ""); setFirstChat(0);
  };
  return <>
    <PageHeader eyebrow="Nouvelle compétition" title={chase ? "Chase Tag" : "Speedrun"} description="Configurez les participants et les règles de votre épreuve."/>
    <div className="steps">{labels.map((l, i) => <div key={l} className={"step " + (i === step ? "current" : i < step ? "done" : "")}><span>{i + 1}</span>{l}</div>)}</div>
    <div className="setup-body">
      {!chase && step === 0 && <div className="panel"><h2>Format de la course</h2><div className="choice-grid">
        {[true, false].map(v => <button key={String(v)} className={"choice " + (solo === v ? "selected" : "")} onClick={() => changeFormat(v)}><strong>{v ? "Solo" : "Équipes"}</strong><span>{v ? "Classement individuel" : "Passages alternés par équipe"}</span></button>)}
      </div></div>}
      {step === (chase ? 0 : 1) && <div className="panel"><h2>Nom de la compétition</h2><label className="field">Nom<input autoFocus placeholder={chase ? "Ex. Chase Tag d’été" : "Ex. Speedrun du parc"} value={name} onChange={e => setName(e.target.value)}/></label>
        {(chase ? data.chaseHistory : data.speedHistory).length > 0 && <label className="field"><span><RotateCcw size={15}/> Reprendre les participants d’une compétition</span><select value="" onChange={e => loadHistory(e.target.value)}><option value="">Choisir un historique…</option>{(chase ? data.chaseHistory : data.speedHistory).map(c => <option key={c.id} value={c.id}>{c.name} · {c.date}</option>)}</select></label>}
      </div>}
      {step === groupStep && <div className="panel"><h2>{solo ? "Participants" : "Composition des équipes"}</h2><TeamBuilder groups={groups} onChange={setGroups} players={data.players} teams={data.teams} solo={solo}/></div>}
      {step === configStep && <div className="panel"><h2>Configuration</h2>
        {chase ? <>
          <div className="form-grid"><label className="field">Durée d’une manche (s)<input type="number" min="5" value={duration} onChange={e => setDuration(Number(e.target.value))}/></label>
          <label className="field">Nombre de manches<input type="number" min="1" placeholder="Illimité" value={rounds} onChange={e => setRounds(e.target.value)}/></label></div>
          <label className="field">Équipe du premier chat<select value={firstChat} onChange={e => setFirstChat(Number(e.target.value))}>{groups.map((g, i) => <option key={i} value={i}>{g.name}</option>)}</select></label>
          <label className="field">Règles du parcours<textarea rows={4} value={rules} onChange={e => setRules(e.target.value)} placeholder="Règles spécifiques…"/></label>
        </> : <>
          <label className="field">Pénalité par faute (s)<input type="number" min="0" step="0.1" value={penalty} onChange={e => setPenalty(Number(e.target.value))}/></label>
          <div className="field-label">Ordre de passage</div><div className="choice-grid">{(["auto","manual"] as const).map(v => <button key={v} className={"choice " + (order === v ? "selected" : "")} onClick={() => setOrder(v)}><strong>{v === "auto" ? "Automatique" : "Manuel"}</strong><span>{v === "auto" ? "Ordre aléatoire" : "Conserver l’ordre choisi"}</span></button>)}</div>
          {order === "manual" && <TeamBuilder groups={groups} onChange={setGroups} players={[]} teams={[]} solo={solo}/>}
        </>}
      </div>}
      {chase && step === 3 && <div className="panel"><h2>Récapitulatif</h2><div className="summary-grid"><div><small>Compétition</small><strong>{name}</strong></div><div><small>Durée</small><strong>{duration} s</strong></div><div><small>Manches</small><strong>{rounds || "Illimité"}</strong></div><div><small>Premier chat</small><strong>{groups[firstChat]?.name || groups[0]?.name}</strong></div></div>
        <div className="group-grid">{groups.map((g, i) => <div className="group-card" key={i}><strong>{g.name}</strong><div className="chips">{g.players.map((p, j) => <span className="chip" key={p}>{j + 1}. {p}</span>)}</div></div>)}</div>{rules && <p className="muted">{rules}</p>}
      </div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="wizard-actions"><button className="btn secondary" onClick={() => { setError(""); if (step === 0) onBack(); else setStep(step - 1); }}><ArrowLeft size={17}/> Retour</button>
        <button className="btn primary" onClick={next}>{step === labels.length - 1 ? <><Play size={16}/> Lancer la compétition</> : <>Continuer <ArrowRight size={17}/></>}</button></div>
    </div>
  </>;
}

