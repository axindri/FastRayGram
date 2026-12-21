import type { ReactNode } from "react";

import { Progress } from "@/components/ui/progress";

type UsageProgressProps = {
  label: string;
  used: number;
  limit: number;
  children: ReactNode;
};

export function UsageProgress({ label, used, limit, children }: UsageProgressProps) {
  const bounded = Number.isFinite(limit) && limit > 0 && Number.isFinite(used) && used >= 0;
  const percent = bounded ? Math.min(100, used / limit * 100) : 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{children}</span>
      </div>
      {bounded ? (
        <Progress value={percent} aria-label={label} aria-valuetext={String(Math.round(used / limit * 100)) + "%"} />
      ) : null}
    </div>
  );
}
