import { UsageProgress } from "@/components/UsageProgress";
import { Separator } from "@/components/ui/separator";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { DetailValue } from "@/components/DetailValue";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState } from "react";
import { Ellipsis, Infinity as InfinityIcon, Pencil, RotateCcw, Trash2, Wifi } from "lucide-react";

import { formatDate, formatExpiryHint, formatExpiryRemaining, isUnlimitedExpiry } from "@/utils/datetime";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { formatLimitIps, formatTraffic } from "@/utils/format";
import { dateExpiryTagColor, formatDateExpiryRemaining } from "@/utils/jwt";
import type { AccessLevel, XuiClient } from "@/types";

import { CopyableInput } from "@/components/CopyableInput";
import { CardTitleWithIcon } from "@/components/CardTitleWithIcon";
import { HintTooltip } from "@/components/HintTooltip";
import { SubscriptionApps } from "@/components/SubscriptionApps";
import { LIMIT_IP_HINT } from "@/constants";

type XuiUpdatePayload = {
  expiry_time_days: number;
  enable: boolean;
};

type PendingConfirm = "reset" | "delete" | null;

type XuiClientCardProps = {
  client: XuiClient;
  access?: AccessLevel;
  defaultExpiryDays?: number;
  actionLoading?: boolean;
  className?: string;
  onUpdate?: (email: string, payload: XuiUpdatePayload) => Promise<void>;
  onResetTraffic?: (email: string) => Promise<void>;
  onDelete?: (email: string) => Promise<void>;
  includeApps?: boolean;
  includeSubUrl?: boolean;
  includeExpiryDate?: boolean;
  showExpiryHint?: boolean;
};

function subscriptionStatus(client: XuiClient, access: AccessLevel) {
  if (access === "admin") {
    if (client.enable && isUnlimitedExpiry(client.expiry_datetime)) {
      return { color: "unlimited" as const, label: "Безлимит", showInfinity: true };
    }

    return {
      color: client.enable ? ("success" as const) : ("error" as const),
      label: client.enable ? "Включён" : "Выключен",
      showInfinity: false,
    };
  }

  if (!client.enable) {
    return { color: "error" as const, label: "Выключена", showInfinity: false };
  }

  if (isUnlimitedExpiry(client.expiry_datetime)) {
    return { color: "unlimited" as const, label: "Безлимит", showInfinity: true };
  }

  const remaining = formatDateExpiryRemaining(client.expiry_datetime);
  if (!remaining || remaining === "истекла") {
    return { color: "error" as const, label: "Истекла", showInfinity: false };
  }

  return {
    color: dateExpiryTagColor(client.expiry_datetime),
    label: `Активна ${remaining}`,
    showInfinity: false,
  };
}

function statusBadgeClassName(color: "success" | "error" | "default" | "unlimited") {
  if (color === "success") {
    return BADGE_STYLES.success;
  }

  if (color === "unlimited") {
    return BADGE_STYLES.unlimited;
  }

  if (color === "error") {
    return BADGE_STYLES.error;
  }

  return BADGE_STYLES.muted;
}

function SubscriptionStatusBadge({
  status,
  expiryDatetime,
  showExpiryHint,
}: {
  status: ReturnType<typeof subscriptionStatus>;
  expiryDatetime: string;
  showExpiryHint: boolean;
}) {
  const [open, setOpen] = useState(false);
  const hint = showExpiryHint ? formatExpiryHint(expiryDatetime) : null;
  const badge = (
    <Badge variant="outline" className={cn("gap-1", statusBadgeClassName(status.color), hint && "cursor-pointer")}>
      {status.showInfinity ? <InfinityIcon /> : null}
      {status.label}
    </Badge>
  );

  if (!hint) {
    return badge;
  }

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Badge asChild variant="outline" className={cn(statusBadgeClassName(status.color), "cursor-pointer")}>
        <button
          type="button"
          aria-label={`${status.label}. Точный срок подписки`}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {status.showInfinity ? <InfinityIcon /> : null}
          {status.label}
        </button>
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="top">{hint}</TooltipContent>
    </Tooltip>
  );
}

function CardTitleContent({ access, email }: { access: AccessLevel; email: string }) {
  if (access === "admin") {
    return <span>{email}</span>;
  }

  return <CardTitleWithIcon icon={Wifi}>Подписка</CardTitleWithIcon>;
}

