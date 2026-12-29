// Fenetre scores (deuxieme fenetre Tauri "scores", 1280x720) : attente,
// compte a rebours 3-2-1, vue chase, vue speed, fin avec podium et
// confettis. En ligne, lecture via getLive (poll regulier) ; en local,
// evenement Tauri emis par la fenetre principale.

import { useEffect, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import { API_BASE_URL, COUNTDOWN_MS } from "../lib/constants";
import { formatDurationMs } from "../lib/format";
import type { LiveCountdown, LiveEndedPayload, LivePayload } from "../lib/types";
import { OnlineBackend } from "../services/backend";
import {
  LIVE_STORAGE_KEY,
  SCORES_TEAM_COLORS,
  COUNTDOWN_STORAGE_KEY,
  subscribeLive,
} from "../services/live";

function isEnded(payload: LivePayload): payload is LiveEndedPayload {
  return "ended" in payload && payload.ended === true;
}

const CONFETTI_COLORS = ["#f59e0b", "#ec4899", "#2dd4bf", "#6366f1", "#eab308"];

function Confetti() {
  const pieces = Array.from({ length: 50 }, (_, index) => ({
    left: (index * 37) % 100,
    delay: (index % 10) * 0.15,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  }));
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="absolute top-0 h-3 w-2 animate-bounce"
          style={{
            left: `${piece.left}%`,
            backgroundColor: piece.color,
            animationDelay: `${piece.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

export function ScoresView() {
  const [live, setLive] = useState<LivePayload | null>(null);
  const [countdown, setCountdown] = useState<LiveCountdown | null>(null);
  const [now, setNow] = useState(Date.now());
  const [names, setNames] = useState<{
    players: Record<string, string>;
    teams: Record<string, string>;
  }>({
    players: {},
    teams: {},
  });
  const liveRef = useRef<LivePayload | null>(null);
  liveRef.current = live;

  const readNames = (): void => {
    try {
      const stored = localStorage.getItem("pp_live_names");
      if (stored !== null) {
        setNames(
          JSON.parse(stored) as { players: Record<string, string>; teams: Record<string, string> },
        );
      }
    } catch {
      // Aucune table de noms, les identifiants sont affiches tels quels.
    }
  };

  const playerName = (id: string | null): string => {
    if (id === null) {
      return "-";
    }
    return names.players[id] ?? id;
  };

  const teamName = (id: string | null): string => {
    if (id === null) {
      return "-";
    }
    return names.teams[id] ?? id;
  };

  useEffect(() => {
    const unsubscribe = subscribeLive(
      (payload) => {
        setLive(payload);
        readNames();
      },
      (value) => setCountdown(value),
    );
    readNames();
    try {
      const stored = localStorage.getItem(LIVE_STORAGE_KEY);
      if (stored !== null) {
        setLive(JSON.parse(stored) as LivePayload);
      }
      const storedCountdown = localStorage.getItem(COUNTDOWN_STORAGE_KEY);
      if (storedCountdown !== null) {
        const parsed = JSON.parse(storedCountdown) as LiveCountdown;
        if (Date.now() - parsed.ts < COUNTDOWN_MS) {
          setCountdown(parsed);
        }
      }
    } catch {
      // Aucun etat conserve, l'affichage reste en attente.
    }
    return unsubscribe;
  }, []);

  // Horloge d'affichage pour le compte a rebours et les chronos.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);

  // Compte a rebours de depart : efface apres sa duree de validite.
  useEffect(() => {
    if (countdown === null) {
      return;
    }
    const remaining = COUNTDOWN_MS - (Date.now() - countdown.ts);
    if (remaining <= 0) {
      setCountdown(null);
      return;
    }
    const timer = window.setTimeout(() => setCountdown(null), remaining);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  // En ligne : poll regulier de l'etat live via getLive.
  useEffect(() => {
    if (API_BASE_URL.length === 0) {
      return;
    }
    let username: string | null = null;
    try {
      username = localStorage.getItem("pp_live_user");
    } catch {
      username = null;
    }
    if (username === null) {
      return;
    }
    const backend = new OnlineBackend();
    const poll = async (): Promise<void> => {
      try {
        const state = await backend.getLive(username as string);
        if (state !== null) {
          setLive(state);
        }
      } catch {
        // Serveur injoignable : on garde le dernier etat recu par evenement.
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 2000);
    return () => window.clearInterval(timer);
  }, []);

  const resetToWaiting = (): void => {
    setLive(null);
    setCountdown(null);
    try {
      localStorage.removeItem(LIVE_STORAGE_KEY);
      localStorage.removeItem(COUNTDOWN_STORAGE_KEY);
    } catch {
      // Stockage indisponible, l'affichage est deja reinitialise.
    }
  };

  if (countdown !== null) {
    const elapsed = now - countdown.ts;
    const count = 3 - Math.floor(elapsed / 1000);
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 text-zinc-100">
        <p className="mb-4 text-xl text-zinc-400">{countdown.competName}</p>
        <p className="text-9xl font-black text-amber-400">{count > 0 ? count : "C'est parti !"}</p>
      </main>
    );
  }

  if (live === null) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-950 px-6 text-center text-zinc-100">
        <Trophy className="h-12 w-12 text-amber-400" aria-hidden="true" />
        <h1 className="text-3xl font-bold">En attente de la competition...</h1>
        <p className="text-zinc-400">
          Lancez une competition chase ou speedrun depuis la fenetre principale.
        </p>
      </main>
    );
  }

  if (isEnded(live)) {
    const winnerName =
      live.type === "chase"
        ? live.winner !== null
          ? teamName(live.winner)
          : "Match nul"
        : playerName(live.winner);
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-950 px-6 text-center text-zinc-100">
        <Confetti />
        <p className="text-xl text-zinc-400">{live.competName}</p>
        <h1 className="text-5xl font-black text-amber-400">VAINQUEUR</h1>
        <p className="text-3xl font-bold">{winnerName}</p>
        {live.type === "chase" && live.scores !== null && (
          <ol className="w-full max-w-md space-y-2 text-left">
            {Object.entries(live.scores)
              .sort((a, b) => b[1] - a[1])
              .map(([teamId, score], index) => (
                <li key={teamId} className="flex justify-between rounded-lg bg-zinc-900 px-4 py-2">
                  <span>
                    {index + 1}. {teamName(teamId)}
                  </span>
                  <span className="font-mono font-semibold">
                    {score} point{score > 1 ? "s" : ""}
                  </span>
                </li>
              ))}
          </ol>
        )}
        {live.type === "speed" && live.results !== null && (
          <ol className="w-full max-w-md space-y-2 text-left">
            {[...live.results]
              .sort((a, b) => a.totalMs - b.totalMs)
              .map((result, index) => (
                <li
                  key={result.player}
                  className="flex justify-between rounded-lg bg-zinc-900 px-4 py-2"
                >
                  <span>
                    {index + 1}. {playerName(result.player)}
                  </span>
                  <span className="font-mono">{formatDurationMs(result.totalMs)}</span>
                </li>
              ))}
          </ol>
        )}
        <button
          type="button"
          onClick={resetToWaiting}
          className="rounded-lg bg-amber-400 px-6 py-3 font-semibold text-zinc-950 hover:bg-amber-300"
        >
          Nouvelle competition
        </button>
      </main>
    );
  }

  if (live.type === "chase") {
    const timerMs =
      live.targetEpoch !== null && live.running
        ? Math.max(0, live.targetEpoch - now)
        : live.timerMs;
    return (
      <main className="min-h-screen bg-zinc-950 px-8 py-6 text-zinc-100">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{live.competName}</h1>
            <p className="text-zinc-400">
              Manche {live.manche}
              {live.rounds !== null ? ` / ${live.rounds}` : ""}
            </p>
          </div>
          <p className="font-mono text-5xl font-bold text-amber-400">{formatDurationMs(timerMs)}</p>
        </header>
        <div className="grid gap-4 md:grid-cols-2">
          {live.teams.map((team) => (
            <section
              key={team.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-6"
              style={{
                borderTop: `4px solid ${SCORES_TEAM_COLORS[team.colorIdx % SCORES_TEAM_COLORS.length]}`,
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">{team.name}</h2>
                <span className="text-3xl font-black">{team.score}</span>
              </div>
              <p className="mb-2 text-lg font-semibold">
                {team.isChat ? "Chat" : team.isSouris ? "Souris" : ""}
              </p>
              <p className="text-2xl">{playerName(team.currentPlayer)}</p>
              <p className="mt-2 text-sm text-zinc-400">Suivant : {playerName(team.nextPlayer)}</p>
            </section>
          ))}
        </div>
      </main>
    );
  }

  const timerMs = live.startEpoch !== null && live.running ? now - live.startEpoch : live.timerMs;
  return (
    <main className="min-h-screen bg-zinc-950 px-8 py-6 text-zinc-100">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{live.competName}</h1>
          <p className="text-zinc-400">
            Passage {live.currentIdx + 1} / {live.total} : {playerName(live.currentPlayer)}
            {live.currentTeam !== null ? ` (${teamName(live.currentTeam)})` : ""}
          </p>
        </div>
        <p className="font-mono text-5xl font-bold text-amber-400">{formatDurationMs(timerMs)}</p>
      </header>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-800 text-zinc-400">
            <th className="py-2">Rang</th>
            <th>Joueur</th>
            <th>Equipe</th>
            <th>Temps brut</th>
            <th>Fautes</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {[...live.results]
            .sort((a, b) => a.totalMs - b.totalMs)
            .map((result, index) => (
              <tr key={result.player} className="border-b border-zinc-900">
                <td className="py-2">{index + 1}</td>
                <td>{playerName(result.player)}</td>
                <td>{teamName(result.team)}</td>
                <td className="font-mono">{formatDurationMs(result.rawMs)}</td>
                <td>{result.faults}</td>
                <td className="font-mono font-semibold">{formatDurationMs(result.totalMs)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </main>
  );
}
