// Adaptateur fichier pour le mode local : plugins Tauri fs + dialog quand
// l'application tourne sous Tauri, repli memoire + localStorage dans le
// navigateur (developpement web). Le fichier .database reste la source de
// verite : chaque ecriture persiste la base complete.

import { readTextFile, writeTextFile, exists } from "@tauri-apps/plugin-fs";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { FileStore } from "./backend";

// Presence de l'environnement Tauri dans la page courante.
export function isTauriEnvironment(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function memoryKey(path: string): string {
  return `pp_file_${path}`;
}

export class TauriFileStore implements FileStore {
  private memory = new Map<string, string>();

  async readText(path: string): Promise<string | null> {
    if (isTauriEnvironment()) {
      try {
        return await readTextFile(path);
      } catch {
        return null;
      }
    }
    const cached = this.memory.get(path) ?? localStorage.getItem(memoryKey(path));
    return cached;
  }

  async writeText(path: string, text: string): Promise<void> {
    if (isTauriEnvironment()) {
      await writeTextFile(path, text);
      return;
    }
    this.memory.set(path, text);
    localStorage.setItem(memoryKey(path), text);
  }

  async exists(path: string): Promise<boolean> {
    if (isTauriEnvironment()) {
      try {
        return await exists(path);
      } catch {
        return false;
      }
    }
    return this.memory.has(path) || localStorage.getItem(memoryKey(path)) !== null;
  }
}

// Ouvre le dialogue de choix d'un fichier .database existant.
export async function pickDatabaseFile(): Promise<string | null> {
  if (!isTauriEnvironment()) {
    return null;
  }
  const selected = await open({
    multiple: false,
    filters: [{ name: "Base Parkour Pro", extensions: ["database", "json"] }],
  });
  return typeof selected === "string" ? selected : null;
}

// Ouvre le dialogue d'enregistrement pour une nouvelle base.
export async function pickNewDatabaseFile(username: string): Promise<string | null> {
  if (!isTauriEnvironment()) {
    return null;
  }
  return await save({
    defaultPath: `parkour-pro-${username}.database`,
    filters: [{ name: "Base Parkour Pro", extensions: ["database"] }],
  });
}

// Telechargement d'un texte dans le navigateur (export JSON, sauvegarde
// manuelle du .database hors Tauri).
export function downloadText(filename: string, text: string, mime = "application/json"): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Lit un fichier choisi par l'utilisateur dans le navigateur (repli web).
export function readBrowserFile(file: File): Promise<string> {
  return file.text();
}
