// Arene chase : cartes equipes (role, joueur courant, prochain, score),
// panneau de selection manuelle avant chaque manche, chrono compte a
// rebours (RAF, pause/reprise), boutons Touchee / Echappee / Terminer,
// plein ecran, fenetre scores.

import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize, MonitorPlay, Pause, Play } from "lucide-react";
import { formatDurationMs } from "../lib/format";
import { useAppStore } from "../store/appStore";
import {
  buildChaseLivePayload,
  confirmSelection,
  endChase,
  escape,
  getCurrentChatPlayerId,
  getCurrentSourisPlayerId,
  startManche,
  toChaseCompetition,
  touch,
  type ChaseSelection,
  type ChaseState,
} from "../services/chase";
import { openScoresWindow } from "../services/live";
import { useCountdownTimer } from "../hooks/useTimer";
import { Button, Card, PageTitle } from "../components/ui";
import { CountdownOverlay } from "../components/CountdownOverlay";

export function ChaseArenaPage() {
  const game = useAppStore((state) => state.chaseGame);
  const [showCountdown, setShowCountdown] = useState(true);
  const [roles, setRoles] = useState<Record<string, "chat" | "souris" | null>>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remainingRef = useRef(0);
  const timer = useCountdownTimer(() => {
    const current = useAppStore.getState().chaseGame;
    if (current !== null && current.running) {
      void applyOutcome("escape", 0);
    }
  });
  remainingRef.current = timer.remainingMs;

  // Publication live : a chaque changement d'etat, et toutes les 2 s
  // pendant que le chrono tourne.
  const publish = async (): Promise<void> => {
    const current = useAppStore.getState().chaseGame;
    if (current === null) {
      return;
    }
    await useAppStore.getState().publishLiveState(
      buildChaseLivePayload(current, {
        timer: formatDurationMs(remainingRef.current),
        timerMs: remainingRef.current,
        targetEpoch: timer.paused ? null : timer.targetEpoch,
        running: timer.running,
      }),
    );
  };

  useEffect(() => {
    if (game !== null) {
      void publish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  useEffect(() => {
    if (!timer.running) {
      return;
    }
    const interval = window.setInterval(() => void publish(), 2000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer.running]);

  // Selection manuelle par defaut : roles et joueurs courants du moteur.
  useEffect(() => {
    if (game === null || game.selectionConfirmed || game.running || game.finished) {
      return;
    }
    const nextRoles: Record<string, "chat" | "souris" | null> = {};
    const nextChosen: Record<string, string> = {};
    for (const team of game.teams) {
      nextRoles[team.id] =
        team.id === game.chatTeamId ? "chat" : team.id === game.sourisTeamId ? "souris" : null;
      const order = game.teamOrders[team.id];
      const idx =
        team.id === game.chatTeamId ? game.chatPlayerIdx[team.id] : game.sourisPlayerIdx[team.id];
      nextChosen[team.id] = order[idx] ?? order[0] ?? "";
    }
    setRoles(nextRoles);
    setChosen(nextChosen);
  }, [game]);

  if (game === null) {
    return (
      <div>
        <PageTitle title="Arene Chase Tag" subtitle="Aucune competition en cours." />
        <Button onClick={() => useAppStore.getState().go("chase-new")}>
          Creer une competition
        </Button>
      </div>
    );
  }

  const finishGame = async (finalGame: ChaseState): Promise<void> => {
    timer.stop();
    setBusy(true);
    try {
      const store = useAppStore.getState();
      const competition = toChaseCompetition(finalGame, store.user?.username ?? "");
      await store.saveChaseCompetition(competition);
      await store.publishLiveState({
        type: "chase",
        competName: finalGame.name,
        ended: true,
        winner: finalGame.winner,
        scores: finalGame.scores,
        results: null,
        ts: Date.now(),
      });
      store.setChaseGame(null);
      store.go("chase-history");
    } finally {
      setBusy(false);
    }
  };

  const applyOutcome = async (kind: "touch" | "escape", timeRemainingMs: number): Promise<void> => {
    const current = useAppStore.getState().chaseGame;
    if (current === null || !current.running) {
      return;
    }
    const next =
      kind === "touch" ? touch(current, timeRemainingMs) : escape(current, timeRemainingMs);
    timer.stop();
    if (next.finished) {
      await finishGame(next);
      return;
    }
    useAppStore.getState().setChaseGame(next);
  };

  const confirmManualSelection = (): void => {
    const chatTeamId = game.teams.find((team) => roles[team.id] === "chat")?.id;
    const sourisTeamId = game.teams.find((team) => roles[team.id] === "souris")?.id;
    if (chatTeamId === undefined || sourisTeamId === undefined) {
      useAppStore
        .getState()
        .setError("Choisissez un chat et une souris dans des equipes differentes.");
      return;
    }
    const selection: ChaseSelection = {
      chatTeamId,
      chatPlayerId: chosen[chatTeamId] ?? "",
      sourisTeamId,
      sourisPlayerId: chosen[sourisTeamId] ?? "",
    };
    try {
      const confirmed = confirmSelection(game, selection);
      const started = startManche(confirmed);
      useAppStore.getState().setChaseGame(started);
      timer.start(started.durationMs);
    } catch (err) {
      useAppStore.getState().setError(err instanceof Error ? err.message : "Selection invalide.");
    }
  };

  const toggleFullscreen = async (): Promise<void> => {
    if (document.fullscreenElement !== null) {
      await document.exitFullscreen();
      setIsFullscreen(false);
    } else {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    }
  };

  const store = useAppStore.getState();
  const playerName = (id: string): string => store.playerName(id);
  const teamById = (id: string) => game.teams.find((team) => team.id === id);

  const currentChat = (() => {
    try {
      return getCurrentChatPlayerId(game);
    } catch {
      return "";
    }
  })();
  const currentSouris = (() => {
    try {
      return getCurrentSourisPlayerId(game);
    } catch {
      return "";
    }
  })();

  const teamCard = (teamId: string) => {
    const team = teamById(teamId);
    if (team === undefined) {
      return null;
    }
    const order = game.teamOrders[team.id];
    const isChat = team.id === game.chatTeamId;
    const isSouris = team.id === game.sourisTeamId;
    const idx = isChat ? game.chatPlayerIdx[team.id] : game.sourisPlayerIdx[team.id];
    const current = order[idx] ?? null;
    const next = order.length > 0 ? order[(idx + 1) % order.length] : null;
    return (
      <Card
        key={team.id}
        className={
          isChat
            ? "border-amber-400 ring-1 ring-amber-400/30"
            : isSouris
              ? "border-sky-400 ring-1 ring-sky-400/30"
              : ""
        }
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-extrabold tracking-tight">{team.name}</h2>
          <span className="text-4xl font-black tabular-nums">{game.scores[team.id] ?? 0}</span>
        </div>
        <p
          className={`text-lg font-semibold ${
            isChat ? "text-amber-300" : isSouris ? "text-sky-300" : "text-zinc-400"
          }`}
        >
          {isChat ? "Chat" : isSouris ? "Souris" : ""}
        </p>
        <p className="mt-1 text-2xl font-semibold">
          {current !== null ? playerName(current) : "-"}
        </p>
        <p className="mt-2 text-sm text-zinc-400">
          Suivant : {next !== null ? playerName(next) : "-"}
        </p>
      </Card>
    );
  };

  return (
    <div>
      {showCountdown && (
        <CountdownOverlay competName={game.name} onDone={() => setShowCountdown(false)} />
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <PageTitle
          title={game.name}
          subtitle={`Manche ${game.currentManche}${game.rounds !== null ? ` / ${game.rounds}` : ""}`}
        />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void openScoresWindow()}>
            <MonitorPlay className="h-4 w-4" aria-hidden="true" /> Fenetre scores
          </Button>
          <Button variant="secondary" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? (
              <Minimize className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize className="h-4 w-4" aria-hidden="true" />
            )}
            Plein ecran
          </Button>
        </div>
      </div>

      <p className="mb-6 text-center font-mono text-7xl font-bold tracking-tight text-amber-400 tabular-nums">
        {formatDurationMs(timer.remainingMs)}
      </p>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {game.teams.map((team) => teamCard(team.id))}
      </div>

      {!game.running && !game.finished && (
        <Card className="mb-6">
          <h2 className="mb-4 text-lg font-bold tracking-tight">
            Selection manuelle avant la manche
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {game.teams.map((team) => (
              <div key={team.id} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                <h3 className="mb-3 font-bold tracking-tight">{team.name}</h3>
                <div className="mb-3 flex gap-2">
                  <Button
                    variant={roles[team.id] === "chat" ? "primary" : "secondary"}
                    onClick={() => setRoles((prev) => ({ ...prev, [team.id]: "chat" }))}
                  >
                    Chat
                  </Button>
                  <Button
                    variant={roles[team.id] === "souris" ? "primary" : "secondary"}
                    onClick={() => setRoles((prev) => ({ ...prev, [team.id]: "souris" }))}
                  >
                    Souris
                  </Button>
                </div>
                <label className="block text-sm text-zinc-400">
                  Joueur qui passe
                  <select
                    value={chosen[team.id] ?? ""}
                    onChange={(event) =>
                      setChosen((prev) => ({ ...prev, [team.id]: event.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100"
                  >
                    {game.teamOrders[team.id].map((playerId) => (
                      <option key={playerId} value={playerId}>
                        {playerName(playerId)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={confirmManualSelection}>Confirmer la selection</Button>
          </div>
        </Card>
      )}

      <div className="mb-6 flex flex-wrap justify-center gap-3">
        {timer.running ? (
          <Button variant="secondary" onClick={() => timer.pause()}>
            <Pause className="h-4 w-4" aria-hidden="true" /> Pause
          </Button>
        ) : timer.paused ? (
          <Button variant="secondary" onClick={() => timer.resume()}>
            <Play className="h-4 w-4" aria-hidden="true" /> Reprendre
          </Button>
        ) : null}
        <Button
          disabled={!game.running}
          onClick={() => void applyOutcome("touch", timer.remainingMs)}
          className="px-6 py-3 text-base"
        >
          Touchee
        </Button>
        <Button
          disabled={!game.running}
          onClick={() => void applyOutcome("escape", timer.remainingMs)}
          className="px-6 py-3 text-base"
        >
          Echappee
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Terminer la competition maintenant ?")) {
              void finishGame(endChase(game));
            }
          }}
        >
          Terminer
        </Button>
      </div>

      {game.results.length > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-bold tracking-tight">Manches jouees</h2>
          <ul className="space-y-1 text-sm">
            {game.results.map((result) => (
              <li
                key={result.manche}
                className="flex flex-wrap justify-between gap-2 border-b border-zinc-800 py-2 last:border-0"
              >
                <span>
                  Manche {result.manche} : {playerName(result.chat)} (
                  {teamById(result.chatTeam)?.name ?? ""}){" vs "}
                  {playerName(result.souris)} ({teamById(result.sourisTeam)?.name ?? ""})
                </span>
                <span className="text-zinc-400">
                  {result.outcome} - {formatDurationMs(result.timeMs)} restantes
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-zinc-400">
            Chat actuel : {currentChat !== "" ? playerName(currentChat) : "-"} - Souris actuelle :{" "}
            {currentSouris !== "" ? playerName(currentSouris) : "-"}
          </p>
        </Card>
      )}
    </div>
  );
}
