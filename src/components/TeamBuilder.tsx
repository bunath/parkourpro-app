// Constructeur d'equipes partage par les assistants chase et speedrun :
// pool des disponibles, glisser-deposer, clic, ajout manuel, repartition
// auto, import des joueurs et des equipes enregistrees, ordre de passage.

import { useState } from "react";
import type { DragEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Shuffle, Trash2, Users } from "lucide-react";
import type { Player, Team } from "../lib/types";
import {
  addPlayerToLeastFilled,
  addTeam,
  autoSplit,
  getAvailablePlayers,
  importPlayers,
  importTeams,
  movePlayerOrder,
  removePlayerFromTeam,
  removeTeam,
  renameTeam,
  type TeamBuilderState,
} from "../services/teamBuilder";
import { Button, Field, TextInput } from "./ui";

interface TeamBuilderProps {
  value: TeamBuilderState;
  onChange: (next: TeamBuilderState) => void;
  // Equipes enregistrees, proposees par le bouton d'import.
  savedTeams: Team[];
  // Une seule liste "Participants" (speedrun solo) au lieu d'equipes.
  singleList?: boolean;
  // Creation d'un joueur saisi a la main : enregistre via le backend.
  onCreatePlayer: (name: string) => Promise<Player>;
}

export function TeamBuilder({
  value,
  onChange,
  savedTeams,
  singleList = false,
  onCreatePlayer,
}: TeamBuilderProps) {
  const [newTeamName, setNewTeamName] = useState("");
  const [manualName, setManualName] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const available = getAvailablePlayers(value);
  const playerById = new Map(value.players.map((player) => [player.id, player]));

  const addManualPlayer = async (): Promise<void> => {
    const name = manualName.trim();
    if (name.length === 0) {
      return;
    }
    const player = await onCreatePlayer(name);
    const withPlayer: TeamBuilderState = {
      ...value,
      players: [...value.players, player],
    };
    onChange(addPlayerToLeastFilled(withPlayer, player.id));
    setManualName("");
  };

  const onDragStart = (event: DragEvent, playerId: string): void => {
    event.dataTransfer.setData("text/plain", playerId);
    event.dataTransfer.effectAllowed = "move";
    setDraggedId(playerId);
  };

  const onDropToTeam = (event: DragEvent, teamId: string): void => {
    event.preventDefault();
    const playerId = event.dataTransfer.getData("text/plain") || draggedId;
    if (playerId === null) {
      return;
    }
    let next = removePlayerFromTeam(value, playerId);
    const team = next.teams.find((candidate) => candidate.id === teamId);
    if (team === undefined) {
      return;
    }
    team.playerIds.push(playerId);
    next = { ...next, teamOrders: { ...next.teamOrders, [teamId]: [...team.playerIds] } };
    onChange(next);
    setDraggedId(null);
  };

  const onDropToPool = (event: DragEvent): void => {
    event.preventDefault();
    const playerId = event.dataTransfer.getData("text/plain") || draggedId;
    if (playerId !== null) {
      onChange(removePlayerFromTeam(value, playerId));
    }
    setDraggedId(null);
  };

  const playerChip = (player: Player, inTeam: boolean, teamId?: string) => (
    <span
      key={player.id}
      draggable
      onDragStart={(event) => onDragStart(event, player.id)}
      onClick={() => {
        if (inTeam) {
          onChange(removePlayerFromTeam(value, player.id));
        } else {
          onChange(addPlayerToLeastFilled(value, player.id));
        }
      }}
      title={
        inTeam ? "Cliquer pour retirer" : "Cliquer pour ajouter dans l'equipe la moins remplie"
      }
      className="inline-flex cursor-grab items-center gap-1 rounded-full bg-zinc-800 px-3 py-1 text-sm text-zinc-100 transition-colors hover:bg-zinc-700 active:cursor-grabbing"
    >
      {player.name}
      {player.pseudo !== "" && <span className="text-zinc-400">@{player.pseudo}</span>}
      {inTeam && teamId !== undefined && (
        <span className="ml-1 inline-flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Monter dans l'ordre"
            onClick={(event) => {
              event.stopPropagation();
              onChange(movePlayerOrder(value, teamId, player.id, "up"));
            }}
            className="rounded-md p-1 transition-colors hover:bg-zinc-600"
          >
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Descendre dans l'ordre"
            onClick={(event) => {
              event.stopPropagation();
              onChange(movePlayerOrder(value, teamId, player.id, "down"));
            }}
            className="rounded-md p-1 transition-colors hover:bg-zinc-600"
          >
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      )}
    </span>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => onChange(autoSplit(value))}>
          <Shuffle className="h-4 w-4" aria-hidden="true" /> Repartition auto
        </Button>
        <Button variant="secondary" onClick={() => onChange(importPlayers(value))}>
          <Users className="h-4 w-4" aria-hidden="true" /> Importer les joueurs
        </Button>
        {savedTeams.length > 0 && (
          <Button variant="secondary" onClick={() => onChange(importTeams(value, savedTeams))}>
            Importer les equipes enregistrees
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section
          aria-label="Joueurs disponibles"
          onDragOver={(event) => event.preventDefault()}
          onDrop={onDropToPool}
          className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4"
        >
          <h3 className="mb-3 text-sm font-semibold text-zinc-200">
            Disponibles ({available.length})
          </h3>
          {available.length === 0 ? (
            <p className="text-sm text-zinc-500">Aucun joueur disponible.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {available.map((player) => playerChip(player, false))}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <TextInput
              value={manualName}
              onChange={(event) => setManualName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void addManualPlayer();
                }
              }}
              placeholder="Nom d'un joueur a ajouter"
              aria-label="Nom d'un joueur a ajouter"
            />
            <Button variant="secondary" onClick={() => void addManualPlayer()}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Ajouter
            </Button>
          </div>
        </section>

        <div className="space-y-4">
          {value.teams.map((team) => (
            <section
              key={team.id}
              aria-label={team.name}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => onDropToTeam(event, team.id)}
              className="rounded-2xl border border-zinc-700 bg-zinc-900 p-4 shadow-lg shadow-black/20"
            >
              <div className="mb-3 flex items-center gap-2">
                <Field label="">
                  <TextInput
                    value={team.name}
                    onChange={(event) => onChange(renameTeam(value, team.id, event.target.value))}
                    aria-label="Nom de l'equipe"
                  />
                </Field>
                {!singleList && (
                  <button
                    type="button"
                    aria-label={`Supprimer ${team.name}`}
                    onClick={() => onChange(removeTeam(value, team.id))}
                    className="rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {team.playerIds.length === 0 ? (
                <p className="text-sm text-zinc-500">
                  Glissez un joueur ici ou cliquez sur un disponible.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {team.playerIds.map((playerId) => {
                    const player = playerById.get(playerId);
                    return player === undefined ? null : playerChip(player, true, team.id);
                  })}
                </div>
              )}
            </section>
          ))}
          {!singleList && (
            <div className="flex gap-2">
              <TextInput
                value={newTeamName}
                onChange={(event) => setNewTeamName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && newTeamName.trim() !== "") {
                    onChange(addTeam(value, newTeamName.trim()));
                    setNewTeamName("");
                  }
                }}
                placeholder="Nom de la nouvelle equipe"
                aria-label="Nom de la nouvelle equipe"
              />
              <Button
                variant="secondary"
                disabled={newTeamName.trim() === ""}
                onClick={() => {
                  onChange(addTeam(value, newTeamName.trim()));
                  setNewTeamName("");
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Equipe
              </Button>
            </div>
          )}
        </div>
      </div>
      <p className="text-xs text-zinc-500">
        Astuce : glissez un joueur vers une equipe, ou cliquez dessus pour le placer dans l'equipe
        la moins remplie. Cliquer sur un joueur en equipe le retire. Les fleches reglent l'ordre de
        passage.
      </p>
    </div>
  );
}
