import { AlertTriangle, CheckCircle2, Info, Megaphone } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BannerColor } from "@/types";

export const BANNER_STYLES: Record<BannerColor, string> = {
  danger: "border-transparent bg-error-bg text-error-text",
  warning: "border-transparent bg-warning-bg text-warning-text",
  info: "border-transparent bg-secondary text-secondary-foreground",
  success: "border-transparent bg-success-bg text-success-text",
  accent: "border-transparent bg-info-bg text-info-text",
};

export const BANNER_BADGE_VARIANTS: Record<BannerColor, "destructive" | "secondary" | "outline"> = {
  danger: "outline",
  warning: "outline",
  info: "secondary",
  success: "outline",
  accent: "outline",
};

export const BANNER_COLOR_OPTIONS: BannerColor[] = ["danger", "warning", "info", "success", "accent"];

function BannerIcon({ color }: { color: BannerColor }) {
  if (color === "danger" || color === "warning") {
    return <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />;
  }
  if (color === "success") {
    return <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />;
  }
  if (color === "accent") {
    return <Megaphone className="mt-0.5 size-4 shrink-0" aria-hidden />;
  }
  return <Info className="mt-0.5 size-4 shrink-0" aria-hidden />;
}

export function BannerBadge({
  title,
  body,
  color,
  className,
}: {
  title: string;
  body: string;
  color: BannerColor;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex h-auto w-full items-start gap-2 rounded-lg px-3 py-1.5 text-left text-sm",
        BANNER_STYLES[color],
        className,
      )}
    >
      <BannerIcon color={color} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block whitespace-pre-wrap opacity-90">{body}</span>
      </span>
    </div>
  );
}
