import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { watchInstall } from "./app/install";
import { startServiceWorker } from "./app/updates";
import "./index.css";

watchInstall();
void startServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
