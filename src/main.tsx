import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/glass.css";
import { useSettings } from "./store/settings";

// Apply persisted theme before first paint
useSettings.getState().apply();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
