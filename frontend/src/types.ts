import { INVOICE_STATUS_LABELS, STATUS_META_KEYS, type UserRole } from "@/constants";

export type { UserRole } from "@/constants";

export type UserProfile = {
  id: number;
  username: string;
  role: UserRole;
  sub_url: string;
  invoices: Invoice[];
};

export function isAdminRole(role: UserRole): boolean {
  return role === "admin" || role === "superuser";
}

export type AccessLevel = "user" | "admin";

export function accessFromRole(role: UserRole): AccessLevel {
  return isAdminRole(role) ? "admin" : "user";
}

export type ServiceStatusItem = {
  status: string;
  version?: string;
};

export type StatusResponse = Record<string, ServiceStatusItem | string[]>;

export function getStatusServices(status: StatusResponse): [string, ServiceStatusItem][] {
  return Object.entries(status).filter(
    (entry): entry is [string, ServiceStatusItem] =>
      !STATUS_META_KEYS.has(entry[0]) && typeof entry[1] === "object" && entry[1] !== null && "status" in entry[1],
  );
}

export function getUnavailableServiceNames(status: StatusResponse): string[] {
  return getStatusServices(status)
    .filter(([, item]) => item.status !== "ok")
    .map(([name]) => name);
}

export type AdminLinks = {
  swagger_url: string;
  xui_panel_url: string;
  servers_url: string;
};

export type Invoice = {
  id: number;
  invoice_id: number;
  user_id: number;
  amount: number;
  payment_uuid: string;
  confirmation_url: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type AdminInvoice = Invoice & {
  username: string;
  mark: string;
  sub_url: string;
  amount: number;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export function invoiceStatusBadge(status: string): {
  label: string;
  variant: "outline" | "destructive" | "secondary";
  className?: string;
} {
  const normalized = String(status || "").toLowerCase();
  const label = INVOICE_STATUS_LABELS[normalized] || status || "—";

  switch (normalized) {
    case "pending":
      return {
        label,
        variant: "outline",
        className: "border-amber-600/25 bg-amber-600/10 text-amber-800 dark:text-amber-400",
      };
    case "processing":
      return {
        label,
        variant: "outline",
        className: "border-blue-600/25 bg-blue-600/10 text-blue-700 dark:text-blue-400",
      };
    case "paid":
      return {
        label,
        variant: "outline",
        className: "border-green-600/25 bg-green-600/10 text-green-700 dark:text-green-400",
      };
    case "cancelled":
      return {
        label,
        variant: "outline",
        className: "border-border bg-muted text-muted-foreground",
      };
    default:
      return { label, variant: "secondary" };
  }
}

export function isInvoiceActive(status: string) {
  const normalized = String(status || "").toLowerCase();
  return normalized === "pending" || normalized === "processing";
}

export type UserStats = {
  total: number;
  users: number;
  admins: number;
};

export type AdminUser = {
  id: number;
  username: string;
  role: UserRole;
  mark: string;
  sub_url: string;
  registration_code: string | null;
};

export type UpdateUserRoleResponse = {
  user: AdminUser;
  token: string;
};

export type CreateUserPayload = {
  username: string;
  role: UserRole;
  mark?: string;
  flow?: string;
  limit_ips?: number;
  total_gb?: number;
  expiry_time_days?: number;
  enable?: boolean;
};

export type XuiClient = {
  id: number;
  email: string;
  sub_id: string;
  sub_url: string;
  uuid: string;
  flow: string;
  limit_ips: number;
  total_gb: number;
  enable: boolean;
  expiry_datetime: string;
  comment: string;
  used_traffic: number;
  inbound_ids: number[];
};

export type AppConfig = {
  version: string;
  invoice_day_price: number;
  min_payment_days: number;
  max_payment_days: number;
  min_invoice_amount: number;
  max_invoice_amount: number;
  default_expiry_time_days: number;
  registration_expiry_time_days: number;
  default_limit_ips: number;
  default_flow: string;
  currency: string;
  decimal_places: number;
  boosty_url: string;
  github_url: string;
  help_url: string;
};

export type Finances = {
  balance: number;
  currency: string;
  decimal_places: number;
};

export type HostingServer = {
  id: number;
  name: string;
  ip: string;
  status: string;
  payment_term: string;
  auto_prolong: boolean;
  product_name: string;
  location_code: string;
  type_slug: string;
  price: number;
  prices: Record<string, number>;
  created_at: string | null;
  expires_at: string | null;
};

export type HostingServers = {
  items: HostingServer[];
  total: number;
  currency: string;
  decimal_places: number;
};

export type RegistrationCode = {
  id: number;
  code: string;
  expires_at: string;
  max_registrations: number;
  registrations_count: number;
  enable: boolean;
  created_by_id: number | null;
  created_at: string;
  updated_at: string;
};

export type UserNotification = {
  id: number;
  user_id: number;
  username: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export type BannerColor = "danger" | "warning" | "info" | "success" | "accent";

export type AppBanner = {
  id: number;
  title: string;
  body: string;
  color: BannerColor;
  created_at: string;
  updated_at: string;
};

export type AdminBanner = AppBanner & {
  is_active: boolean;
};

export type UserNotificationGroup = {
  user_id: number;
  username: string;
  latest_created_at: string;
  notifications: UserNotification[];
};

export type RegisterValidation = {
  valid: boolean;
  expires_at: string | null;
  registration_expiry_days: number;
};
