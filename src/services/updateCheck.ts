// Vérification des mises à jour : interroge la dernière release GitHub
// et compare son tag avec la version courante.

import { RELEASES_API_URL, REPO_URL } from "../lib/constants";

export interface LatestRelease {
  tag: string;
  exeUrl: string | null;
  zipUrl: string | null;
}

export const RELEASE_PAGE_URL = `${REPO_URL}/releases/latest`;

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

function findAssetUrl(assets: ReleaseAsset[], extension: string): string | null {
  return (
    assets.find((asset) => asset.name.includes("setup") && asset.name.endsWith(extension))
      ?.browser_download_url ?? null
  );
}

export async function loadLatestRelease(): Promise<LatestRelease | null> {
  try {
    const response = await fetch(RELEASES_API_URL);
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      tag_name: string;
      assets: ReleaseAsset[];
    };
    return {
      tag: data.tag_name,
      exeUrl: findAssetUrl(data.assets, ".exe"),
      zipUrl: findAssetUrl(data.assets, ".zip"),
    };
  } catch {
    return null;
  }
}

function parseVersion(version: string): number[] {
  return version
    .replace(/^v/, "")
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
}

export function isNewerVersion(tag: string, current: string): boolean {
  const next = parseVersion(tag);
  const base = parseVersion(current);
  for (let index = 0; index < Math.max(next.length, base.length); index += 1) {
    const newer = next[index] ?? 0;
    const older = base[index] ?? 0;
    if (newer !== older) {
      return newer > older;
    }
  }
  return false;
}
