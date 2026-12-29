// Assistant de creation speedrun : Type (solo/equipe), Nom,
// Joueurs/Equipes (constructeur unifie), Config (penalite par faute,
// ordre auto/manuel), Course (recapitulatif + demarrage).

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { DEFAULT_PENALTY_SECONDS } from "../lib/constants";
import { shuffle } from "../lib/shuffle";
import type { Team } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { createSpeedGame } from "../services/speed";
import {
  addTeam,
  createTeamBuilder,
  movePlayerOrder,
  type TeamBuilderState,
} from "../services/teamBuilder";
import { Button, Card, Field, PageTitle, Stepper, TextInput } from "../components/ui";
import { TeamBuilder } from "../components/TeamBuilder";

type SpeedMode = "solo" | "equipe";

export function SpeedWizardPage() {
  const go = useAppStore((state) => state.go);
  const data = useAppStore((state) => state.data);
  const addPlayer = useAppStore((state) => state.addPlayer);
  const setSpeedGame = useAppStore((state) => state.setSpeedGame);
  const publishCountdownState = useAppStore((state) => state.publishCountdownState);
  const setError = useAppStore((state) => state.setError);

  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<SpeedMode>("solo");
  const [name, setName] = useState("");
  const [builder, setBuilder] = useState<TeamBuilderState>(() =>
    addTeam(createTeamBuilder(data.players), "Participants"),
  );
  const [penalty, setPenalty] = useState(DEFAULT_PENALTY_SECONDS);
  const [orderMode, setOrderMode] = useState<"auto" | "manual">("auto");

  const selectMode = (next: SpeedMode): void => {
    setMode(next);
    if (next === "solo") {
      setBuilder(addTeam(createTeamBuilder(data.players), "Participants"));
    } else {
      setBuilder(createTeamBuilder(data.players));
    }
  };

  const nonEmptyTeams = builder.teams.filter((team) => team.playerIds.length > 0);
  const canContinueTeams = mode === "solo" ? nonEmptyTeams.length === 1 : nonEmptyTeams.length >= 2;

  // Ordre auto : chaque ordre d'equipe est melange (Fisher-Yates).
  const shuffledOrders = (): Record<string, string[]> => {
    const orders: Record<string, string[]> = {};
    for (const team of nonEmptyTeams) {
      orders[team.id] = shuffle(builder.teamOrders[team.id] ?? [...team.playerIds]);
    }
    return orders;
  };

  const startCompetition = (): void => {
    try {
      const teamOrders = orderMode === "auto" ? shuffledOrders() : { ...builder.teamOrders };
      const game = createSpeedGame({
        name: name.trim(),
        teams: nonEmptyTeams,
        mode,
        penaltySeconds: penalty,
        teamOrders,
        soloOrder: mode === "solo" ? teamOrders[nonEmptyTeams[0].id] : undefined,
      });
      setSpeedGame(game);
      void publishCountdownState({ type: "speed", competName: game.name, ts: Date.now() });
      go("speed-arena");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demarrage impossible.");
    }
  };

  const orderList = (team: Team) => {
    const order = builder.teamOrders[team.id] ?? [...team.playerIds];
    return (
      <ol className="space-y-1">
        {order.map((playerId, index) => {
          const player = data.players.find((candidate) => candidate.id === playerId);
          return (
            <li
              key={playerId}
              className="flex items-center gap-2 rounded-xl bg-zinc-800 px-3 py-2 text-sm shadow-sm"
            >
              <span className="w-6 font-semibold text-zinc-400">{index + 1}.</span>
              <span className="flex-1">{player?.name ?? playerId}</span>
              <button
                type="button"
                aria-label="Monter"
                onClick={() => setBuilder(movePlayerOrder(builder, team.id, playerId, "up"))}
                className="rounded-lg p-1.5 transition-colors hover:bg-zinc-700"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Descendre"
                onClick={() => setBuilder(movePlayerOrder(builder, team.id, playerId, "down"))}
                className="rounded-lg p-1.5 transition-colors hover:bg-zinc-700"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    );
  };

  return (
    <div>
      <PageTitle title="Nouvelle course Speedrun" subtitle="Assistant de creation en 5 etapes." />
      <Stepper steps={["Type", "Nom", "Joueurs / Equipes", "Config", "Course"]} current={step} />
      {step === 0 && (
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => selectMode("solo")}
              className={`rounded-2xl border p-6 text-left transition-all hover:border-zinc-500 ${mode === "solo" ? "border-amber-400 bg-zinc-800 shadow-lg shadow-amber-400/10 ring-1 ring-amber-400/40" : "border-zinc-700"}`}
            >
              <span className="block text-lg font-bold">Solo</span>
              <span className="text-sm text-zinc-400">
                Une liste de participants, chacun court seul.
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectMode("equipe")}
              className={`rounded-2xl border p-6 text-left transition-all hover:border-zinc-500 ${mode === "equipe" ? "border-amber-400 bg-zinc-800 shadow-lg shadow-amber-400/10 ring-1 ring-amber-400/40" : "border-zinc-700"}`}
            >
              <span className="block text-lg font-bold">Equipe</span>
              <span className="text-sm text-zinc-400">
                Plusieurs equipes, passage en intercalage.
              </span>
            </button>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={() => setStep(1)}>Suivant</Button>
          </div>
        </Card>
      )}
      {step === 1 && (
        <Card>
          <div className="space-y-4">
            <Field label="Nom de la course">
              <TextInput
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Speedrun du samedi"
                autoFocus
              />
            </Field>
            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(0)}>
                Retour
              </Button>
              <Button disabled={name.trim() === ""} onClick={() => setStep(2)}>
                Suivant
              </Button>
            </div>
          </div>
        </Card>
      )}
      {step === 2 && (
        <div>
          <TeamBuilder
            value={builder}
            onChange={setBuilder}
            savedTeams={mode === "equipe" ? data.teams : []}
            singleList={mode === "solo"}
            onCreatePlayer={(playerName) => addPlayer(playerName, "")}
          />
          {!canContinueTeams && (
            <p className="mt-3 text-sm text-amber-300">
              {mode === "solo"
                ? "Ajoutez au moins un participant."
                : "Il faut au moins 2 equipes non vides pour continuer."}
            </p>
          )}
          <div className="mt-4 flex justify-between">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Retour
            </Button>
            <Button disabled={!canContinueTeams} onClick={() => setStep(3)}>
              Suivant
            </Button>
          </div>
        </div>
      )}
      {step === 3 && (
        <Card>
          <div className="space-y-4">
            <Field label="Penalite par faute (secondes)">
              <TextInput
                type="number"
                min={0}
                value={penalty}
                onChange={(event) => setPenalty(Math.max(0, Number(event.target.value) || 0))}
              />
            </Field>
            <fieldset>
              <legend className="mb-1 block text-sm font-medium text-zinc-300">
                Ordre de passage
              </legend>
              <div className="flex gap-2">
                <Button
                  variant={orderMode === "auto" ? "primary" : "secondary"}
                  onClick={() => setOrderMode("auto")}
                >
                  Automatique (melange)
                </Button>
                <Button
                  variant={orderMode === "manual" ? "primary" : "secondary"}
                  onClick={() => setOrderMode("manual")}
                >
                  Manuel
                </Button>
              </div>
            </fieldset>
            {orderMode === "manual" && (
              <div className="space-y-4">
                {nonEmptyTeams.map((team) => (
                  <div key={team.id}>
                    <h3 className="mb-2 font-semibold">{team.name}</h3>
                    {orderList(team)}
                  </div>
                ))}
              </div>
            )}
            {orderMode === "auto" && (
              <p className="text-sm text-zinc-400">
                L'ordre de passage est melange au demarrage de la course et reste fige ensuite.
              </p>
            )}
            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Retour
              </Button>
              <Button onClick={() => setStep(4)}>Suivant</Button>
            </div>
          </div>
        </Card>
      )}
      {step === 4 && (
        <Card>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Recapitulatif</h2>
            <p>
              <span className="text-zinc-400">Nom : </span>
              <span className="font-semibold">{name}</span>
            </p>
            <p>
              <span className="text-zinc-400">Type : </span>
              {mode === "solo" ? "Solo" : "Equipe"}
            </p>
            <p>
              <span className="text-zinc-400">Penalite par faute : </span>
              {penalty} s
            </p>
            <p>
              <span className="text-zinc-400">Ordre : </span>
              {orderMode === "auto" ? "Automatique" : "Manuel"}
            </p>
            <div className="space-y-2">
              {nonEmptyTeams.map((team) => (
                <p key={team.id}>
                  <span className="font-semibold">{team.name}</span>{" "}
                  <span className="text-zinc-400">
                    (
                    {team.playerIds
                      .map((id) => data.players.find((p) => p.id === id)?.name ?? id)
                      .join(", ")}
                    )
                  </span>
                </p>
              ))}
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={() => setStep(3)}>
                Retour
              </Button>
              <Button onClick={startCompetition}>Demarrer la course</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
