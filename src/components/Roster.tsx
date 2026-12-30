import { useState } from "react";
import { Download, ImagePlus, Pencil, Plus, Trash2, Upload, Users } from "lucide-react";
import { parseCSV, uid, type Player, type Team, type Workspace } from "../domain";
import { Avatar, Empty, Modal, PageHeader } from "./UI";

type Props = { data: Workspace; save: (data: Workspace) => void; confirm: (title: string, message: string, action: () => void) => void; notify: (message: string) => void };
export function Roster({ data, save, confirm, notify, kind }: Props & { kind: "players" | "teams" }) {
  const [editing, setEditing] = useState<Player | Team | "new" | null>(null);
  const [csv, setCsv] = useState<string[][] | null>(null);
  const isPlayers = kind === "players";
  const remove = (id: string | number, name: string) => confirm("Supprimer " + name + " ?", "Cette action est irréversible.", () => {
    if (isPlayers) save({ ...data, players: data.players.filter(p => p.id !== id) });
    else save({ ...data, teams: data.teams.filter(t => t.id !== id) });
    notify("Suppression effectuée");
  });
  const commit = (item: Player | Team) => {
    if (isPlayers && !("players" in item)) save({ ...data, players: [...data.players.filter(p => p.id !== item.id), item] });
    else if (!isPlayers && "players" in item) save({ ...data, teams: [...data.teams.filter(t => t.id !== item.id), item] });
    setEditing(null); notify("Modifications enregistrées");
  };
  const importRows = () => {
    if (!csv) return;
    const header = csv[0].map(x => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
    const hasHeader = header.some(x => ["nom","name","joueur","equipe","team"].includes(x));
    const rows = hasHeader ? csv.slice(1) : csv;
    if (isPlayers) {
      const ni = hasHeader ? Math.max(0, header.findIndex(x => ["nom","name","joueur"].includes(x))) : 0;
      const pi = hasHeader ? header.indexOf("pseudo") : 1;
      const added = rows.filter(r => r[ni]).map(r => ({ id: uid(), name: r[ni], pseudo: r[pi] || "" }));
      save({ ...data, players: [...data.players, ...added] }); notify(added.length + " joueur(s) importé(s)");
    } else {
      const added = rows.filter(r => r[0]).map(r => ({ id: uid(), name: r[0], players: r.slice(1).flatMap(x => x.split("|")).map(x => x.trim()).filter(Boolean) }));
      save({ ...data, teams: [...data.teams, ...added] }); notify(added.length + " équipe(s) importée(s)");
    }
    setCsv(null);
  };
  const fileCSV = async (file?: File) => {
    if (!file) return;
    try { const rows = parseCSV(await file.text()); if (!rows.length) throw new Error("Fichier vide"); setCsv(rows); }
    catch (e) { notify(String(e)); }
  };
  return <>
    <PageHeader eyebrow="Participants" title={isPlayers ? "Joueurs" : "Équipes"} description={isPlayers ? "Gérez les profils des participants à vos compétitions." : "Composez et retrouvez vos équipes enregistrées."}
      actions={<><label className="btn secondary file-label"><Upload size={16}/> Importer CSV<input type="file" accept=".csv,text/csv" onChange={e => { void fileCSV(e.target.files?.[0]); e.target.value = ""; }}/></label><button className="btn primary" onClick={() => setEditing("new")}><Plus size={17}/> Ajouter</button></>}/>
    <div className="section-title"><h2>{isPlayers ? "Joueurs enregistrés" : "Équipes enregistrées"}</h2><span className="count">{data[kind].length}</span></div>
    {!data[kind].length ? <Empty title={isPlayers ? "Aucun joueur enregistré" : "Aucune équipe enregistrée"}>Ajoutez un élément ou importez un fichier CSV.</Empty> :
      <div className="roster-grid">{data[kind].map(item => <article className="panel roster-card" key={item.id}>
        <div className="roster-top">{isPlayers ? <Avatar name={item.name} photo={(item as Player).photo} size="large"/> : <span className="team-icon"><Users size={23}/></span>}
          <div className="row-actions"><button className="icon-btn" aria-label="Modifier" onClick={() => setEditing(item)}><Pencil size={16}/></button><button className="icon-btn" aria-label="Supprimer" onClick={() => remove(item.id, item.name)}><Trash2 size={16}/></button></div>
        </div><h3>{item.name}</h3>
        {"players" in item ? <div className="chips">{item.players.map(n => <span className="chip" key={n}>{n}</span>)}</div> : <p className="muted">{item.pseudo || "Sans pseudo"}</p>}
      </article>)}</div>}
    {editing && <RosterEditor item={editing} isPlayers={isPlayers} players={data.players} onClose={() => setEditing(null)} onSave={commit}/>}
    {csv && <Modal title="Importer un CSV" onClose={() => setCsv(null)}><p className="muted">{csv.length} ligne(s) détectée(s). {isPlayers ? "Colonnes attendues : nom, pseudo." : "Colonnes attendues : nom de l’équipe, joueurs séparés par des points-virgules ou |."}</p>
      <div className="preview-list">{csv.slice(0, 5).map((r, i) => <div key={i}>{r.join(" · ")}</div>)}</div>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setCsv(null)}>Annuler</button><button className="btn primary" onClick={importRows}><Download size={16}/> Importer</button></div></Modal>}
  </>;
}

