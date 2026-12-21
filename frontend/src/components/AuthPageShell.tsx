import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";

export function AuthPageShell({ title, brand = false, children }: {
  title: string;
  brand?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center gap-8 px-4 pb-8 pt-16">
      <header className="flex flex-col items-center gap-3 text-center">
        {brand ? (
          <>
            <img src="/frg_dark.png" alt="" aria-hidden className="h-12 dark:hidden" />
            <img src="/frg_light_on_dark.png" alt="" aria-hidden className="hidden h-12 dark:block" />
          </>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </header>
      <div className="w-full max-w-sm">{children}</div>
      <div><ThemeToggle block /></div>
    </main>
  );
}
