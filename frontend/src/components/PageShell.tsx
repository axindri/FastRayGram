import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Shared vertical rhythm for content pages inside AppLayout. */
export const PAGE_STACK_CLASS = "flex w-full min-w-0 flex-col gap-6";

type PageShellProps = {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function PageShell({ action, children, className }: PageShellProps) {
  return (
    <div className={cn(PAGE_STACK_CLASS, className)}>
      {action ? <div className="flex justify-end">{action}</div> : null}
      {children}
    </div>
  );
}
