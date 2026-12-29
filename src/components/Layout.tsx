// Mise en page apres connexion : barre laterale de navigation, en-tete avec
// l'utilisateur, le mode et la deconnexion, zone de contenu.

import type { ReactNode } from "react";
import { Home, LogOut, Shield, Timer, Trophy, User, Users, Zap } from "lucide-react";
import type { View } from "../app/views";
import { useAppStore } from "../store/appStore";
import { ErrorBanner, NoticeBanner } from "./ui";

const NAV_ITEMS: Array<{ view: View; label: string; icon: typeof Home }> = [
  { view: "home", label: "Accueil", icon: Home },
  { view: "chase-new", label: "Chase Tag", icon: Zap },
  { view: "chase-history", label: "Historique chase", icon: Trophy },
  { view: "speed-new", label: "Speedrun", icon: Timer },
  { view: "speed-history", label: "Historique speedrun", icon: Trophy },
  { view: "players", label: "Joueurs et Equipes", icon: Users },
  { view: "acro", label: "Acrobaties", icon: Trophy },
  { view: "account", label: "Mon Compte", icon: User },
];

export function Layout({ children }: { children: ReactNode }) {
  const view = useAppStore((state) => state.view);
  const go = useAppStore((state) => state.go);
  const user = useAppStore((state) => state.user);
  const mode = useAppStore((state) => state.mode);
  const logout = useAppStore((state) => state.logout);
  const error = useAppStore((state) => state.error);
  const notice = useAppStore((state) => state.notice);
  const setNotice = useAppStore((state) => state.setNotice);
  const requests = useAppStore((state) => state.requests);
  const pendingCount = requests.filter((request) => request.status === "pending").length;

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900 px-4 py-6">
        <div className="mb-8 flex items-center gap-2 px-2">
          <Trophy className="h-7 w-7 text-amber-400" aria-hidden="true" />
          <span className="text-xl font-bold">Parkour Pro</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => go(item.view)}
              aria-current={view === item.view ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                view === item.view ||
                (item.view === "chase-new" && view === "chase-arena") ||
                (item.view === "speed-new" && view === "speed-arena")
                  ? "bg-zinc-800 text-amber-300"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          ))}
          {user?.isAdmin === true && (
            <button
              type="button"
              onClick={() => go("admin")}
              aria-current={view === "admin" ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                view === "admin" ? "bg-zinc-800 text-amber-300" : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
              Administration
              {pendingCount > 0 && (
                <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-zinc-950">
                  {pendingCount}
                </span>
              )}
            </button>
          )}
        </nav>
        <div className="mt-auto space-y-3 px-2 pt-6 text-sm text-zinc-400">
          <p>
            Connecte : <span className="font-semibold text-zinc-100">{user?.username}</span>
            {user?.isAdmin === true && (
              <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-xs font-bold text-zinc-950">
                ADMIN
              </span>
            )}
          </p>
          <p>Mode : {mode === "online" ? "En ligne" : "Local"}</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-red-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Se deconnecter
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-6">
        <ErrorBanner message={error} />
        <NoticeBanner message={notice} onClose={() => setNotice(null)} />
        {children}
      </main>
    </div>
  );
}
