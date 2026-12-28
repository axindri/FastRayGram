import type { AdminLinks, AdminBanner, AppBanner, AppConfig, StatusResponse } from "@/types";
import { API_PREFIX } from "@/constants";
import { request } from "@/shared/api/client";

export type DiskStatus = {
  total: number | null;
  free: number | null;
  used: number | null;
  analytics_bytes: number;
};

export function fetchDiskStatus() {
  return request<DiskStatus>(`${API_PREFIX}/admin/monitoring/disk`, { silent: true });
}

export async function fetchStatus(): Promise<StatusResponse> {
  return request<StatusResponse>(`${API_PREFIX}/status`);
}

export async function fetchAdminLinks(): Promise<AdminLinks> {
  return request<AdminLinks>(`${API_PREFIX}/admin/links`);
}

let cachedConfig: AppConfig | null = null;
let configInflight: Promise<AppConfig> | null = null;

type FetchConfigOptions = {

  force?: boolean;
};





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
