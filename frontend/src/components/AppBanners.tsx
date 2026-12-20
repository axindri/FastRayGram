import { useEffect, useRef } from "react";

import { BannerBadge } from "@/components/BannerBadge";
import { ServiceStatusBanner } from "@/components/ServiceStatusBanner";
import { useServiceStatus } from "@/hooks/useServiceStatus";
import { useBanner } from "@/providers/banner-provider";

export function AppBanners() {
  const { banner } = useBanner();

  if (!banner) {
    return null;
  }

  return <BannerBadge title={banner.title} body={banner.body} color={banner.color} />;
}

export function TopPageBanners() {
  const { banner } = useBanner();
  const { loading, paymentBlocked } = useServiceStatus();
  const ref = useRef<HTMLDivElement>(null);
  const showService = !loading && paymentBlocked;
  const visible = showService || Boolean(banner);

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
  }, [visible, banner, showService]);

  if (!visible) {
    return null;
  }

  return (
    <div ref={ref} className="fixed inset-x-0 top-0 z-[70] flex w-full flex-col gap-1.5 bg-transparent px-2 py-1.5">
      <ServiceStatusBanner />
      <AppBanners />
    </div>
  );
}
