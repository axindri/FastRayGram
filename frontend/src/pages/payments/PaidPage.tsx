import { PageShell } from "@/components/PageShell";
import { SectionCard } from "@/components/SectionCard";
import { Spinner } from "@/components/ui/spinner";
import { FileSearch, Receipt, RefreshCw } from "lucide-react";
import { useState } from "react";
import { checkInvoices } from "@/features/billing/api";
import { InvoiceCard } from "@/components/InvoiceCard";
import { ListEmptyState } from "@/components/ListEmptyState";
import { RequestError } from "@/components/RequestError";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/utils/datetime";
import type { Invoice } from "@/types";

export function PaymentsPaidPage() {
  const [checkedInvoices, setCheckedInvoices] = useState<Invoice[] | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [error, setError] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const onCheck = async () => {
    setCheckLoading(true);
    setError(false);
    try {
      setCheckedInvoices(await checkInvoices());
      setCheckedAt(new Date().toISOString());
    } catch {
      setError(true);
    } finally {
      setCheckLoading(false);
    }
  };

  return (
    <PageShell>
      <SectionCard title="Проверка оплат" hint={checkedAt ? `Последняя проверка: ${formatDate(checkedAt)}` : "Запустите проверку оплаченных счетов у хостинга."}
        footer={<Button disabled={checkLoading} onClick={() => void onCheck()}>
          {checkLoading ? <Spinner data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}
          {checkLoading ? "Проверяем…" : "Проверить оплаты"}
        </Button>}>
        {checkedInvoices !== null ? <p className="text-sm text-muted-foreground" aria-live="polite">Новых оплат: {checkedInvoices.length}</p> : null}
      </SectionCard>
      {error ? <RequestError title="Проверка завершилась ошибкой" onRetry={() => void onCheck()} busy={checkLoading} /> : null}
      {checkedInvoices === null && !error ? (
        <ListEmptyState icon={FileSearch} title={checkLoading ? "Проверяем счета…" : "Проверка ещё не запускалась"} />
      ) : checkedInvoices?.length === 0 && !error ? (
        <ListEmptyState icon={Receipt} title="Новых оплат нет" />
      ) : checkedInvoices?.map((item) => <InvoiceCard key={item.id} item={item} />)}
    </PageShell>
  );
}
