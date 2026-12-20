import { toast } from "sonner";

type FetchErrorLike = {
  status?: number;
  method?: string;
  path?: string;
  detail?: string | null;
  message?: string;
};

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "detail" in error) {
    const detail = (error as FetchErrorLike).detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function readFetchError(error: unknown): FetchErrorLike | null {
  return error && typeof error === "object" ? (error as FetchErrorLike) : null;
}

function fetchErrorDetail(error: unknown): string | null {
  const detail = readFetchError(error)?.detail;
  if (typeof detail !== "string") {
    return null;
  }
  const text = detail.trim();
  return text || null;
}

export function formatFetchErrorDescription(error: unknown): string {
  const source = readFetchError(error);
  const method = source?.method?.trim() || null;
  const path = source?.path?.trim() || null;
  const status = typeof source?.status === "number" ? String(source.status) : null;
  const detail = fetchErrorDetail(error);

  if (!detail) {
    return [status, method].filter((part): part is string => Boolean(part)).join(" ");
  }

  return [method, path, status, detail].filter((part): part is string => Boolean(part)).join(" · ");
}

export function toastFetchError(error: unknown, silent = false): void {
  if (silent) {
    return;
  }

  const source = readFetchError(error);
  const id = source?.method && source?.path ? `fetch:${source.method}:${source.path}` : undefined;

  toast.error("Fetch unavailable", {
    id,
    description: formatFetchErrorDescription(error),
  });
}

export function toastFetchFailure(method: string, path: string, status: number, detail: string | null, silent = false): void {
  toastFetchError(
    {
      status,
      method,
      path,
      detail,
    },
    silent,
  );
}
