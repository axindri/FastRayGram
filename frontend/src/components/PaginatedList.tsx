import type { ReactNode } from "react";

import { AsyncListState } from "@/components/AsyncListState";
import { PaginationFooter } from "@/components/PaginationFooter";

type PaginatedListProps = {
  page: number;
  pages: number;
  total: number;
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  empty: boolean;
  emptyDescription: string;
  emptyTitle?: string;
  entity: string;
  onPageChange: (page: number) => void;
  children: ReactNode;
  minHeight?: number;
  size?: "default" | "large";
};

export function PaginatedList({
  page,
  pages,
  total,
  loading,
  error,
  onRetry,
  empty,
  emptyDescription,
  emptyTitle,
  entity,
  onPageChange,
  children,
  minHeight = 80,
  size = "default",
}: PaginatedListProps) {
  return (
    <div className="flex w-full flex-col gap-4">
      <AsyncListState
        loading={loading}
        error={error}
        onRetry={onRetry}
        empty={empty}
        emptyDescription={emptyDescription}
        emptyTitle={emptyTitle}
        minHeight={minHeight}
        size={size}
      >
        {children}
      </AsyncListState>
      <PaginationFooter
        page={page}
        pages={pages}
        total={total}
        loading={loading}
        entity={entity}
        onPageChange={onPageChange}
      />
    </div>
  );
}
