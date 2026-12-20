import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";

import { PageShell } from "@/components/PageShell";

export function NavAdminOutletLayout({ fallbackTitle: _fallbackTitle }: { fallbackTitle: string }) {
  return (
    <PageShell>
      <Outlet />
    </PageShell>
  );
}

export function NavSettingsOutletLayout({ fallbackTitle: _fallbackTitle }: { fallbackTitle: string }) {
  return (
    <PageShell>
      <Outlet />
    </PageShell>
  );
}

export function NavAdminSectionLayout({ fallbackTitle: _fallbackTitle, children }: { fallbackTitle: string; children: ReactNode }) {
  return <PageShell>{children}</PageShell>;
}
