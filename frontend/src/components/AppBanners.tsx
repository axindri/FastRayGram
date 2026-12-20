import { useEffect, useRef, useState } from "react";

import { BannerBadge } from "@/components/BannerBadge";
import { ServiceStatusBanner } from "@/components/ServiceStatusBanner";
import { useServiceStatus } from "@/hooks/useServiceStatus";
import { useBanner } from "@/providers/banner-provider";
import { BANNER_DURATION_MS } from "@/constants";

function bannerVisibilityKey(id: number, updatedAt: string, color: string): string {
  return `${id}:${updatedAt}:${color}`;
}

export function AppBanners({ onVisibleChange }: { onVisibleChange?: (visible: boolean) => void }) {
  const { banner } = useBanner();
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  const visibleKey = banner ? bannerVisibilityKey(banner.id, banner.updated_at, banner.color) : null;
  const duration = banner ? BANNER_DURATION_MS[banner.color] : Number.POSITIVE_INFINITY;
  const visible = Boolean(banner) && hiddenKey !== visibleKey;

  useEffect(() => {
    onVisibleChange?.(visible);
  }, [onVisibleChange, visible]);

  useEffect(() => {
    if (!visibleKey || hiddenKey === visibleKey || !Number.isFinite(duration)) {
      return;
    }

    // Start the auto-hide countdown once for this page load. In-app route changes keep the same timer.
    const timer = window.setTimeout(() => {
      setHiddenKey(visibleKey);
    }, duration);

    return () => {
      window.clearTimeout(timer);
    };
  }, [duration, hiddenKey, visibleKey]);

  if (!banner || !visible) {
    return null;
  }

  return (
    <BannerBadge
      title={banner.title}
      body={banner.body}
      color={banner.color}
      durationMs={Number.isFinite(duration) ? duration : undefined}
      onClose={() => setHiddenKey(visibleKey)}
    />
  );
}

export function TopPageBanners() {
  const { loading, paymentBlocked } = useServiceStatus();
  const ref = useRef<HTMLDivElement>(null);
  const [bannerVisible, setBannerVisible] = useState(false);
  const showService = !loading && paymentBlocked;
  const visible = showService || bannerVisible;

  useEffect(() => {
    const node = ref.current;
    const syncHeight = () => {
      const height = node?.offsetHeight ?? 0;
      document.documentElement.style.setProperty("--app-banner-height", `${height}px`);
    };

    syncHeight();
    if (!node) {
      return () => {
        document.documentElement.style.setProperty("--app-banner-height", "0px");
      };
    }

    const observer = new ResizeObserver(syncHeight);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.setProperty("--app-banner-height", "0px");
    };
  }, [visible, bannerVisible, showService]);

  return (
    <div
      ref={ref}
      className={visible ? "fixed inset-x-0 top-0 z-[70] flex w-full flex-col gap-1.5 bg-transparent px-2 py-1.5" : "hidden"}
    >
      <ServiceStatusBanner />
      <AppBanners onVisibleChange={setBannerVisible} />
    </div>
  );
}
