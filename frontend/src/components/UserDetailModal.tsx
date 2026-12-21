import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { ApiError } from "@/shared/api/client";
import { fetchInvoices } from "@/features/billing/api";
import { fetchXuiClient } from "@/features/subscriptions/api";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { INVOICES_PAGE_LIMIT } from "@/constants";
import { usePaginatedResource } from "@/hooks/useAdminList";
import type { AdminUser, XuiClient } from "@/types";
import { InvoiceCard } from "@/components/InvoiceCard";
import { PaginatedList } from "@/components/PaginatedList";
import { RequestError } from "@/components/RequestError";
import { SubscriptionNotFound } from "@/components/SubscriptionNotFound";
import { UserCard } from "@/components/UserCard";
import { XuiClientCard } from "@/components/XuiClientCard";

type UserDetailModalProps = {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  accountContent?: ReactNode;
};

function UserDetailContent({ user, accountContent }: { user: AdminUser; accountContent?: ReactNode }) {
  const [xuiClient, setXuiClient] = useState<XuiClient | null>(null);
  const [xuiLoading, setXuiLoading] = useState(true);
  const [xuiError, setXuiError] = useState(false);
  const requestId = useRef(0);
  const [page, setPage] = useState(1);
  const filters = useMemo(() => ({ userId: user.id }), [user.id]);
  const { data: invoices, error: invoicesError, loading: invoicesLoading, reload: reloadInvoices } =
    usePaginatedResource(fetchInvoices, page, INVOICES_PAGE_LIMIT, filters);

  const reloadXui = useCallback(async () => {
    const id = ++requestId.current;
    setXuiLoading(true);
    setXuiError(false);
    try {
      const client = await fetchXuiClient(user.username);
      if (id === requestId.current) setXuiClient(client);
    } catch (error) {
      if (id === requestId.current) {
        setXuiClient(null);
        setXuiError(!(error instanceof ApiError && error.status === 404));
      }
    } finally {
      if (id === requestId.current) setXuiLoading(false);
    }
  }, [user.username]);

  useEffect(() => {
    void reloadXui();
    return () => { requestId.current++; };
  }, [reloadXui]);

  return (
    <Tabs defaultValue="account" className="min-h-0 flex-1">
      <div className="px-4">
        <TabsList variant="line" className="pb-1.5" aria-label="Данные пользователя">
          <TabsTrigger value="account">Аккаунт</TabsTrigger>
          <TabsTrigger value="subscription">Подписка</TabsTrigger>
          <TabsTrigger value="invoices">Счета</TabsTrigger>
        </TabsList>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        <TabsContent value="account">
          {accountContent ?? <UserCard user={user} compact />}
        </TabsContent>
        <TabsContent value="subscription">
          {xuiLoading ? (
            <Card><CardContent className="flex flex-col gap-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-16 w-full" /></CardContent></Card>
          ) : xuiError ? (
            <RequestError title="Не удалось загрузить подписку" onRetry={() => void reloadXui()} />
          ) : xuiClient ? (
            <XuiClientCard client={xuiClient} access="user" includeApps={false} />
          ) : <SubscriptionNotFound />}
        </TabsContent>
        <TabsContent value="invoices">
          <PaginatedList
            page={invoices.page} pages={invoices.pages} total={invoices.total}
            loading={invoicesLoading} error={invoicesError} onRetry={() => void reloadInvoices()}
            empty={!invoices.items.length} emptyDescription="Счетов нет"
            entity="счетов" minHeight={64} onPageChange={setPage}
          >
            {invoices.items.map((item) => <InvoiceCard key={item.id} item={item} access="user" />)}
          </PaginatedList>
        </TabsContent>
      </div>
    </Tabs>
  );
}

export function UserDetailModal({ open, user, onClose, accountContent }: UserDetailModalProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <SheetContent className="w-full sm:max-w-xl">
        <SheetHeader className="pr-12">
          <SheetTitle>{user?.username ?? "Пользователь"}</SheetTitle>
          <SheetDescription>{user ? `ID ${user.id}` : "Данные пользователя"}</SheetDescription>
        </SheetHeader>
        {open && user ? <UserDetailContent key={user.id} user={user} accountContent={accountContent} /> : null}
      </SheetContent>
    </Sheet>
  );
}
