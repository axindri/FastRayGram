import { TOKEN_KEY } from "@/constants";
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

export async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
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

