import type { AdminInvoice, Finances, HostingServers, Invoice, Paginated } from "@/types";
import type { InvoiceStatus } from "@/enums";
import { API_PREFIX } from "@/constants";
import { request } from "@/shared/api/client";

export type InvoiceListFilters = {
  status?: InvoiceStatus;
  userId?: number;
  invoiceId?: number;
  id?: number;
  username?: string;
  search?: string;
};

export async function createInvoice(amount: number): Promise<Invoice> {
  return request<Invoice>(`${API_PREFIX}/hosting/new-invoice`, {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

export async function fetchFinances(): Promise<Finances> {
  return request<Finances>(`${API_PREFIX}/hosting/finances`);
}

export async function fetchHostingServers(): Promise<HostingServers> {
  return request<HostingServers>(`${API_PREFIX}/hosting/services`);
}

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
  if (filters?.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters?.status) params.set("status", filters.status);

  return request<Paginated<AdminInvoice>>(`${API_PREFIX}/admin/invoices?${params.toString()}`);
}

export async function checkInvoices(): Promise<Invoice[]> {
  return request<Invoice[]>(`${API_PREFIX}/admin/invoices/check`);
}

export async function cancelInvoice(id: number): Promise<Invoice> {
  return request<Invoice>(`${API_PREFIX}/admin/invoices/${id}/cancel`, { method: "POST" });
}
