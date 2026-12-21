import { Item, ItemMedia, ItemContent, ItemTitle, ItemActions } from "@/components/ui/item";
import { IconBrandAndroid, IconBrandLinux } from "@tabler/icons-react";
import { HelpCircle, LayoutGrid, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  appSearchUrl,
  buildSubscriptionApps,
  detectAppPlatform,
  sortGuideSubscriptionApps,
  type AppPlatform,
  type SubscriptionApp,
} from "@/utils/subscriptionApps";

type SubscriptionAppsProps = {
  subUrl: string;
  name?: string;
  className?: string;
  /** Profile guide only: Incy, Happ, V2RayTun first on every platform tab. */
  prioritizeGuideApps?: boolean;
};

const PLATFORM_LABELS: Record<AppPlatform, string> = {
  all: "Все",
  android: "Android",
  ios: "iOS",
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
};

function PlatformIcon({ platform }: { platform: AppPlatform }) {
  const className = "size-3.5 shrink-0";

  if (platform === "all") {
    return <LayoutGrid className={className} aria-hidden />;
  }

  if (platform === "android") {
    // Lucide has no brand marks; Tabler outline matches Lucide stroke width 2.
    return <IconBrandAndroid className={className} stroke={2} aria-hidden />;
  }

  if (platform === "ios" || platform === "macos") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        <path d="M18.71 12.64c-.03-2.86 2.34-4.24 2.45-4.31-1.33-1.95-3.41-2.21-4.15-2.24-1.77-.18-3.45 1.04-4.35 1.04-.9 0-2.28-1.02-3.76-.99-1.93.03-3.71 1.13-4.7 2.86-2.02 3.5-.52 8.68 1.45 11.52.96 1.39 2.1 2.95 3.6 2.89 1.45-.06 2-.93 3.75-.93s2.25.93 3.77.9c1.56-.03 2.55-1.41 3.5-2.81 1.11-1.61 1.57-3.17 1.59-3.25-.03-.02-3.05-1.17-3.15-4.68zM15.4 4.5c.8-.97 1.34-2.31 1.19-3.65-1.15.05-2.55.77-3.38 1.73-.74.85-1.39 2.22-1.22 3.53 1.29.1 2.61-.66 3.41-1.61z" />
      </svg>
    );
  }

  if (platform === "windows") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        <path d="M3 5.5 10.5 4.4v7.1H3V5.5zm0 13 7.5 1.1v-7.2H3v6.1zM11.5 4.25 21 3v8.5h-9.5V4.25zm0 16.5L21 21v-8.6h-9.5v8.35z" />
      </svg>
    );
  }

  // Lucide has no brand marks; Tabler outline matches Lucide stroke width 2.
  return <IconBrandLinux className={className} stroke={2} aria-hidden />;
}

function AppIcon({ app }: { app: SubscriptionApp }) {
  if (!app.icon) {
    return (
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tracking-tight text-white"
        style={{ backgroundColor: app.color }}
        aria-hidden
      >
        {app.name.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  if (app.tinted) {
    return (
      <span
        className="size-9 shrink-0"
        style={{
          backgroundColor: app.color,
          maskImage: `url("${app.icon}")`,
          WebkitMaskImage: `url("${app.icon}")`,
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskPosition: "center",
          WebkitMaskPosition: "center",
        }}
        role="img"
        aria-label={app.name}
      />
    );
  }

  return <img src={app.icon} alt="" className="size-9 shrink-0 rounded-lg object-contain" />;
}

function AppRow({ app }: { app: SubscriptionApp }) {
  return (
    <Item variant="outline" size="sm" className="min-w-0">
      <ItemMedia><AppIcon app={app} /></ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle>
          <span className="truncate">{app.name}</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon-xs"
                aria-label={`О приложении ${app.name}`}
              >
                <HelpCircle />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-64">
              <div className="flex flex-col gap-2 text-sm">
                <p className="font-medium text-popover-foreground">{app.name}</p>
                <p className="text-muted-foreground">{app.info}</p>
                <a
                  href={appSearchUrl(app.searchQuery)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                >
                  <Search className="size-3.5" />
                  Найти в интернете
                </a>
              </div>
            </PopoverContent>
          </Popover>
        </ItemTitle>
      </ItemContent>
      <ItemActions>
        <Button asChild size="sm" variant="outline">
          <a href={app.url}>Добавить</a>
        </Button>
      </ItemActions>
    </Item>
  );
}

export function SubscriptionApps({ subUrl, name = "FastRayGram", className, prioritizeGuideApps = false }: SubscriptionAppsProps) {
  const apps = useMemo(() => {
    const built = buildSubscriptionApps(subUrl, name);
    if (!prioritizeGuideApps) {
      return built;
    }

    return {
      all: sortGuideSubscriptionApps(built.all),
      android: sortGuideSubscriptionApps(built.android),
      ios: sortGuideSubscriptionApps(built.ios),
      macos: sortGuideSubscriptionApps(built.macos),
      windows: sortGuideSubscriptionApps(built.windows),
      linux: sortGuideSubscriptionApps(built.linux),
    };
  }, [subUrl, name, prioritizeGuideApps]);
  const [platform, setPlatform] = useState<AppPlatform>(() => detectAppPlatform());

  return (
    <div className={cn("flex w-full min-w-0 max-w-full flex-col gap-3", className)}>
      <Tabs value={platform} onValueChange={(value) => setPlatform(value as AppPlatform)} className="min-w-0 max-w-full">
        <TabsList variant="line" className="h-auto w-full max-w-full flex-nowrap justify-start overflow-x-auto overflow-y-hidden pb-1.5 touch-pan-x">
          {(Object.keys(PLATFORM_LABELS) as AppPlatform[]).map((key) => (
            <TabsTrigger key={key} value={key} className="shrink-0 gap-1.5">
              <PlatformIcon platform={key} />
              {PLATFORM_LABELS[key]}
            </TabsTrigger>
          ))}
        </TabsList>
        {(Object.keys(PLATFORM_LABELS) as AppPlatform[]).map((key) => (
          <TabsContent key={key} value={key}>
            <div className="grid min-w-0 max-w-full gap-2 sm:grid-cols-2">
              {apps[key].map((app) => <AppRow key={`${key}-${app.name}`} app={app} />)}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
