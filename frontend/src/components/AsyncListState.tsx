import { Skeleton } from "@/components/ui/skeleton";
import { RequestError } from "@/components/RequestError";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { ListEmptyState } from "@/components/ListEmptyState";

type AsyncListStateProps = {
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  empty: boolean;
  emptyDescription: string;
  emptyTitle?: string;
  emptyIcon?: LucideIcon;
  children: ReactNode;
  minHeight?: number;
  size?: "default" | "large";
  gap?: "default" | "none";
};

export function AsyncListState({
  loading,
  error = false,
  onRetry,
  empty,
  emptyDescription,
  emptyTitle,
  emptyIcon,
  children,
  minHeight = 120,
  size = "large",
  gap = "default",
}: AsyncListStateProps) {
  if (loading && empty) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Загрузка…">
        {[0, 1, 2].map((index) => <Skeleton key={index} className={cn("w-full", size === "large" ? "h-16" : "h-12")} />)}
      </div>
    );
  }

  if (error && empty) {
    return <RequestError onRetry={onRetry} busy={loading} />;
  }

  if (!loading && empty) {
    return (
      <ListEmptyState
        title={emptyTitle}
        description={emptyDescription}
        icon={emptyIcon}
        minHeight={minHeight}
      />
    );
  }

  return <div className={cn("flex w-full flex-col", gap === "default" && "gap-4")} aria-busy={loading}>
    {error ? <RequestError title="Не удалось обновить данные" onRetry={onRetry} busy={loading} /> : null}
    {children}
  </div>;
}
