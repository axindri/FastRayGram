import { CardMetric } from "@/components/CardMetric";
import { Separator } from "@/components/ui/separator";
import { Item, ItemMedia, ItemContent, ItemTitle, ItemDescription, ItemActions } from "@/components/ui/item";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { ChevronRight, FileText, MessageCircle, RefreshCw, TriangleAlert, Wallet } from "lucide-react";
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
    <Item variant="outline" size="sm" asChild>
      <Link to={path}>
        <ItemMedia variant="icon"><Icon /></ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle>{label}</ItemTitle>
          <ItemDescription>{hint}</ItemDescription>
        </ItemContent>
        <ItemActions><ChevronRight className="size-4 text-muted-foreground" /></ItemActions>
      </Link>
    </Item>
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
    <PageShell>
      {user.role !== "superuser" ? (
        <>
          {xuiLoading && !xuiClient ? (
            <Card className="min-h-48">
              <CardContent className="flex min-h-48 items-center justify-center">
                <Spinner className="size-8 text-muted-foreground" />
              </CardContent>
            </Card>
          ) : xuiClient ? (
            <ProfileSubscriptionSection client={xuiClient} />
          ) : xuiLoaded ? (
            <SubscriptionNotFound />
          ) : null}

          {!user.telegram_verified ? (
            <SectionCard
              title={<CardTitleWithIcon icon={MessageCircle}>Подключите Telegram</CardTitleWithIcon>}
              hint="Привяжите Telegram, чтобы получать уведомления о сообщениях и скором окончании подписки."
              footer={
                <Button asChild>
                  <Link to="/settings/notifications">Настроить уведомления</Link>
                </Button>
              }
            />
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
                <form id="profile-payment-form" onSubmit={onCreatePayment}>
                  <FieldGroup>
                    <CardMetric label="К оплате" value={formatAmount(amount)} size="large" hint={`${formatAmount(dayPrice)} за день`} />
                    <Separator />
                    <Field data-invalid={Boolean(daysError)}>
                      <div className="flex items-baseline justify-between gap-2">
                        <FieldLabel htmlFor="payment-days">Срок подписки</FieldLabel>
                        <span className="font-medium tabular-nums">{days} дн.</span>
                      </div>
                      <Slider id="payment-days"
                        min={minDays}
                        max={maxDays}
                        step={1}
                        value={[Math.min(Math.max(days, minDays), maxDays)]}
                        disabled={paymentsDisabled}
                        onValueChange={([value]) => onDaysChange(value)}
                        aria-label="Выбор количества дней"
                        aria-invalid={Boolean(daysError)}
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{minDays} дн.</span>
                        <span>{maxDays} дн.</span>
                      </div>
                    </Field>
                  </FieldGroup>
                </form>
              </CardContent>
              <CardFooter>
                <Button type="submit" form="profile-payment-form" className="w-full sm:w-auto" disabled={paymentsDisabled || paymentLoading}>
                  {paymentLoading ? <Spinner data-icon="inline-start" /> : null}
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
              {profileLoading ? <Spinner data-icon="inline-start" /> : <RefreshCw />}
              Обновить
            </Button>
          }
        >
          {hasActiveInvoice ? (
            <Alert variant="warning">
              <TriangleAlert />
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

      <QuickLinks role={user.role} />
    </PageShell>
  );
}
