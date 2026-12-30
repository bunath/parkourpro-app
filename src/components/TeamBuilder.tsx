import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Shuffle, Trash2, Users, X } from "lucide-react";
import { shuffle, type Player, type Team } from "../domain";

export interface Group { name: string; players: string[] }
export const newGroup = (index: number): Group => ({ name: "Équipe " + (index + 1), players: [] });
export function TeamBuilder({ groups, onChange, players, teams, solo = false }: {
  groups: Group[]; onChange: (groups: Group[]) => void; players: Player[]; teams: Team[]; solo?: boolean
}) {
  const [manual, setManual] = useState<Record<number, string>>({});
  const [source, setSource] = useState("");
  const used = groups.flatMap(g => g.players);
  const available = players.map(p => p.name).filter(n => !used.includes(n));
  const update = (index: number, patch: Partial<Group>) => onChange(groups.map((g, i) => i === index ? { ...g, ...patch } : g));
  const add = (index: number, raw: string) => {
    const name = raw.trim();
    if (!name || used.some(n => n.toLocaleLowerCase() === name.toLocaleLowerCase())) return;
    update(index, { players: [...groups[index].players, name] });
    setManual(m => ({ ...m, [index]: "" }));
  };
  const move = (group: number, index: number, direction: number) => {
    const list = [...groups[group].players]; const to = index + direction;
    if (to < 0 || to >= list.length) return;
    [list[index], list[to]] = [list[to], list[index]]; update(group, { players: list });
  };
  const auto = () => {
    const names = shuffle([...new Set([...used, ...players.map(p => p.name)])]);
    const count = solo ? 1 : Math.max(2, groups.length);
    const next = Array.from({ length: count }, (_, i) => ({ name: solo ? "Participants" : groups[i]?.name || "Équipe " + (i + 1), players: [] as string[] }));
    names.forEach((n, i) => next[i % count].players.push(n)); onChange(next);
  };
  return <div className="builder">
    <div className="builder-tools">
      <button className="btn secondary small" onClick={auto}><Shuffle size={16}/> Répartition aléatoire</button>
      {!solo && teams.length > 0 && <select aria-label="Importer des équipes" value={source} onChange={e => {
        const id = e.target.value; if (id === "all") onChange(teams.map(t => ({ name: t.name, players: [...t.players] })));
        else { const t = teams.find(t => String(t.id) === id); if (t) onChange([...groups, { name: t.name, players: [...t.players] }]); }
        setSource("");
      }}><option value="">Importer une équipe…</option><option value="all">Toutes les équipes</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
    </div>
    {available.length > 0 && <div className="available"><div className="field-label">Joueurs disponibles</div><div className="chips">{available.map(n => <button key={n} className="chip add-chip" onClick={() => add(Math.max(0, groups.findIndex(g => !g.players.length)), n)}><Plus size={13}/>{n}</button>)}</div><small>Ajoutez directement un joueur à la première équipe vide, ou utilisez le sélecteur d’une équipe.</small></div>}
    <div className="group-grid">{groups.map((g, gi) => <section className="group-card" key={gi}>
      <div className="group-head">{solo ? <strong><Users size={17}/> Participants</strong> : <input aria-label={"Nom de l’équipe " + (gi + 1)} value={g.name} onChange={e => update(gi, { name: e.target.value })}/>}
        {!solo && <button className="icon-btn" aria-label="Supprimer l’équipe" onClick={() => onChange(groups.filter((_, i) => i !== gi))}><Trash2 size={16}/></button>}</div>
      <div className="member-list">{g.players.length ? g.players.map((n, pi) => <div className="member" key={n}>
        <span className="member-num">{pi + 1}</span><span className="grow">{n}</span>
        <button className="icon-btn tiny" aria-label="Monter" disabled={pi === 0} onClick={() => move(gi, pi, -1)}><ArrowUp size={14}/></button>
        <button className="icon-btn tiny" aria-label="Descendre" disabled={pi === g.players.length - 1} onClick={() => move(gi, pi, 1)}><ArrowDown size={14}/></button>
        <button className="icon-btn tiny" aria-label="Retirer" onClick={() => update(gi, { players: g.players.filter((_, i) => i !== pi) })}><X size={14}/></button>
      </div>) : <div className="muted small-text">Aucun participant</div>}</div>
      {available.length > 0 && <select aria-label="Ajouter un joueur enregistré" value="" onChange={e => add(gi, e.target.value)}><option value="">Choisir un joueur…</option>{available.map(n => <option key={n}>{n}</option>)}</select>}
      <form className="inline-form" onSubmit={e => { e.preventDefault(); add(gi, manual[gi] || ""); }}><input placeholder="Ajouter un nom" value={manual[gi] || ""} onChange={e => setManual(m => ({ ...m, [gi]: e.target.value }))}/><button className="icon-btn" aria-label="Ajouter"><Plus size={18}/></button></form>
    </section>)}</div>
    {!solo && <button className="btn secondary" onClick={() => onChange([...groups, newGroup(groups.length)])}><Plus size={16}/> Ajouter une équipe</button>}
  </div>;
}

