// Assistant de creation chase : Nom, Equipes (constructeur unifie),
// Config (duree, manches, premier chat, regles libres), Demarrer
// (recapitulatif + compte a rebours 3-2-1). Pas d'etape Ordre.
// Reprise depuis l'historique : nom suffixe "(copie)", equipes et ordre
// preserves.

import { useEffect, useState } from "react";
import { DEFAULT_ROUND_SECONDS, MIN_ROUND_SECONDS } from "../lib/constants";
import type { Team } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { createChaseGame } from "../services/chase";
import { createTeamBuilder, importTeams, type TeamBuilderState } from "../services/teamBuilder";
import {
  Button,
  Card,
  Field,
  PageTitle,
  SelectInput,
  Stepper,
  TextArea,
  TextInput,
} from "../components/ui";
import { TeamBuilder } from "../components/TeamBuilder";

export function ChaseWizardPage() {
  const go = useAppStore((state) => state.go);
  const data = useAppStore((state) => state.data);
  const addPlayer = useAppStore((state) => state.addPlayer);
  const setChaseGame = useAppStore((state) => state.setChaseGame);
  const chasePrefill = useAppStore((state) => state.chasePrefill);
  const setChasePrefill = useAppStore((state) => state.setChasePrefill);
  const publishCountdownState = useAppStore((state) => state.publishCountdownState);
  const setError = useAppStore((state) => state.setError);

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [builder, setBuilder] = useState<TeamBuilderState>(() => createTeamBuilder(data.players));
  const [duration, setDuration] = useState(DEFAULT_ROUND_SECONDS);
  const [roundsText, setRoundsText] = useState("");
  const [firstChatTeamId, setFirstChatTeamId] = useState("");
  const [rules, setRules] = useState("");
  const [prefillApplied, setPrefillApplied] = useState(false);

  useEffect(() => {
    if (chasePrefill !== null && !prefillApplied) {
      setPrefillApplied(true);
      setName(`${chasePrefill.name} (copie)`);
      setBuilder(importTeams(createTeamBuilder(data.players), chasePrefill.teams));
      setChasePrefill(null);
    }
  }, [chasePrefill, prefillApplied, data.players, setChasePrefill]);

  const nonEmptyTeams = builder.teams.filter((team) => team.playerIds.length > 0);
  const canContinueTeams = nonEmptyTeams.length >= 2;

  const startCompetition = (): void => {
    try {
      const rounds = roundsText.trim() === "" ? null : Number(roundsText);
      const game = createChaseGame({
        name: name.trim(),
        teams: nonEmptyTeams,
        durationSeconds: duration,
        rounds,
        firstChatTeamId: firstChatTeamId === "" ? nonEmptyTeams[0].id : firstChatTeamId,
        rules: rules.trim(),
      });
      setChaseGame(game);
      void publishCountdownState({ type: "chase", competName: game.name, ts: Date.now() });
      go("chase-arena");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demarrage impossible.");
    }
  };

  return (
    <div>
      <PageTitle
        title="Nouvelle competition Chase Tag"
        subtitle="Assistant de creation en 4 etapes."
      />
      <Stepper steps={["Nom", "Equipes", "Config", "Demarrer"]} current={step} />
      {step === 0 && (
        <Card>
          <div className="space-y-4">
            <Field label="Nom de la competition">
              <TextInput
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Chase du samedi"
                autoFocus
              />
            </Field>
            <div className="flex justify-end">
              <Button disabled={name.trim() === ""} onClick={() => setStep(1)}>
                Suivant
              </Button>
            </div>
          </div>
        </Card>
      )}
      {step === 1 && (
        <div>
          <TeamBuilder
            value={builder}
            onChange={setBuilder}
            savedTeams={data.teams}
            onCreatePlayer={(playerName) => addPlayer(playerName, "")}
          />
          {!canContinueTeams && (
            <p className="mt-3 text-sm text-amber-300">
              Il faut au moins 2 equipes non vides pour continuer.
            </p>
          )}
          <div className="mt-4 flex justify-between">
            <Button variant="secondary" onClick={() => setStep(0)}>
              Retour
            </Button>
            <Button disabled={!canContinueTeams} onClick={() => setStep(2)}>
              Suivant
            </Button>
          </div>
        </div>
      )}
      {step === 2 && (
        <Card>
          <div className="space-y-4">
            <Field label="Duree par manche (secondes)">
              <TextInput
                type="number"
                min={MIN_ROUND_SECONDS}
                value={duration}
                onChange={(event) =>
                  setDuration(
                    Math.max(MIN_ROUND_SECONDS, Number(event.target.value) || MIN_ROUND_SECONDS),
                  )
                }
              />
            </Field>
            <Field label="Nombre de manches (vide = illimite)">
              <TextInput
                type="number"
                min={1}
                value={roundsText}
                onChange={(event) => setRoundsText(event.target.value.replace(/\D/g, ""))}
                placeholder="Illimite"
              />
            </Field>
            <Field label="Premiere equipe chat">
              <SelectInput
                value={firstChatTeamId}
                onChange={(event) => setFirstChatTeamId(event.target.value)}
              >
                <option value="">Premiere equipe de la liste</option>
                {nonEmptyTeams.map((team: Team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Regles libres (affichees dans le recapitulatif)">
              <TextArea
                value={rules}
                onChange={(event) => setRules(event.target.value)}
                placeholder="Regles particulieres de cette competition..."
              />
            </Field>
            <div className="flex justify-between">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Retour
              </Button>
              <Button onClick={() => setStep(3)}>Suivant</Button>
            </div>
          </div>
        </Card>
      )}
      {step === 3 && (
        <Card>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Recapitulatif</h2>
            <p>
              <span className="text-zinc-400">Nom : </span>
              <span className="font-semibold">{name}</span>
            </p>
            <p>
              <span className="text-zinc-400">Duree par manche : </span>
              {duration} s
            </p>
            <p>
              <span className="text-zinc-400">Manches : </span>
              {roundsText.trim() === "" ? "Illimite" : roundsText}
            </p>
            <p>
              <span className="text-zinc-400">Premier chat : </span>
              {nonEmptyTeams.find((team) => team.id === firstChatTeamId)?.name ??
                nonEmptyTeams[0]?.name ??
                "-"}
            </p>
            {rules.trim() !== "" && (
              <p>
                <span className="text-zinc-400">Regles : </span>
                {rules}
              </p>
            )}
            <div className="space-y-2">
              {nonEmptyTeams.map((team, index) => (
                <p key={team.id}>
                  <span className="font-semibold">
                    Equipe {index + 1} : {team.name}
                  </span>{" "}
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
              <Button variant="secondary" onClick={() => setStep(2)}>
                Retour
              </Button>
              <Button onClick={startCompetition}>Demarrer la competition</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
