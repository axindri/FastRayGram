import { AlertTriangle, Info, Megaphone, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BannerColor } from "@/enums";

export const BANNER_STYLES: Record<BannerColor, string> = {
  [BannerColor.Danger]: "border-error-text/25 bg-error-bg text-error-text",
  [BannerColor.Warning]: "border-warning-text/25 bg-warning-bg text-warning-text",
  [BannerColor.Info]: "border-border bg-secondary text-secondary-foreground",
  [BannerColor.Accent]: "border-info-text/25 bg-info-bg text-info-text",
};

export const BANNER_COLOR_OPTIONS = Object.values(BannerColor);

function BannerIcon({ color }: { color: BannerColor }) {
  if (color === BannerColor.Danger || color === BannerColor.Warning) {
    return <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />;
  }
  if (color === BannerColor.Accent) {
    return <Megaphone className="mt-0.5 size-4 shrink-0" aria-hidden />;
  }
  return <Info className="mt-0.5 size-4 shrink-0" aria-hidden />;
}

export function BannerBadge({
  title,
  body,
  color,
  className,
  durationMs,
  onClose,
}: {
  title: string;
  body: string;
  color: BannerColor;
  className?: string;
  durationMs?: number;
  onClose?: () => void;
}) {
  const showProgress = durationMs != null && Number.isFinite(durationMs);

  return (
    <div
      role="status"
      className={cn(
        "flex h-auto w-full flex-col overflow-hidden rounded-lg border text-left text-sm",
        BANNER_STYLES[color],
        className,
      )}
    >
      <div className="flex items-start gap-2 px-3 py-1.5">
        <BannerIcon color={color} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="mt-0.5 block whitespace-pre-wrap opacity-90">{body}</span>
        </span>
        {onClose ? (
          <Button type="button" variant="ghost" size="icon-xs" aria-label="Закрыть" onClick={onClose}>
            <X />
          </Button>
        ) : null}
      </div>
      {showProgress ? (
        <div className="h-1 w-full bg-current/15" aria-hidden>
          <div
            data-slot="banner-progress"
            className="h-full w-full origin-left bg-current/80"
            style={{ animationDuration: `${durationMs}ms` }}
          />
        </div>
      ) : null}
    </div>
  );
}
