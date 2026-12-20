import { createContext, useContext, useState, type ReactNode } from "react";

import { SEASONAL_STORAGE_KEY } from "@/constants";

export type SeasonalMode = "auto" | "winter" | "off";

type SeasonalContextValue = {
  mode: SeasonalMode;
  setMode: (mode: SeasonalMode) => void;
  winterEnabled: boolean;
};

const SeasonalContext = createContext<SeasonalContextValue | null>(null);

function isWinterSeason(date = new Date()): boolean {
  const month = date.getMonth() + 1;
  return month === 12 || month === 1 || month === 2;
}

function readStoredSeasonalMode(): SeasonalMode {
  try {
    const stored = localStorage.getItem(SEASONAL_STORAGE_KEY);
    if (stored === "winter" || stored === "on" || stored === "1") {
      return "winter";
    }
    if (stored === "off" || stored === "0") {
      return "off";
    }
    return "auto";
  } catch {
    return "auto";
  }
}

export function SeasonalProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<SeasonalMode>(() => readStoredSeasonalMode());

  const setMode = (next: SeasonalMode) => {
    try {
      localStorage.setItem(SEASONAL_STORAGE_KEY, next);
    } catch {
      // Ignore quota / private mode errors.
    }
    setModeState(next);
  };

  return (
    <SeasonalContext.Provider
      value={{
        mode,
        setMode,
        winterEnabled: mode === "winter" || (mode === "auto" && isWinterSeason()),
      }}
    >
      {children}
    </SeasonalContext.Provider>
  );
}

export function useSeasonal() {
  const context = useContext(SeasonalContext);
  if (!context) {
    throw new Error("useSeasonal must be used within SeasonalProvider");
  }
  return context;
}
