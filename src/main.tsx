import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import "@fontsource/red-hat-display/600.css";
import "@fontsource/red-hat-display/800.css";
import "@fontsource/red-hat-text/400.css";
import "@fontsource/red-hat-text/500.css";
import "@fontsource/red-hat-text/700.css";
import "@fontsource/red-hat-text/400-italic.css";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./ui/ErrorBoundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <ErrorBoundary what="Grimorio" reloadPage>
        <App />
      </ErrorBoundary>
    </HashRouter>
  </StrictMode>,
);
