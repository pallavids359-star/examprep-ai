import ErrorBoundary from "./components/ui/ErrorBoundary.jsx";
import Toaster from "./components/ui/Toaster.jsx";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles/index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import WakeUpBanner from "./components/ui/WakeUpBanner.jsx";
import ConfirmDialog from "./components/ui/ConfirmDialog.jsx";
import { watchErrors } from "./utils/reportError";
import { startRipples } from "./utils/ripple";

watchErrors();
startRipples();

// App worker: shows a friendly offline page when there is no internet (needed for the Play Store app)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <WakeUpBanner />
        <ConfirmDialog />
        <Toaster />
        <ErrorBoundary><App /></ErrorBoundary>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
import "./styles/fonts.css";
import "./styles/theme.css";
import "./styles/premium.css";
import "./loader";
