// Joueurs et Equipes : CRUD complet via le backend (grille de joueurs,
// modale d'ajout, suppression ; panneaux d'equipes avec selection des
// joueurs, renommage, suppression).

import { useState } from "react";
import type { FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { generateId } from "../lib/validation";
import type { Team } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { Button, Card, Field, Modal, PageTitle, TextInput } from "../components/ui";

export function PlayersPage() {
  const data = useAppStore((state) => state.data);
  const addPlayer = useAppStore((state) => state.addPlayer);
  const deletePlayer = useAppStore((state) => state.deletePlayer);
  const saveTeam = useAppStore((state) => state.saveTeam);
  const deleteTeam = useAppStore((state) => state.deleteTeam);
  const setError = useAppStore((state) => state.setError);

  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [playerPseudo, setPlayerPseudo] = useState("");
  const [newTeamName, setNewTeamName] = useState("");
  const [busy, setBusy] = useState(false);

  const submitPlayer = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    try {
      await addPlayer(playerName.trim(), playerPseudo.trim());
      setPlayerName("");
      setPlayerPseudo("");
      setShowAddPlayer(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ajout du joueur impossible.");
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (newTeamName.trim() === "") {
      return;
    }
    setBusy(true);
    try {
      await saveTeam({ id: generateId(), name: newTeamName.trim(), playerIds: [] });
      setNewTeamName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation de l'equipe impossible.");
    } finally {
      setBusy(false);
    }
  };

  const toggleTeamPlayer = async (team: Team, playerId: string): Promise<void> => {
    const playerIds = team.playerIds.includes(playerId)
      ? team.playerIds.filter((id) => id !== playerId)
      : [...team.playerIds, playerId];
    try {
      await saveTeam({ ...team, playerIds });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification de l'equipe impossible.");
    }
  };

  const renameTeam = async (team: Team, name: string): Promise<void> => {
    if (name.trim() === "" || name === team.name) {
      return;
    }
    try {
      await saveTeam({ ...team, name: name.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Renommage impossible.");
    }
  };

  const confirmDelete = (message: string): boolean => window.confirm(message);

  return (
    <div>
      <PageTitle
        title="Joueurs et Equipes"
        subtitle="Joueurs enregistres, equipes et composition."
      />
      <section aria-label="Joueurs" className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Joueurs ({data.players.length})</h2>
          <Button onClick={() => setShowAddPlayer(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Ajouter un joueur
          </Button>
        </div>
        {data.players.length === 0 ? (
          <p className="text-sm text-zinc-400">Aucun joueur enregistre pour l'instant.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.players.map((player) => (
              <Card
                key={player.id}
                className="flex items-center gap-3 transition-shadow hover:shadow-xl hover:shadow-black/30"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 text-lg font-bold text-zinc-950 ring-2 ring-amber-400/20">
                  {player.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{player.name}</span>
                  {player.pseudo !== "" && (
                    <span className="block truncate text-sm text-zinc-400">@{player.pseudo}</span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label={`Supprimer ${player.name}`}
                  onClick={() => {
                    if (confirmDelete(`Supprimer le joueur ${player.name} ?`)) {
                      void deletePlayer(player.id).catch((err: unknown) => {
                        setError(err instanceof Error ? err.message : "Suppression impossible.");
                      });
                    }
                  }}
                  className="rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Equipes">
        <h2 className="mb-4 text-xl font-bold tracking-tight">Equipes ({data.teams.length})</h2>
        <form onSubmit={(event) => void createTeam(event)} className="mb-4 flex gap-2">
          <TextInput
            value={newTeamName}
            onChange={(event) => setNewTeamName(event.target.value)}
            placeholder="Nom de la nouvelle equipe"
            aria-label="Nom de la nouvelle equipe"
          />
          <Button type="submit" disabled={busy || newTeamName.trim() === ""}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Creer l'equipe
          </Button>
        </form>
        {data.teams.length === 0 ? (
          <p className="text-sm text-zinc-400">Aucune equipe enregistree pour l'instant.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {data.teams.map((team) => (
              <Card key={team.id}>
                <div className="mb-3 flex items-center gap-2">
                  <TextInput
                    defaultValue={team.name}
                    aria-label="Nom de l'equipe"
                    onBlur={(event) => void renameTeam(team, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.currentTarget.blur();
                      }
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Supprimer ${team.name}`}
                    onClick={() => {
                      if (confirmDelete(`Supprimer l'equipe ${team.name} ?`)) {
                        void deleteTeam(team.id).catch((err: unknown) => {
                          setError(err instanceof Error ? err.message : "Suppression impossible.");
                        });
                      }
                    }}
                    className="rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.players.map((player) => {
                    const selected = team.playerIds.includes(player.id);
                    return (
                      <button
                        key={player.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => void toggleTeamPlayer(team, player.id)}
                        className={`rounded-full px-3 py-1 text-sm transition-colors ${
                          selected
                            ? "bg-amber-400 font-semibold text-zinc-950 shadow-sm"
                            : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                        }`}
                      >
                        {player.name}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-zinc-500">
                  {team.playerIds.length} joueur(s) dans l'equipe. Cliquez sur un joueur pour
                  l'ajouter ou le retirer.
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {showAddPlayer && (
        <Modal title="Ajouter un joueur" onClose={() => setShowAddPlayer(false)}>
          <form onSubmit={(event) => void submitPlayer(event)} className="space-y-4">
            <Field label="Nom">
              <TextInput
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
                required
              />
            </Field>
            <Field label="Pseudo (facultatif)">
              <TextInput
                value={playerPseudo}
                onChange={(event) => setPlayerPseudo(event.target.value)}
              />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Ajout..." : "Ajouter"}
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
