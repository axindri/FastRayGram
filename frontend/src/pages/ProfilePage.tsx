import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupText } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { RequestError } from "@/components/RequestError";
import { CardMetric } from "@/components/CardMetric";
import { Separator } from "@/components/ui/separator";
import { Item, ItemMedia, ItemContent, ItemTitle, ItemDescription, ItemActions } from "@/components/ui/item";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight, BookOpen, FileText, MessageCircle, RefreshCw, Send, Wallet } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

import { ApiError } from "@/shared/api/client";
import { canRenewSubscription, previewRenewal } from "@/features/subscriptions/model";
import { createInvoice } from "@/features/billing/api";
import { fetchXuiMe } from "@/features/subscriptions/api";
import { RENEW_HINT } from "@/constants";
import { useAuth } from "@/auth";
import { AsyncListState } from "@/components/AsyncListState";
import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { InvoiceCard } from "@/components/InvoiceCard";
import { PageShell } from "@/components/PageShell";
import { ProfileGuideCard, ProfileSubscriptionSection } from "@/components/ProfileSubscriptionSection";
import { ProfileLoginLinkDialog } from "@/components/ProfileLoginLinkDialog";
import { SectionCard } from "@/components/SectionCard";
import { SubscriptionNotFound } from "@/components/SubscriptionNotFound";
import { filterNavItems, type NavItem } from "@/config/navigation";
import { useAppConfig } from "@/hooks/useAppConfig";
import { useServiceStatus } from "@/hooks/useServiceStatus";
import { formatMoneyMinor } from "@/utils/format";
import { isAdminRole, isInvoiceActive, type AppConfig, type UserRole, type Invoice } from "@/types";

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

