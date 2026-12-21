import type {
  AdminInvoice,
  AdminLinks,
  AdminUser,
  AdminBanner,
  AppBanner,
  AppConfig,
  Challenge,
  CreateUserPayload,
  Finances,
  HostingServers,
  Invoice,
  Paginated,
  RateLimit,
  RegisterValidation,
  RegistrationCode,
  StatusResponse,
  TelegramBinding,
  UpdateUserRoleResponse,
  UserNotification,
  UserNotificationGroup,
  UserProfile,
  UserStats,
  XuiClient,
} from "@/types";

import {
  API_PREFIX,
  TOKEN_KEY,
} from "@/constants";
import { isUnlimitedExpiry, parseUtcDate } from "@/utils/datetime";
import { toastFetchError } from "@/utils/apiError";

export class ApiError extends Error {
  readonly status: number;
  readonly method: string;
  readonly path: string;
  readonly detail: string | null;

  constructor(detail: string | null, status: number, method: string, path: string) {
    const text = detail?.trim() || null;
    super(text ?? "Fetch unavailable");
    this.name = "ApiError";
    this.status = status;
    this.method = method;
    this.path = path;
    this.detail = text;
  }
}

let unauthorizedHandler: (() => void) | null = null;
let rateLimitHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function setRateLimitHandler(handler: (() => void) | null) {
  rateLimitHandler = handler;
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(): HeadersInit {
  const token = localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function getValidationMessage(detail: unknown): string | null {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (!Array.isArray(detail)) {
    return null;
  }
  const messages = detail
    .map((item) => {
      if (!item || typeof item !== "object" || !("msg" in item) || typeof item.msg !== "string") {
        return null;
      }
      return item.msg;
    })
    .filter((item): item is string => Boolean(item));
  return messages.length > 0 ? messages.join(". ") : null;
}

export type ApiRequestOptions = RequestInit & {
  redirectOnRateLimit?: boolean;
  silent?: boolean;
};

async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { silent = false, redirectOnRateLimit = true, ...fetchOptions } = options;
  const method = (fetchOptions.method ?? "GET").toUpperCase();
  if (!path.endsWith("/user/refresh-token")) {
    const { autoRenewTokenIfNeeded } = await import("@/utils/tokenAutoRenew");
    await autoRenewTokenIfNeeded();
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...fetchOptions,
      headers: {
        ...authHeaders(),
        ...(fetchOptions.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...fetchOptions.headers,
      },
    });
  } catch {
    const error = new ApiError(null, 0, method, path);
    toastFetchError(error, silent);
    throw error;
  }

  const text = await response.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const error = new ApiError(null, response.status, method, path);
      toastFetchError(error, silent);
      throw error;
    }
  }

  if (response.status === 429 && redirectOnRateLimit) {
    rateLimitHandler?.();
    const detail = (data as { detail?: unknown } | null)?.detail;
    const message = getValidationMessage(detail);
    const error = new ApiError(message, 429, method, path);
    toastFetchError(error, silent);
    throw error;
  }

  if (!response.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail;
    const message = getValidationMessage(detail);

    if (response.status === 401) {
      clearAuthToken();
      unauthorizedHandler?.();
    }

    const error = new ApiError(message, response.status, method, path);
    toastFetchError(error, silent);
    throw error;
  }

  return data as T;
}

export function canRenewSubscription(expiryDatetime?: string): boolean {
  if (isUnlimitedExpiry(expiryDatetime)) {
    return false;
  }

  return Boolean(parseUtcDate(expiryDatetime));
}

export async function fetchMe(options?: Pick<ApiRequestOptions, "silent">): Promise<UserProfile> {
  return request<UserProfile>(`${API_PREFIX}/user/me`, options);
}

export async function refreshMyToken(): Promise<string> {
  return request<string>(`${API_PREFIX}/user/refresh-token`, { method: "POST" });
}

export async function fetchXuiMe(): Promise<XuiClient> {
  return request<XuiClient>(`${API_PREFIX}/user/xui-me`);
}

