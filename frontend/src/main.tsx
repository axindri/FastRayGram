import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "@/App";
import { AuthProvider } from "@/auth";
import { SeasonalOverlay } from "@/components/SeasonalOverlay";
import { RateLimitRedirect } from "@/components/RateLimitRedirect";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SeasonalProvider } from "@/providers/seasonal-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <SeasonalProvider>
        <TooltipProvider>
          <BrowserRouter>
            <AuthProvider>
              <RateLimitRedirect />
              <App />
              <SeasonalOverlay />
              <Toaster richColors position="top-center" />
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </SeasonalProvider>
    </ThemeProvider>
  </StrictMode>,
);
