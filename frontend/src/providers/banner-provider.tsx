import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { fetchBanner } from "@/api";
import type { AppBanner } from "@/types";

type BannerContextValue = {
  banner: AppBanner | null;
  refreshBanner: () => Promise<void>;
};

const BannerContext = createContext<BannerContextValue | null>(null);

export function BannerProvider({ children }: { children: ReactNode }) {
  const [banner, setBanner] = useState<AppBanner | null>(null);

  const refreshBanner = useCallback(async () => {
    try {
      setBanner(await fetchBanner());
    } catch {
      setBanner(null);
    }
  }, []);

  useEffect(() => {
    void refreshBanner();
  }, [refreshBanner]);

  return <BannerContext.Provider value={{ banner, refreshBanner }}>{children}</BannerContext.Provider>;
}

export function useBanner() {
  const context = useContext(BannerContext);
  if (!context) {
    throw new Error("useBanner must be used within BannerProvider");
  }
  return context;
}
