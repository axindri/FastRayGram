const COUNTRY_CODE_ALIASES: Record<string, string> = {
  UK: "GB",
};

const REGIONAL_INDICATOR_OFFSET = 127397;

export function countryFlagEmoji(locationCode: string): string | null {
  const normalized = locationCode.trim().toUpperCase();
  const countryCode = COUNTRY_CODE_ALIASES[normalized] ?? normalized;
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    return null;
  }

  return String.fromCodePoint(...[...countryCode].map((char) => REGIONAL_INDICATOR_OFFSET + char.charCodeAt(0)));
}
