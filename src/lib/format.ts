// Formate une duree en millisecondes au format mm:ss.cs.
export function formatDurationMs(totalMs: number): string {
  const safeMs = Math.max(0, Math.floor(totalMs));
  const minutes = Math.floor(safeMs / 60000);
  const seconds = Math.floor((safeMs % 60000) / 1000);
  const centiseconds = Math.floor((safeMs % 1000) / 10);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

// Formate une duree en secondes au format mm:ss.
export function formatTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(minutes)}:${pad(seconds)}`;
}

// Convertit un temps saisi ("mm:ss.ms", "mm:ss" ou "ss.ms") en millisecondes.
// Retourne null si le texte n'est pas un temps valide.
export function parseDurationMs(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parts = trimmed.split(":");
  if (parts.length > 2) {
    return null;
  }
  const secondsPart = parts[parts.length - 1];
  const secondsMatch = /^(\d+)(?:\.(\d{1,3}))?$/.exec(secondsPart);
  if (!secondsMatch) {
    return null;
  }
  const seconds = Number(secondsMatch[1]);
  const millis = secondsMatch[2] ? Number(secondsMatch[2].padEnd(3, "0")) : 0;
  if (parts.length === 2) {
    if (!/^\d+$/.test(parts[0])) {
      return null;
    }
    return Number(parts[0]) * 60000 + seconds * 1000 + millis;
  }
  return seconds * 1000 + millis;
}
