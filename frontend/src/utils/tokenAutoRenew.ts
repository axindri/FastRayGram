import { toast } from "sonner";

import { refreshMyToken } from "@/features/accounts/api";
import { TOKEN_AUTO_RENEW_KEY, TOKEN_AUTO_RENEW_MS, TOKEN_KEY } from "@/constants";
import { isJwtToken, parseJwtExp, parseJwtRole } from "@/utils/jwt";

let renewInFlight: Promise<string | null> | null = null;

export function isTokenAutoRenewEnabled(): boolean {
  return localStorage.getItem(TOKEN_AUTO_RENEW_KEY) !== "0";
}

export function setTokenAutoRenewEnabled(enabled: boolean): void {
  localStorage.setItem(TOKEN_AUTO_RENEW_KEY, enabled ? "1" : "0");
}

export function shouldAutoRenewToken(token: string): boolean {
  if (!isTokenAutoRenewEnabled() || !isJwtToken(token)) {
    return false;
  }

  const expiry = parseJwtExp(token);
  if (!expiry) {
    return false;
  }

  const remainingMs = expiry.getTime() - Date.now();
  // Expired tokens stay invalid and must be replaced by a new login.
  if (remainingMs <= 0) {
    return false;
  }

  return remainingMs <= TOKEN_AUTO_RENEW_MS;
}

export async function autoRenewTokenIfNeeded(role?: string): Promise<string | null> {
  const token = localStorage.getItem(TOKEN_KEY) || "";
  const tokenRole = role ?? parseJwtRole(token);
  if (tokenRole === "superuser") {
    return null;
  }

  if (!shouldAutoRenewToken(token)) {
    return null;
  }

  if (!renewInFlight) {
    renewInFlight = refreshMyToken()
      .then((nextToken) => {
        localStorage.setItem(TOKEN_KEY, nextToken);
        toast.success("Ссылка для входа автопродлена");
        return nextToken;
      })
      .finally(() => {
        renewInFlight = null;
      });
  }

  return renewInFlight;
}
