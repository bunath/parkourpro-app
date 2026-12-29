// Authentification locale : premier lancement = creation d'un compte (nom
// + code a 6 chiffres), la base est creee automatiquement a l'emplacement
// par defaut ; lancements suivants = connexion nom + code. Aucune
// selection de fichier.

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { isValidAccessCode } from "../lib/validation";
import { useAppStore } from "../store/appStore";
import { Button, Card, ErrorBanner, Field, NoticeBanner, TextInput } from "../components/ui";

type AuthMode = "loading" | "login" | "create" | "add";

export function LocalAuthPage() {
  const go = useAppStore((state) => state.go);
  const initLocal = useAppStore((state) => state.initLocal);
  const createLocalAccount = useAppStore((state) => state.createLocalAccount);
  const addLocalAccount = useAppStore((state) => state.addLocalAccount);
  const loginLocal = useAppStore((state) => state.loginLocal);
  const notice = useAppStore((state) => state.notice);
  const setNotice = useAppStore((state) => state.setNotice);
  const [mode, setMode] = useState<AuthMode>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");

  useEffect(() => {
    let cancelled = false;
    initLocal()
      .then((exists) => {
        if (!cancelled) {
          setMode(exists ? "login" : "create");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMode("create");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initLocal]);

  const submitLogin = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    const name = username.trim();
    if (name.length === 0) {
      setError("Saisissez votre nom d'utilisateur.");
      return;
    }
    if (!isValidAccessCode(code)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    setBusy(true);
    try {
      await loginLocal(name, code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nom d'utilisateur ou code incorrect.");
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    const name = username.trim();
    if (name.length === 0) {
      setError("Choisissez un nom d'utilisateur.");
      return;
    }
    if (!isValidAccessCode(code)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    if (code !== confirmCode) {
      setError("Le code et sa confirmation ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "add") {
        await addLocalAccount(name, code);
      } else {
        await createLocalAccount(name, code);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création du compte impossible.");
    } finally {
      setBusy(false);
    }
  };

  const resetForm = (): void => {
    setUsername("");
    setCode("");
    setConfirmCode("");
    setError(null);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-10 text-zinc-100">
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight">
        {mode === "create" ? "Créer un compte" : "Se connecter"}
      </h1>
      <Card className="w-full max-w-lg shadow-2xl shadow-black/40">
        <NoticeBanner message={notice} onClose={() => setNotice(null)} />
        <ErrorBanner message={error} />
        {mode === "loading" && (
          <p className="py-8 text-center text-sm text-zinc-400">Chargement...</p>
        )}
        {mode === "login" && (
          <form onSubmit={(event) => void submitLogin(event)} className="space-y-4">
            <Field label="Nom d'utilisateur">
              <TextInput
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoFocus
                required
              />
            </Field>
            <Field label="Code secret (6 chiffres)">
              <TextInput
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                required
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Vérification..." : "Se connecter"}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                resetForm();
                setMode("add");
              }}
            >
              Créer un compte dans cette base
            </Button>
          </form>
        )}
        {(mode === "create" || mode === "add") && (
          <form onSubmit={(event) => void submitCreate(event)} className="space-y-4">
            <p className="text-sm text-zinc-400">
              {mode === "create"
                ? "Premier lancement : créez votre compte, la base est créée automatiquement."
                : "Ajoutez un compte à la base existante."}
            </p>
            <Field label="Nom d'utilisateur">
              <TextInput
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoFocus
                required
              />
            </Field>
            <Field label="Code secret (6 chiffres)">
              <TextInput
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                required
              />
            </Field>
            <Field label="Confirmer le code secret">
              <TextInput
                value={confirmCode}
                onChange={(event) =>
                  setConfirmCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                required
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Création..." : "Créer le compte"}
            </Button>
            {mode === "add" && (
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  resetForm();
                  setMode("login");
                }}
              >
                Retour à la connexion
              </Button>
            )}
          </form>
        )}
        <Button variant="ghost" className="mt-4 w-full" onClick={() => go("landing")}>
          Retour à l'accueil
        </Button>
      </Card>
    </main>
  );
}
