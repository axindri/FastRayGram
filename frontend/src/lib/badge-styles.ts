export const BADGE_STYLES = {
  success: "border-green-600/25 bg-green-600/10 text-green-700 dark:text-green-400",
  warning: "border-amber-600/25 bg-amber-600/10 text-amber-800 dark:text-amber-400",
  unlimited: "border-violet-600/25 bg-violet-600/10 text-violet-700 dark:text-violet-400",
  error: "border-red-600/25 bg-red-600/10 text-red-700 dark:text-red-400",
  info: "border-blue-600/25 bg-blue-600/10 text-blue-700 dark:text-blue-400",
  muted: "border-border bg-muted text-muted-foreground",
} as const;

export type BadgeTone = keyof typeof BADGE_STYLES;
