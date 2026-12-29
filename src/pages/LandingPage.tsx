// Page d'accueil : choix du mode (en ligne / local) et carte Application
// Bureau (boutons .exe / .zip alimentes par l'API de releases GitHub, URL
// corrigee bunath/parkourpro).

import { useEffect, useState } from "react";
import { Cloud, Download, FolderOpen, HardDrive, MonitorDown } from "lucide-react";
import { RELEASES_API_URL, REPO_URL } from "../lib/constants";
import { useAppStore } from "../store/appStore";
import { Button, Card } from "../components/ui";

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface ReleaseInfo {
  tag: string;
  exe: ReleaseAsset | null;
  zip: ReleaseAsset | null;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }
  return `${Math.round(bytes / 1024)} Ko`;
}

async function loadRelease(): Promise<ReleaseInfo | null> {
  const response = await fetch(RELEASES_API_URL);
  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as {
    tag_name: string;
    assets: ReleaseAsset[];
  };
  const find = (extension: string): ReleaseAsset | null =>
    data.assets.find((asset) => asset.name.includes("setup") && asset.name.endsWith(extension)) ??
    null;
  return { tag: data.tag_name, exe: find(".exe"), zip: find(".zip") };
}

export function LandingPage() {
  const chooseMode = useAppStore((state) => state.chooseMode);
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [releaseFailed, setReleaseFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadRelease()
      .then((info) => {
        if (!cancelled) {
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

  const downloadButton = (asset: ReleaseAsset | null, label: string) => {
    if (releaseFailed || release === null || asset === null) {
      return (
        <Button variant="secondary" disabled className="w-full">
          <Download className="h-4 w-4" aria-hidden="true" /> {label} : Non disponible
        </Button>
      );
    }
    return (
      <a
        href={asset.browser_download_url}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-300"
      >
        <Download className="h-4 w-4" aria-hidden="true" /> {label} ({formatSize(asset.size)})
      </a>
    );
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-10 text-zinc-100">
      <h1 className="mb-2 text-4xl font-bold">Parkour Pro</h1>
      <p className="mb-10 text-zinc-400">
        Competitions de chase tag et de speedrun : joueurs, equipes, arene en direct.
      </p>
      <div className="grid w-full max-w-4xl gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <Cloud className="h-8 w-8 text-amber-400" aria-hidden="true" />
          <h2 className="text-xl font-bold">Mode En ligne</h2>
          <p className="text-sm text-zinc-400">
            Base centralisee, synchronisation multi-appareils, historique cloud, acces sur demande
            validee.
          </p>
          <Button className="mt-auto" onClick={() => chooseMode("online")}>
            Choisir le mode En ligne
          </Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <FolderOpen className="h-8 w-8 text-amber-400" aria-hidden="true" />
          <h2 className="text-xl font-bold">Mode Local</h2>
          <p className="text-sm text-zinc-400">
            Tout est stocke dans un fichier .database, zero reseau requis.
          </p>
          <Button className="mt-auto" onClick={() => chooseMode("local")}>
            Choisir le mode Local
          </Button>
        </Card>
      </div>
      <Card className="mt-4 w-full max-w-4xl">
        <div className="mb-3 flex items-center gap-2">
          <MonitorDown className="h-6 w-6 text-amber-400" aria-hidden="true" />
          <h2 className="text-xl font-bold">Application Bureau</h2>
          {release !== null && (
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
              Version {release.tag}
            </span>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {downloadButton(release?.exe ?? null, ".exe (installeur Windows x64)")}
          {downloadButton(release?.zip ?? null, ".zip (portable)")}
        </div>
        <p className="mt-3 text-sm text-zinc-400">
          <HardDrive className="mr-1 inline h-4 w-4" aria-hidden="true" />
          Code source :{" "}
          <a href={REPO_URL} className="text-amber-300 underline" target="_blank" rel="noreferrer">
            {REPO_URL}
          </a>
        </p>
      </Card>
    </main>
  );
}
