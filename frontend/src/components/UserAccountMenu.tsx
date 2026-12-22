import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useMemo, useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { buildAuthLink } from "@/features/accounts/links";
import { refreshMyToken } from "@/features/accounts/api";
import { useAuth } from "@/auth";
import { CopyableInput } from "@/components/CopyableInput";
import { UserAvatar } from "@/components/UserAvatar";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ROLE_LABELS, TOKEN_KEY } from "@/constants";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { cn } from "@/lib/utils";
import { displayName } from "@/utils/format";
import { formatJwtExpiryRemaining, isJwtToken, jwtExpiryTagColor } from "@/utils/jwt";
import { isTokenAutoRenewEnabled, setTokenAutoRenewEnabled } from "@/utils/tokenAutoRenew";
import type { ExpiryBadgeColor } from "@/enums";

function expiryBadgeClassName(color: Exclude<ExpiryBadgeColor, "unlimited">) {
  if (color === "success") {
    return BADGE_STYLES.success;
  }

  if (color === "error") {
    return BADGE_STYLES.error;
  }

  return BADGE_STYLES.muted;
}

export function UserAccountMenu() {
  const navigate = useNavigate();
  const { user, logout, login } = useAuth();
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [tokenRefreshLoading, setTokenRefreshLoading] = useState(false);
  const [confirmRefresh, setConfirmRefresh] = useState(false);
  const [autoRenew, setAutoRenew] = useState(() => isTokenAutoRenewEnabled());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open) setAuthToken(localStorage.getItem(TOKEN_KEY) || "");
  }, [open, user?.id]);

  const authLink = useMemo(() => (authToken ? buildAuthLink(authToken) : ""), [authToken]);
  const tokenExpiryLabel = useMemo(() => formatJwtExpiryRemaining(authToken), [authToken]);
  const tokenExpiryColor = useMemo(() => jwtExpiryTagColor(authToken), [authToken]);
  const canRefreshToken = Boolean(user && user.role !== "superuser" && isJwtToken(authToken));

  if (!user) {
    return null;
  }

  const onLogout = () => {
    logout();
    navigate("/login");
  };

  const onRefreshAuthToken = async () => {
    setTokenRefreshLoading(true);

    try {
      const token = await refreshMyToken();
      await login(token);
      setAuthToken(token);
      setOpen(true);
      toast.success("Ссылка обновлена — старая больше не действует");
    } catch {
    } finally {
      setTokenRefreshLoading(false);
      setConfirmRefresh(false);
    }
  };

  const name = displayName(user.username);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="lg" className="min-w-0 shrink px-2 sm:px-4" aria-label={`Аккаунт ${name}`}>
            <UserAvatar username={user.username} size="lg" />
            <span className="min-w-0 truncate text-muted-foreground">{name}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" collisionPadding={12} className="flex w-96 max-w-[calc(100vw-1.5rem)] flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar username={user.username} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="text-sm text-muted-foreground">ID {user.id} · {ROLE_LABELS[user.role]}</p>
            </div>
          </div>
          <Separator />
          {authLink ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Ссылка для входа</p>
                {canRefreshToken && tokenExpiryLabel ? (
                  <Badge variant="outline" className={cn(expiryBadgeClassName(tokenExpiryColor))}>
                    {tokenExpiryColor === "success" ? `Активна ${tokenExpiryLabel}` : tokenExpiryLabel}
                  </Badge>
                ) : null}
              </div>
              <CopyableInput value={authLink} buttonVariant="icon" />
              {canRefreshToken ? (
                <>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldLabel htmlFor="token-auto-renew">Автопродление ссылки</FieldLabel>
                      <FieldDescription>Автоматически обновлять ссылку, когда до истечения срока остаётся 7 дней или меньше.</FieldDescription>
                    </FieldContent>
                    <Switch id="token-auto-renew" checked={autoRenew} onCheckedChange={(checked) => {
                      setTokenAutoRenewEnabled(checked);
                      setAutoRenew(checked);
                    }} />
                  </Field>
                  <Button variant="outline" size="sm" disabled={tokenRefreshLoading} onClick={() => { setOpen(false); setConfirmRefresh(true); }}>
                    {tokenRefreshLoading ? <Spinner /> : <RefreshCw data-icon="inline-start" />} Получить новую ссылку
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}
          <Separator />
          <div className="flex gap-2">
            <Button variant="outline" asChild className="flex-1">
              <Link to="/profile" onClick={() => setOpen(false)}>Профиль</Link>
            </Button>
            <Button variant="ghost" onClick={onLogout}><LogOut data-icon="inline-start" /> Выйти</Button>
          </div>
        </PopoverContent>
      </Popover>

      <AlertDialog open={confirmRefresh} onOpenChange={setConfirmRefresh}>
        <ConfirmationContent
          title="Получить новую ссылку для входа?"
          description="Предыдущая ссылка перестанет действовать."
          disabled={tokenRefreshLoading}
          onConfirm={() => void onRefreshAuthToken()}
        />
      </AlertDialog>
    </>
  );
}
