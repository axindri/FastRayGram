import { FileText, Loader2, MessageCircle, RefreshCw, TriangleAlert, Wallet } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

import { canRenewSubscription, createInvoice, fetchXuiMe } from "@/api";
import { RENEW_HINT } from "@/constants";
import { useAuth } from "@/auth";
import { AsyncListState } from "@/components/AsyncListState";
import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { HintTooltip } from "@/components/HintTooltip";
import { InvoiceCard } from "@/components/InvoiceCard";
import { PageShell } from "@/components/PageShell";
import { ProfileSubscriptionSection } from "@/components/ProfileSubscriptionSection";
import { SectionCard } from "@/components/SectionCard";
import { TelegramSection } from "@/components/TelegramSection";
import { SubscriptionNotFound } from "@/components/SubscriptionNotFound";
import { filterNavItems, type NavItem } from "@/config/navigation";
import { useAppConfig } from "@/hooks/useAppConfig";
import { useServiceStatus } from "@/hooks/useServiceStatus";
import { formatMoneyMinor } from "@/utils/format";
import { isAdminRole, isInvoiceActive, type AppConfig, type UserRole } from "@/types";

type PaymentConfig = {
  dayPrice: number;
  minDays: number;
  maxDays: number;
  minAmount: number;
  maxAmount: number;
  currency: string;
  decimalPlaces: number;
};

function toPaymentConfig(config: AppConfig): PaymentConfig | null {
  const dayPrice = config.invoice_day_price;
  const minDays = config.min_payment_days;
  const maxDays = config.max_payment_days;
  const minAmount = config.min_invoice_amount;
  const maxAmount = config.max_invoice_amount;
  const currency = String(config.currency || "").trim();
  const decimalPlaces = config.decimal_places;

  if (
    !Number.isFinite(dayPrice) ||
    dayPrice <= 0 ||
    !Number.isFinite(minDays) ||
    !Number.isFinite(maxDays) ||
    minDays < 1 ||
    maxDays < minDays ||
    !Number.isFinite(minAmount) ||
    !Number.isFinite(maxAmount) ||
    minAmount < 1 ||
    maxAmount < minAmount ||
    !currency ||
    !Number.isFinite(decimalPlaces) ||
    decimalPlaces < 0
  ) {
    return null;
  }

  return { dayPrice, minDays, maxDays, minAmount, maxAmount, currency, decimalPlaces };
}

function QuickLinkButton({ path, label, hint, Icon }: { path: string; label: string; hint: string; Icon: NavItem["Icon"] }) {
  return (
    <Button variant="outline" className="h-auto justify-start px-4 py-3" asChild>
      <Link to={path}>
        <Icon />
        <span className="flex flex-col items-start gap-0.5 text-left">
          <span className="font-medium">{label}</span>
          <span className="text-xs font-normal text-muted-foreground">{hint}</span>
        </span>
      </Link>
    </Button>
  );
}

