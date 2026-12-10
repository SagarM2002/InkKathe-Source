import "./styles/verticalSeriesPlanner.css";
import "./styles/seriesWorkspace.css";
import "./styles/storyArchitecture.css";
import "@fontsource/noto-sans-telugu/700.css";
import "@fontsource/noto-sans-telugu/400.css";
import "@fontsource/noto-sans-tamil/700.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-devanagari/700.css";
import "@fontsource/noto-sans-devanagari/400.css";

import React from "react";
import { createRoot } from "react-dom/client";

import App from "./App";

import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";

import "@fontsource/noto-sans-kannada/400.css";
import "@fontsource/noto-sans-kannada/700.css";

import "./styles.css";
import "./styles/applicationSettings.css";

createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
