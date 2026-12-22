import { PageShell } from "@/components/PageShell";
import { Spinner } from "@/components/ui/spinner";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { checkInvoices } from "@/features/billing/api";
import { InvoiceCard } from "@/components/InvoiceCard";
import { RequestError } from "@/components/RequestError";
import { Button } from "@/components/ui/button";
import type { Invoice } from "@/types";

export function PaymentsPaidPage() {
  const [checkedInvoices, setCheckedInvoices] = useState<Invoice[] | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [error, setError] = useState(false);

  const onCheck = async () => {
    setCheckLoading(true);
    setError(false);
    try {
      setCheckedInvoices(await checkInvoices());
    } catch {
      setError(true);
    } finally {
      setCheckLoading(false);
    }
  };

  return (
    <PageShell>
      <Button className="self-start" disabled={checkLoading} onClick={() => void onCheck()}>
        {checkLoading ? <Spinner data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}
        {checkLoading ? "Проверяем…" : "Проверить оплаты"}
      </Button>
      {error ? <RequestError title="Проверка завершилась ошибкой" /> : null}
      {!checkLoading && !error && checkedInvoices === null ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">Проверка ещё не запускалась</p>
      ) : !checkLoading && !error && checkedInvoices?.length === 0 ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">Новых оплат нет</p>
      ) : !checkLoading && !error ? checkedInvoices?.map((item) => <InvoiceCard key={item.id} item={item} />) : null}
    </PageShell>
  );
}
