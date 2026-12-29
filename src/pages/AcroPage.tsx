// Acrobaties : les 3 vues "coming soon" de l'application historique.
// Aucune donnee, aucune regle pour l'instant.

import { useState } from "react";
import { Card, PageTitle } from "../components/ui";

const TABS = [
  {
    id: "new",
    label: "Nouvelle competition",
    text: "Je me renseigne encore sur les regles des acrobaties... Patience, ca va dechirer.",
  },
  {
    id: "history",
    label: "Historique",
    text: "En cours de conception.",
  },
  {
    id: "bank",
    label: "Banque de figures",
    text: "La base de donnees de figures arrive bientot.",
  },
] as const;

export function AcroPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("new");
  const current = TABS.find((item) => item.id === tab) ?? TABS[0];

  return (
    <div>
      <PageTitle title="Acrobaties" subtitle="Bientot disponible." />
      <div className="mb-4 flex gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={`rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
              tab === item.id
                ? "bg-amber-400 text-zinc-950 shadow-sm shadow-amber-400/20"
                : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <Card>
        <p className="text-zinc-300">{current.text}</p>
      </Card>
    </div>
  );
}
