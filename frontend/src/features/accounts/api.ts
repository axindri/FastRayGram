import type { AdminUser, CreateUserPayload, Paginated, RegisterValidation, RegistrationCode, UpdateUserRoleResponse, UserProfile, UserStats } from "@/types";
import type { EditableUserRole, UserRole } from "@/enums";
import { API_PREFIX } from "@/constants";
import { request, type ApiRequestOptions } from "@/shared/api/client";

export async function fetchMe(options?: Pick<ApiRequestOptions, "silent">): Promise<UserProfile> {
  return request<UserProfile>(`${API_PREFIX}/user/me`, options);
}

export async function refreshMyToken(): Promise<string> {
  return request<string>(`${API_PREFIX}/user/refresh-token`, { method: "POST" });
}

export type UserListFilters = {
  sort?: "id" | "created_at";
  search?: string;
  include_id?: boolean;
  user_id?: number;
  role?: UserRole;
};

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
  if (filters?.include_id) params.set("include_id", "true");

  if (filters?.user_id) {
    params.set("user_id", String(filters.user_id));
  }

  if (filters?.sort) params.set("sort", filters.sort);
  if (filters?.role) {
    params.set("role", filters.role);
  }

  return request<Paginated<AdminUser>>(`${API_PREFIX}/admin/users?${params.toString()}`);
}

export async function validateRegistrationCode(code: string): Promise<RegisterValidation> {
  return request<RegisterValidation>(`${API_PREFIX}/register/validate?code=${encodeURIComponent(code)}`);
}

export async function registerUser(payload: { code: string; username: string; mark?: string; telegram_code?: string }): Promise<string> {
  return request<string>(`${API_PREFIX}/register`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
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

export async function createUser(payload: CreateUserPayload): Promise<string> {
  return request<string>(`${API_PREFIX}/admin/users/create`, { method: "POST", body: JSON.stringify(payload) });
}

export async function fetchUserById(id: number): Promise<AdminUser> {
  return request<AdminUser>(`${API_PREFIX}/admin/users/get/${id}`);
}

export async function refreshUserToken(id: number): Promise<string> {
  return request<string>(`${API_PREFIX}/admin/users/${id}/refresh-token`, { method: "POST" });
}

export async function updateUserRole(id: number, role: EditableUserRole): Promise<UpdateUserRoleResponse> {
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
