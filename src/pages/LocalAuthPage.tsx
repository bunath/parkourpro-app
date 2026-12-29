// Authentification locale en 3 etapes : (1) ouvrir un fichier .database
// existant (dialogue Tauri + glisser-deposer) ou creer une base, (2)
// choisir un compte dans la base, (3) saisir le code, verifie contre le
// fichier.

import { useRef, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { FilePlus2, FolderOpen } from "lucide-react";
import { isValidAccessCode } from "../lib/validation";
import { createLocalBackend, useAppStore } from "../store/appStore";
import {
  downloadText,
  isTauriEnvironment,
  pickDatabaseFile,
  pickNewDatabaseFile,
  readBrowserFile,
  TauriFileStore,
} from "../services/tauriFileStore";
import { Button, Card, ErrorBanner, Field, Stepper, TextInput } from "../components/ui";

export function LocalAuthPage() {
  const go = useAppStore((state) => state.go);
  const setLocalBackend = useAppStore((state) => state.setLocalBackend);
  const loginLocal = useAppStore((state) => state.loginLocal);
  const localBackend = useAppStore((state) => state.localBackend);
  const localFilePath = useAppStore((state) => state.localFilePath);
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newCode, setNewCode] = useState("");
  const [accountUsername, setAccountUsername] = useState("");
  const [accountCode, setAccountCode] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [showCreateAccount, setShowCreateAccount] = useState(false);

  const usernames = localBackend?.listUsernames() ?? [];

  const openDatabaseText = async (path: string, text: string): Promise<void> => {
    setError(null);
    setBusy(true);
    try {
      const backend = createLocalBackend(path);
      await backend.loadFromText(text);
      setLocalBackend(backend, path);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fichier .database invalide.");
    } finally {
      setBusy(false);
    }
  };

  const openWithDialog = async (): Promise<void> => {
    if (isTauriEnvironment()) {
      const path = await pickDatabaseFile();
      if (path === null) {
        return;
      }
      const store = new TauriFileStore();
      const text = await store.readText(path);
      if (text === null) {
        setError("Impossible de lire ce fichier.");
        return;
      }
      await openDatabaseText(path, text);
      return;
    }
    fileInputRef.current?.click();
  };

  const onDropFile = async (event: DragEvent): Promise<void> => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file === undefined) {
      return;
    }
    await openDatabaseText(file.name, await readBrowserFile(file));
  };

  const createDatabase = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (!isValidAccessCode(newCode)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    setBusy(true);
    try {
      const username = newUsername.trim();
      let path = `parkour-pro-${username}.database`;
      if (isTauriEnvironment()) {
        path = (await pickNewDatabaseFile(username)) ?? path;
      }
      const backend = createLocalBackend(path);
      await backend.createDatabase(username, newCode);
      setLocalBackend(backend, path);
      if (!isTauriEnvironment()) {
        downloadText(path, backend.serialize(), "application/json");
      }
      await loginLocal(username, newCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation de la base impossible.");
    } finally {
      setBusy(false);
    }
  };

  const createAccount = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (localBackend === null) {
      return;
    }
    if (!isValidAccessCode(accountCode)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    try {
      localBackend.createAccount(accountUsername.trim(), accountCode);
      await localBackend.save();
      setSelectedUser(accountUsername.trim());
      setShowCreateAccount(false);
      setAccountUsername("");
      setAccountCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation du compte impossible.");
    }
  };

  const submitLogin = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (selectedUser === null) {
      setError("Choisissez un compte.");
      return;
    }
    if (!isValidAccessCode(loginCode)) {
      setError("Le code doit contenir 6 chiffres.");
      return;
    }
    setBusy(true);
    try {
      await loginLocal(selectedUser, loginCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nom d'utilisateur ou code incorrect.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-10 text-zinc-100">
      <h1 className="mb-6 text-3xl font-bold">Mode Local</h1>
      <Card className="w-full max-w-lg">
        <Stepper steps={["Base de donnees", "Compte", "Code secret"]} current={step - 1} />
        <ErrorBanner message={error} />
        {step === 1 && (
          <div className="space-y-6">
            <div
              role="button"
              tabIndex={0}
              aria-label="Ouvrir un fichier .database"
              onClick={() => void openWithDialog()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void openWithDialog();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => void onDropFile(event)}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center ${dragOver ? "border-amber-400 bg-zinc-800" : "border-zinc-700 bg-zinc-900"}`}
            >
              <FolderOpen className="mx-auto mb-2 h-8 w-8 text-amber-400" aria-hidden="true" />
              <p className="font-semibold">Ouvrir un fichier .database existant</p>
              <p className="text-sm text-zinc-400">
                Cliquez pour choisir le fichier, ou glissez-le ici.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".database,.json"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file !== undefined) {
                    await openDatabaseText(file.name, await readBrowserFile(file));
                  }
                }}
              />
            </div>
            <div className="border-t border-zinc-800 pt-6">
              <h2 className="mb-3 flex items-center gap-2 font-semibold">
                <FilePlus2 className="h-5 w-5 text-amber-400" aria-hidden="true" />
                Ou creer une base
              </h2>
              <form onSubmit={(event) => void createDatabase(event)} className="space-y-4">
                <Field label="Nom d'utilisateur">
                  <TextInput
                    value={newUsername}
                    onChange={(event) => setNewUsername(event.target.value)}
                    required
                  />
                </Field>
                <Field label="Code secret (6 chiffres)">
                  <TextInput
                    value={newCode}
                    onChange={(event) =>
                      setNewCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    inputMode="numeric"
                    required
                  />
                </Field>
                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? "Creation..." : "Creer la base"}
                </Button>
              </form>
              <p className="mt-3 text-xs text-zinc-500">
                Le fichier s'appellera parkour-pro-&lt;nom&gt;.database.
              </p>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">
              Fichier ouvert : <span className="font-mono text-zinc-200">{localFilePath}</span>
            </p>
            {usernames.length === 0 ? (
              <p className="text-sm text-zinc-400">Aucun compte dans cette base.</p>
            ) : (
              <ul className="space-y-2">
                {usernames.map((username) => (
                  <li key={username}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUser(username);
                        setStep(3);
                      }}
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-left font-semibold hover:border-amber-400"
                    >
                      {username}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {showCreateAccount ? (
              <form
                onSubmit={(event) => void createAccount(event)}
                className="space-y-4 border-t border-zinc-800 pt-4"
              >
                <Field label="Nom d'utilisateur">
                  <TextInput
                    value={accountUsername}
                    onChange={(event) => setAccountUsername(event.target.value)}
                    required
                  />
                </Field>
                <Field label="Code secret (6 chiffres)">
                  <TextInput
                    value={accountCode}
                    onChange={(event) =>
                      setAccountCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    inputMode="numeric"
                    required
                  />
                </Field>
                <Button type="submit" className="w-full">
                  Creer le compte
                </Button>
              </form>
            ) : (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setShowCreateAccount(true)}
              >
                Creer un compte dans cette base
              </Button>
            )}
            <Button variant="ghost" className="w-full" onClick={() => setStep(1)}>
              Changer de fichier
            </Button>
          </div>
        )}
        {step === 3 && selectedUser !== null && (
          <form onSubmit={(event) => void submitLogin(event)} className="space-y-4">
            <p className="text-sm text-zinc-400">
              Compte : <span className="font-semibold text-zinc-100">{selectedUser}</span>
            </p>
            <Field label="Code secret (6 chiffres)">
              <TextInput
                value={loginCode}
                onChange={(event) =>
                  setLoginCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                autoFocus
                required
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Verification..." : "Se connecter"}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep(2)}>
              Changer de compte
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
