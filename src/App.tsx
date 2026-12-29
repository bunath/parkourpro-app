// Entree de l'application : fenetre scores si le libelle Tauri (ou le
// parametre d'URL en developpement web) l'indique, sinon l'application
// principale avec sa navigation par etat. Restaure la session en ligne
// enregistree au demarrage.

import { useEffect, useState } from "react";
import { detectScoresWindow } from "./services/live";
import { useAppStore } from "./store/appStore";
import { Layout } from "./components/Layout";
import { ScoresView } from "./components/ScoresView";
import { AccountPage } from "./pages/AccountPage";
import { AcroPage } from "./pages/AcroPage";
import { AdminPage } from "./pages/AdminPage";
import { ChaseArenaPage } from "./pages/ChaseArenaPage";
import { ChaseHistoryPage } from "./pages/ChaseHistoryPage";
import { ChaseWizardPage } from "./pages/ChaseWizardPage";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { LocalAuthPage } from "./pages/LocalAuthPage";
import { OnlineAuthPage } from "./pages/OnlineAuthPage";
import { PlayersPage } from "./pages/PlayersPage";
import { SpeedArenaPage } from "./pages/SpeedArenaPage";
import { SpeedHistoryPage } from "./pages/SpeedHistoryPage";
import { SpeedWizardPage } from "./pages/SpeedWizardPage";

export default function App() {
  const view = useAppStore((state) => state.view);
  const restoreOnlineSession = useAppStore((state) => state.restoreOnlineSession);
  const [isScores, setIsScores] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    detectScoresWindow().then((value) => {
      if (!cancelled) {
        setIsScores(value);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isScores === false) {
      void restoreOnlineSession();
    }
  }, [isScores, restoreOnlineSession]);

  if (isScores === null) {
    return null;
  }
  if (isScores) {
    return <ScoresView />;
  }

  if (view === "landing") {
    return <LandingPage />;
  }
  if (view === "online-auth") {
    return <OnlineAuthPage />;
  }
  if (view === "local-auth") {
    return <LocalAuthPage />;
  }

  return (
    <Layout>
      {view === "home" && <HomePage />}
      {view === "players" && <PlayersPage />}
      {view === "admin" && <AdminPage />}
      {view === "chase-new" && <ChaseWizardPage />}
      {view === "chase-arena" && <ChaseArenaPage />}
      {view === "chase-history" && <ChaseHistoryPage />}
      {view === "speed-new" && <SpeedWizardPage />}
      {view === "speed-arena" && <SpeedArenaPage />}
      {view === "speed-history" && <SpeedHistoryPage />}
      {view === "account" && <AccountPage />}
      {view === "acro" && <AcroPage />}
    </Layout>
  );
}