function RosterEditor({ item, isPlayers, players, onClose, onSave }: {
  item: Player | Team | "new"; isPlayers: boolean; players: Player[]; onClose: () => void; onSave: (item: Player | Team) => void
}) {
  const [name, setName] = useState(item === "new" ? "" : item.name);
  const [pseudo, setPseudo] = useState(item !== "new" && "pseudo" in item ? item.pseudo : "");
  const [photo, setPhoto] = useState<string | null>(item !== "new" && "photo" in item ? item.photo || null : null);
  const [members, setMembers] = useState<string[]>(item !== "new" && "players" in item ? [...item.players] : []);
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");
  const id = item === "new" ? uid() : item.id;
  const add = () => { const n = manual.trim(); if (n && !members.includes(n)) setMembers([...members, n]); setManual(""); };
  return <Modal title={(item === "new" ? "Ajouter " : "Modifier ") + (isPlayers ? "un joueur" : "une équipe")} onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); if (!name.trim()) return; onSave(isPlayers ? { id, name: name.trim(), pseudo: pseudo.trim(), photo } : { id, name: name.trim(), players: members }); }}>
      <label className="field">Nom<input autoFocus required value={name} onChange={e => setName(e.target.value)}/></label>
      {isPlayers ? <><label className="field">Pseudo<input value={pseudo} onChange={e => setPseudo(e.target.value)}/></label>
        <div className="photo-field"><Avatar name={name} photo={photo} size="large"/><label className="btn secondary small file-label"><ImagePlus size={16}/> Photo<input type="file" accept="image/*" onChange={e => {
          const file = e.target.files?.[0]; if (!file) return;
          if (file.size > 5 * 1024 * 1024) { setError("La photo doit faire moins de 5 Mo"); return; }
          const reader = new FileReader(); reader.onload = () => { setPhoto(String(reader.result)); setError(""); }; reader.readAsDataURL(file);
        }}/></label>{photo && <button type="button" className="btn text" onClick={() => setPhoto(null)}>Retirer</button>}</div></> :
        <><div className="field-label">Participants</div><div className="chips">{[...new Set([...players.map(p => p.name), ...members])].map(n => <button type="button" key={n} className={"chip " + (members.includes(n) ? "selected" : "add-chip")} onClick={() => setMembers(members.includes(n) ? members.filter(x => x !== n) : [...members, n])}>{n}</button>)}</div>
        <div className="inline-form"><input placeholder="Nom supplémentaire" value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}/><button type="button" className="icon-btn" onClick={add} aria-label="Ajouter"><Plus size={18}/></button></div></>}
      {error && <p className="error">{error}</p>}
      <div className="modal-actions"><button type="button" className="btn secondary" onClick={onClose}>Annuler</button><button className="btn primary">Enregistrer</button></div>
    </form>
  </Modal>;
}