function getUsedTrafficBytes(client: unknown): number {
  if (!client || typeof client !== "object") return 0;
  const c = client as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

  // Если API отдаёт явное поле «использовано» — берём его
  const explicit = n(c.traffic_used) || n(c.used_traffic) || n(c.usedTraffic) || n(c.trafficUsed);
  if (explicit > 0) return explicit;

  // Иначе — стандартные поля XUI: up + down
  return n(c.up) + n(c.down) + n(c.upload) + n(c.download);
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
  const [xuiError, setXuiError] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState<Invoice | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const xuiRequest = useRef(0);

  const dayPrice = paymentConfig?.dayPrice ?? 0;
  const minDays = paymentConfig ? Math.max(paymentConfig.minDays, Math.ceil(paymentConfig.minAmount / paymentConfig.dayPrice)) : 0;
  const maxDays = paymentConfig ? Math.min(paymentConfig.maxDays, Math.floor(paymentConfig.maxAmount / paymentConfig.dayPrice)) : 0;
  const minAmount = paymentConfig?.minAmount ?? 0;
  const maxAmount = paymentConfig?.maxAmount ?? 0;
  const currency = paymentConfig?.currency ?? "";
  const decimalPlaces = paymentConfig?.decimalPlaces ?? 2;
  const amount = paymentConfig ? days * dayPrice : 0;
  const formatAmount = (value: number) => formatMoneyMinor(value, currency, decimalPlaces);

  const loadXuiClient = async () => {
    const request = ++xuiRequest.current;
    setXuiLoading(true);
    setXuiError(false);
    try {
      const client = await fetchXuiMe();
      if (request === xuiRequest.current) setXuiClient(client);
    } catch (error) {
      if (request === xuiRequest.current) {
        setXuiClient(null);
        setXuiError(!(error instanceof ApiError && error.status === 404));
      }
    } finally {
      if (request === xuiRequest.current) {
        setXuiLoading(false);
        setXuiLoaded(true);
      }
    }
  };

  const loadProfile = async () => {
    setProfileLoading(true);
    setProfileError(false);

    try {
      const profile = await refreshUser();
      if (profile.role !== "superuser") {
        await loadXuiClient();
      } else {
        setXuiClient(null);
      }
    } catch {
      setProfileError(true);
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    setXuiClient(null);
    setXuiLoaded(false);
    setXuiError(false);
    setGuideOpen(false);
    setCreatedInvoice(null);
    if (user && user.role !== "superuser") void loadXuiClient();
    return () => { xuiRequest.current++; };
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (minDays > 0 && minDays <= maxDays) setDays(minDays);
  }, [minDays, maxDays]);

  const hasUsedTraffic = useMemo(() => getUsedTrafficBytes(xuiClient) > 0, [xuiClient]);

  if (!user) {
    return null;
  }

  const storedInvoices = user.invoices ?? [];
  const invoices = createdInvoice && createdInvoice.user_id === user.id && !storedInvoices.some((item) => item.id === createdInvoice.id)
    ? [createdInvoice, ...storedInvoices] : storedInvoices;
  const activeInvoices = invoices.filter((item) => isInvoiceActive(item.status));
  const history = invoices.filter((item) => !isInvoiceActive(item.status));
  const hasActiveInvoice = activeInvoices.length > 0;
  const paymentsDisabled = statusLoading || paymentBlocked;
  const canRenew = xuiClient ? canRenewSubscription(xuiClient.expiry_datetime) : false;
  const showPaymentBlock = Boolean(paymentConfig) && canRenew && !hasActiveInvoice && minDays <= maxDays;
  const validDays = Number.isSafeInteger(days) && days >= minDays && days <= maxDays;
  const renewalHint = validDays && xuiClient ? previewRenewal(xuiClient.expiry_datetime, days) : null;

  const onDaysChange = (nextDays: number) => {
    setDays(nextDays);
    if (daysError) {
      setDaysError("");
    }
  };

  const onCreatePayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!paymentConfig || paymentsDisabled || !canRenew || hasActiveInvoice || paymentLoading) {
      return;
    }

    if (!validDays) {
      setDaysError(`От ${minDays} до ${maxDays} дней`);
      toast.error(`От ${minDays} до ${maxDays} дней`);
      event.currentTarget.querySelector<HTMLInputElement>("#payment-days-input")?.focus();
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
      setCreatedInvoice(invoice);
      window.open(invoice.confirmation_url, "_blank", "noopener,noreferrer");
      toast.success("Счёт создан. Ссылка на оплату доступна в профиле.");
      await refreshUser();
    } catch {
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <PageShell>
      <ProfileLoginLinkDialog userId={user.id} canUseBot={user.role !== "superuser"} />
      {user.role !== "superuser" ? (
        <>
          {(!xuiLoaded || xuiLoading) && !xuiClient ? (
            <Card><CardContent className="flex flex-col gap-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-12 w-full" /></CardContent></Card>
          ) : xuiError ? (
            <RequestError title="Не удалось загрузить подписку" onRetry={() => void loadXuiClient()} busy={xuiLoading} />
          ) : xuiClient ? (
            <ProfileSubscriptionSection client={xuiClient} />
          ) : xuiLoaded ? (
            <SubscriptionNotFound />
          ) : null}

          {!user.telegram_verified ? (
            <SectionCard
              title={<CardTitleWithIcon icon={MessageCircle}>Подключите уведомления</CardTitleWithIcon>}
              hint="Привяжите Telegram, чтобы получать уведомления о сообщениях и скором окончании подписки."
              footer={
                <Button asChild className="bg-[#0B78A8] text-white hover:bg-[#08658E] focus-visible:ring-[#0B78A8]/40">
                  <Link to="/settings/telegram">
                    <Send data-icon="inline-start" />
                    Привязать Telegram
                  </Link>
                </Button>
              }
            />
          ) : null}

          {xuiClient ? (
            hasUsedTraffic ? (
              <Collapsible open={guideOpen} onOpenChange={setGuideOpen}>
                {!guideOpen ? (
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="group flex w-full items-center justify-between gap-4 rounded-xl border bg-card px-6 py-4 text-left text-card-foreground shadow-sm transition-colors hover:bg-accent/50"
                    >
                      <span className="flex items-center gap-2">
                        <BookOpen className="size-4 shrink-0 text-muted-foreground" />
                        Инструкция по подключению
                      </span>
                      <ChevronDown className="size-4 shrink-0" />
                    </button>
                  </CollapsibleTrigger>
                ) : null}
                <CollapsibleContent>
                  <ProfileGuideCard client={xuiClient} />
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3 w-full"
                    onClick={() => setGuideOpen(false)}
                  >
                    Скрыть инструкцию
                  </Button>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <ProfileGuideCard client={xuiClient} />
            )
          ) : null}

          {showPaymentBlock && paymentConfig ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  <CardTitleWithIcon icon={Wallet}>Новый счёт</CardTitleWithIcon>
                </CardTitle>
                <CardDescription>{RENEW_HINT}</CardDescription>
              </CardHeader>
              <CardContent>
                <form id="profile-payment-form" onSubmit={onCreatePayment} noValidate>
                  <FieldGroup>
                    <CardMetric label="К оплате" value={validDays ? formatAmount(amount) : "—"} size="large" hint={`${formatAmount(dayPrice)} за день`} />
                    {renewalHint && <p className="text-sm text-muted-foreground">
                      При оплате сейчас подписка будет активна <strong className="font-medium text-foreground">{renewalHint} МСК</strong>.
                    </p>}
                    <Separator />
                    <Field data-invalid={Boolean(daysError)}>
                      <FieldLabel htmlFor="payment-days-input">Срок подписки</FieldLabel>
                      <InputGroup className="max-w-fit">
                        <InputGroupInput
                          id="payment-days-input" name="days" type="number" inputMode="numeric"
                          min={minDays} max={maxDays} step={1}
                          value={days || ""} autoComplete="off"
                          className="flex-initial tabular-nums"
                          style={{ width: `calc(${Math.max(1, String(days || "").length)}ch + 2.25rem)` }}
                          disabled={paymentsDisabled || paymentLoading}
                          aria-invalid={Boolean(daysError)}
                          aria-describedby={daysError ? "payment-days-error" : undefined}
                          onChange={(event) => onDaysChange(Number(event.target.value))}
                        />
                        <InputGroupAddon align="inline-end"><InputGroupText>дней</InputGroupText></InputGroupAddon>
                      </InputGroup>
                      <Slider id="payment-days"
                        min={minDays}
                        max={maxDays}
                        step={1}
                        value={[Math.min(Math.max(days, minDays), maxDays)]}
                        disabled={paymentsDisabled || paymentLoading}
                        onValueChange={([value]) => onDaysChange(value)}
                        aria-label="Выбор количества дней"
                        aria-invalid={Boolean(daysError)}
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{minDays} дн.</span>
                        <span>{maxDays} дн.</span>
                      </div>
                      {daysError ? <FieldError id="payment-days-error">{daysError}</FieldError> : null}
                    </Field>
                  </FieldGroup>
                </form>
              </CardContent>
              <CardFooter>
                <Button type="submit" form="profile-payment-form" className="w-full sm:w-auto" disabled={paymentsDisabled || paymentLoading}>
                  {paymentLoading ? <Spinner data-icon="inline-start" /> : null}
                  {validDays ? `Оплатить ${formatAmount(amount)}` : "Оплатить"}
                </Button>
              </CardFooter>
            </Card>
          ) : null}
          {hasActiveInvoice ? (
            <SectionCard title="Активные счета"
              hint="Откройте страницу оплаты или обновите статус завершённого платежа."
              extra={<Button variant="outline" size="sm" disabled={profileLoading} onClick={() => void loadProfile()}>{profileLoading ? <Spinner /> : <RefreshCw data-icon="inline-start" />} Обновить</Button>}>
              {activeInvoices.map((item) => <InvoiceCard key={item.id} item={item} access="user" paymentBlocked={paymentsDisabled} canRenew={canRenew} currency={currency || undefined} decimalPlaces={paymentConfig?.decimalPlaces} />)}
            </SectionCard>
          ) : null}
        </>
      ) : null}

      {user.role !== "superuser" ? (
        <SectionCard
          title={<CardTitleWithIcon icon={FileText}>История счетов</CardTitleWithIcon>}
          hint="Оплаченные и отменённые счета"
          extra={
            <Button type="button" variant="outline" size="sm" disabled={profileLoading} onClick={() => void loadProfile()}>
              {profileLoading ? <Spinner data-icon="inline-start" /> : <RefreshCw />}
              Обновить
            </Button>
          }
        >
          {profileError ? <RequestError title="Не удалось обновить профиль" onRetry={() => void loadProfile()} busy={profileLoading} /> : null}
          <AsyncListState loading={profileLoading} empty={!history.length} emptyDescription="Счетов пока нет" minHeight={80} size="default">
            {history.map((item) => (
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