function QuickLinks({ role }: { role: UserRole }) {
  const links = useMemo(() => {
    if (!isAdminRole(role)) {
      return [];
    }

    return filterNavItems(role).flatMap((item) => {
      if (item.path === "/notifications") {
        const personal = item.children?.find((child) => child.path === "/notifications/personal");
        const banner = item.children?.find((child) => child.path === "/notifications/banner");

        return [
          { path: item.path, label: item.label, hint: item.hint, Icon: item.Icon },
          ...(personal ? [{ path: personal.path, label: personal.label, hint: item.hint, Icon: personal.Icon }] : []),
          ...(banner
            ? [{ path: banner.path, label: "Персональный баннер", hint: "Баннер над контентом для всех пользователей", Icon: banner.Icon }]
            : []),
        ];
      }

      if (!item.children?.length) {
        return [{ path: item.path, label: item.label, hint: item.hint, Icon: item.Icon }];
      }

      return item.children.map((child) => ({
        path: child.path,
        label: child.label,
        hint: item.hint,
        Icon: child.Icon,
      }));
    });
  }, [role]);

  if (!links.length) {
    return null;
  }

  return (
    <SectionCard title="Быстрый переход" hint="Разделы, доступные для вашей роли">
      <div className="grid gap-2 sm:grid-cols-2">
        {links.map((item) => (
          <QuickLinkButton key={item.path} path={item.path} label={item.label} hint={item.hint} Icon={item.Icon} />
        ))}
      </div>
    </SectionCard>
  );
}

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { config } = useAppConfig();

  const paymentConfig = useMemo(() => (config ? toPaymentConfig(config) : null), [config]);
  const [days, setDays] = useState(0);
  const [daysError, setDaysError] = useState("");
  const { loading: statusLoading, paymentBlocked } = useServiceStatus();
  const [profileLoading, setProfileLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [xuiClient, setXuiClient] = useState<Awaited<ReturnType<typeof fetchXuiMe>> | null>(null);
  const [xuiLoading, setXuiLoading] = useState(false);
  const [xuiLoaded, setXuiLoaded] = useState(false);

  const dayPrice = paymentConfig?.dayPrice ?? 0;
  const minDays = paymentConfig?.minDays ?? 0;
  const maxDays = paymentConfig?.maxDays ?? 0;
  const minAmount = paymentConfig?.minAmount ?? 0;
  const maxAmount = paymentConfig?.maxAmount ?? 0;
  const currency = paymentConfig?.currency ?? "";
  const decimalPlaces = paymentConfig?.decimalPlaces ?? 2;
  const amount = paymentConfig ? days * dayPrice : 0;
  const formatAmount = (value: number) => formatMoneyMinor(value, currency, decimalPlaces);

  const loadXuiClient = async () => {
    setXuiLoading(true);

    try {
      setXuiClient(await fetchXuiMe());
    } catch {
      setXuiClient(null);
    } finally {
      setXuiLoading(false);
      setXuiLoaded(true);
    }
  };

  const loadProfile = async () => {
    setProfileLoading(true);

    try {
      const profile = await refreshUser();
      if (profile.role !== "superuser") {
        await loadXuiClient();
      } else {
        setXuiClient(null);
      }
    } catch {
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role !== "superuser") {
      void loadXuiClient();
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (paymentConfig) {
      setDays(paymentConfig.minDays);
    }
  }, [paymentConfig?.minDays]);

  if (!user) {
    return null;
  }

  const invoices = user.invoices ?? [];
  const hasActiveInvoice = invoices.some((item) => isInvoiceActive(item.status));
  const paymentsDisabled = statusLoading || paymentBlocked;
  const canRenew = xuiClient ? canRenewSubscription(xuiClient.expiry_datetime) : false;
  const showPaymentBlock = Boolean(paymentConfig) && canRenew && !hasActiveInvoice;

  const onDaysChange = (nextDays: number) => {
    setDays(nextDays);
    if (daysError) {
      setDaysError("");
    }
  };

  const onCreatePayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!paymentConfig || paymentsDisabled || !canRenew) {
      return;
    }

    if (!Number.isInteger(days) || days < minDays || days > maxDays) {
      setDaysError(`От ${minDays} до ${maxDays} дней`);
      toast.error(`От ${minDays} до ${maxDays} дней`);
      return;
    }

    if (amount < minAmount || amount > maxAmount || amount % dayPrice !== 0) {
      setDaysError(`Сумма от ${formatAmount(minAmount)} до ${formatAmount(maxAmount)}`);
      toast.error(`Сумма от ${formatAmount(minAmount)} до ${formatAmount(maxAmount)}`);
      return;
    }

    setDaysError("");
    setPaymentLoading(true);

    try {
      const invoice = await createInvoice(amount);
      window.open(invoice.confirmation_url, "_blank", "noopener,noreferrer");
      await refreshUser();
      toast.success("Счёт создан, открыта страница оплаты");
    } catch {
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <PageShell title="Профиль">
      {user.role !== "superuser" ? (
        <>
          {xuiLoading && !xuiClient ? (
            <Card className="min-h-48">
              <CardContent className="flex min-h-48 items-center justify-center">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : xuiClient ? (
            <ProfileSubscriptionSection client={xuiClient} />
          ) : xuiLoaded ? (
            <SubscriptionNotFound />
          ) : null}

          {showPaymentBlock && paymentConfig ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  <CardTitleWithIcon icon={Wallet}>Новый счёт</CardTitleWithIcon>
                </CardTitle>
                <CardDescription>Создайте счёт для оплаты подписки</CardDescription>
              </CardHeader>
              <CardContent>
                <form id="profile-payment-form" className="flex flex-col gap-5" onSubmit={onCreatePayment}>
                  <div className="rounded-lg border bg-muted/40 p-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-sm text-muted-foreground">К оплате</p>
                        <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{formatAmount(amount)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Срок подписки</p>
                        <p className="text-xl font-semibold text-foreground tabular-nums">{days} дн.</p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {days} × {formatAmount(dayPrice)}/день = {formatAmount(amount)}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <input
                      type="range"
                      min={minDays}
                      max={maxDays}
                      step={1}
                      value={Math.min(Math.max(days, minDays), maxDays)}
                      disabled={paymentsDisabled}
                      onChange={(event) => onDaysChange(Number(event.target.value))}
                      className="w-full accent-foreground"
                      aria-label="Выбор количества дней"
                      aria-invalid={Boolean(daysError)}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{minDays} дн.</span>
                      <span>{maxDays} дн.</span>
                    </div>
                  </div>
                </form>
              </CardContent>
              <CardFooter>
                <Button type="submit" form="profile-payment-form" disabled={paymentsDisabled || paymentLoading}>
                  {paymentLoading ? <Loader2 className="animate-spin" /> : null}
                  Оплатить {formatAmount(amount)}
                </Button>
              </CardFooter>
            </Card>
          ) : null}
        </>
      ) : null}

      {user.role !== "superuser" ? (
        <SectionCard
          title={<CardTitleWithIcon icon={FileText}>Мои счета</CardTitleWithIcon>}
          hint={
            <span className="inline-flex flex-wrap items-center gap-1">
              Оплаченные, отменённые и активные счета <HintTooltip title={RENEW_HINT} />
            </span>
          }
          extra={
            <Button type="button" variant="outline" size="sm" disabled={profileLoading} onClick={() => void loadProfile()}>
              {profileLoading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Обновить
            </Button>
          }
        >
          {hasActiveInvoice ? (
            <Alert className="mb-4 border-amber-500/50 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-50">
              <TriangleAlert className="text-amber-600 dark:text-amber-400" />
              <AlertTitle>Обработка платежа</AlertTitle>
              <AlertDescription>После оплаты статус может оставаться «В обработке» до минуты. Нажмите «Обновить», если статус не изменился.</AlertDescription>
            </Alert>
          ) : null}
          <AsyncListState loading={profileLoading} empty={!invoices.length} emptyDescription="Счетов пока нет" minHeight={80} size="default">
            {invoices.map((item) => (
              <InvoiceCard
                key={item.id}
                item={item}
                access="user"
                paymentBlocked={paymentsDisabled}
                canRenew={canRenew}
                currency={currency || undefined}
                decimalPlaces={paymentConfig?.decimalPlaces}
              />
            ))}
          </AsyncListState>
        </SectionCard>
      ) : null}

      {user.role !== "superuser" ? (
        user.telegram_verified ? (
          <TelegramSection />
        ) : (
          <SectionCard
            title={<CardTitleWithIcon icon={MessageCircle}>Подключите Telegram</CardTitleWithIcon>}
            hint="Привяжите Telegram, чтобы получать уведомления о сообщениях и скором окончании подписки."
          >
            <Button asChild variant="outline">
              <Link to="/settings/notifications">Настроить уведомления</Link>
            </Button>
          </SectionCard>
        )
      ) : null}
      <QuickLinks role={user.role} />
    </PageShell>
  );
}
