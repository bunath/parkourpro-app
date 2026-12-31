import { ArrowDownRight, ArrowRight, Flag, Gauge, LayoutGrid, MoveUpRight, Sparkles, Trophy, Users, Zap } from "lucide-react";
import type { Workspace } from "../domain";
import { CourseVisual } from "./CourseVisual";
import type { View } from "./navigation";

export function Dashboard({ username, data, go }: { username: string; data: Workspace; go: (v: View) => void }) {
  const recent = [...data.chaseHistory.map(c => ({ ...c, view: "chase-history" as const })), ...data.speedHistory.map(c => ({ ...c, view: "speed-history" as const }))].slice(0, 4);
  const cards = [
    { title: "Chase Tag", desc: "Manches, rôles et scores en direct.", icon: Flag, view: "chase-new" as View, tag: "Poursuite", color: "orange" },
    { title: "Speedrun", desc: "Chronos, passages et pénalités.", icon: Zap, view: "speed-new" as View, tag: "Vitesse", color: "blue" },
    { title: "Acrobaties", desc: "Compétitions et banque de figures.", icon: Sparkles, view: "acro-new" as View, tag: "À venir", color: "violet" }
  ];
  return <>
    <section className="dashboard-hero"><div className="hero-copy"><div className="eyebrow accent"><span className="live-dot"/> TABLEAU DE BORD</div>
      <h1>Bonjour, {username}<span className="hero-period">.</span></h1><p>Votre espace de gestion des compétitions de parkour.</p>
      <button className="btn primary" onClick={() => go("chase-new")}>Nouvelle compétition <ArrowRight size={17}/></button>
    </div><div className="hero-art"><CourseVisual/></div></section>
    <div className="stat-grid">
      {[{ label: "Joueurs", n: data.players.length, icon: Users, view: "players" as View },
        { label: "Équipes", n: data.teams.length, icon: LayoutGrid, view: "teams" as View },
        { label: "Compétitions", n: data.chaseHistory.length + data.speedHistory.length, icon: Trophy, view: "chase-history" as View }].map(s =>
        <button className="stat-card" key={s.label} onClick={() => go(s.view)}><span className="stat-icon"><s.icon size={20}/></span><span><small>{s.label}</small><strong>{s.n}</strong></span><MoveUpRight size={16} className="stat-arrow"/></button>)}
    </div>
    <div className="section-title"><div><div className="eyebrow">Accès rapide</div><h2>Disciplines</h2></div></div>
    <div className="discipline-grid">{cards.map(c => <button className={"discipline-card " + c.color} key={c.title} onClick={() => go(c.view)}>
      <div className="discipline-top"><span className="discipline-icon"><c.icon size={23}/></span><span className="mini-tag">{c.tag}</span></div>
      <h3>{c.title}</h3><p>{c.desc}</p><div className="card-link">{c.tag === "À venir" ? "Découvrir" : "Créer une compétition"} <ArrowRight size={16}/></div>
    </button>)}</div>
    <div className="section-title recent-title"><div><div className="eyebrow">Activité</div><h2>Compétitions récentes</h2></div><ArrowDownRight size={20}/></div>
    {recent.length ? <div className="panel recent-list">{recent.map(c => <button key={c.type + c.id} className="recent-row" onClick={() => go(c.view)}>
      {c.type === "chase" ? <Flag size={19}/> : <Gauge size={19}/>}<span className="grow"><strong>{c.name}</strong><small>{c.type === "chase" ? "Chase Tag" : "Speedrun"} · {c.date}</small></span><ArrowRight size={16}/></button>)}</div> :
      <div className="quiet-panel">Aucune compétition enregistrée pour le moment.</div>}
  </>;
}

