import { toast } from "sonner";

import { refreshMyToken } from "@/api";
import { TOKEN_AUTO_RENEW_KEY, TOKEN_AUTO_RENEW_MS, TOKEN_ISSUED_AT_KEY, TOKEN_KEY } from "@/constants";
import { isJwtToken, parseJwtIat } from "@/utils/jwt";

let renewInFlight: Promise<string | null> | null = null;

export function isTokenAutoRenewEnabled(): boolean {
  return localStorage.getItem(TOKEN_AUTO_RENEW_KEY) !== "0";
}

export function setTokenAutoRenewEnabled(enabled: boolean): void {
  localStorage.setItem(TOKEN_AUTO_RENEW_KEY, enabled ? "1" : "0");
}

function readIssuedAt(token: string): number | null {
  const issuedAt = parseJwtIat(token);
  if (issuedAt) {
    return issuedAt.getTime();
  }

  const stored = Number(localStorage.getItem(TOKEN_ISSUED_AT_KEY));
  return Number.isFinite(stored) && stored > 0 ? stored : null;
}

export function rememberTokenIssuedAt(token: string): void {
  const issuedAt = parseJwtIat(token)?.getTime() ?? Date.now();
  localStorage.setItem(TOKEN_ISSUED_AT_KEY, String(issuedAt));
}

export function shouldAutoRenewToken(token: string): boolean {
  if (!isTokenAutoRenewEnabled() || !isJwtToken(token)) {
    return false;
  }

  const issuedAt = readIssuedAt(token);
  if (issuedAt === null) {
    rememberTokenIssuedAt(token);
    return false;
  }

  return Date.now() - issuedAt > TOKEN_AUTO_RENEW_MS;
}

export async function autoRenewTokenIfNeeded(role: string): Promise<string | null> {
  if (role === "superuser") {
    return null;
  }

  const token = localStorage.getItem(TOKEN_KEY) || "";
  if (!shouldAutoRenewToken(token)) {
    return null;
  }

  if (!renewInFlight) {
    renewInFlight = refreshMyToken()
      .then((nextToken) => {
        localStorage.setItem(TOKEN_KEY, nextToken);
        rememberTokenIssuedAt(nextToken);
        toast.success("Ссылка для входа автопродлена");
        return nextToken;
      })
      .finally(() => {
        renewInFlight = null;
      });
  }

  return renewInFlight;
}