function SubUrlBlock({ access, subUrl, email, includeApps = true }: { access: AccessLevel; subUrl: string; email: string; includeApps?: boolean }) {
  if (access === "user") {
    return (
      <div className="flex w-full min-w-0 max-w-full flex-col gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-semibold text-foreground">Ссылка подписки</p>
            <HintTooltip title="Скопируйте ссылку и добавьте её в VPN-клиент вручную." />
          </div>
          <CopyableInput value={subUrl} buttonVariant="icon" />
        </div>
        {includeApps ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold text-foreground">Добавить в приложении</p>
              <HintTooltip title="Если нажать «Добавить», конфиг подписки откроется и добавится в выбранном приложении автоматически." />
            </div>
            <SubscriptionApps subUrl={subUrl} name={email} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-sm font-semibold">Ссылка подписки</p>
      <CopyableInput value={subUrl} buttonVariant="icon" />
    </div>
  );
}

export function XuiClientCard({ client, access = "admin", defaultExpiryDays = 30, actionLoading = false, className, onUpdate, onResetTraffic, onDelete, includeApps = true, includeSubUrl = true, includeExpiryDate = true, showExpiryHint = false }: XuiClientCardProps) {
  const [editing, setEditing] = useState(false);
  const [expiryDays, setExpiryDays] = useState(defaultExpiryDays);
  const [enabled, setEnabled] = useState(client.enable);
  const [saving, setSaving] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const isAdmin = access === "admin";
  const expiryRemaining = formatExpiryRemaining(client.expiry_datetime);
  const status = subscriptionStatus(client, access);
  const showActions = Boolean(onUpdate || onResetTraffic || onDelete);

  useEffect(() => {
    setEditing(false);
    setEnabled(client.enable);
    setExpiryDays(defaultExpiryDays);
    setPendingConfirm(null);
  }, [client.email, client.enable, defaultExpiryDays]);

  const handleSave = async () => {
    if (!onUpdate) {
      return;
    }

    setSaving(true);

    try {
      await onUpdate(client.email, {
        expiry_time_days: expiryDays,
        enable: enabled,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={cn("flex h-full min-w-0 max-w-full flex-col", className)}>
      <CardHeader>
        <CardTitle>
          <CardTitleContent access={access} email={client.email} />
        </CardTitle>
        {isAdmin && expiryRemaining ? <CardDescription>Осталось: {expiryRemaining}</CardDescription> : null}
        <CardAction>
          <div className="flex flex-wrap items-center gap-1">
            <SubscriptionStatusBadge status={status} expiryDatetime={client.expiry_datetime} showExpiryHint={showExpiryHint} />
            {showActions ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Действия" disabled={editing || actionLoading}>
                      {actionLoading ? <Spinner data-icon="inline-start" /> : <Ellipsis />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuGroup>
                      {onUpdate && !editing ? (
                        <DropdownMenuItem onClick={() => setEditing(true)}>
                          <Pencil />
                          Срок и статус подписки
                        </DropdownMenuItem>
                      ) : null}
                      {onResetTraffic ? (
                        <DropdownMenuItem
                          onSelect={(event) => {
                            event.preventDefault();
                            setPendingConfirm("reset");
                          }}
                        >
                          <RotateCcw />
                          Сбросить трафик
                        </DropdownMenuItem>
                      ) : null}
                      {onDelete ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={(event) => {
                              event.preventDefault();
                              setPendingConfirm("delete");
                            }}
                          >
                            <Trash2 />
                            Удалить
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <AlertDialog open={pendingConfirm === "reset"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
                  <ConfirmationContent
                    title="Сбросить трафик?"
                    onConfirm={() => {
                      void onResetTraffic?.(client.email).finally(() => setPendingConfirm(null));
                    }}
                  />
                </AlertDialog>

                <AlertDialog open={pendingConfirm === "delete"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
                  <ConfirmationContent
                    title="Удалить XUI-клиента?"
                    destructive
                    onConfirm={() => {
                      void onDelete?.(client.email).finally(() => setPendingConfirm(null));
                    }}
                  />
                </AlertDialog>
              </>
            ) : null}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="min-w-0 max-w-full">
        {editing ? (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`expiry-${client.email}`}>Срок действия, дней</FieldLabel>
              <Input id={`expiry-${client.email}`} type="number" min={1} value={expiryDays} onChange={(event) => setExpiryDays(Number(event.target.value) || defaultExpiryDays)} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`enabled-${client.email}`}>Включён</FieldLabel>
              <Select value={enabled ? "true" : "false"} onValueChange={(value) => setEnabled(value === "true")}>
                <SelectTrigger id={`enabled-${client.email}`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="true">Да</SelectItem>
                    <SelectItem value="false">Нет</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        ) : (
          <div className="flex flex-col gap-4">
            <UsageProgress label="Трафик" used={client.used_traffic / 1024 ** 3} limit={client.total_gb}>
              {formatTraffic(client.used_traffic, client.total_gb)}
            </UsageProgress>
            {!isAdmin ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <DetailValue label="Лимит IP">{formatLimitIps(client.limit_ips)}</DetailValue>
                <HintTooltip title={LIMIT_IP_HINT} />
              </div>
            ) : null}
            {includeExpiryDate ? (
              <DetailValue label="Действует до">{formatDate(client.expiry_datetime)}</DetailValue>
            ) : null}
            {includeSubUrl && client.sub_url ? (
              <>
                <Separator />
                <SubUrlBlock access={access} subUrl={client.sub_url} email={client.email} includeApps={includeApps} />
              </>
            ) : null}
          </div>
        )}
      </CardContent>
      {editing ? (
        <CardFooter className="gap-2">
          <Button type="button" disabled={saving || actionLoading} onClick={() => void handleSave()}>
            {saving || actionLoading ? <Spinner data-icon="inline-start" /> : null}
            Сохранить
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditing(false);
              setEnabled(client.enable);
              setExpiryDays(defaultExpiryDays);
            }}
          >
            Отмена
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
