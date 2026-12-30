// Mon Compte : profil, changement de code, Exporter mes donnees (JSON
// telecharge), Restaurer (remplace les donnees), Supprimer le compte.
// Nom du fichier .database, heure de derniere sauvegarde, bouton
// Sauvegarder.

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { APP_VERSION } from "../lib/constants";
import { isValidAccessCode } from "../lib/validation";
import { useAppStore } from "../store/appStore";
import { RELEASE_PAGE_URL, isNewerVersion, loadLatestRelease } from "../services/updateCheck";
import type { LatestRelease } from "../services/updateCheck";
import {
  downloadText,
  isTauriEnvironment,
  pickDatabaseFile,
  pickSaveDatabaseFile,
  readBrowserFile,
  TauriFileStore,
} from "../services/tauriFileStore";
import { Button, Card, Field, PageTitle, TextInput } from "../components/ui";

export function AccountPage() {
  const user = useAppStore((state) => state.user);
  const localBackend = useAppStore((state) => state.localBackend);
  const localFilePath = useAppStore((state) => state.localFilePath);
  const localSavedAt = useAppStore((state) => state.localSavedAt);
  const changeCode = useAppStore((state) => state.changeCode);
  const deleteAccount = useAppStore((state) => state.deleteAccount);
  const exportData = useAppStore((state) => state.exportData);
  const restoreData = useAppStore((state) => state.restoreData);
  const importLocalDatabase = useAppStore((state) => state.importLocalDatabase);
  const setError = useAppStore((state) => state.setError);
  const setNotice = useAppStore((state) => state.setNotice);

  const [oldCode, setOldCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [release, setRelease] = useState<LatestRelease | null>(null);
  const [releaseFailed, setReleaseFailed] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadLatestRelease()
      .then((info) => {
        if (cancelled) {
          return;
        }
        if (info === null) {
          setReleaseFailed(true);
        } else {
          setRelease(info);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReleaseFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const submitChangeCode = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!isValidAccessCode(oldCode) || !isValidAccessCode(newCode)) {
      setError("Les codes doivent contenir 6 chiffres.");
      return;
    }
    if (newCode !== confirmCode) {
      setError("Le nouveau code et sa confirmation ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      await changeCode(oldCode, newCode);
      setOldCode("");
      setNewCode("");
      setConfirmCode("");
      setNotice("Code modifie.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changement de code impossible.");
    } finally {
      setBusy(false);
    }
  };

  const exportMyData = (): void => {
    const { filename, text } = exportData();
    downloadText(filename, text);
    setNotice("Export telecharge.");
  };

  const restoreMyData = async (file: File): Promise<void> => {
    setBusy(true);
    try {
      await restoreData(await readBrowserFile(file));
      setNotice("Donnees restaurees.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restauration impossible.");
    } finally {
      setBusy(false);
    }
  };

  const saveLocalDatabase = async (): Promise<void> => {
    if (localBackend === null) {
      return;
    }
    setBusy(true);
    try {
      await localBackend.save();
      if (!isTauriEnvironment()) {
        downloadText(
          localFilePath ?? "parkour-pro.database",
          localBackend.serialize(),
          "application/json",
        );
      }
      setNotice("Base sauvegardee.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sauvegarde impossible.");
    } finally {
      setBusy(false);
    }
  };

  const exportDatabase = async (): Promise<void> => {
    if (localBackend === null) {
      return;
    }
    setBusy(true);
    try {
      const text = localBackend.serialize();
      if (isTauriEnvironment()) {
        const path = await pickSaveDatabaseFile();
        if (path !== null) {
          await new TauriFileStore().writeText(path, text);
          setNotice("Base exportée.");
        }
      } else {
        downloadText("parkour-pro.database", text, "application/json");
        setNotice("Base exportée.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export de la base impossible.");
    } finally {
      setBusy(false);
    }
  };

  const importDatabaseFile = async (file: File): Promise<void> => {
    setBusy(true);
    try {
      await importLocalDatabase(await readBrowserFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import de la base impossible.");
    } finally {
      setBusy(false);
    }
  };

  const importDatabase = async (): Promise<void> => {
    if (!isTauriEnvironment()) {
      importInputRef.current?.click();
      return;
    }
    setBusy(true);
    try {
      const path = await pickDatabaseFile();
      if (path === null) {
        return;
      }
      const text = await new TauriFileStore().readText(path);
      if (text === null) {
        setError("Impossible de lire ce fichier.");
        return;
      }
      await importLocalDatabase(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import de la base impossible.");
    } finally {
      setBusy(false);
    }
  };

  const submitDeleteAccount = async (): Promise<void> => {
    setBusy(true);
    try {
      await deleteAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression du compte impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Mon Compte" subtitle="Profil, securite et donnees." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Profil</h2>
          <p>
            Nom d'utilisateur : <span className="font-semibold">{user?.username}</span>
          </p>
          <div className="mt-3 space-y-2 text-sm">
            <p>
              Fichier : <span className="font-mono text-zinc-200">{localFilePath}</span>
            </p>
            <p>
              Derniere sauvegarde :{" "}
              {localSavedAt !== null
                ? new Date(localSavedAt).toLocaleTimeString("fr-FR")
                : "Jamais"}
            </p>
            <Button variant="secondary" disabled={busy} onClick={() => void saveLocalDatabase()}>
              Sauvegarder
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Changer mon code</h2>
          <form onSubmit={(event) => void submitChangeCode(event)} className="space-y-4">
            <Field label="Ancien code (6 chiffres)">
              <TextInput
                value={oldCode}
                onChange={(event) => setOldCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                required
              />
            </Field>
            <Field label="Nouveau code (6 chiffres)">
              <TextInput
                value={newCode}
                onChange={(event) => setNewCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                required
              />
            </Field>
            <Field label="Confirmer le nouveau code">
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
              {busy ? "Modification..." : "Changer le code"}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Mes donnees</h2>
          <div className="space-y-3">
            <Button variant="secondary" className="w-full" onClick={exportMyData}>
              Exporter mes donnees (JSON)
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy}
              onClick={() => restoreInputRef.current?.click()}
            >
              Restaurer mes donnees (remplace les donnees actuelles)
            </Button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file !== undefined) {
                  await restoreMyData(file);
                }
                event.target.value = "";
              }}
            />
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Base de données</h2>
          <p className="mb-3 text-sm text-zinc-400">
            La base est stockée automatiquement sur ce poste. Exportez une copie pour la
            sauvegarder, importez un fichier .database pour remplacer la base courante.
          </p>
          <div className="space-y-3">
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy}
              onClick={() => void exportDatabase()}
            >
              Exporter la base (.database)
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy}
              onClick={() => void importDatabase()}
            >
              Importer une base (remplace la base courante)
            </Button>
            <input
              ref={importInputRef}
              type="file"
              accept=".database,.json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file !== undefined) {
                  await importDatabaseFile(file);
                }
                event.target.value = "";
              }}
            />
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Mises à jour</h2>
          {release === null ? (
            <p className="text-sm text-zinc-400">
              {releaseFailed ? "Vérification impossible." : "Vérification..."}
            </p>
          ) : isNewerVersion(release.tag, APP_VERSION) ? (
            <div className="space-y-3">
              <p className="text-sm text-zinc-300">
                Nouvelle version {release.tag} disponible (version actuelle {APP_VERSION}).
              </p>
              <a
                href={release.exeUrl ?? release.zipUrl ?? RELEASE_PAGE_URL}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm shadow-amber-400/20 transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                target="_blank"
                rel="noreferrer"
              >
                Télécharger la version {release.tag}
              </a>
            </div>
          ) : (
            <p className="text-sm text-zinc-300">Tu es à jour (version {APP_VERSION}).</p>
          )}
        </Card>

        <Card className="border-red-900/60 bg-red-950/10">
          <h2 className="mb-3 text-lg font-semibold text-red-400">Zone dangereuse</h2>
          {confirmDelete ? (
            <div className="space-y-3">
              <p className="text-sm text-zinc-300">
                Supprimer definitivement votre compte et toutes vos donnees ?
              </p>
              <div className="flex gap-2">
                <Button variant="danger" disabled={busy} onClick={() => void submitDeleteAccount()}>
                  Oui, supprimer mon compte
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Annuler
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Supprimer mon compte
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}
