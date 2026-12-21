import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

type CardMetricProps = {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  loading?: boolean;
  size?: "default" | "large";
};

export function CardMetric({ label, value, hint, loading = false, size = "default" }: CardMetricProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      {loading ? (
        <Skeleton className={cn("w-24", size === "large" ? "h-9" : "h-7")} />
      ) : (
        <span className={cn("font-semibold tabular-nums wrap-break-word", size === "large" ? "text-3xl" : "text-xl")}>{value}</span>
      )}
      {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
    </div>
  );
}
