import { ExpiryBadgeColor } from "@/enums";
import type { ExpiryBadgeColor as ExpiryBadgeColorType } from "@/enums";
import { isUnlimitedExpiry, parseUtcDate } from "@/utils/datetime";

function pluralRu(value: number, one: string, few: string, many: string): string {
  const abs = Math.abs(value);
  const mod10 = abs % 10;
  const mod100 = abs % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return one;
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return few;
  }

  return many;
}

function parseJwtPayload(token: string): { iat?: unknown } | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) {
      return null;
    }

    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as {
      iat?: unknown;
    };
  } catch {
    return null;
  }
}

export function parseJwtIat(token: string): Date | null {
  const json = parseJwtPayload(token);
  if (!json || typeof json.iat !== "number") {
    return null;
  }

  return new Date(json.iat * 1000);
}

export function isJwtToken(token: string): boolean {
  return token.split(".").length === 3;
}

export function formatDateExpiryRemaining(value: string): string | null {
  if (isUnlimitedExpiry(value)) {
    return "безлимит";
  }

  const expiry = parseUtcDate(value);
  if (!expiry) {
    return null;
  }

  return formatRemainingFromDate(expiry, "истекла");
}

function formatRemainingFromDate(expiry: Date, expiredLabel: string): string | null {
  const diffMs = expiry.getTime() - Date.now();
  if (diffMs <= 0) {
    return expiredLabel;
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;

  if (diffMs >= dayMs) {
    const days = Math.floor(diffMs / dayMs);
    return `ещё ${days} ${pluralRu(days, "день", "дня", "дней")}`;
  }

  const hours = Math.max(1, Math.ceil(diffMs / hourMs));
  return `ещё ${hours} ${pluralRu(hours, "час", "часа", "часов")}`;
}

export function dateExpiryTagColor(value: string): ExpiryBadgeColorType {
  if (isUnlimitedExpiry(value)) {
    return ExpiryBadgeColor.Unlimited;
  }

  const expiry = parseUtcDate(value);
  if (!expiry) {
    return ExpiryBadgeColor.Default;
  }

  return expiryTagColor(expiry);
}

function expiryTagColor(expiry: Date): Exclude<ExpiryBadgeColorType, "unlimited"> {
  return expiry.getTime() > Date.now() ? ExpiryBadgeColor.Success : ExpiryBadgeColor.Error;
}
