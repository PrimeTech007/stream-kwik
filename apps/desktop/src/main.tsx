import React from "react";
import ReactDOM from "react-dom/client";
import "@stream-kwik/design-system/tokens.css";
import "./styles.css";
import { HostApp } from "./host-app";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HostApp />
  </React.StrictMode>,
);
