import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Paginated } from "@/types";
import { emptyPaginated } from "@/utils/pagination";

export function useAdminListQuery() {
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get("page") ?? "1");
  const rawLimit = Number(params.get("limit") ?? "10");
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = [5, 10, 20, 50].includes(rawLimit) ? rawLimit : 10;
  const update = (values: Record<string, string | number | null>) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(values).forEach(([key, value]) => {
        if (value === null || value === "") next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    });
  };
  return { params, page, limit, update };
}

export function usePaginatedResource<T, F>(
  fetchPage: (page: number, limit: number, filters?: F) => Promise<Paginated<T>>,
  page: number, limit: number, filters: F,
) {
  const [data, setData] = useState<Paginated<T>>(() => emptyPaginated(limit));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const requestId = useRef(0);
  const query = useRef({ fetchPage, page, limit, filters });
  const reload = useCallback(async () => {
    const id = ++requestId.current;
    const { fetchPage, page, limit, filters } = query.current;
    setLoading(true);
    setError(false);
    try {
      const result = await fetchPage(page, limit, filters);
      if (id === requestId.current) setData(result);
    } catch {
      if (id === requestId.current) setError(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    query.current = { fetchPage, page, limit, filters };
    setData(emptyPaginated(limit));
    void reload();
    return () => { requestId.current++; };
  }, [fetchPage, page, limit, filters, reload]);
  return { data, setData, loading, error, reload };
}
