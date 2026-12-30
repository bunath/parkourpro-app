import { useState } from "react";
import { Download, FolderOpen, LogOut, RefreshCw, Trash2, Upload } from "lucide-react";
import { api, checkUpdate, desktop } from "../api";
import { mergeWorkspace, normalizeWorkspace, type Workspace } from "../domain";
import { Avatar, PageHeader } from "../components/UI";

export function Account({ username, data, save, notify, logout, deleted, confirm }: {
  username: string; data: Workspace; save: (d: Workspace) => void; notify: (m: string) => void; logout: () => void; deleted: () => void;
  confirm: (t: string, m: string, f: () => void) => void
}) {
  const [old, setOld] = useState(""); const [next, setNext] = useState(""); const [repeat, setRepeat] = useState("");
  const [deleteCode, setDeleteCode] = useState(""); const [showDelete, setShowDelete] = useState(false);
  const run = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { notify(String(e).replace(/^Error: /, "")); } };
  const importData = async (raw: unknown) => {
    if (!raw) return;
    const incoming = normalizeWorkspace(raw);
    confirm("Restaurer la sauvegarde ?", "Les éléments seront ajoutés aux données locales. Les identifiants correspondants seront mis à jour.", () => { save(mergeWorkspace(data, incoming)); notify("Sauvegarde restaurée"); });
  };
  return <>
    <PageHeader eyebrow="Préférences" title="Mon compte" description="Gérez votre profil et vos données locales."/>
    <div className="settings-stack">
      <section className="panel"><h2>Profil</h2><div className="setting-row"><div className="profile-line"><Avatar name={username}/><span><strong>{username}</strong><small>Profil local</small></span></div>
        <button className="btn secondary" onClick={logout}><LogOut size={16}/> Déconnexion</button></div></section>
      <section className="panel"><h2>Changer le code</h2><form onSubmit={e => { e.preventDefault(); if (next !== repeat) { notify("Les codes ne correspondent pas"); return; }
        void run(async () => { await api.changeCode(username, old, next); setOld(""); setNext(""); setRepeat(""); notify("Code modifié"); }); }}>
        <div className="form-grid">{[["Code actuel",old,setOld],["Nouveau code",next,setNext],["Confirmation",repeat,setRepeat]].map(([label, value, setter]) =>
          <label className="field" key={label as string}>{label as string}<input required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={value as string} onChange={e => (setter as (v: string) => void)(e.target.value.replace(/\D/g, ""))}/></label>)}</div>
        <button className="btn secondary">Modifier le code</button></form></section>
      <section className="panel"><h2>Données</h2>
        <div className="setting-row"><span><strong>Exporter les données</strong><small>Créer une sauvegarde JSON du profil.</small></span><button className="btn secondary" onClick={() => void run(async () => { if (await api.export(username, data)) notify("Sauvegarde exportée"); })}><Download size={16}/> Exporter</button></div>
        <div className="setting-row"><span><strong>Restaurer les données</strong><small>Importer une sauvegarde JSON existante.</small></span>
          {desktop ? <button className="btn secondary" onClick={() => void run(async () => importData(await api.importNative()))}><Upload size={16}/> Importer</button> :
          <label className="btn secondary file-label"><Upload size={16}/> Importer<input type="file" accept=".json,application/json" onChange={e => { const f = e.target.files?.[0]; if (f) void run(async () => importData(JSON.parse(await f.text()))); e.target.value = ""; }}/></label>}</div>
        {desktop && <div className="setting-row"><span><strong>Dossier des données</strong><small>Ouvrir l’emplacement de la base locale.</small></span><button className="btn secondary" onClick={() => void run(api.openFolder)}><FolderOpen size={16}/> Ouvrir</button></div>}
      </section>
      <section className="panel"><h2>Application</h2><div className="setting-row"><span><strong>Mises à jour</strong><small>Version 4.0.0</small></span>
        <button className="btn secondary" onClick={() => void run(async () => { const r = await checkUpdate(); if (r.available) confirm("Version " + r.latest + " disponible", "Ouvrir la page de publication pour télécharger la mise à jour ?", () => { void api.openUrl(r.url); }); else notify("L’application est à jour"); })}><RefreshCw size={16}/> Vérifier</button></div></section>
      <section className="panel"><h2>Supprimer le profil</h2><p className="muted">Cette action supprime définitivement les données du profil.</p>
        {!showDelete ? <button className="btn danger-outline" onClick={() => setShowDelete(true)}><Trash2 size={16}/> Supprimer mon compte</button> :
          <form onSubmit={e => { e.preventDefault(); confirm("Supprimer définitivement le profil ?", "Toutes les données de ce profil seront supprimées.", () => { void run(async () => { await api.deleteProfile(username, deleteCode); deleted(); }); }); }}>
            <label className="field">Code actuel<input required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={deleteCode} onChange={e => setDeleteCode(e.target.value.replace(/\D/g, ""))}/></label>
            <div className="row-actions"><button type="button" className="btn secondary" onClick={() => setShowDelete(false)}>Annuler</button><button className="btn danger">Supprimer</button></div>
          </form>}
      </section>
    </div>
  </>;
}

