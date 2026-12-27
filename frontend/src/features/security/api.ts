import type { AdminUser, Challenge, Paginated } from "@/types";
import { API_PREFIX } from "@/constants";
import { request } from "@/shared/api/client";

export async function linkTelegram(code: string, options?: { silent?: boolean }): Promise<void> {
  return request<void>(`${API_PREFIX}/telegram/link`, {
    method: "POST",
    body: JSON.stringify({ code }),
    redirectOnRateLimit: false,
    silent: options?.silent,
  });
}

export async function unlinkTelegram(): Promise<void> {
  return request<void>(`${API_PREFIX}/telegram/link`, { method: "DELETE" });
}

export async function updateUserTelegram(id: number, telegramId: number | null): Promise<AdminUser> {
  return request<AdminUser>(`${API_PREFIX}/admin/users/${id}/telegram`, {
    method: "PUT",
    body: JSON.stringify({ telegram_id: telegramId }),
  });
}

export function fetchChallenges(page: number, limit: number): Promise<Paginated<Challenge>> {
  return request<Paginated<Challenge>>(`${API_PREFIX}/admin/security/challenges?page=${page}&limit=${limit}`);
}
