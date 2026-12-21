import { PageShell } from "@/components/PageShell";
import { Spinner } from "@/components/ui/spinner";
import { FileSearch, Receipt } from "lucide-react";
import { useState } from "react";
import { checkInvoices } from "@/api";
import { InvoiceCard } from "@/components/InvoiceCard";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";
import type { Invoice } from "@/types";
export function PaymentsPaidPage() {
  const [checkedInvoices, setCheckedInvoices] = useState<Invoice[] | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);

  const onCheck = async () => {
    setCheckLoading(true);

    try {
      setCheckedInvoices(await checkInvoices());
    } catch {
    } finally {
      setCheckLoading(false);
    }
  };

  return (
    <PageShell>
      {checkedInvoices === null ? (
        <ListEmptyState icon={FileSearch} title="Проверка не запускалась" description="Нажмите «Проверить», чтобы найти оплаченные счета у хостинга" />
      ) : checkedInvoices.length === 0 ? (
        <ListEmptyState icon={Receipt} title="Новых оплат нет" description="После проверки здесь появятся недавно оплаченные счета" />
      ) : (
        checkedInvoices.map((item) => <InvoiceCard key={item.id} item={item} />)
      )}
      <Button type="button" disabled={checkLoading} onClick={() => void onCheck()}>
        {checkLoading ? <Spinner data-icon="inline-start" /> : null}
        Проверить
      </Button>
    </PageShell>
  );
}
