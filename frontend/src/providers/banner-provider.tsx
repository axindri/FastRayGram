import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { fetchBanner } from "@/features/system/api";
import { useAuth } from "@/auth";
import type { AppBanner } from "@/types";

type BannerContextValue = {
  banner: AppBanner | null;
  refreshBanner: () => Promise<void>;
};

const BannerContext = createContext<BannerContextValue | null>(null);

export function BannerProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [banner, setBanner] = useState<AppBanner | null>(null);

  const refreshBanner = useCallback(async () => {
    if (!user) {
      setBanner(null);
      return;
    }

    try {
      setBanner(await fetchBanner());
    } catch {
      setBanner(null);
    }
  }, [user]);

  useEffect(() => {
    if (loading) {
      return;
    }

    void refreshBanner();
  }, [loading, refreshBanner]);

  return <BannerContext.Provider value={{ banner, refreshBanner }}>{children}</BannerContext.Provider>;
}

export function useBanner() {
  const context = useContext(BannerContext);
  if (!context) {
    throw new Error("useBanner must be used within BannerProvider");
  }
  return context;
}
