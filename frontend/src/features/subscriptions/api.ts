import type { XuiClient } from "@/types";
import { API_PREFIX } from "@/constants";
import { request } from "@/shared/api/client";

export function resetUserAnalytics(userId: number) {
  return request<void>(`${API_PREFIX}/admin/analytics/${userId}`, { method: "DELETE" });
}

export async function fetchXuiMe(): Promise<XuiClient> {
  return request<XuiClient>(`${API_PREFIX}/user/xui-me`);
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
