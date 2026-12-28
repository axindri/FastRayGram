import { RequestError } from "@/components/RequestError";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";
import { CardMetric } from "@/components/CardMetric";
import { DetailGrid } from "@/components/DetailValue";
import { Item, ItemGroup, ItemContent, ItemTitle, ItemDescription, ItemActions, ItemSeparator } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { ListEmptyState } from "@/components/ListEmptyState";
import { PageShell } from "@/components/PageShell";
import { Spinner } from "@/components/ui/spinner";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Fragment, useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { Progress } from "@/components/ui/progress";
import { fetchAdminLinks, fetchStatus, fetchDiskStatus, type DiskStatus } from "@/features/system/api";
import { fetchFinances, fetchHostingServers } from "@/features/billing/api";
import { SectionCard } from "@/components/SectionCard";
import { formatDate, parseUtcDate } from "@/utils/datetime";
import { formatMoney, formatMoneyMinor } from "@/utils/format";
import { countryFlagEmoji } from "@/utils/location";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { SERVICE_STATUS_LABELS } from "@/constants";
import { getStatusServices, type AdminLinks, type Finances, type HostingServer, type HostingServers, type ServiceStatusItem, type StatusResponse } from "@/types";

const SERVER_STATUS_LABELS: Record<string, string> = {
  active: "Активен",
  suspended: "Приостановлен",
  rescue: "Rescue",
  stopped: "Остановлен",
  deleted: "Удалён",
  expired: "Истёк",
};

function serviceStatusBadge(status: string) {
  const normalized = status.toLowerCase();

  if (normalized === "ok") {
    return {
      label: SERVICE_STATUS_LABELS.ok,
      variant: "outline" as const,
      className: BADGE_STYLES.success,
    };
  }

  if (normalized === "error") {
    return {
      label: SERVICE_STATUS_LABELS.error,
      variant: "outline" as const,
      className: BADGE_STYLES.error,
    };
  }

  return {
    label: SERVICE_STATUS_LABELS[normalized] ?? status,
    variant: "outline" as const,
    className: BADGE_STYLES.warning,
  };
}

function serverStatusBadge(status: string) {
  const normalized = status.toLowerCase();

  if (normalized === "active") {
    return { label: SERVER_STATUS_LABELS.active, className: BADGE_STYLES.success, variant: "outline" as const };
  }

  if (normalized === "deleted" || normalized === "expired" || normalized === "suspended") {
    return { label: SERVER_STATUS_LABELS[normalized] ?? status, className: BADGE_STYLES.error, variant: "outline" as const };
  }

  return {
    label: SERVER_STATUS_LABELS[normalized] ?? status,
    className: BADGE_STYLES.warning,
    variant: "outline" as const,
  };
}

function getServiceStatus(status: StatusResponse | null, name: string): ServiceStatusItem | null {
  if (!status) {
    return null;
  }

  return getStatusServices(status).find(([serviceName]) => serviceName === name)?.[1] ?? null;
}

