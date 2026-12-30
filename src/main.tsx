import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { Scoreboard } from "./app/Scoreboard";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{new URLSearchParams(location.search).has("scores") ? <Scoreboard /> : <App />}</React.StrictMode>
);

