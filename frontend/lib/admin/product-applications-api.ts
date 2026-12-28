import axios from "axios";
import { getToken } from "@/apis/client";
import { api } from "@/lib/api";
import type { ProductApplicationStatus } from "@/types/admin";

export type AdminProductApplication = {
  id: string;
  creatorName: string;
  productId: string | null;
  productName: string;
  category: string;
  selectedProductName: string | null;
  description: string | null;
  note: string | null;
  customProductRequest: string | null;
  sellingPrice: number | null;
  status: ProductApplicationStatus;
  reviewNote: string | null;
  version: number;
  templateFile: { name: string; size: number } | null;
  createdAt: string | null;
};

export type AdminProductApplicationPage = {
  data: AdminProductApplication[];
  meta: { current_page: number; last_page: number; total: number };
};

type ProductCategory = { id: string; name: string; isActive: boolean };
export type ReviewAction =
  | { status: "approved"; categoryId: string }
  | { status: "rejected"; reason: string }
  | { status: "pending" };

const endpoint = "/api/v1/admin/product-applications";

export async function fetchProductApplications(page: number, signal: AbortSignal) {
  const { data } = await api.get<AdminProductApplicationPage>(endpoint, {
    params: { page, per_page: 20 }, signal, timeout: 15000,
  });
  return data;
}

export async function fetchReviewCategories(signal: AbortSignal) {
  const { data } = await api.get<{ data: { categories: ProductCategory[] } }>("/api/v1/admin/products/options", {
    signal, timeout: 15000,
  });
  return data.data.categories.filter(category => category.isActive);
}

export async function reviewProductApplication(application: AdminProductApplication, action: ReviewAction, signal: AbortSignal) {
  if (!getToken()) await api.get("/sanctum/csrf-cookie", { signal, timeout: 15000 });
  const { data } = await api.patch<{ data: AdminProductApplication }>(
    `${endpoint}/${encodeURIComponent(application.id)}/review`,
    { ...action, expectedVersion: application.version },
    { signal, timeout: 30000 },
  );
  return data.data;
}

export async function fetchProductApplicationFile(id: string, signal: AbortSignal) {
  return (await api.get<Blob>(`${endpoint}/${encodeURIComponent(id)}/template-file`, {
    signal, responseType: "blob", timeout: 120000,
  })).data;
}

export function productReviewError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 419) return "登入已失效，請重新登入後再試。";
    if (status === 403) return "僅管理員可執行這項操作。";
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
