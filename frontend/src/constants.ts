import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";

export type NavSection = "main" | "admin" | "settings";

export const APP_VERSION = "v5.0.0";
export const TOKEN_KEY = "authToken";
export const TOKEN_AUTO_RENEW_KEY = "tokenAutoRenew";
export const TOKEN_AUTO_RENEW_MS = 24 * 60 * 60 * 1000;
export const API_PREFIX = "/api";
export const THEME_STORAGE_KEY = "theme";
export const SEASONAL_STORAGE_KEY = "seasonal";
export const STATUS_POLL_MS = 60_000;
export const RATE_LIMIT_RETRY_MS = 60_000;
export const TOO_MANY_REQUESTS_PATH = "/too-many-requests";
export const TELEGRAM_AUTH_PATH = "/tg-auth";
export const RATE_LIMIT_RETURN_KEY = "rateLimitReturnPath";
export const INVOICES_PAGE_LIMIT = 3;

// Auto-hide durations for the app-wide top banner. Infinity keeps it until the user closes it.
export const BANNER_DURATION_MS = {
  info: 5_000,
  accent: 35_000,
  warning: Number.POSITIVE_INFINITY,
  danger: Number.POSITIVE_INFINITY,
} as const;

export const MARK_MAX_LENGTH = 64;
export const MARK_HINT = `До ${MARK_MAX_LENGTH} символов`;

export const USERNAME_MAX_LENGTH = 32;
export const USERNAME_PATTERN = /^[a-zA-Z0-9]+$/;
export const USERNAME_HINT = "Только латинские буквы и цифры, до 32 символов";

export type ThemeMode = "light" | "dark" | "system";

export const THEME_MODES: ThemeMode[] = ["light", "dark", "system"];

export const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  light: "Светлая",
  dark: "Тёмная",
  system: "Системная",
};

export const THEME_MODE_ICONS: Record<ThemeMode, LucideIcon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

export type UserRole = "user" | "admin" | "superuser";

export const ROLE_LABELS: Record<UserRole, string> = {
  user: "Пользователь",
  admin: "Администратор",
  superuser: "Суперпользователь",
};

export const STATUS_META_KEYS = new Set(["avilable_statuses", "available_statuses"]);

export const SERVICE_STATUS_LABELS: Record<string, string> = {
  ok: "OK",
  error: "Ошибка",
  warning: "Предупреждение",
};

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  pending: "Ожидает оплаты",
  processing: "В обработке",
  paid: "Оплачено",
  cancelled: "Отменён",
};

export const NAV_SECTION_LABELS: Record<NavSection, string> = {
  main: "Основное",
  admin: "Администрирование",
  settings: "Настройки",
};

export const ADMIN_LINKS_META = [
  { key: "swagger_url" as const, title: "Swagger", hint: "Документация API" },
  { key: "xui_panel_url" as const, title: "XUI Panel", hint: "Панель управления" },
  { key: "servers_url" as const, title: "Hosting website", hint: "Вебсайт панели хостинга" },
];

export const FLOW_NONE = "__none__";

export const FLOW_OPTIONS = [
  { value: FLOW_NONE, label: "Пусто" },
  { value: "xtls-rprx-vision", label: "xtls-rprx-vision" },
] as const;

export const LIMIT_IP_HINT =
  "Лимит IP — это не число устройств. С одного IP могут подключаться несколько устройств. Ограничение действует на количество разных IP-адресов одновременно.";

export type PaymentSearchField = "invoiceId" | "id" | "username";

export const PAYMENT_SEARCH_FIELD_LABELS: Record<PaymentSearchField, string> = {
  invoiceId: "Номер платежа",
  id: "ID платежа",
  username: "Имя пользователя",
};

export type UserSearchField = "username" | "id" | "role";

export const USER_SEARCH_FIELD_LABELS: Record<UserSearchField, string> = {
  username: "Имя пользователя",
  id: "ID пользователя",
  role: "Роль",
};

export const RENEW_HINT =
  "Счёт можно выставить в любой момент. Оплаченные дни добавляются к оставшемуся сроку подписки.";

export const CONTACT_MESSAGE = "По всем вопросам обращайтесь по кнопке «Помощь» в нижней части экрана.";

export type ProfileResultStatus = "success" | "error" | "403" | "404" | "500" | "info" | "warning";

export const PROFILE_RESULT_STATUS_CARD_CLASS: Record<ProfileResultStatus, string> = {
  success: "border-green-500/40 bg-green-50/80 dark:border-green-500/30 dark:bg-green-950/30",
  error: "border-destructive/40 bg-destructive/5 dark:border-destructive/30 dark:bg-destructive/10",
  "403": "border-destructive/40 bg-destructive/5 dark:border-destructive/30 dark:bg-destructive/10",
  "404": "border-destructive/40 bg-destructive/5 dark:border-destructive/30 dark:bg-destructive/10",
  "500": "border-destructive/40 bg-destructive/5 dark:border-destructive/30 dark:bg-destructive/10",
  info: "",
  warning: "border-amber-500/40 bg-amber-50/80 dark:border-amber-500/30 dark:bg-amber-950/30",
};
