import { useEffect, useMemo, useState } from "react";
import { Ban, X } from "lucide-react";
import { toast } from "sonner";

import { cancelInvoice, fetchInvoices, type InvoiceListFilters } from "@/features/billing/api";
import { useAdminListQuery, usePaginatedResource } from "@/hooks/useAdminList";
import { useAppConfig } from "@/hooks/useAppConfig";
import { PageShell } from "@/components/PageShell";
import { InvoiceCard, InvoiceStatusBadge } from "@/components/InvoiceCard";
import { ConfirmIconAction } from "@/components/ConfirmIconAction";
import { PaginatedList } from "@/components/PaginatedList";
import { ResponsiveDataList } from "@/components/ResponsiveDataList";
import { ListPageSize } from "@/components/ListPageSize";
import { SearchInputGroup } from "@/components/SearchInputGroup";
import { InvoiceAutocomplete } from "@/components/InvoiceAutocomplete";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INVOICE_STATUS_LABELS } from "@/constants";
import { PaymentSearchField, type PaymentSearchField as PaymentSearchFieldType } from "@/enums";
import { isInvoiceActive } from "@/types";
import { formatDate } from "@/utils/datetime";
import { formatMoneyMinor } from "@/utils/format";

const statuses = ["pending", "processing", "paid", "cancelled"] as const;

export function PaymentsAllPage() {
  const { params, page, limit, update } = useAdminListQuery();
  const { config } = useAppConfig();
  const searchField = Object.values(PaymentSearchField).find((field) => field === params.get("by")) as PaymentSearchFieldType | undefined;
  const appliedSearch = params.get("q") ?? "";
  const status = statuses.find((item) => item === params.get("status"));
  const [searchValue, setSearchValue] = useState(appliedSearch);
  const [cancelLoadingId, setCancelLoadingId] = useState<number | null>(null);

  const filters = useMemo<InvoiceListFilters>(() => ({
    ...(status ? { status } : {}),
    ...(appliedSearch && searchField === PaymentSearchField.Username ? { username: appliedSearch } : {}),
    ...(appliedSearch && searchField && searchField !== PaymentSearchField.Username && Number.isSafeInteger(Number(appliedSearch)) && Number(appliedSearch) > 0
      ? { [searchField]: Number(appliedSearch) } : {}),
    ...(appliedSearch && !searchField ? { search: appliedSearch } : {}),
  }), [status, appliedSearch, searchField]);
  const { data: invoices, loading, error, reload } = usePaginatedResource(fetchInvoices, page, limit, filters);
  useEffect(() => setSearchValue(appliedSearch), [appliedSearch, searchField]);

  const search = () => {
    const value = searchValue.trim();
    if (value === appliedSearch && !searchField && page === 1) void reload();
    else update({ q: value, by: null, page: 1 });
  };

  const onCancel = async (id: number) => {
    setCancelLoadingId(id);
    try {
      const invoice = await cancelInvoice(id);
      toast.success(`Счёт #${invoice.invoice_id} отменён`);
      await reload();
    } catch {
    } finally {
      setCancelLoadingId(null);
    }
  };

  return (
    <PageShell>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListPageSize limit={limit} onChange={(value) => update({ limit: value, page: 1 })} />
        <Select value={status ?? "all"} onValueChange={(value) => update({ status: value === "all" ? null : value, page: 1 })}>
          <SelectTrigger aria-label="Статус счетов"><SelectValue /></SelectTrigger>
          <SelectContent><SelectGroup>
            <SelectItem value="all">Все статусы</SelectItem>
            {statuses.map((item) => <SelectItem key={item} value={item}>{INVOICE_STATUS_LABELS[item]}</SelectItem>)}
          </SelectGroup></SelectContent>
        </Select>
      </div>
      <SearchInputGroup
        value={searchValue}
        loading={loading}
        input={(addon) => <InvoiceAutocomplete value={searchValue} onChange={(next) => { setSearchValue(next); if (!next && appliedSearch) update({ q: null, by: null, page: 1 }); }} onSelect={(option) => update({ q: option.match === "username" ? option.invoice.username ?? "" : option.match === "id" ? option.invoice.id : option.invoice.invoice_id, by: option.match, page: 1 })} onKeyDown={(event) => { if (event.key === "Enter") search(); }} addon={addon} />}
        onChange={(next) => { setSearchValue(next); if (!next && appliedSearch) update({ q: null, by: null, page: 1 }); }} onSearch={search} onRefresh={() => void reload()}
      />
      {appliedSearch || status ? (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => { setSearchValue(""); update({ q: null, by: null, status: null, page: 1 }); }}>
          <X data-icon="inline-start" /> Сбросить фильтры
        </Button>
      ) : null}
      <PaginatedList
        page={invoices.page} pages={invoices.pages} total={invoices.total}
        loading={loading} error={error} onRetry={() => void reload()}
        empty={!invoices.items.length} emptyDescription={status || appliedSearch ? "Счетов по выбранным фильтрам нет" : "Счетов пока нет"}
        entity="счетов" onPageChange={(next) => update({ page: next })}
      >
        <ResponsiveDataList label="Счета" items={invoices.items} rowKey={(item) => item.id}
          renderCard={(item) => <InvoiceCard key={item.id} item={item} access="admin" onCancel={onCancel} cancelLoadingId={cancelLoadingId} />}
          columns={[
            { label: "Счёт", render: (item) => <div><p className="font-medium tabular-nums">#{item.invoice_id}</p><p className="text-xs text-muted-foreground">ID {item.id}</p></div> },
            { label: "Пользователь", render: (item) => <div className="max-w-40"><p className="truncate" title={item.username}>{item.username || `ID ${item.user_id}`}</p>{item.mark ? <p className="truncate text-xs text-muted-foreground" title={item.mark}>{item.mark}</p> : null}</div> },
            { label: "Сумма", align: "right", render: (item) => <span className="font-medium tabular-nums">{config?.currency ? formatMoneyMinor(item.amount, config.currency, config.decimal_places) : "—"}</span> },
            { label: "Статус", render: (item) => <InvoiceStatusBadge status={item.status} /> },
            { label: "Создан", render: (item) => <span className="text-muted-foreground tabular-nums">{formatDate(item.created_at)}</span> },
            { label: "Действия", align: "right", render: (item) => isInvoiceActive(item.status) ? <ConfirmIconAction label="Отменить счёт" title={`Отменить счёт #${item.invoice_id}?`} ariaLabel="Отменить счёт" icon={<Ban />} destructive loading={cancelLoadingId === item.id} disabled={cancelLoadingId !== null} onConfirm={() => void onCancel(item.id)} /> : "—" },
          ]}
        />
      </PaginatedList>
    </PageShell>
  );
}
