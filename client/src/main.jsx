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

// GenPrep is a website only: remove the old installable-app worker and its saved copies, if this browser has them
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
  if (window.caches) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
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
