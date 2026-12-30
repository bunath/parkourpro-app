import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronRight, Command, Menu, Search, Sparkles, X } from "lucide-react";
import { api, checkUpdate, desktop } from "../api";
import { emptyWorkspace, type Competition, type Workspace } from "../domain";
import { Confirm, Modal, PageHeader, Avatar } from "../components/UI";
import { Roster } from "../components/Roster";
import { CompetitionSetup } from "../competition/Setup";
import { ChaseArena, SpeedArena } from "../competition/Arenas";
import type { Setup } from "../competition/types";
import { Account } from "./Account";
import { Auth } from "./Auth";
import { Brand } from "./Brand";
import { Dashboard } from "./Dashboard";
import { HistoryView } from "./History";
import { navigation, viewLabel, type View } from "./navigation";

type Confirmation = { title: string; message: string; action: () => void };
const sessionKey = "parkourpro.session";
export function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Workspace>(emptyWorkspace);
  const [view, setView] = useState<View>("home");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [palette, setPalette] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [toast, setToast] = useState("");
  const [update, setUpdate] = useState<{ latest: string; url: string } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const notify = useCallback((message: string) => {
    setToast(message); window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3800);
  }, []);
  const confirm = useCallback((title: string, message: string, action: () => void) => setConfirmation({ title, message, action }), []);
  useEffect(() => {
    if (!desktop) return;
    let active = true;
    void checkUpdate().then(result => { if (active && result.available) setUpdate(result); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const names = await api.profiles(); if (!active) return; setProfiles(names);
        const session = JSON.parse(localStorage.getItem(sessionKey) || "null") as { username: string; expires: number } | null;
        if (session && session.expires > Date.now() && names.includes(session.username)) {
          const workspace = await api.load(session.username);
          if (active) { setData(workspace); setUsername(session.username); }
        } else localStorage.removeItem(sessionKey);
      } catch (e) { if (active) notify(String(e)); }
      finally { if (active) setLoading(false); }
    };
    void init(); return () => { active = false; };
  }, [notify]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && username) { e.preventDefault(); setPalette(p => !p); }
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [username]);
  const login = async (name: string, remember = true) => {
    const workspace = await api.load(name);
    if (remember) localStorage.setItem(sessionKey, JSON.stringify({ username: name, expires: Date.now() + 30 * 86400000 }));
    else localStorage.removeItem(sessionKey);
    setData(workspace); setUsername(name); setView("home"); setSetup(null);
  };
  const save = (next: Workspace) => {
    setData(next);
    if (!username) return;
    const name = username;
    writes.current = writes.current.then(() => api.save(name, next)).catch(e => { notify("Enregistrement impossible : " + String(e)); });
  };
  const go = (next: View) => {
    setPalette(false); setSidebar(false);
    const navigate = () => { setSetup(null); setView(next); window.scrollTo(0, 0); };
    if (setup) confirm("Quitter la compétition ?", "Les résultats non enregistrés seront perdus.", () => { void api.publish(null); navigate(); });
    else navigate();
  };
  const logoutNow = () => {
    localStorage.removeItem(sessionKey); setUsername(null); setSetup(null); setView("home"); setData(emptyWorkspace()); setSidebar(false);
    void api.profiles().then(setProfiles); void api.publish(null);
  };
  const logout = () => { if (setup) confirm("Quitter la compétition ?", "Les résultats non enregistrés seront perdus.", logoutNow); else logoutNow(); };
  const finish = (c: Competition) => {
    if (c.type === "speed" && !c.results.length) { setSetup(null); setView("speed-history"); return; }
    save(c.type === "chase" ? { ...data, chaseHistory: [c, ...data.chaseHistory] } : { ...data, speedHistory: [c, ...data.speedHistory] });
    setSetup(null); setView(c.type === "chase" ? "chase-history" : "speed-history"); notify("Compétition enregistrée");
  };
  if (loading) return <div className="loading-screen"><Brand/><span>Chargement…</span></div>;
  if (!username) return <><Auth profiles={profiles} onLogin={login}/>{toast && <div className="toast">{toast}</div>}
    {update && <Confirm title={"Version " + update.latest + " disponible"} message="Ouvrir la page de publication pour télécharger la mise à jour ?" onCancel={() => setUpdate(null)} onAccept={() => { void api.openUrl(update.url); setUpdate(null); }}/>}</>;
  const acroTitle = view === "acro-bank" ? "Banque de figures" : view === "acro-history" ? "Historique Acrobaties" : "Nouvelle compétition";
  return <div className="app-shell">
    {sidebar && <button className="sidebar-backdrop" aria-label="Fermer le menu" onClick={() => setSidebar(false)}/>}
    <aside className={"sidebar " + (sidebar ? "visible" : "")}>
      <div className="sidebar-brand"><Brand/><button className="icon-btn mobile-close" onClick={() => setSidebar(false)} aria-label="Fermer"><X size={18}/></button></div>
      <nav className="side-nav" aria-label="Navigation principale">{navigation.map((section, si) => <div className="nav-section" key={si}>
        {section.title && <div className="nav-title">{section.title}</div>}
        {section.items.map(item => <button key={item.id} className={"nav-item " + (view === item.id ? "active" : "")} onClick={() => go(item.id)}>
          <item.icon size={18}/><span>{item.label}</span>{view === item.id && <i/>}
        </button>)}
      </div>)}</nav>
      <div className="sidebar-profile"><Avatar name={username}/><span className="grow"><strong>{username}</strong><small>Profil local</small></span><button className="icon-btn" onClick={() => go("account")} aria-label="Mon compte"><ChevronRight size={17}/></button></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumbs"><button className="icon-btn mobile-menu" onClick={() => setSidebar(true)} aria-label="Menu"><Menu size={20}/></button>
        <span>Espace de travail</span><ChevronRight size={15}/><strong>{setup ? "Arène" : viewLabel(view)}</strong></div>
        <button className="palette-trigger" onClick={() => setPalette(true)}><Search size={16}/><span>Rechercher</span><kbd><Command size={12}/> K</kbd></button>
      </header>
      <main className="workspace-main">
        {view === "home" && <Dashboard username={username} data={data} go={go}/>}
        {(view === "players" || view === "teams") && <Roster key={view} kind={view} data={data} save={save} confirm={confirm} notify={notify}/>}
        {(view === "chase-new" || view === "speed-new") && (setup ?
          setup.type === "chase" ? <ChaseArena setup={setup} onFinish={finish} confirm={confirm}/> : <SpeedArena setup={setup} onFinish={finish} confirm={confirm}/> :
          <CompetitionSetup key={view} type={view === "chase-new" ? "chase" : "speed"} data={data} onStart={setSetup} onBack={() => go("home")}/>)}
        {(view === "chase-history" || view === "speed-history") && <HistoryView key={view} type={view === "chase-history" ? "chase" : "speed"} data={data} save={save} confirm={confirm} create={() => go(view === "chase-history" ? "chase-new" : "speed-new")}/>}
        {view === "account" && <Account username={username} data={data} save={save} notify={notify} logout={logout} deleted={logoutNow} confirm={confirm}/>}
        {view.startsWith("acro-") && <><PageHeader eyebrow="Acrobaties" title={acroTitle}/><div className="panel coming-soon"><span className="discipline-icon"><Sparkles size={25}/></span><h2>Fonctionnalité à venir</h2><p className="muted">Cette rubrique est en cours de préparation.</p><button className="btn secondary" onClick={() => go("home")}>Retour à l’accueil <ArrowRight size={16}/></button></div></>}
      </main>
    </div>
    {palette && <CommandPalette onClose={() => setPalette(false)} go={go} logout={() => { setPalette(false); logout(); }}/>}
    {confirmation && <Confirm title={confirmation.title} message={confirmation.message} onCancel={() => setConfirmation(null)} onAccept={() => {
      const action = confirmation.action; setConfirmation(null); action();
    }}/>}
    {update && <Confirm title={"Version " + update.latest + " disponible"} message="Ouvrir la page de publication pour télécharger la mise à jour ?" onCancel={() => setUpdate(null)} onAccept={() => { void api.openUrl(update.url); setUpdate(null); }}/>}
    {toast && <div className="toast" role="status"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function CommandPalette({ onClose, go, logout }: { onClose: () => void; go: (v: View) => void; logout: () => void }) {
  const [query, setQuery] = useState(""); const [selected, setSelected] = useState(0);
  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const commands = navigation.flatMap(section => section.items.map(i => ({ ...i, group: section.title, run: () => go(i.id) })))
    .concat([]);
  const filtered = commands.filter(c => normalize(c.group + " " + c.label).includes(normalize(query)));
  return <Modal title="Palette de commandes" onClose={onClose}>
    <div className="palette-search"><Search size={19}/><input autoFocus placeholder="Rechercher une page…" value={query} onChange={e => { setQuery(e.target.value); setSelected(0); }}
      onKeyDown={e => {
        if (e.key === "ArrowDown") { e.preventDefault(); setSelected(n => Math.min(n + 1, filtered.length - 1)); }
        if (e.key === "ArrowUp") { e.preventDefault(); setSelected(n => Math.max(0, n - 1)); }
        if (e.key === "Enter") filtered[selected]?.run();
      }}/></div>
    <div className="command-list">{filtered.map((c, i) => <button key={c.id} className={"command-row " + (i === selected ? "selected" : "")} onMouseEnter={() => setSelected(i)} onClick={c.run}>
      <c.icon size={18}/><span>{c.label}</span><small>{c.group}</small><ChevronRight size={15}/></button>)}
      {!filtered.length && <p className="muted">Aucun résultat.</p>}</div>
    <button className="btn text" onClick={logout}>Se déconnecter</button>
  </Modal>;
}

