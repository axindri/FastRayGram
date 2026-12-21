export const BADGE_STYLES = {
  success: "border-success-text/25 bg-success-bg text-success-text",
  warning: "border-warning-text/25 bg-warning-bg text-warning-text",
  unlimited: "border-unlimited-text/25 bg-unlimited-bg text-unlimited-text",
  error: "border-error-text/25 bg-error-bg text-error-text",
  info: "border-info-text/25 bg-info-bg text-info-text",
  muted: "border-border bg-muted text-muted-foreground",
} as const;

export type BadgeTone = keyof typeof BADGE_STYLES;