function resolveHref(href: string): string {
  try {
    return new URL(href, window.location.origin).href;
  } catch {
    return href;
  }
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function getNextCharge(servers: HostingServers | null): { at: string; amount: number; soon: boolean } | null {
  if (!servers?.items.length) {
    return null;
  }

  const dated = servers.items
    .map((server) => {
      const date = parseUtcDate(server.expires_at);
      const amount = server.price || server.prices[server.payment_term] || 0;
      return date && server.expires_at ? { at: server.expires_at, time: date.getTime(), amount } : null;
    })
    .filter((item): item is { at: string; time: number; amount: number } => item !== null)
    .sort((a, b) => a.time - b.time);

  if (!dated.length) {
    return null;
  }

  const nextTime = dated[0].time;
  const amount = dated.filter((item) => item.time === nextTime).reduce((sum, item) => sum + item.amount, 0);

  return {
    at: dated[0].at,
    amount,
    soon: nextTime - Date.now() < WEEK_MS,
  };
}

function ServiceCard({ title, status, href, actionLabel, balance, nextCharge, nextChargeAmount, loading = false }: {
  title: string;
  status: ServiceStatusItem | null;
  href?: string;
  actionLabel: string;
  balance?: string;
  nextCharge?: string;
  nextChargeAmount?: string;
  loading?: boolean;
}) {
  const badge = status ? serviceStatusBadge(status.status) : null;
  const version = status?.status === "ok" ? status.version : undefined;
  const nextChargeDate = parseUtcDate(nextCharge);
  const nextChargeSoon = Boolean(nextChargeDate && nextChargeDate.getTime() - Date.now() < WEEK_MS);

  return (
    <SectionCard
      title={title}
      hint={version ? `Версия ${version}` : undefined}
      extra={badge ? <Badge variant={badge.variant} className={badge.className}>{badge.label}</Badge> : null}
      footer={href ? (
        <Button variant="outline" asChild>
          <a href={resolveHref(href)} target="_blank" rel="noreferrer">
            {actionLabel}
            <ExternalLink data-icon="inline-end" />
          </a>
        </Button>
      ) : null}
    >
      {loading ? (
        <CardMetric label="Баланс" value="—" size="large" loading />
      ) : balance || nextCharge ? (
        <>
          {balance ? <CardMetric label="Баланс" value={balance} size="large" /> : null}
          {nextCharge ? (
            <>
              {balance ? <Separator /> : null}
              <DetailGrid items={[
                { label: "Ближайшее списание", value: nextChargeSoon ? (
                  <Badge variant="outline" className={BADGE_STYLES.warning}>{formatDate(nextCharge)}</Badge>
                ) : formatDate(nextCharge) },
                ...(nextChargeAmount ? [{ label: "Сумма", value: nextChargeAmount }] : []),
              ]} />
            </>
          ) : null}
        </>
      ) : null}
    </SectionCard>
  );
}

function HostingServerCard({ server, currency, decimalPlaces }: { server: HostingServer; currency: string; decimalPlaces: number }) {
  const badge = serverStatusBadge(server.status);
  const monthPrice = server.prices.month ?? server.price;
  const meta = [server.product_name, server.type_slug].filter(Boolean).join(" · ");
  const locationCode = server.location_code.trim().toUpperCase();
  const locationFlag = countryFlagEmoji(server.location_code);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{server.name}</CardTitle>
        {meta ? <CardDescription>{meta}</CardDescription> : null}
        <CardAction>
          <Badge variant={badge.variant} className={cn(badge.className)}>
            {badge.label}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <CardMetric label="Цена / месяц" value={formatMoneyMinor(monthPrice, currency, decimalPlaces)} />
        <Separator />
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {server.ip ? (
            <div className="min-w-0">
              <dt className="text-muted-foreground">IP</dt>
              <dd className="truncate font-medium text-foreground">{server.ip}</dd>
            </div>
          ) : null}
          {locationCode ? (
            <div className="min-w-0">
              <dt className="text-muted-foreground">Локация</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-foreground">
                {locationFlag ? <span aria-hidden>{locationFlag}</span> : null}
                {locationCode}
              </dd>
            </div>
          ) : null}
          <div className="min-w-0">
            <dt className="text-muted-foreground">Действует до</dt>
            <dd className="font-medium text-foreground">{formatDate(server.expires_at)}</dd>
          </div>

        </dl>

        <Separator />
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">Автопродление</span>
          <Badge variant="outline" className={cn("pointer-events-none w-fit", server.auto_prolong ? BADGE_STYLES.success : BADGE_STYLES.muted)}>
            {server.auto_prolong ? "Включено" : "Выключено"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function diskSize(bytes: number) {
  const unit = bytes >= 1e9 ? 1e9 : 1e6;
  return (bytes / unit).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + (unit === 1e9 ? " ГБ" : " МБ");
}

function DiskCard({ disk }: { disk: DiskStatus }) {
  const percent = disk.total && disk.used !== null ? Math.round(100 * disk.used / disk.total) : null;
  return <SectionCard title="Диск сервера"
    extra={percent !== null && <Badge variant="outline">{percent}% занято</Badge>}
    footer={<span className="text-sm text-muted-foreground">Таблицы аналитики с индексами · {diskSize(disk.analytics_bytes)}</span>}>
    {disk.total && disk.free !== null && percent !== null ? <>
      <div className="flex flex-wrap gap-6">
        <CardMetric label="Свободно" value={diskSize(disk.free)} />
        <CardMetric label="Всего" value={diskSize(disk.total)} />
      </div>
      <Progress value={percent} aria-label="Занято на диске сервера" />
    </> : <p className="text-sm text-muted-foreground">Данные о диске недоступны.</p>}
  </SectionCard>;
}

export function MonitoringPage() {
  const [disk, setDisk] = useState<DiskStatus | null>(null);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [links, setLinks] = useState<AdminLinks | null>(null);
  const [finances, setFinances] = useState<Finances | null>(null);
  const [servers, setServers] = useState<HostingServers | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [financesError, setFinancesError] = useState(false);
  const [serversError, setServersError] = useState(false);
  const [linksError, setLinksError] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [statusResult, linksResult, financesResult, serversResult, diskResult] = await Promise.allSettled([
      fetchStatus(), fetchAdminLinks(), fetchFinances(), fetchHostingServers(), fetchDiskStatus(),
    ]);
    setDisk(diskResult.status === "fulfilled" ? diskResult.value : null);
    setStatusError(statusResult.status === "rejected");
    setLinksError(linksResult.status === "rejected");
    setFinancesError(financesResult.status === "rejected");
    setServersError(serversResult.status === "rejected");
    setStatus(statusResult.status === "fulfilled" ? statusResult.value : null);
    setLinks(linksResult.status === "fulfilled" ? linksResult.value : null);
    setFinances(financesResult.status === "fulfilled" ? financesResult.value : null);
    setServers(serversResult.status === "fulfilled" ? serversResult.value : null);
    setCheckedAt(new Date().toISOString());
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const apiStatus = getServiceStatus(status, "API");
  const xuiStatus = getServiceStatus(status, "XUI-Panel");
  const hostingStatus = getServiceStatus(status, "Hosting API");
  const nextCharge = getNextCharge(servers);
  const services = status ? getStatusServices(status) : [];
  const available = services.filter(([, item]) => item.status === "ok").length;

  return (
    <PageShell>
      <SectionCard
        title="Статусы"
        footer={<span className="text-sm text-muted-foreground" aria-live="polite">{checkedAt ? `Проверено ${formatDate(checkedAt)}` : "Проверяем доступность сервисов…"}</span>}
        extra={
          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : undefined} />
            Обновить
          </Button>
        }
      >
        {statusError ? <RequestError title="Статусы сервисов недоступны" onRetry={() => void load()} busy={loading} /> : null}
        {status ? (
          <>
          <div className="flex flex-wrap gap-6">
            <CardMetric label="Доступно" value={`${available} из ${services.length}`} />
            <CardMetric label="Требуют внимания" value={services.length - available} />
          </div>
          <Separator />
          <ItemGroup>
            {getStatusServices(status).map(([name, item], index) => {
              const badge = serviceStatusBadge(item.status);

              return (
                <Fragment key={name}>
                  {index > 0 ? <ItemSeparator /> : null}
                  <Item size="sm" className="px-0">
                    <ItemContent className="min-w-0">
                      <ItemTitle>{name}</ItemTitle>
                      {item.status === "ok" && item.version ? <ItemDescription>v{item.version}</ItemDescription> : null}
                    </ItemContent>
                    <ItemActions>
                      <Badge variant={badge.variant} className={badge.className}>{badge.label}</Badge>
                    </ItemActions>
                  </Item>
                </Fragment>
              );
            })}
          </ItemGroup>
          </>
        ) : null}
        {!status && loading ? (
          <div className="flex justify-center py-6">
            <Spinner className="size-8 text-muted-foreground" />
          </div>
        ) : null}
      </SectionCard>

      {disk ? <DiskCard disk={disk} /> : !loading && (
        <RequestError title="Не удалось проверить диск сервера" onRetry={() => void load()} busy={loading} />
      )}

      {linksError ? <Alert><Info /><AlertDescription>Ссылки на панели недоступны. Обновите мониторинг.</AlertDescription></Alert> : null}
      <ServiceCard title="API" status={apiStatus} href={links?.swagger_url} actionLabel="Открыть Swagger" />
      <ServiceCard title="XUI Panel" status={xuiStatus} href={links?.xui_panel_url} actionLabel="Открыть панель" />

      <section aria-label="Хостинг" className="flex min-w-0 flex-col gap-3">
        <ServiceCard
          title="Hosting"
          status={hostingStatus}
          href={links?.servers_url}
          actionLabel="Открыть хостинг"
          loading={!finances && loading}
          balance={finances ? formatMoney(finances.balance, finances.currency, finances.decimal_places) : undefined}
          nextCharge={nextCharge?.at}
          nextChargeAmount={nextCharge && servers ? formatMoneyMinor(nextCharge.amount, servers.currency, servers.decimal_places) : undefined}
        />

        {financesError ? <RequestError title="Не удалось получить баланс хостинга" onRetry={() => void load()} busy={loading} /> : null}
        {serversError ? <RequestError title="Не удалось получить список серверов" onRetry={() => void load()} busy={loading} /> : null}
        {servers ? (
          <>
            <h3 className="text-sm font-medium text-muted-foreground">Серверы хостинга</h3>
            {servers.items.length ? servers.items.map((server) => (
              <HostingServerCard key={server.id} server={server} currency={servers.currency} decimalPlaces={servers.decimal_places} />
            )) : (
              <ListEmptyState description="Серверов пока нет" />
            )}
          </>
        ) : null}
      </section>
    </PageShell>
  );
}
