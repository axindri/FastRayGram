import { isUnlimitedExpiry, parseUtcDate } from "@/utils/datetime";

export function canRenewSubscription(expiryDatetime?: string): boolean {
  if (isUnlimitedExpiry(expiryDatetime)) {
    return false;
  }

  return Boolean(parseUtcDate(expiryDatetime));
}
