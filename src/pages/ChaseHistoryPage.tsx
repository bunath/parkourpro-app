// Historique chase : cartes triees antechronologiques, detail (tableau des
// manches, issue touche/echappee), suppression, reprise d'une competition
// (nom suffixe "(copie)", equipes et ordre preserves).

import { useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { formatDurationMs } from "../lib/format";
import type { ChaseCompetition } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { Button, Card, Modal, PageTitle } from "../components/ui";

export function ChaseHistoryPage() {
  const data = useAppStore((state) => state.data);
  const go = useAppStore((state) => state.go);
  const setChasePrefill = useAppStore((state) => state.setChasePrefill);
  const deleteChaseCompetition = useAppStore((state) => state.deleteChaseCompetition);
  const setError = useAppStore((state) => state.setError);
  const playerName = useAppStore((state) => state.playerName);
  const [detail, setDetail] = useState<ChaseCompetition | null>(null);

  const sorted = [...data.chaseHistory].sort((a, b) => b.createdAt - a.createdAt);

  const teamNameOf = (competition: ChaseCompetition, teamId: string): string =>
    competition.teams.find((team) => team.id === teamId)?.name ?? teamId;

  const winnerName = (competition: ChaseCompetition): string => {
    if (competition.winner === null) {
      return "Match nul";
    }
    return teamNameOf(competition, competition.winner);
  };

  return (
    <div>
      <PageTitle
        title="Historique Chase Tag"
        subtitle="Competitions passees, de la plus recente a la plus ancienne."
      />
      {sorted.length === 0 ? (
        <p className="text-sm text-zinc-400">Aucune competition chase pour l'instant.</p>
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
                  {competition.date} - {competition.manches} manche(s) -{" "}
                  {competition.players.length} joueur(s)
                </p>
                <p className="mt-2 text-sm">
                  Vainqueur :{" "}
                  <span className="font-semibold text-amber-300">{winnerName(competition)}</span>
                </p>
              </button>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setChasePrefill({ name: competition.name, teams: competition.teams });
                    go("chase-new");
                  }}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" /> Reprendre
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Supprimer la competition ${competition.name} ?`)) {
                      void deleteChaseCompetition(competition.id).catch((err: unknown) => {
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
            {detail.date} - Vainqueur : {winnerName(detail)}
          </p>
          {detail.results.length === 0 ? (
            <p className="text-sm text-zinc-400">Aucune manche enregistree.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                  <th className="py-2">Manche</th>
                  <th>Chat</th>
                  <th>Souris</th>
                  <th>Issue</th>
                  <th>Temps restant</th>
                </tr>
              </thead>
              <tbody>
                {detail.results.map((result) => (
                  <tr
                    key={result.manche}
                    className="border-b border-zinc-900 last:border-0 hover:bg-zinc-800/40"
                  >
                    <td className="py-2 font-semibold text-zinc-300">{result.manche}</td>
                    <td>
                      {playerName(result.chat)} ({teamNameOf(detail, result.chatTeam)})
                    </td>
                    <td>
                      {playerName(result.souris)} ({teamNameOf(detail, result.sourisTeam)})
                    </td>
                    <td>{result.outcome}</td>
                    <td className="font-mono">{formatDurationMs(result.timeMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-4">
            <Button
              variant="secondary"
              onClick={() => {
                setDetail(null);
                setChasePrefill({ name: detail.name, teams: detail.teams });
                go("chase-new");
              }}
            >
              <Copy className="h-4 w-4" aria-hidden="true" /> Reprendre cette competition
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
