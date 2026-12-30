import { House, Flag, History, Zap, Users, Layers, Settings, Sparkles, List, Target } from "lucide-react";
export type View = "home" | "chase-new" | "chase-history" | "speed-new" | "speed-history" | "players" | "teams" | "account" | "acro-new" | "acro-history" | "acro-bank";
export const navigation = [
  { title: "", items: [{ id: "home" as View, label: "Accueil", icon: House }] },
  { title: "Chase Tag", items: [{ id: "chase-new" as View, label: "Nouvelle compétition", icon: Flag }, { id: "chase-history" as View, label: "Historique", icon: History }] },
  { title: "Speedrun", items: [{ id: "speed-new" as View, label: "Nouvelle compétition", icon: Zap }, { id: "speed-history" as View, label: "Historique", icon: History }] },
  { title: "Acrobaties", items: [{ id: "acro-new" as View, label: "Nouvelle compétition", icon: Sparkles }, { id: "acro-history" as View, label: "Historique", icon: List }, { id: "acro-bank" as View, label: "Banque de figures", icon: Target }] },
  { title: "Participants", items: [{ id: "players" as View, label: "Joueurs", icon: Users }, { id: "teams" as View, label: "Équipes", icon: Layers }] },
  { title: "", items: [{ id: "account" as View, label: "Mon compte", icon: Settings }] }
];
export const viewLabel = (view: View) => {
  for (const section of navigation) { const item = section.items.find(i => i.id === view); if (item) return (section.title ? section.title + " / " : "") + item.label; }
  return "Accueil";
};

