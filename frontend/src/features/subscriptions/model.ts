import { formatExpiryHint, isUnlimitedExpiry, parseUtcDate } from "@/utils/datetime";

export function canRenewSubscription(expiryDatetime?: string): boolean {
  if (isUnlimitedExpiry(expiryDatetime)) {
    return false;
  }

  return Boolean(parseUtcDate(expiryDatetime));
}

export function previewRenewal(expiryDatetime: string, days: number, now = Date.now()): string | null {
  const expiry = parseUtcDate(expiryDatetime);
  if (!expiry || expiry.getTime() === 0 || !Number.isSafeInteger(days) || days < 1) return null;

  const end = Math.max(expiry.getTime(), now) + days * 86_400_000;
  return formatExpiryHint(new Date(end).toISOString());
}
