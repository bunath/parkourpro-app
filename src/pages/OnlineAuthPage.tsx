// Authentification en ligne : onglet Connexion (nom + code 6 chiffres,
// "Rester connecte (30 jours)") et onglet Demander l'acces (reference
// REQ-... affichee apres envoi, notification Discord cote serveur).

import { useState } from "react";
import type { FormEvent } from "react";
import { isValidAccessCode } from "../lib/validation";
import { isOnlineConfigured, useAppStore } from "../store/appStore";
import { Button, Card, ErrorBanner, Field, TextInput } from "../components/ui";

export function OnlineAuthPage() {
  const go = useAppStore((state) => state.go);
  const loginOnline = useAppStore((state) => state.loginOnline);
  const backend = useAppStore((state) => state.backend);
  const [tab, setTab] = useState<"login" | "request">("login");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullname, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [wantedUsername, setWantedUsername] = useState("");
  const [reason, setReason] = useState("");
  const [requestRef, setRequestRef] = useState<string | null>(null);

  const configured = isOnlineConfigured();

  const submitLogin = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (!isValidAccessCode(code)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    setBusy(true);
    try {
      await loginOnline(username.trim(), code, remember);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (backend === null) {
      setError("Backend en ligne non initialise.");
      return;
    }
    setBusy(true);
    try {
      const { ref } = await backend.requestAccess({
        fullname: fullname.trim(),
        email: email.trim(),
        username: wantedUsername.trim(),
        reason: reason.trim(),
      });
      setRequestRef(ref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demande impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-10 text-zinc-100">
      <h1 className="mb-6 text-3xl font-bold">Mode En ligne</h1>
      {!configured && (
        <p
          role="alert"
          className="mb-4 max-w-md rounded-lg border border-amber-800 bg-amber-950 px-4 py-2 text-sm text-amber-200"
        >
          Le mode en ligne n'est pas configure : l'URL de l'API n'est pas renseignee dans
          l'application. Le mode local reste disponible.
        </p>
      )}
      <Card className="w-full max-w-md">
        <div className="mb-4 flex gap-2" role="tablist" aria-label="Authentification">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            onClick={() => setTab("login")}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${tab === "login" ? "bg-amber-400 text-zinc-950" : "bg-zinc-800 text-zinc-300"}`}
          >
            Connexion
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "request"}
            onClick={() => setTab("request")}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${tab === "request" ? "bg-amber-400 text-zinc-950" : "bg-zinc-800 text-zinc-300"}`}
          >
            Demander l'acces
          </button>
        </div>
        <ErrorBanner message={error} />
        {tab === "login" ? (
          <form onSubmit={(event) => void submitLogin(event)} className="space-y-4">
            <Field label="Nom d'utilisateur">
              <TextInput
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
              />
            </Field>
            <Field label="Code secret (6 chiffres)">
              <TextInput
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="current-password"
                required
              />
            </Field>
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              Rester connecte (30 jours)
            </label>
            <Button type="submit" disabled={busy || !configured} className="w-full">
              {busy ? "Connexion..." : "Se connecter"}
            </Button>
          </form>
        ) : requestRef !== null ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-zinc-300">
              Demande enregistree. Un administrateur va l'examiner.
            </p>
            <p className="text-sm text-zinc-400">Votre reference :</p>
            <p className="font-mono text-2xl font-bold text-amber-400">{requestRef}</p>
            <p className="text-xs text-zinc-500">Conservez-la pour suivre votre demande.</p>
            <Button variant="secondary" className="w-full" onClick={() => setTab("login")}>
              Retour a la connexion
            </Button>
          </div>
        ) : (
          <form onSubmit={(event) => void submitRequest(event)} className="space-y-4">
            <Field label="Nom complet">
              <TextInput
                value={fullname}
                onChange={(event) => setFullname(event.target.value)}
                required
              />
            </Field>
            <Field label="E-mail">
              <TextInput
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>
            <Field label="Nom d'utilisateur souhaite">
              <TextInput
                value={wantedUsername}
                onChange={(event) => setWantedUsername(event.target.value)}
                required
              />
            </Field>
            <Field label="Motif">
              <TextInput
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
              />
            </Field>
            <Button type="submit" disabled={busy || !configured} className="w-full">
              {busy ? "Envoi..." : "Envoyer la demande"}
            </Button>
          </form>
        )}
        <Button variant="ghost" className="mt-4 w-full" onClick={() => go("landing")}>
          Retour a l'accueil
        </Button>
      </Card>
    </main>
  );
}
