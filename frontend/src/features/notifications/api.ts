import type { Paginated, UserNotification, UserNotificationGroup } from "@/types";
import { API_PREFIX } from "@/constants";
import { request } from "@/shared/api/client";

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
