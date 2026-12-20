import { ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { fetchAdminLinks, fetchFinances, fetchHostingServers, fetchStatus } from "@/api";
import { SectionCard } from "@/components/SectionCard";
import { formatDate, parseUtcDate } from "@/utils/datetime";
import { formatMoney, formatMoneyMinor } from "@/utils/format";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { SERVICE_STATUS_LABELS } from "@/constants";
import {
  getStatusServices,
  type AdminLinks,
  type Finances,
  type HostingServer,
  type HostingServers,
  type ServiceStatusItem,
  type StatusResponse,
} from "@/types";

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
      variant: "destructive" as const,
      className: undefined,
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
    return { label: SERVER_STATUS_LABELS[normalized] ?? status, className: undefined, variant: "destructive" as const };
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

function EntityInfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex w-fit max-w-full flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}:</span>
      <div className="min-w-0 font-medium text-foreground">{children}</div>
    </div>
  );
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

function EntityInfo({
  status,
  href,
  balance,
  nextCharge,
  nextChargeAmount,
}: {
  status: ServiceStatusItem | null;
  href?: string;
  balance?: string;
  nextCharge?: string;
  nextChargeAmount?: string;
}) {
  const badge = status ? serviceStatusBadge(status.status) : null;
  const version = status?.status === "ok" ? status.version : undefined;
  const link = href ? resolveHref(href) : undefined;
  const nextChargeDate = parseUtcDate(nextCharge);
  const nextChargeSoon = Boolean(nextChargeDate && nextChargeDate.getTime() - Date.now() < WEEK_MS);

  if (!badge && !link && !balance && !nextCharge) {
    return null;
  }

  return (
    <div className="flex w-fit max-w-full flex-col items-start gap-2">
      {badge ? (
        <EntityInfoRow label="Статус">
          <Badge variant={badge.variant} className={cn(badge.className)}>
            {badge.label}
          </Badge>
        </EntityInfoRow>
      ) : null}
      {version ? <EntityInfoRow label="Версия">{version}</EntityInfoRow> : null}
      {balance ? <EntityInfoRow label="Баланс">{balance}</EntityInfoRow> : null}
      {nextCharge ? (
        <EntityInfoRow label="Дата ближайшего списания">
          <span className="inline-flex max-w-full flex-wrap items-center gap-2">
            {nextChargeSoon ? (
              <Badge variant="outline" className={cn(BADGE_STYLES.warning)}>
                {formatDate(nextCharge)}
              </Badge>
            ) : (
              formatDate(nextCharge)
            )}
            {nextChargeAmount ? <span>{nextChargeAmount}</span> : null}
          </span>
        </EntityInfoRow>
      ) : null}
      {link ? (
        <EntityInfoRow label="Ссылка">
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-full items-start gap-1 break-all text-left text-primary hover:underline"
          >
            <ExternalLink className="mt-0.5 size-3.5 shrink-0" />
            {link}
          </a>
        </EntityInfoRow>
      ) : null}
    </div>
  );
}

