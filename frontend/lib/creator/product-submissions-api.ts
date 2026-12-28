import axios from "axios";
import { getToken } from "@/apis/client";
import { api } from "@/lib/api";

export type ProductSubmission = {
  id: string;
  status: "pending" | "approved" | "rejected";
};

export async function submitProductSubmission(body: FormData, signal: AbortSignal) {
  if (!getToken()) {
    await api.get("/sanctum/csrf-cookie", { signal, timeout: 15000 });
  }
  const { data } = await api.post<{ data: ProductSubmission }>("/api/v1/me/product-submissions", body, {
    signal,
    timeout: 120000,
  });
  if (!data?.data?.id) throw new Error("Missing submission ID");
  return data.data;
}

export function productSubmissionError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data;
    if (status === 401 || status === 419) return "登入已失效，請重新登入後再試。";
    if (status === 404 || status === 405) return "商品申請服務尚未部署，請稍後再試。";
    if (status === 413) return "檔案超過伺服器上傳限制，請換較小的檔案。";
    if (status === 429) return "送件頻率過高，請稍後重試。";
    if (status === 422 && data?.errors) {
      const message = Object.values(data.errors).flat().find(value => typeof value === "string");
      if (typeof message === "string") return message;
    }
    if (status && [403, 409, 422, 503].includes(status) && typeof data?.message === "string") {
      return data.message;
    }
  }
  return "目前無法確認申請結果。";
}

export function productSubmissionMayHaveSucceeded(error: unknown) {
  if (!axios.isAxiosError(error)) return true;
  const status = error.response?.status;
  return !status || status === 408 || status >= 500;
}
