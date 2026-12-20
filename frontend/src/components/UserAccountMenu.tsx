import { useMemo, useState } from "react";
import { Loader2, LogOut, RefreshCw, TimerReset } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { buildAuthLink, refreshMyToken } from "@/api";
import { useAuth } from "@/auth";
import { CopyableInput } from "@/components/CopyableInput";
import { UserAvatar } from "@/components/UserAvatar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ROLE_LABELS, TOKEN_KEY } from "@/constants";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { cn } from "@/lib/utils";
import { displayName } from "@/utils/format";
import { formatJwtExpiryRemaining, isJwtToken, jwtExpiryTagColor } from "@/utils/jwt";
import { isTokenAutoRenewEnabled, setTokenAutoRenewEnabled } from "@/utils/tokenAutoRenew";

function expiryBadgeClassName(color: "success" | "error" | "default") {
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-11 max-w-[12rem] cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent p-0 text-sm font-medium outline-none hover:opacity-80 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:max-w-none"
            aria-label="Меню пользователя"
          >
            <UserAvatar username={user.username} size="lg" className="size-10" />
            <span className="hidden truncate text-muted-foreground md:inline">{name}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={12} className="w-[calc(100vw-1.5rem)] sm:w-96">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-1">
              <p className="text-sm leading-none font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">
                ID {user.id} · {ROLE_LABELS[user.role]}
              </p>
            </div>
          </DropdownMenuLabel>

          {authLink || canRefreshToken ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="font-normal">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm leading-none font-medium">Ссылка для входа</p>
                  {canRefreshToken && tokenExpiryLabel ? (
                    <Badge variant="outline" className={cn("w-fit shrink-0", expiryBadgeClassName(tokenExpiryColor))}>
                      {tokenExpiryColor === "success" ? `Активна ${tokenExpiryLabel}` : tokenExpiryLabel}
                    </Badge>
                  ) : null}
                </div>
              </DropdownMenuLabel>
              {authLink ? (
                <div
                  className="px-2 pb-1.5"
                  onPointerDown={(event) => {
                    // Keep the menu open so the visible input stays selectable on iOS.
                    event.preventDefault();
                  }}
                >
                  <CopyableInput value={authLink} buttonVariant="icon" />
                </div>
              ) : null}
              {canRefreshToken ? (
                <>
                  <div
                    className="flex items-center justify-between gap-3 px-2 py-1.5"
                    onPointerDown={(event) => {
                      event.preventDefault();
                    }}
                  >
                    <Label htmlFor="token-auto-renew" className="font-normal">
                      <TimerReset className="size-4 text-muted-foreground" />
                      Автопродление
                    </Label>
                    <Switch
                      id="token-auto-renew"
                      checked={autoRenew}
                      onCheckedChange={(checked) => {
                        setTokenAutoRenewEnabled(checked);
                        setAutoRenew(checked);
                      }}
                    />
                  </div>
                  <DropdownMenuItem
                    disabled={tokenRefreshLoading}
                    onSelect={(event) => {
                      event.preventDefault();
                      setConfirmRefresh(true);
                    }}
                  >
                    {tokenRefreshLoading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                    Обновить
                  </DropdownMenuItem>
                </>
              ) : null}
            </>
          ) : null}

          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onLogout}>
            <LogOut />
            Выйти
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmRefresh} onOpenChange={setConfirmRefresh}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Получить новую ссылку для входа?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={tokenRefreshLoading}>Нет</AlertDialogCancel>
            <AlertDialogAction disabled={tokenRefreshLoading} onClick={() => void onRefreshAuthToken()}>
              Да
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