function HostingServerCard({
  server,
  currency,
  decimalPlaces,
}: {
  server: HostingServer;
  currency: string;
  decimalPlaces: number;
}) {
  const badge = serverStatusBadge(server.status);
  const monthPrice = server.prices.month ?? server.price;
  const meta = [server.product_name, server.type_slug].filter(Boolean).join(" · ");

  return (
    <Card className="gap-3 py-3">
      <CardHeader className="gap-1 px-4">
        <CardTitle className="text-base">{server.name}</CardTitle>
        {meta ? <CardDescription>{meta}</CardDescription> : null}
        <CardAction>
          <Badge variant={badge.variant} className={cn(badge.className)}>
            {badge.label}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {server.ip ? (
            <div className="min-w-0">
              <dt className="text-muted-foreground">IP</dt>
              <dd className="truncate font-medium text-foreground">{server.ip}</dd>
            </div>
          ) : null}
          {server.location_code ? (
            <div className="min-w-0">
              <dt className="text-muted-foreground">Локация</dt>
              <dd className="font-medium text-foreground">{server.location_code.toUpperCase()}</dd>
            </div>
          ) : null}
          <div className="min-w-0">
            <dt className="text-muted-foreground">Действует до</dt>
            <dd className="font-medium text-foreground">{formatDate(server.expires_at)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Цена / месяц</dt>
            <dd className="font-medium text-foreground">{formatMoneyMinor(monthPrice, currency, decimalPlaces)}</dd>
          </div>
        </dl>

        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Автопродление</span>
          <Badge
            variant="outline"
            className={cn(
              "pointer-events-none w-fit",
              server.auto_prolong ? BADGE_STYLES.success : BADGE_STYLES.muted,
            )}
          >
            {server.auto_prolong ? "Включено" : "Выключено"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

export function MonitoringPage() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [links, setLinks] = useState<AdminLinks | null>(null);
  const [finances, setFinances] = useState<Finances | null>(null);
  const [servers, setServers] = useState<HostingServers | null>(null);
  const [hostingError, setHostingError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setHostingError(null);

    let nextStatus: StatusResponse | null = null;
    let hostingFetchFailed = false;

    await Promise.all([
      fetchStatus()
        .then((status) => {
          nextStatus = status;
          setStatus(status);
        })
        .catch(() => {
          setStatus(null);
        }),
      fetchAdminLinks()
        .then(setLinks)
        .catch(() => {
          setLinks(null);
        }),
      Promise.allSettled([fetchFinances(), fetchHostingServers()]).then(([financesResult, serversResult]) => {
        const financesFailed = financesResult.status === "rejected";
        const serversFailed = serversResult.status === "rejected";

        if (!financesFailed && !serversFailed) {
          setFinances(financesResult.value);
          setServers(serversResult.value);
          setHostingError(null);
          return;
        }

        hostingFetchFailed = true;
        setFinances(null);
        setServers(null);
        setHostingError("Не удалось загрузить финансы хостинга");
      }),
    ]);

    if (!hostingFetchFailed && nextStatus) {
      const hosting = getServiceStatus(nextStatus, "Hosting API");
      if (hosting && hosting.status !== "ok") {
        toast.error("Не удалось загрузить финансы хостинга");
      }
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const apiStatus = getServiceStatus(status, "API");
  const xuiStatus = getServiceStatus(status, "XUI-Panel");
  const hostingStatus = getServiceStatus(status, "Hosting API");
  const hostingOk = hostingStatus?.status === "ok";
  const showHostingData = Boolean(finances && servers && hostingOk && !hostingError);
  const nextCharge = showHostingData ? getNextCharge(servers) : null;

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Статусы"
        extra={
          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : undefined} />
            Обновить
          </Button>
        }
      >
        {status ? (
          <div className="flex flex-col gap-3">
            {getStatusServices(status).map(([name, item]) => {
              const badge = serviceStatusBadge(item.status);

              return (
                <div key={name} className="flex flex-wrap items-center gap-2">
                  <Badge variant={badge.variant} className={cn(badge.className)}>
                    {badge.label}
                  </Badge>
                  <span className="font-medium">{name}</span>
                  {item.status === "ok" && item.version ? <span className="text-sm text-muted-foreground">· v{item.version}</span> : null}
                </div>
              );
            })}
          </div>
        ) : null}
        {!status && loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="size-8 animate-spin text-muted-foreground" />
          </div>
        ) : null}
      </SectionCard>

      <SectionCard title="API">
        <EntityInfo status={apiStatus} href={links?.swagger_url} />
      </SectionCard>

      <SectionCard title="XUI Panel">
        <EntityInfo status={xuiStatus} href={links?.xui_panel_url} />
      </SectionCard>

      <SectionCard title="hosting">
        <div className="flex flex-col gap-4">
          <EntityInfo
            status={hostingStatus}
            href={links?.servers_url}
            balance={
              showHostingData && finances
                ? formatMoney(finances.balance, finances.currency, finances.decimal_places)
                : undefined
            }
            nextCharge={nextCharge?.at}
            nextChargeAmount={
              nextCharge && servers
                ? formatMoneyMinor(nextCharge.amount, servers.currency, servers.decimal_places)
                : undefined
            }
          />

          {showHostingData && finances && servers ? (
            <>
              {servers.items.length ? (
                <div className="flex flex-col gap-3">
                  {servers.items.map((server) => (
                    <HostingServerCard
                      key={server.id}
                      server={server}
                      currency={servers.currency}
                      decimalPlaces={servers.decimal_places}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Серверов пока нет</p>
              )}
            </>
          ) : null}

          {!showHostingData && loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-8 animate-spin text-muted-foreground" />
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
