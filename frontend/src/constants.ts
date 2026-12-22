import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { InvoiceStatus, NavSection, PaymentSearchField, ProfileResultStatus, ThemeMode, UserRole } from "@/enums";
import type { InvoiceStatus as InvoiceStatusType, NavSection as NavSectionType, PaymentSearchField as PaymentSearchFieldType, ProfileResultStatus as ProfileResultStatusType, ThemeMode as ThemeModeType, UserRole as UserRoleType } from "@/enums";

export type { NavSection, ThemeMode, UserRole, PaymentSearchField, ProfileResultStatus } from "@/enums";

export const APP_VERSION = "v6.0.0";
export const TOKEN_KEY = "authToken";
export const TOKEN_AUTO_RENEW_KEY = "tokenAutoRenew";
export const TOKEN_AUTO_RENEW_MS = 7 * 24 * 60 * 60 * 1000;
export const API_PREFIX = "/api";
export const THEME_STORAGE_KEY = "theme";
export const SEASONAL_STORAGE_KEY = "seasonal";
export const STATUS_POLL_MS = 60_000;
export const RATE_LIMIT_RETRY_MS = 60_000;
export const TOO_MANY_REQUESTS_PATH = "/too-many-requests";
export const RATE_LIMIT_RETURN_KEY = "rateLimitReturnPath";
export const INVOICES_PAGE_LIMIT = 3;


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

export const THEME_MODES: ThemeModeType[] = Object.values(ThemeMode);

export const THEME_MODE_LABELS: Record<ThemeModeType, string> = {
  [ThemeMode.Light]: "Светлая",
  [ThemeMode.Dark]: "Тёмная",
  [ThemeMode.System]: "Системная",
};

export const THEME_MODE_ICONS: Record<ThemeModeType, LucideIcon> = {
  [ThemeMode.Light]: Sun,
  [ThemeMode.Dark]: Moon,
  [ThemeMode.System]: Monitor,
};

export const ROLE_LABELS: Record<UserRoleType, string> = {
  [UserRole.User]: "Пользователь",
  [UserRole.Admin]: "Администратор",
  [UserRole.Superuser]: "Суперпользователь",
};

export const STATUS_META_KEYS = new Set(["avilable_statuses", "available_statuses"]);

export const SERVICE_STATUS_LABELS: Record<string, string> = {
  ok: "OK",
  error: "Ошибка",
  warning: "Предупреждение",
};

export const INVOICE_STATUS_LABELS: Partial<Record<InvoiceStatusType, string>> = {
  [InvoiceStatus.Pending]: "Ожидает оплаты",
  [InvoiceStatus.Processing]: "В обработке",
  [InvoiceStatus.Paid]: "Оплачено",
  [InvoiceStatus.Cancelled]: "Отменён",
};

export const NAV_SECTION_LABELS: Record<NavSectionType, string> = {
  [NavSection.Main]: "Основное",
  [NavSection.Admin]: "Администрирование",
  [NavSection.Settings]: "Настройки",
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

export const PAYMENT_SEARCH_FIELD_LABELS: Record<PaymentSearchFieldType, string> = {
  [PaymentSearchField.InvoiceId]: "Номер платежа",
  [PaymentSearchField.Id]: "ID платежа",
  [PaymentSearchField.Username]: "Имя пользователя",
};

export const RENEW_HINT =
  "Счёт можно выставить в любой момент. Оплаченные дни добавляются к оставшемуся сроку подписки.";

export const CONTACT_MESSAGE = "По всем вопросам обращайтесь по кнопке «Помощь» в нижней части экрана.";

export const PROFILE_RESULT_STATUS_CARD_CLASS: Record<ProfileResultStatusType, string> = {
  [ProfileResultStatus.Success]: "border-success-text/25 bg-success-bg",
  [ProfileResultStatus.Error]: "border-error-text/25 bg-error-bg",
  [ProfileResultStatus.Forbidden]: "border-error-text/25 bg-error-bg",
  [ProfileResultStatus.NotFound]: "border-error-text/25 bg-error-bg",
  [ProfileResultStatus.ServerError]: "border-error-text/25 bg-error-bg",
  [ProfileResultStatus.Info]: "",
  [ProfileResultStatus.Warning]: "border-warning-text/25 bg-warning-bg",
};
