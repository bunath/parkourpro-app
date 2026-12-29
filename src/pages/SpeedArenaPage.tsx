// Arene speedrun : chrono croissant (RAF, pause/reprise), +1 Faute avec
// annulation, Valider le run (penalite + total calcules par le moteur),
// edition d'un temps brut, passage au joueur suivant, fin (vainqueur =
// meilleur total, sauvegarde, navigation vers l'historique).

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Undo2 } from "lucide-react";
import { formatDurationMs } from "../lib/format";
import { useAppStore } from "../store/appStore";
import {
  addFault,
  decrementFault,
  editRunRawMs,
  getCurrentPlayerId,
  getCurrentTeamId,
  sortSpeedResults,
  toSpeedCompetition,
  validateRun,
  type SpeedState,
} from "../services/speed";
import { useStopwatch } from "../hooks/useTimer";
import { Button, Card, PageTitle, TextInput } from "../components/ui";
import { CountdownOverlay } from "../components/CountdownOverlay";

export function SpeedArenaPage() {
  const game = useAppStore((state) => state.speedGame);
  const [showCountdown, setShowCountdown] = useState(true);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [busy, setBusy] = useState(false);
  const [startEpoch, setStartEpoch] = useState<number | null>(null);
  const stopwatch = useStopwatch();
  const elapsedRef = useRef(0);
  elapsedRef.current = stopwatch.elapsedMs;

  const publish = async (): Promise<void> => {
    const current = useAppStore.getState().speedGame;
    if (current === null) {
      return;
    }
    const store = useAppStore.getState();
    await store.publishLiveState({
      type: "speed",
      competName: current.name,
      currentIdx: current.currentIdx,
      total: current.runOrder.length,
      currentPlayer: getCurrentPlayerId(current),
      currentTeam: getCurrentTeamId(current),
      teams: current.teams,
      results: current.results,
      penalty: current.penaltySeconds,
      timer: formatDurationMs(elapsedRef.current),
      timerMs: elapsedRef.current,
      startEpoch,
      running: stopwatch.running,
      ts: Date.now(),
    });
  };

  useEffect(() => {
    if (game !== null) {
      void publish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  useEffect(() => {
    if (!stopwatch.running) {
      return;
    }
    const interval = window.setInterval(() => void publish(), 2000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopwatch.running]);

  if (game === null) {
    return (
      <div>
        <PageTitle title="Arene Speedrun" subtitle="Aucune course en cours." />
        <Button onClick={() => useAppStore.getState().go("speed-new")}>Creer une course</Button>
      </div>
    );
  }

  const store = useAppStore.getState();
  const currentPlayerId = getCurrentPlayerId(game);
  const currentTeamId = getCurrentTeamId(game);
  const currentTeam = game.teams.find((team) => team.id === currentTeamId);

  const startRun = (): void => {
    stopwatch.start();
    setStartEpoch(Date.now());
  };

  const finishGame = async (finalGame: SpeedState): Promise<void> => {
    stopwatch.reset();
    setBusy(true);
    try {
      const current = useAppStore.getState();
      const competition = toSpeedCompetition(finalGame, current.user?.username ?? "");
      await current.saveSpeedCompetition(competition);
      await current.publishLiveState({
        type: "speed",
        competName: finalGame.name,
        ended: true,
        winner: finalGame.winner,
        scores: null,
        results: finalGame.results,
        ts: Date.now(),
      });
      current.setSpeedGame(null);
      current.go("speed-history");
    } finally {
      setBusy(false);
    }
  };

  const validateCurrentRun = async (): Promise<void> => {
    const next = validateRun(game, stopwatch.elapsedMs);
    stopwatch.reset();
    setStartEpoch(null);
    if (next.finished) {
      await finishGame(next);
      return;
    }
    store.setSpeedGame(next);
    startRun();
  };

  const saveEditedTime = (index: number): void => {
    const updated = editRunRawMs(game.results, index, editingText);
    if (updated === null) {
      store.setError("Temps invalide. Format attendu : mm:ss.ms ou ss.ms.");
      return;
    }
    store.setSpeedGame({ ...game, results: updated });
    setEditingIndex(null);
    setEditingText("");
  };

  const sortedResults = sortSpeedResults(game.results).map((result) => ({
    result,
    index: game.results.indexOf(result),
  }));

  return (
    <div>
      {showCountdown && (
        <CountdownOverlay
          competName={game.name}
          onDone={() => {
            setShowCountdown(false);
            startRun();
          }}
        />
      )}
      <PageTitle
        title={game.name}
        subtitle={`Passage ${game.currentIdx + 1} / ${game.runOrder.length}`}
      />
      <Card className="mb-6 text-center">
        <p className="text-2xl font-bold tracking-tight">
          {currentPlayerId !== null ? store.playerName(currentPlayerId) : "-"}
          {currentTeam !== undefined ? ` (${currentTeam.name})` : ""}
        </p>
        <p className="my-4 font-mono text-7xl font-bold tracking-tight text-amber-400 tabular-nums">
          {formatDurationMs(stopwatch.elapsedMs)}
        </p>
        <p className="text-sm text-zinc-400">
          Fautes : {game.faults} - Penalite par faute : {game.penaltySeconds} s
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {stopwatch.running ? (
            <Button
              variant="secondary"
              onClick={() => {
                stopwatch.pause();
                setStartEpoch(null);
              }}
            >
              <Pause className="h-4 w-4" aria-hidden="true" /> Pause
            </Button>
          ) : stopwatch.paused ? (
            <Button
              variant="secondary"
              onClick={() => {
                stopwatch.resume();
                setStartEpoch(Date.now() - stopwatch.elapsedMs);
              }}
            >
              <Play className="h-4 w-4" aria-hidden="true" /> Reprendre
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => store.setSpeedGame(addFault(game))}>
            +1 Faute
          </Button>
          <Button
            variant="secondary"
            disabled={game.faults === 0}
            onClick={() => store.setSpeedGame(decrementFault(game))}
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" /> Annuler une faute
          </Button>
          <Button
            disabled={busy}
            onClick={() => void validateCurrentRun()}
            className="px-6 py-3 text-base"
          >
            Valider le run
          </Button>
        </div>
      </Card>

      {game.results.length > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-bold tracking-tight">Resultats</h2>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                <th className="py-2">Rang</th>
                <th>Joueur</th>
                <th>Equipe</th>
                <th>Temps brut</th>
                <th>Fautes</th>
                <th>Penalite</th>
                <th>Total</th>
                <th aria-label="Edition" />
              </tr>
            </thead>
            <tbody>
              {sortedResults.map(({ result, index }, rank) => (
                <tr
                  key={`${result.player}-${index}`}
                  className="border-b border-zinc-900 last:border-0 hover:bg-zinc-800/40"
                >
                  <td className="py-2 font-semibold text-zinc-300">{rank + 1}</td>
                  <td>{store.playerName(result.player)}</td>
                  <td>{result.team !== null ? store.teamName(result.team) : "-"}</td>
                  <td className="font-mono">
                    {editingIndex === index ? (
                      <span className="flex gap-2">
                        <TextInput
                          value={editingText}
                          onChange={(event) => setEditingText(event.target.value)}
                          aria-label="Nouveau temps brut"
                          className="w-28"
                        />
                        <Button variant="secondary" onClick={() => saveEditedTime(index)}>
                          OK
                        </Button>
                      </span>
                    ) : (
                      formatDurationMs(result.rawMs)
                    )}
                  </td>
                  <td>{result.faults}</td>
                  <td className="font-mono">{formatDurationMs(result.penaltyMs)}</td>
                  <td className="font-mono font-semibold">{formatDurationMs(result.totalMs)}</td>
                  <td>
                    {editingIndex !== index && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setEditingIndex(index);
                          setEditingText(formatDurationMs(result.rawMs));
                        }}
                      >
                        Modifier
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-zinc-500">
            Cliquez sur Modifier pour corriger un temps brut (format mm:ss.ms).
          </p>
        </Card>
      )}
    </div>
  );
}