export async function createInvoice(amount: number): Promise<Invoice> {
  return request<Invoice>(`${API_PREFIX}/hosting/new-invoice`, {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

export async function fetchStatus(): Promise<StatusResponse> {
  return request<StatusResponse>(`${API_PREFIX}/status`);
}

export async function fetchFinances(): Promise<Finances> {
  return request<Finances>(`${API_PREFIX}/hosting/finances`);
}

export async function fetchHostingServers(): Promise<HostingServers> {
  return request<HostingServers>(`${API_PREFIX}/hosting/services`);
}

export async function fetchAdminLinks(): Promise<AdminLinks> {
  return request<AdminLinks>(`${API_PREFIX}/admin/links`);
}

export type InvoiceListFilters = {
  userId?: number;
  invoiceId?: number;
  id?: number;
  username?: string;
};

export type UserListFilters = {
  search?: string;
  user_id?: number;
  role?: "user" | "admin" | "superuser";
};

export async function fetchInvoices(page = 1, limit = 3, filters?: InvoiceListFilters): Promise<Paginated<AdminInvoice>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (filters?.userId) {
    params.set("user_id", String(filters.userId));
  }

  if (filters?.invoiceId) {
    params.set("invoice_id", String(filters.invoiceId));
  }

  if (filters?.id) {
    params.set("id", String(filters.id));
  }

  if (filters?.username?.trim()) {
    params.set("username", filters.username.trim());
  }

  return request<Paginated<AdminInvoice>>(`${API_PREFIX}/admin/invoices?${params.toString()}`);
}

export async function fetchUserStats(): Promise<UserStats> {
  return request<UserStats>(`${API_PREFIX}/admin/users/stats`);
}

export async function fetchUsers(page = 1, limit = 4, filters?: UserListFilters): Promise<Paginated<AdminUser>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (filters?.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters?.user_id) {
    params.set("user_id", String(filters.user_id));
  }

  if (filters?.role) {
    params.set("role", filters.role);
  }

  return request<Paginated<AdminUser>>(`${API_PREFIX}/admin/users?${params.toString()}`);
}

export async function checkInvoices(): Promise<Invoice[]> {
  return request<Invoice[]>(`${API_PREFIX}/admin/invoices/check`);
}

export async function cancelInvoice(id: number): Promise<Invoice> {
  return request<Invoice>(`${API_PREFIX}/admin/invoices/${id}/cancel`, { method: "POST" });
}

export function buildAuthLink(token: string): string {
  const url = new URL("/", window.location.origin);
  url.searchParams.set("authToken", token);
  return url.toString();
}

export function buildRegistrationLink(code: string): string {
  const url = new URL("/register", window.location.origin);
  url.searchParams.set("code", code);
  return url.toString();
}

export async function validateRegistrationCode(code: string): Promise<RegisterValidation> {
  return request<RegisterValidation>(`${API_PREFIX}/register/validate?code=${encodeURIComponent(code)}`);
}

export async function registerUser(payload: { code: string; username: string; mark: string }): Promise<string> {
  return request<string>(`${API_PREFIX}/register`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function linkTelegram(code: string): Promise<void> {
  return request<void>(`${API_PREFIX}/telegram/link`, {
    method: "POST",
    body: JSON.stringify({ code }),
    redirectOnRateLimit: false,
    silent: true,
  });
}

export async function unlinkTelegram(): Promise<void> {
  return request<void>(`${API_PREFIX}/telegram/link`, { method: "DELETE", silent: true });
}

export async function fetchRegistrationCodes(page = 1, limit = 4): Promise<Paginated<RegistrationCode>> {
  return request<Paginated<RegistrationCode>>(`${API_PREFIX}/admin/registration-codes?page=${page}&limit=${limit}`);
}

export async function createRegistrationCode(validDays = 7, maxRegistrations = 1): Promise<RegistrationCode> {
  return request<RegistrationCode>(`${API_PREFIX}/admin/registration-codes`, {
    method: "POST",
    body: JSON.stringify({ valid_days: validDays, max_registrations: maxRegistrations }),
  });
}

export async function disableRegistrationCode(id: number): Promise<RegistrationCode> {
  return request<RegistrationCode>(`${API_PREFIX}/admin/registration-codes/${id}/disable`, {
    method: "POST",
  });
}

export async function extendRegistrationCode(id: number, extendDays: number): Promise<RegistrationCode> {
  return request<RegistrationCode>(`${API_PREFIX}/admin/registration-codes/${id}/extend`, {
    method: "POST",
    body: JSON.stringify({ extend_days: extendDays }),
  });
}

let cachedConfig: AppConfig | null = null;
let configInflight: Promise<AppConfig> | null = null;

type FetchConfigOptions = {
  /** Bypass cache and hit the network (e.g. on route change). */
  force?: boolean;
};

/**
 * App config with in-memory cache.
 * Concurrent callers share one in-flight request; use `force` to revalidate.
 */
export function fetchConfig(options: FetchConfigOptions = {}): Promise<AppConfig> {
  const { force = false } = options;

  if (!force && cachedConfig) {
    return Promise.resolve(cachedConfig);
  }

  if (configInflight) {
    return configInflight;
  }

  configInflight = request<AppConfig>(`${API_PREFIX}/config`)
    .then((config) => {
      cachedConfig = config;
      return config;
    })
    .catch((error) => {
      if (!force) {
        cachedConfig = null;
      }
      throw error;
    })
    .finally(() => {
      configInflight = null;
    });

  return configInflight;
}

export async function fetchBanner(): Promise<AppBanner | null> {
  return request<AppBanner | null>(`${API_PREFIX}/banner`, { silent: true });
}

export async function fetchAdminBanner(): Promise<AdminBanner | null> {
  return request<AdminBanner | null>(`${API_PREFIX}/admin/banner`);
}

export async function createBanner(payload: {
  title: string;
  body: string;
  color: AppBanner["color"];
  is_active?: boolean;
}): Promise<AdminBanner> {
  return request<AdminBanner>(`${API_PREFIX}/admin/banner`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateBanner(
  id: number,
  payload: { title?: string; body?: string; color?: AppBanner["color"]; is_active?: boolean },
): Promise<AdminBanner> {
  return request<AdminBanner>(`${API_PREFIX}/admin/banner/${id}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function activateBanner(id: number): Promise<AdminBanner> {
  return request<AdminBanner>(`${API_PREFIX}/admin/banner/${id}/activate`, { method: "POST" });
}

export async function deactivateBanner(id: number): Promise<AdminBanner> {
  return request<AdminBanner>(`${API_PREFIX}/admin/banner/${id}/deactivate`, { method: "POST" });
}

export async function updateNotificationSettings(telegramEnabled: boolean): Promise<{ telegram_enabled: boolean }> {
  return request<{ telegram_enabled: boolean }>(`${API_PREFIX}/user/notification-settings`, {
    method: "PUT",
    body: JSON.stringify({ telegram_enabled: telegramEnabled }),
  });
}

export async function fetchMyNotifications(): Promise<UserNotification[]> {
  return request<UserNotification[]>(`${API_PREFIX}/user/notifications`);
}

export async function fetchAdminNotifications(page = 1, limit = 20): Promise<Paginated<UserNotificationGroup>> {
  return request<Paginated<UserNotificationGroup>>(`${API_PREFIX}/admin/notifications?page=${page}&limit=${limit}`);
}

export async function createNotification(payload: {
  username?: string;
  all_users?: boolean;
  title: string;
  body: string;
}): Promise<UserNotification | { created: number }> {
  return request<UserNotification | { created: number }>(`${API_PREFIX}/admin/notifications`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateNotification(
  id: number,
  payload: { title?: string; body?: string },
): Promise<UserNotification> {
  return request<UserNotification>(`${API_PREFIX}/admin/notifications/${id}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function createUser(payload: CreateUserPayload): Promise<string> {
  return request<string>(`${API_PREFIX}/admin/users/create`, { method: "POST", body: JSON.stringify(payload) });
}

export async function fetchUserById(id: number): Promise<AdminUser> {
  return request<AdminUser>(`${API_PREFIX}/admin/users/get/${id}`);
}

export async function refreshUserToken(id: number): Promise<string> {
  return request<string>(`${API_PREFIX}/admin/users/${id}/refresh-token`, { method: "POST" });
}

export async function updateUserRole(id: number, role: "user" | "admin"): Promise<UpdateUserRoleResponse> {
  return request<UpdateUserRoleResponse>(`${API_PREFIX}/admin/users/${id}/role`, {
    method: "POST",
    body: JSON.stringify({ role }),
  });
}

export async function updateUserMark(id: number, mark: string): Promise<AdminUser> {
  return request<AdminUser>(`${API_PREFIX}/admin/users/${id}/mark`, {
    method: "POST",
    body: JSON.stringify({ mark }),
  });
}

export async function deleteUser(id: number): Promise<void> {
  await request<null>(`${API_PREFIX}/admin/users/delete/${id}`, { method: "DELETE" });
}

export async function fetchXuiClient(email: string): Promise<XuiClient> {
  return request<XuiClient>(`${API_PREFIX}/xui/clients/get/${encodeURIComponent(email)}`);
}

export async function updateXuiClient(
  email: string,
  payload: { expiry_time_days: number; enable: boolean },
): Promise<string> {
  return request<string>(`${API_PREFIX}/xui/clients/update/${encodeURIComponent(email)}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function resetXuiClientTraffic(email: string): Promise<string> {
  return request<string>(`${API_PREFIX}/xui/clients/reset-traffic/${encodeURIComponent(email)}`, { method: "POST" });
}

export async function deleteXuiClient(email: string): Promise<string> {
  return request<string>(`${API_PREFIX}/xui/clients/delete/${encodeURIComponent(email)}`, { method: "DELETE" });
}


export async function updateUserTelegram(id: number, telegramId: number | null): Promise<AdminUser> {
  return request<AdminUser>(`${API_PREFIX}/admin/users/${id}/telegram`, {
    method: "PUT",
    body: JSON.stringify({ telegram_id: telegramId }),
  });
}

export function fetchTelegramBindings(page: number, limit: number): Promise<Paginated<TelegramBinding>> {
  return request<Paginated<TelegramBinding>>(`${API_PREFIX}/admin/security/telegram?page=${page}&limit=${limit}`);
}

export function fetchChallenges(page: number, limit: number): Promise<Paginated<Challenge>> {
  return request<Paginated<Challenge>>(`${API_PREFIX}/admin/security/challenges?page=${page}&limit=${limit}`);
}

export function fetchRateLimits(page: number, limit: number): Promise<Paginated<RateLimit>> {
  return request<Paginated<RateLimit>>(`${API_PREFIX}/admin/security/rate-limits?page=${page}&limit=${limit}`);
}
