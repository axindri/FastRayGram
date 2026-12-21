import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";

import { TopPageBanners } from "@/components/AppBanners";
import { AppSidebar } from "@/components/app-sidebar";
import { HelpFab } from "@/components/HelpFab";
import { UpdatesBell } from "@/components/UpdatesBell";
import { UserAccountMenu } from "@/components/UserAccountMenu";
import { AppConfigProvider } from "@/hooks/useAppConfig";
import { ServiceStatusProvider } from "@/hooks/useServiceStatus";
import { SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { getNavChildByPath, getNavItemByPath } from "@/config/navigation";

function useOpenPageTitle() {
  const { pathname } = useLocation();
  const navChild = getNavChildByPath(pathname);
  if (navChild) {
    return navChild.label;
  }

  const navItem = getNavItemByPath(pathname);
  if (navItem) {
    return navItem.label;
  }

  if (pathname.startsWith("/payment/")) {
    return "Оплата";
  }

  if (pathname.startsWith("/forbidden")) {
    return "Доступ запрещён";
  }

  return "Fast Ray Gram";
}

function MobileSidebarTrigger() {
  const { toggleSidebar } = useSidebar();

  return (
    <Button type="button" variant="ghost" size="icon"
      aria-label="Меню"
      onClick={toggleSidebar}
    >
      <Menu />
    </Button>
  );
}

export function AppLayout() {
  const title = useOpenPageTitle();

  return (
    <AppConfigProvider>
      <ServiceStatusProvider>
        <TopPageBanners />
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0">
            <header className="flex h-16 shrink-0 items-center px-4 lg:px-8">
              <div className="mx-auto flex w-full min-w-0 max-w-[960px] items-center gap-2">
                <h1 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight md:text-xl">{title}</h1>
                <div className="flex shrink-0 items-center gap-1">
                  <UserAccountMenu />
                  <UpdatesBell />
                  <div className="md:hidden">
                    <MobileSidebarTrigger />
                  </div>
                </div>
              </div>
            </header>

            <div className="flex flex-1 flex-col px-4 pt-2 pb-24 lg:px-8">
              <div className="mx-auto flex w-full min-w-0 max-w-[960px] flex-col gap-4">
                <Outlet />
              </div>
            </div>
          </SidebarInset>
          <HelpFab />
        </SidebarProvider>
      </ServiceStatusProvider>
    </AppConfigProvider>
  );
}
