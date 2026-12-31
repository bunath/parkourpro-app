import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { Scoreboard } from "./app/Scoreboard";
import { Intro } from "./app/Intro";
import { isTauri, invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import "./styles.css";
import "./polish.css";
const desktop = isTauri();
const scoresWindow = desktop
  ? getCurrentWebviewWindow().label === "scores"
  : new URLSearchParams(location.search).has("scores");

if (import.meta.env.DEV && desktop) {
  window.addEventListener("keydown", event => {
    if (event.key === "F12" || (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "i")) {
      event.preventDefault();
      void invoke("open_devtools").catch(console.error);
    }
  });
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{scoresWindow ? <Scoreboard /> : <><App /><Intro /></>}</React.StrictMode>
);

