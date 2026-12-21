import type { ReactNode } from "react";

export function DetailValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="text-sm text-muted-foreground">
      {label}: <span className="font-medium text-foreground wrap-break-word">{children}</span>
    </p>
  );
}

type DetailEntry = { label: string; value: ReactNode };

export function DetailGrid({ items }: { items: DetailEntry[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:gap-x-6">
      {items.map(({ label, value }) => (
        <div key={label} className="flex min-w-0 flex-col gap-1">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-sm font-medium wrap-break-word">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
