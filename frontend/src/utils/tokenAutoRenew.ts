import { toast } from "sonner";

import { refreshMyToken } from "@/features/accounts/api";
import { TOKEN_AUTO_RENEW_MS, TOKEN_KEY, TOKEN_ROTATION_MS } from "@/constants";
import { isJwtToken, parseJwtExp, parseJwtIat, parseJwtRole } from "@/utils/jwt";

let renewInFlight: Promise<string | null> | null = null;

export function shouldAutoRenewToken(token: string): boolean {
  if (!isJwtToken(token)) {
    return false;
  }

  const expiry = parseJwtExp(token);
  if (!expiry) {
    return false;
  }

  const remainingMs = expiry.getTime() - Date.now();

  if (remainingMs <= 0) {
    return false;
  }

  const issuedAt = parseJwtIat(token);
  return remainingMs <= TOKEN_AUTO_RENEW_MS || Boolean(issuedAt && Date.now() - issuedAt.getTime() >= TOKEN_ROTATION_MS);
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
        toast.success("Ссылка для входа обновлена");
        return nextToken;
      })
      .finally(() => {
        renewInFlight = null;
      });
  }

  return renewInFlight;
}
