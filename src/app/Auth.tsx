import { useState } from "react";
import { ArrowRight, Flag, Gauge, Mail, ShieldCheck, Users } from "lucide-react";
import { api } from "../api";
import { Modal } from "../components/UI";
import { Brand } from "./Brand";
import { CourseVisual } from "./CourseVisual";

export function Auth({ onLogin, profiles }: { onLogin: (username: string, remember?: boolean) => Promise<void>; profiles: string[] }) {
  const [mode, setMode] = useState<"login" | "register">(profiles.length ? "login" : "register");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);
  const [request, setRequest] = useState(false);
  const submit = async () => {
    const username = name.trim().toLowerCase();
    setError("");
    if (!/^[a-z0-9_.-]+$/.test(username)) { setError("Utilisez des lettres, chiffres, points, tirets ou underscores."); return; }
    if (!/^\d{6}$/.test(code)) { setError("Le code doit contenir exactement 6 chiffres."); return; }
    if (mode === "register" && code !== confirm) { setError("Les codes ne correspondent pas."); return; }
    setBusy(true);
    try {
      if (mode === "register") await api.register(username, code);
      else await api.login(username, code);
      await onLogin(username, remember);
    } catch (e) { setError(String(e).replace(/^Error: /, "")); } finally { setBusy(false); }
  };
  return <div className="auth-page">
    <header className="auth-header"><Brand/><span className="version-pill"><i/> Version 4.0</span></header>
    <main className="auth-main">
      <section className="auth-story"><div className="story-grid"/>
        <div className="story-content"><div className="eyebrow accent"><span className="live-dot"/> PARKOUR-PRO</div>
          <h1>Gestion des<br/><em>compétitions</em><br/>de parkour.</h1>
          <p>Chase Tag, Speedrun et gestion des participants.</p>
        </div><CourseVisual/>
        <div className="story-footer"><span><Flag size={16}/> Chase Tag</span><span><Gauge size={16}/> Speedrun</span><span><Users size={16}/> Équipes</span></div>
      </section>
      <section className="auth-card">
        <div className="auth-card-inner"><div className="auth-icon"><ShieldCheck size={23}/></div>
          <div className="eyebrow">Espace local</div><h2>{mode === "login" ? "Connexion" : "Créer un compte"}</h2>
          <p className="muted">{mode === "login" ? "Accédez à vos compétitions et à vos équipes." : "Créez votre profil pour organiser vos compétitions."}</p>
          <div className="auth-tabs">{(["login","register"] as const).map(m => <button key={m} className={mode === m ? "active" : ""} onClick={() => { setMode(m); setError(""); setCode(""); setConfirm(""); }}>{m === "login" ? "Connexion" : "Créer un compte"}</button>)}</div>
          <form onSubmit={e => { e.preventDefault(); void submit(); }}>
            <label className="field">Nom d’utilisateur<input autoFocus autoComplete="username" placeholder="Votre identifiant" value={name} onChange={e => setName(e.target.value)}/></label>
            <label className="field">Code à 6 chiffres<input type="password" inputMode="numeric" autoComplete={mode === "login" ? "current-password" : "new-password"} maxLength={6} placeholder="••••••" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))}/></label>
            {mode === "register" && <label className="field">Confirmer le code<input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} placeholder="••••••" value={confirm} onChange={e => setConfirm(e.target.value.replace(/\D/g, ""))}/></label>}
            <label className="check-label"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/> Rester connecté</label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn primary auth-submit" disabled={busy}>{busy ? "Chargement…" : mode === "login" ? "Se connecter" : "Créer mon compte"}<ArrowRight size={18}/></button>
          </form>
          <button className="request-link" onClick={() => setRequest(true)}><Mail size={15}/> Demander un accès</button>
        </div>
      </section>
    </main>
    <footer className="auth-footer"><span>PARKOUR-PRO</span><span>Gestion de compétitions</span></footer>
    {request && <AccessRequest onClose={() => setRequest(false)}/>}
  </div>;
}
function AccessRequest({ onClose }: { onClose: () => void }) {
  const [full, setFull] = useState(""); const [email, setEmail] = useState("");
  const [name, setName] = useState(""); const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const mail = () => {
    const subject = encodeURIComponent("Demande d’accès PARKOUR-PRO");
    const body = encodeURIComponent("Nom : " + full + "\nE-mail : " + email + "\nIdentifiant souhaité : " + name + "\nMotif : " + reason);
    void api.openUrl("mailto:nathanael.bubbe@gmail.com?subject=" + subject + "&body=" + body);
  };
  const send = async () => {
    setStatus("sending");
    const admin = "nathanael.bubbe@gmail.com";
    const params = { ref: "REQ-" + Date.now().toString(36).toUpperCase(), fullname: full, email, username: name, reason,
      date: new Date().toLocaleString("fr-FR"), admin_email: admin, app_url: "https://parkour.nathabu.fr" };
    const deliver = (template: string, to: string, toName: string) => fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ service_id: "service_8yvsmuw", template_id: template, user_id: "gaeOM1Pfkt5tt5qTn",
        template_params: { ...params, to_email: to, to_name: toName } })
    }).then(r => r.ok);
    const results = await Promise.allSettled([deliver("template_fp96vk1", admin, "Admin PARKOUR-PRO"), deliver("template_2isxw3b", email, full)]);
    setStatus(results[0].status === "fulfilled" && results[0].value ? "sent" : "failed");
  };
  return <Modal title="Demander un accès" onClose={onClose}>{status === "sent" ? <><p className="muted">Votre demande a été envoyée.</p><div className="modal-actions"><button className="btn primary" onClick={onClose}>Fermer</button></div></> :
    <form onSubmit={e => { e.preventDefault(); void send(); }}>
    <label className="field">Nom complet<input required value={full} onChange={e => setFull(e.target.value)}/></label>
    <label className="field">E-mail<input required type="email" value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label className="field">Identifiant souhaité<input required value={name} onChange={e => setName(e.target.value)}/></label>
    <label className="field">Motif<textarea required value={reason} onChange={e => setReason(e.target.value)}/></label>
    {status === "failed" && <p className="error">L’envoi est indisponible. Vous pouvez ouvrir votre application mail.</p>}
    <div className="modal-actions"><button className="btn secondary" type="button" onClick={onClose}>Annuler</button>
      {status === "failed" && <button className="btn secondary" type="button" onClick={mail}>Ouvrir mon mail</button>}
      <button className="btn primary" disabled={status === "sending"}>{status === "sending" ? "Envoi…" : "Envoyer la demande"}</button></div>
  </form>}</Modal>;
}

