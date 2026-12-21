import { DetailGrid } from "@/components/DetailValue";
import { Ban } from "lucide-react";

import { formatDate } from "@/utils/datetime";
import { formatMoneyMinor } from "@/utils/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppConfig } from "@/hooks/useAppConfig";
import { cn } from "@/lib/utils";
import { invoiceStatusBadge, isInvoiceActive, type AccessLevel, type AdminInvoice, type Invoice } from "@/types";

import { ConfirmIconAction } from "@/components/ConfirmIconAction";

export function InvoiceStatusBadge({ status }: { status: string }) {
  const badge = invoiceStatusBadge(status);

  return (
    <Badge variant={badge.variant} className={cn(badge.className)}>
      {badge.label}
    </Badge>
  );
}

type InvoiceCardProps = {
  item: Invoice | AdminInvoice;
  access?: AccessLevel;
  paymentBlocked?: boolean;
  canRenew?: boolean;
  currency?: string;
  decimalPlaces?: number;
  onCancel?: (id: number) => void;
  cancelLoadingId?: number | null;
};

function isAdminInvoice(item: Invoice | AdminInvoice): item is AdminInvoice {
  return "username" in item && typeof (item as AdminInvoice).username === "string";
}

export function InvoiceCard({
  item,
  access = "admin",
  paymentBlocked = false,
  canRenew = false,
  currency,
  decimalPlaces,
  onCancel,
  cancelLoadingId = null,
}: InvoiceCardProps) {
  const { config } = useAppConfig();
  const status = String(item.status || "").toLowerCase();
  const isPending = status === "pending";
  const isAdmin = access === "admin";
  const adminItem = isAdmin && isAdminInvoice(item) ? item : null;
  const showPayButton = !isAdmin && isPending && item.confirmation_url && canRenew;
  const canPay = isPending && item.confirmation_url && !paymentBlocked && canRenew;
  const canCancel = isAdmin && isInvoiceActive(status) && Boolean(onCancel);
  const cancelLoading = cancelLoadingId === item.id;

  const moneyCurrency = currency || String(config?.currency || "").trim();
  const moneyDecimals = decimalPlaces ?? config?.decimal_places ?? 2;
  const amountLabel = moneyCurrency ? formatMoneyMinor(item.amount, moneyCurrency, moneyDecimals) : String(item.amount);

  return (
    <Card>
      <CardHeader>
        <CardDescription>Счёт #{item.invoice_id}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{amountLabel}</CardTitle>
        <CardAction>
          <div className="flex flex-wrap items-center gap-2">
            <InvoiceStatusBadge status={status} />
            {canCancel && onCancel ? (
              <ConfirmIconAction
                label="Отменить оплату"
                title="Отменить счет?"
                ariaLabel="Отменить счёт"
                icon={<Ban />}
                loading={cancelLoading}
                disabled={cancelLoading}
                onConfirm={() => onCancel(item.id)}
              />
            ) : null}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        <DetailGrid items={[
          ...(adminItem ? [
            { label: "Пользователь", value: adminItem.username || `ID ${adminItem.user_id}` },
            { label: "Идентификатор (ID)", value: adminItem.id },
            ...(adminItem.mark ? [{ label: "Заметка", value: adminItem.mark }] : []),
          ] : []),
          { label: "Создан", value: formatDate(item.created_at) },
          { label: "Обновлён", value: formatDate(item.updated_at) },
        ]} />
      </CardContent>
      {showPayButton ? (
        <CardFooter>
          {canPay ? (
            <Button asChild>
              <a href={item.confirmation_url} target="_blank" rel="noreferrer">Оплатить</a>
            </Button>
          ) : (
            <Button disabled>Оплатить</Button>
          )}
        </CardFooter>
      ) : null}
    </Card>
  );
}
