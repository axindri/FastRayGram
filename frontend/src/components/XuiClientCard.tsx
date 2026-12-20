import { useEffect, useState } from "react";
import { Ellipsis, HelpCircle, Infinity as InfinityIcon, Loader2, Pencil, RotateCcw, Trash2, Wifi } from "lucide-react";

import { formatDate, formatExpiryHint, formatExpiryRemaining, isUnlimitedExpiry } from "@/utils/datetime";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
    return "";
  }

  return "bg-secondary text-secondary-foreground";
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
    <Badge variant={status.color === "error" ? "destructive" : "outline"} className={cn("gap-1", status.color !== "error" && statusBadgeClassName(status.color), hint && "cursor-pointer")}>
      {status.showInfinity ? <InfinityIcon className="size-3.5" /> : null}
      {status.label}
    </Badge>
  );

  if (!hint) {
    return badge;
  }

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={`${status.label}. Точный срок подписки`}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {badge}
        </button>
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
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className="inline-flex shrink-0 text-muted-foreground hover:text-foreground" aria-label="Как добавить подписку">
                  <HelpCircle className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-72">
                <p className="text-sm text-popover-foreground">Скопируйте ссылку и добавьте её в VPN-клиент вручную.</p>
              </PopoverContent>
            </Popover>
          </div>
          <CopyableInput value={subUrl} buttonVariant="icon" />
        </div>
        {includeApps ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold text-foreground">Добавить в приложении</p>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex shrink-0 text-muted-foreground hover:text-foreground"
                    aria-label="Как добавить в приложение"
                  >
                    <HelpCircle className="size-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" className="w-72">
                  <p className="text-sm text-popover-foreground">
                    Если нажать «Добавить», конфиг подписки откроется и добавится в выбранном приложении автоматически.
                  </p>
                </PopoverContent>
              </Popover>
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
                      {actionLoading ? <Loader2 className="animate-spin" /> : <Ellipsis />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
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
                  </DropdownMenuContent>
                </DropdownMenu>

                <AlertDialog open={pendingConfirm === "reset"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Сбросить трафик?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Нет</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          void onResetTraffic?.(client.email).finally(() => setPendingConfirm(null));
                        }}
                      >
                        Да
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

                <AlertDialog open={pendingConfirm === "delete"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Удалить XUI-клиента?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Нет</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => {
                          void onDelete?.(client.email).finally(() => setPendingConfirm(null));
                        }}
                      >
                        Да
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : null}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="min-w-0 max-w-full">
        {editing ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`expiry-${client.email}`}>Срок действия, дней</Label>
              <Input id={`expiry-${client.email}`} type="number" min={1} value={expiryDays} onChange={(event) => setExpiryDays(Number(event.target.value) || defaultExpiryDays)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Включён</Label>
              <Select value={enabled ? "true" : "false"} onValueChange={(value) => setEnabled(value === "true")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Да</SelectItem>
                  <SelectItem value="false">Нет</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>
              Трафик: <span className="font-semibold text-foreground">{formatTraffic(client.used_traffic, client.total_gb)}</span>
            </p>
            {!isAdmin ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <p>
                  Лимит IP: <span className="font-semibold text-foreground">{formatLimitIps(client.limit_ips)}</span>
                </p>
                <HintTooltip title={LIMIT_IP_HINT} />
              </div>
            ) : null}
            {includeExpiryDate ? (
              <p>
                Действует до: <span className="font-semibold text-foreground">{formatDate(client.expiry_datetime)}</span>
              </p>
            ) : null}
            {includeSubUrl && client.sub_url ? <SubUrlBlock access={access} subUrl={client.sub_url} email={client.email} includeApps={includeApps} /> : null}
          </div>
        )}
      </CardContent>
      {editing ? (
        <CardFooter className="gap-2">
          <Button type="button" disabled={saving || actionLoading} onClick={() => void handleSave()}>
            {saving || actionLoading ? <Loader2 className="animate-spin" /> : null}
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
