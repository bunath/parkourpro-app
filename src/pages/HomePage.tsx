// Accueil apres connexion : 4 cartes (Chase Tag, Speedrun, Acrobaties
// "Bientot disponible", Joueurs et Equipes).

import { Timer, Trophy, Users, Zap } from "lucide-react";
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
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Card key={card.title} className={card.disabled ? "opacity-60" : ""}>
            <button
              type="button"
              onClick={card.onClick}
              disabled={card.disabled}
              className="flex w-full flex-col items-start gap-3 text-left disabled:cursor-not-allowed"
            >
              <card.icon className="h-8 w-8 text-amber-400" aria-hidden="true" />
              <span className="text-xl font-bold">{card.title}</span>
              <span className="text-sm text-zinc-400">{card.description}</span>
              {!card.disabled && (
                <span className="text-sm font-semibold text-amber-300">Ouvrir</span>
              )}
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}
