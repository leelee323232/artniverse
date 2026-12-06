import axios from "axios";
import { getToken } from "@/apis/client";
import { api } from "@/lib/api";
import type { ProductDefinition } from "@/app/creator-portal/products/new/_components/data/platform-products";

export type ProductTemplateFields = Omit<ProductDefinition, "id" | "templateFile"> & {
  sortOrder: number;
  isActive: boolean;
};

export type StoredProductTemplate = ProductTemplateFields & {
  id: string;
  version: number;
  templateFile: { name: string } | null;
};

export type ProductTemplatePage = {
  data: StoredProductTemplate[];
  meta: { current_page: number; last_page: number; total: number };
};

const adminEndpoint = "/api/v1/admin/product-templates";
const creatorEndpoint = "/api/v1/me/product-templates";

async function ensureCsrf(signal: AbortSignal) {
  if (!getToken()) await api.get("/sanctum/csrf-cookie", { signal, timeout: 15000 });
}

export async function fetchAdminTemplates(page: number, signal: AbortSignal) {
  const { data } = await api.get<ProductTemplatePage>(adminEndpoint, { params: { page }, signal, timeout: 15000 });
  if (!Array.isArray(data?.data) || !data.meta) throw new Error("Invalid template list");
  return data;
}

export async function fetchCreatorTemplates(signal: AbortSignal) {
  const { data } = await api.get<{ data: StoredProductTemplate[] }>(creatorEndpoint, { signal, timeout: 15000 });
  if (!Array.isArray(data?.data)) throw new Error("Invalid creator template list");
  return data.data;
}

export async function saveProductTemplate(id: string | null, body: FormData, signal: AbortSignal) {
  await ensureCsrf(signal);
  const endpoint = id === null ? adminEndpoint : `${adminEndpoint}/${encodeURIComponent(id)}`;
  const { data } = await api.post<{ data: StoredProductTemplate }>(endpoint, body, { signal, timeout: 120000 });
  if (!data?.data?.id) throw new Error("Missing saved template");
}

export async function toggleProductTemplate(template: StoredProductTemplate, signal: AbortSignal) {
  await ensureCsrf(signal);
  const { data } = await api.patch<{ data: StoredProductTemplate }>(`${adminEndpoint}/${encodeURIComponent(template.id)}/status`, {
    isActive: !template.isActive,
    expectedVersion: template.version,
  }, { signal, timeout: 30000 });
  if (data?.data?.id !== template.id) throw new Error("Missing updated template");
}

export async function downloadTemplateFile(template: StoredProductTemplate, admin: boolean, signal: AbortSignal) {
  if (!template.templateFile) return;
  const endpoint = admin ? adminEndpoint : creatorEndpoint;
  const { data } = await api.get<Blob>(`${endpoint}/${encodeURIComponent(template.id)}/file`, {
    responseType: "blob", signal, timeout: 120000,
  });
  if (signal.aborted) return;
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = template.templateFile.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function templateError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 419) return "登入已失效，請重新登入後再試。";
    if (status === 413) return "檔案超過伺服器上傳限制。";
    if (status === 429) return "操作過於頻繁，請稍後再試。";
    const data = error.response?.data;
    if (status === 422 && data?.errors) {
      const message = Object.values(data.errors).flat().find(value => typeof value === "string");
      if (typeof message === "string") return message;
    }
    if (typeof data?.message === "string") return data.message;
  }
  return fallback;
}
