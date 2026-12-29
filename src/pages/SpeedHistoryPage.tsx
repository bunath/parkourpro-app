// Historique speedrun : cartes triees antechronologiques et detail
// corrige (champs rawMs / totalMs, format mm:ss.cs via formatDurationMs).

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { formatDurationMs } from "../lib/format";
import type { SpeedCompetition } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { Button, Card, Modal, PageTitle } from "../components/ui";

export function SpeedHistoryPage() {
  const data = useAppStore((state) => state.data);
  const deleteSpeedCompetition = useAppStore((state) => state.deleteSpeedCompetition);
  const setError = useAppStore((state) => state.setError);
  const playerName = useAppStore((state) => state.playerName);
  const [detail, setDetail] = useState<SpeedCompetition | null>(null);

  const sorted = [...data.speedHistory].sort((a, b) => b.createdAt - a.createdAt);

  const teamNameOf = (competition: SpeedCompetition, teamId: string | null): string => {
    if (teamId === null) {
      return "-";
    }
    return competition.teams.find((team) => team.id === teamId)?.name ?? teamId;
  };

  return (
    <div>
      <PageTitle
        title="Historique Speedrun"
        subtitle="Courses passees, de la plus recente a la plus ancienne."
      />
      {sorted.length === 0 ? (
        <p className="text-sm text-zinc-400">Aucune course speedrun pour l'instant.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sorted.map((competition) => (
            <Card
              key={competition.id}
              className="transition-all hover:-translate-y-0.5 hover:border-zinc-700 hover:shadow-xl hover:shadow-black/30"
            >
              <button
                type="button"
                onClick={() => setDetail(competition)}
                className="w-full text-left"
              >
                <h2 className="text-lg font-extrabold tracking-tight">{competition.name}</h2>
                <p className="text-sm text-zinc-400">
                  {competition.date} - {competition.players.length} joueur(s)
                </p>
                <p className="mt-2 text-sm">
                  Vainqueur :{" "}
                  <span className="font-semibold text-amber-300">
                    {competition.winner !== null ? playerName(competition.winner) : "-"}
                  </span>
                </p>
              </button>
              <div className="mt-3">
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Supprimer la course ${competition.name} ?`)) {
                      void deleteSpeedCompetition(competition.id).catch((err: unknown) => {
                        setError(err instanceof Error ? err.message : "Suppression impossible.");
                      });
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Supprimer
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {detail !== null && (
        <Modal title={detail.name} onClose={() => setDetail(null)}>
          <p className="mb-3 text-sm text-zinc-400">
            {detail.date} - Vainqueur : {detail.winner !== null ? playerName(detail.winner) : "-"}
          </p>
          {detail.results.length === 0 ? (
            <p className="text-sm text-zinc-400">Aucun run enregistre.</p>
          ) : (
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
                </tr>
              </thead>
              <tbody>
                {[...detail.results]
                  .sort((a, b) => a.totalMs - b.totalMs)
                  .map((result, index) => (
                    <tr
                      key={result.player}
                      className="border-b border-zinc-900 last:border-0 hover:bg-zinc-800/40"
                    >
                      <td className="py-2 font-semibold text-zinc-300">{index + 1}</td>
                      <td>{playerName(result.player)}</td>
                      <td>{teamNameOf(detail, result.team)}</td>
                      <td className="font-mono">{formatDurationMs(result.rawMs)}</td>
                      <td>{result.faults}</td>
                      <td className="font-mono">{formatDurationMs(result.penaltyMs)}</td>
                      <td className="font-mono font-semibold">
                        {formatDurationMs(result.totalMs)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}
