// Accueil apres connexion : 4 cartes (Chase Tag, Speedrun, Acrobaties
// "Bientot disponible", Joueurs et Equipes).

import { ChevronRight, Timer, Trophy, Users, Zap } from "lucide-react";
import { useAppStore } from "../store/appStore";
import { Card, PageTitle } from "../components/ui";

export function HomePage() {
  const go = useAppStore((state) => state.go);
  const user = useAppStore((state) => state.user);
  const data = useAppStore((state) => state.data);

  const cards = [
    {
      title: "Chase Tag",
      description: "Nouvelle competition de chase tag, avec arene en direct.",
      icon: Zap,
      onClick: () => go("chase-new"),
      disabled: false,
    },
    {
      title: "Speedrun",
      description: "Nouvelle course contre la montre, fautes et penalites.",
      icon: Timer,
      onClick: () => go("speed-new"),
      disabled: false,
    },
    {
      title: "Acrobaties",
      description: "Bientot disponible.",
      icon: Trophy,
      onClick: undefined,
      disabled: true,
    },
    {
      title: "Joueurs et Equipes",
      description: `${data.players.length} joueur(s), ${data.teams.length} equipe(s) enregistree(s).`,
      icon: Users,
      onClick: () => go("players"),
      disabled: false,
    },
  ];

  return (
    <div>
      <PageTitle
        title={`Bonjour ${user?.username ?? ""}`}
        subtitle="Choisissez une competition ou gerez vos joueurs et equipes."
      />
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map((card) => (
          <Card
            key={card.title}
            className={
              card.disabled
                ? "opacity-60"
                : "transition-all hover:-translate-y-0.5 hover:border-amber-400/40 hover:shadow-xl hover:shadow-black/30"
            }
          >
            <button
              type="button"
              onClick={card.onClick}
              disabled={card.disabled}
              className="group flex w-full flex-col items-start gap-3 text-left disabled:cursor-not-allowed"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/10 ring-1 ring-amber-400/20">
                <card.icon className="h-6 w-6 text-amber-400" aria-hidden="true" />
              </span>
              <span className="text-xl font-extrabold tracking-tight">{card.title}</span>
              <span className="text-sm text-zinc-400">{card.description}</span>
              {!card.disabled && (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-300">
                  Ouvrir
                  <ChevronRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              )}
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}
