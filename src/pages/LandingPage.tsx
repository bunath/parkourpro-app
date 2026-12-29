// Page d'accueil : acces au mode local et carte Application Bureau
// (boutons .exe / .zip alimentes par l'API de releases GitHub).

import { useEffect, useState } from "react";
import { Download, FolderOpen, HardDrive, MonitorDown } from "lucide-react";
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
  const go = useAppStore((state) => state.go);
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
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm shadow-amber-400/20 transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
      >
        <Download className="h-4 w-4" aria-hidden="true" /> {label} ({formatSize(asset.size)})
      </a>
    );
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-10 text-zinc-100">
      <h1 className="mb-3 bg-gradient-to-b from-zinc-100 to-zinc-400 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent">
        Parkour Pro
      </h1>
      <p className="mb-12 text-base text-zinc-400">
        Competitions de chase tag et de speedrun : joueurs, equipes, arene en direct.
      </p>
      <div className="grid w-full max-w-4xl gap-5 md:grid-cols-2">
        <Card className="flex flex-col gap-3 transition-all hover:-translate-y-0.5 hover:border-zinc-700 hover:shadow-xl hover:shadow-black/30">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/10 ring-1 ring-amber-400/20">
            <FolderOpen className="h-6 w-6 text-amber-400" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-extrabold tracking-tight">Mode Local</h2>
          <p className="text-sm text-zinc-400">
            Tout est stocke dans un fichier .database, zero reseau requis.
          </p>
          <Button className="mt-auto" onClick={() => go("local-auth")}>
            Choisir le mode Local
          </Button>
        </Card>
      </div>
      <Card className="mt-5 w-full max-w-4xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/10 ring-1 ring-amber-400/20">
            <MonitorDown className="h-5 w-5 text-amber-400" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-extrabold tracking-tight">Application Bureau</h2>
          {release !== null && (
            <span className="rounded-full bg-amber-400/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/20">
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
