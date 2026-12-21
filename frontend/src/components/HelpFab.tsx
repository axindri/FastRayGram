import { Button } from "@/components/ui/button";
import { CircleHelp } from "lucide-react";

import { useAppConfig } from "@/hooks/useAppConfig";

export function HelpFab() {
  const { config } = useAppConfig();
  const helpUrl = String(config?.help_url || "").trim();

  if (!helpUrl) {
    return null;
  }

  return (
    <Button asChild className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 md:bottom-6 md:left-auto md:right-6 md:translate-x-0">
      <a
        href={helpUrl}
        target="_blank"
        rel="noreferrer"
        aria-label="Помощь"
      >
        <CircleHelp data-icon="inline-start" />
        Помощь
      </a>
    </Button>
  );
}
